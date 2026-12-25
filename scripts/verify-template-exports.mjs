import { execFileSync } from "node:child_process";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { strict as assert } from "node:assert";
import { designs } from "../packages/tool-registry/templates.ts";
import { parseProject } from "../packages/text-engine/templates.ts";

const [directory, baseline] = process.argv.slice(2);
if (!directory)
  throw Error(
    "Pass the Playwright output directory and optionally a prior successful run.",
  );

function walk(root, out = []) {
  for (const name of readdirSync(root)) {
    const full = join(root, name);
    if (statSync(full).isDirectory()) walk(full, out);
    else out.push(full);
  }
  return out;
}
const allFiles = walk(directory);
let total = 0,
  bytes = 0,
  compared = 0,
  verified = 0;
for (const d of designs) {
  const expectedFolder = join(directory, "phase15-" + d.id + "-desktop");
  const candidatesFor = (ext) => {
    const standard = join(expectedFolder, d.id + "." + ext);
    try {
      readFileSync(standard);
      return [standard];
    } catch {
      // Flat or custom Playwright output folders are searched below.
    }
    return allFiles.filter((file) => file.endsWith("/" + d.id + "." + ext));
  };
  const pdfs = candidatesFor("pdf");
  if (!pdfs.length) continue;
  const pdf = pdfs[0];
  const folder = join(pdf, "..");
  const file = (ext) => join(folder, d.id + "." + ext);
  const meta = execFileSync("pdfinfo", [pdf], { encoding: "utf8" });
  assert.equal(Number(meta.match(/Pages:\s+(\d+)/)?.[1]), d.pages.length, d.id);
  const content = execFileSync("pdftotext", ["-layout", pdf, "-"], {
    encoding: "utf8",
  });
  assert.ok(content.trim(), d.id + " PDF has no text");
  const png = readFileSync(file("png"));
  assert.equal(png.readUInt32BE(16), d.width, d.id + " PNG width");
  assert.equal(png.readUInt32BE(20), d.height, d.id + " PNG height");
  assert.equal(readFileSync(file("jpeg")).readUInt16BE(0), 0xffd8);
  const svg = readFileSync(file("svg"), "utf8");
  assert.ok(svg.includes('viewBox="0 0 ' + d.width + " " + d.height + '"'));
  assert.doesNotMatch(svg, /<script|<foreignObject|\sonload=/i);
  parseProject(readFileSync(file("json"), "utf8"), d.id);
  if (baseline) {
    const previous = join(
      baseline,
      "phase15-" + d.id + "-desktop",
      d.id + ".png",
    );
    try {
      const previousBytes = readFileSync(previous);
      assert.ok(png.equals(previousBytes), "Changed raster export for " + d.id);
      compared++;
    } catch (error) {
      if (error?.code !== "ENOENT") throw error;
    }
  }
  total += d.pages.length;
  bytes += readFileSync(pdf).length;
  verified += 1;
}
assert.ok(verified > 0, "No published template exports found in " + directory);
console.log({
  designs: verified,
  catalogTotal: designs.length,
  pages: total,
  pdfBytes: bytes,
  compared,
});
