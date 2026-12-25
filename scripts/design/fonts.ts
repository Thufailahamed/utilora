// Font families from the google/fonts repository at a pinned commit.
// Run: node --experimental-strip-types scripts/design/fonts.ts [limit]
//
// Live previews load from jsDelivr. Families without a Reserved Font Name use
// the Latin subset built by Fontsource. The OFL does not let a changed font keep
// a reserved name, so those families use the unmodified original.
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import {
  FONT_HOST,
  type DesignLicense,
  type FontResource,
} from "../../packages/tool-registry/design/index.ts";
import {
  omit,
  AGENT,
  cache,
  json,
  pool,
  readJson,
  record,
  review,
  save,
  saveList,
  slug,
  tally,
} from "./lib.ts";

const dir = join(cache, "git/google-fonts");
if (!existsSync(dir)) {
  const git = (...args: string[]) => execFileSync("git", args);
  git(
    "clone",
    "--depth=1",
    "--filter=blob:none",
    "--no-checkout",
    "https://github.com/google/fonts",
    dir,
  );
  git(
    "-C",
    dir,
    "sparse-checkout",
    "set",
    "--no-cone",
    ..."ofl/*/OFL.txt ofl/*/METADATA.pb apache/*/LICENSE.txt apache/*/METADATA.pb ufl/*/*.txt ufl/*/METADATA.pb"
      .split(" ")
      .map((p) => `/${p}`),
  );
  git("-C", dir, "checkout");
}
const commit = execFileSync("git", ["-C", dir, "rev-parse", "HEAD"], {
  encoding: "utf8",
}).trim();
const LICENSES: Record<string, DesignLicense> = {
  ofl: "OFL-1.1",
  apache: "Apache-2.0",
  ufl: "UFL-1.0",
};
const KINDS: Record<string, string> = {
  SANS_SERIF: "Sans serif",
  SERIF: "Serif",
  DISPLAY: "Display",
  HANDWRITING: "Handwriting",
  MONOSPACE: "Monospace",
};
const { rejected, reject } = tally();

