import { describe, expect, it } from "vitest";
import { spawnSync } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { examplePdfBytes } from "../packages/tool-registry/fixtures.ts";
import { inspectPdf } from "../packages/pdf-engine/index.ts";
import { inspectZip } from "../packages/archive-engine/index.ts";

const CLI = fileURLToPath(new URL("../packages/cli/index.ts", import.meta.url));

function runCli(args: string[]) {
  return spawnSync(process.execPath, [CLI, ...args], {
    encoding: "utf8",
    cwd: process.cwd(),
  });
}

describe("Phase 3 CLI PDF commands", () => {
  it("merges, inspects, rotates, compresses, splits and extracts text with overwrite protection", async () => {
    const dir = await mkdtemp(join(tmpdir(), "utilora-cli-pdf-"));
    try {
      const pdf = Uint8Array.from(examplePdfBytes);
      const a = join(dir, "a.pdf");
      const b = join(dir, "b.pdf");
      await writeFile(a, pdf);
      await writeFile(b, pdf);

      const info = runCli(["pdf", "info", a]);
      expect(info.status).toBe(0);
      const infoOutput = JSON.parse(info.stdout);
      expect(infoOutput.pageCount).toBe(2);
      expect(infoOutput.filename).toBe("a.pdf");
      expect(infoOutput.encrypted).toBe(false);

      const mergedPath = join(dir, "merged.pdf");
      const merge = runCli(["pdf", "merge", a, b, "--output", mergedPath]);
      expect(merge.status, merge.stderr).toBe(0);
      const mergeSummary = JSON.parse(merge.stdout);
      expect(mergeSummary.output).toBe(mergedPath);
      expect(mergeSummary.pageCount).toBe(4);
      expect(
        (await inspectPdf(new Uint8Array(await readFile(mergedPath))))
          .pageCount,
      ).toBe(4);

      const overwrite = runCli(["pdf", "merge", a, b, "--output", mergedPath]);
      expect(overwrite.status).toBe(1);
      expect(JSON.parse(overwrite.stderr).error.code).toBe("OUTPUT_EXISTS");
      const forced = runCli([
        "pdf",
        "merge",
        a,
        b,
        "--output",
        mergedPath,
        "--force",
      ]);
      expect(forced.status).toBe(0);

      const rotatedPath = join(dir, "rotated.pdf");
      const rotate = runCli([
        "pdf",
        "rotate",
        a,
        "--degrees",
        "90",
        "--pages",
        "1",
        "--output",
        rotatedPath,
      ]);
      expect(rotate.status, rotate.stderr).toBe(0);
      const rotatedInfo = await inspectPdf(
        new Uint8Array(await readFile(rotatedPath)),
      );
      expect(rotatedInfo.pages[0]!.rotation).toBe(90);
      expect(rotatedInfo.pages[1]!.rotation).toBe(0);

      const compressedPath = join(dir, "compressed.pdf");
      const compress = runCli([
        "pdf",
        "compress",
        a,
        "--quality",
        "balanced",
        "--output",
        compressedPath,
      ]);
      expect(compress.status, compress.stderr).toBe(0);
      const compressSummary = JSON.parse(compress.stdout);
      expect(compressSummary.preset).toBe("balanced");
      expect(compressSummary.originalSize).toBe(pdf.length);
      expect(compressSummary.resultSize).toBeGreaterThan(0);

      const splitPath = join(dir, "split.zip");
      const split = runCli([
        "pdf",
        "split",
        a,
        "--pages",
        "1,2",
        "--output",
        splitPath,
      ]);
      expect(split.status, split.stderr).toBe(0);
      const splitSummary = JSON.parse(split.stdout);
      expect(splitSummary.fileCount).toBe(2);
      expect(splitSummary.format).toBe("zip");
      const zip = inspectZip(new Uint8Array(await readFile(splitPath)));
      expect(zip.valid).toBe(true);
      expect(zip.entries.map((entry) => entry.name)).toEqual([
        "part-1.pdf",
        "part-2.pdf",
      ]);

      const textPath = join(dir, "text.txt");
      const extract = runCli(["pdf", "extract-text", a, "--output", textPath]);
      expect(extract.status, extract.stderr).toBe(0);
      const textSummary = JSON.parse(extract.stdout);
      expect(textSummary.output).toBe(textPath);
      expect(textSummary.totalChars).toBeGreaterThan(4);
      const text = await readFile(textPath, "utf8");
      expect(text).toContain("Page 1");
      const extractedOnly = runCli(["pdf", "extract-text", a]);
      expect(extractedOnly.status).toBe(0);
      expect(JSON.parse(extractedOnly.stdout).text).toContain("Page");

      const bad = runCli(["pdf", "merge", a]);
      expect(bad.status).toBe(1);
      expect(JSON.parse(bad.stderr).error.code).toBe("INVALID_MERGE");
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  }, 30_000);
});