type Draft = Omit<FontResource, "file" | "coverage" | "bytes" | "bold"> & {
  reserved: boolean;
  regular: string;
};
const drafts: Draft[] = [];
let found = 0;
for (const folder of Object.keys(LICENSES))
  for (const name of readdirSync(join(dir, folder)).sort()) {
    const path = join(dir, folder, name);
    if (!existsSync(join(path, "METADATA.pb"))) continue;
    found++;
    const meta = readFileSync(join(path, "METADATA.pb"), "utf8");
    const text = ["OFL.txt", "LICENSE.txt", "UFL.txt", "LICENCE.txt"]
      .map((f) => join(path, f))
      .filter(existsSync)
      .map((f) => readFileSync(f, "utf8"))[0];
    const proof =
      folder === "ofl"
        ? /SIL OPEN FONT LICENSE Version 1\.1/i
        : folder === "apache"
          ? /Apache License/i
          : /UBUNTU FONT LICENCE/i;
    if (!text || !proof.test(text)) {
      reject("Licence text missing from the family folder");
      continue;
    }
    const value = (key: string, from = meta) =>
      from.match(
        new RegExp(`^\\s*${key}: "((?:[^"\\\\]|\\\\.)*)"`, "m"),
      )?.[1] ?? "";
    // Octal escapes in the protobuf text format hold UTF-8 bytes.
    const decode = (v: string) =>
      Buffer.from(
        v
          .replace(/\\([0-7]{3})/g, (_, o) =>
            String.fromCharCode(parseInt(o, 8)),
          )
          .replace(/\\(["'\\])/g, "$1"),
        /\\[0-7]{3}/.test(v) ? "latin1" : "utf8",
      ).toString("utf8");
    const fonts = [...meta.matchAll(/^fonts \{\n([\s\S]*?)^\}/gm)].map(
      (m) => m[1]!,
    );
    const axes = [...meta.matchAll(/^axes \{\n([\s\S]*?)^\}/gm)].map((m) => {
      const n = (k: string) =>
        Number(m[1]!.match(new RegExp(`${k}: ([-\\d.]+)`))?.[1] ?? 0);
      const [min, max] = [n("min_value"), n("max_value")];
      const tag = value("tag", m[1]!);
      return {
        tag,
        min,
        max,
        start: Math.min(
          max,
          Math.max(min, tag === "wght" ? 400 : tag === "wdth" ? 100 : 0),
        ),
      };
    });
    const styles = fonts.map((f) => ({
      italic: value("style", f) === "italic",
      weight: Number(f.match(/weight: (\d+)/)?.[1] ?? 400),
      file: value("filename", f),
    }));
    const upright = styles
      .filter((s) => !s.italic)
      .sort((a, b) => Math.abs(a.weight - 400) - Math.abs(b.weight - 400));
    const regular = (upright[0] ?? styles[0])?.file;
    const family = decode(value("name"));
    if (!regular || !family) {
      reject("Incomplete metadata");
      continue;
    }
    const subsets = [...meta.matchAll(/^subsets: "([^"]+)"/gm)]
      .map((m) => m[1]!)
      .filter((s) => s !== "menu");
    if (review.rejected[`fonts/${slug(family)}`]) {
      reject("Manual review");
      continue;
    }
    const raw = `https://raw.githubusercontent.com/google/fonts/${commit}/${folder}/${name}/`;
    drafts.push({
      id: slug(family),
      name: family,
      source: "google-fonts",
      author: decode(value("designer")) || "Unknown designer",
      sourceUrl: `https://fonts.google.com/specimen/${encodeURIComponent(family).replace(/%20/g, "+")}`,
      license: LICENSES[folder]!,
      kind: KINDS[value("category")] ?? "Display",
      tags: [
        ...new Set(
          [...meta.matchAll(/^(?:classifications|stroke): "([^"]+)"/gm)].map(
            (m) => m[1]!.toLowerCase().replaceAll("_", " "),
          ),
        ),
      ],
      subsets,
      weights: [...new Set(styles.map((s) => s.weight))].sort((a, b) => a - b),
      italic: styles.some((s) => s.italic),
      axes,
      variable: axes.length > 0,
      copyright: decode(value("copyright", fonts[0])).slice(0, 300),
      originals: styles.map((s) => raw + encodeURIComponent(s.file)),
      styles: styles.length,
      reserved: /with\s+Reserved\s+Font\s+Name/i.test(
        text.split("This Font Software is licensed")[0]!,
      ),
      regular: raw + encodeURIComponent(regular),
    });
  }

const limit = Number(process.argv[2] ?? 0) || undefined;
const chosen = drafts.slice(0, limit);
const listed = new Map(
  (
    await json<
      { id: string; family: string; defSubset: string; variable: boolean }[]
    >("https://api.fontsource.org/v1/fonts")
  ).map((f) => [f.family, f]),
);
const started = Date.now();
// Nothing is hosted. A preview is the Latin file on Fontsource, or the
// unmodified original at the pinned commit when the name is reserved or
// Fontsource has no such family.
type Linked = { link: string; bytes: number; coverage: "latin" | "full" };
const stateFile = join(cache, "font-links.json");
const state = readJson<Record<string, Linked>>(stateFile, {});
const heldBack = new Map<string, string>();
/** Size of a CDN file, or 0 when it is not a usable font. */
async function sizeOf(link: string) {
  const response = await fetch(`${FONT_HOST}/${link}`, {
    method: "HEAD",
    headers: { "user-agent": AGENT, "accept-encoding": "identity" },
    signal: AbortSignal.timeout(60_000),
  });
  if (response.status >= 500 || response.status === 429)
    throw Error(String(response.status));
  return response.ok ? Number(response.headers.get("content-length")) || 1 : 0;
}
let done = 0;
await pool(chosen, 12, async (d) => {
  if (!state[d.id]) {
    const known = listed.get(d.name);
    const weight = d.weights.includes(400) ? 400 : d.weights[0];
    const latin =
      !d.reserved && known
        ? `fontsource/fonts/${known.id}${
            known.variable && d.axes.some((a) => a.tag === "wght")
              ? `:vf@latest/${known.defSubset}-wght-normal.woff2`
              : `@latest/${known.defSubset}-${weight}-normal.woff2`
          }`
        : "";
    const full = d.regular.replace(
      /^https:\/\/raw\.githubusercontent\.com\/google\/fonts\/([0-9a-f]+)\//,
      "gh/google/fonts@$1/",
    );
    try {
      const small = latin ? await sizeOf(latin) : 0;
      const large = small ? 0 : await sizeOf(full);
      if (small) state[d.id] = { link: latin, bytes: small, coverage: "latin" };
      else if (!large) heldBack.set(d.id, "No preview file");
      else if (large > 3_000_000) heldBack.set(d.id, "Preview file over 3 MB");
      else state[d.id] = { link: full, bytes: large, coverage: "full" };
    } catch {
      heldBack.set(d.id, "Preview check failed");
    }
  }
  if (++done % 400 === 0) console.log("fonts", done);
});
save(stateFile, JSON.stringify(state));
const items: FontResource[] = [];
for (const font of chosen) {
  const d = omit(font, "reserved", "regular");
  const at = state[d.id];
  if (!at) {
    reject(heldBack.get(d.id) ?? "No preview file");
    continue;
  }
  items.push({ ...d, ...at, file: `${FONT_HOST}/${at.link}` });
}
saveList("fonts", "google-fonts", items);
record([
  {
    id: "google-fonts",
    name: "Google Fonts",
    category: "fonts",
    url: "https://github.com/google/fonts",
    method: "GitHub repository; previews linked on jsDelivr",
    license: "OFL-1.1, Apache-2.0 or UFL-1.0, per family",
    evidence: "Licence file in each family folder",
    version: commit,
    found,
    published: items.length,
    duplicates: 0,
    rejected,
    importedAt: new Date().toISOString(),
  },
]);
console.log(
  "fonts",
  items.length,
  "full",
  items.filter((i) => i.coverage === "full").length,
  "variable",
  items.filter((i) => i.variable).length,
  "styles",
  items.reduce((n, i) => n + i.styles, 0),
  JSON.stringify(rejected),
  "MB",
  (items.reduce((n, i) => n + i.bytes, 0) / 1e6).toFixed(0),
  `${Math.round((Date.now() - started) / 1000)}s`,
);
