// Icon and illustration sets published by Iconify as versioned npm packages.
// Run: node --experimental-strip-types scripts/design/vectors.ts
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, rmSync, statSync } from "node:fs";
import { join } from "node:path";
import {
  baseName,
  isDesignLicense,
  type DesignSource,
  type Vector,
  type VectorIndex,
  type VectorPack,
  type VectorSet,
} from "../../packages/tool-registry/design/index.ts";
import { svgProblem } from "../../packages/tool-registry/design/svg.ts";
import {
  AGENT,
  cache,
  download,
  json,
  pool,
  publicDir,
  readJson,
  record,
  review,
  save,
  sha,
  tally,
} from "./lib.ts";
import { extraSets } from "./vectors-extra.ts";

// Order matters: when two sets hold the same drawing, the earlier one keeps it.
const ICONS = {
  Interface:
    "lucide tabler heroicons ph iconoir ri bi mingcute hugeicons solar boxicons carbon octicon radix-icons lucide-lab akar-icons basil iconamoon majesticons mynaui tdesign uil eva pixelarticons proicons gravity-ui clarity garden",
  Material: "mdi material-symbols",
  Solid: "fa7-solid fa7-regular",
  Colour:
    "flat-color-icons fluent-color streamline-plump-color streamline-ultimate-color streamline-flex-color",
  Fluent: "fluent",
  Themed: "game-icons healthicons medical-icon meteor-icons guidance covid",
  Maps: "temaki maki pinhead gis osmic",
  "Brands and technology":
    "simple-icons logos devicon fa7-brands vscode-icons cryptocurrency skill-icons",
  Flags: "circle-flags flag",
};
const ILLUSTRATIONS = {
  "Flat emoji": "fluent-emoji-flat noto twemoji",
  "Hand drawn": "streamline-freehand-color streamline-stickies-color",
  "Spot illustrations":
    "streamline-kameleon-color streamline-cyber-color streamline-emojis",
  Weather: "meteocons",
};
const TRADEMARK = "Brands and technology";
const SKIN =
  /-(light|medium-light|medium|medium-dark|dark)-skin-tone|-skin-tone/;

type IconifySet = {
  prefix: string;
  width?: number;
  height?: number;
  icons: Record<
    string,
    {
      body: string;
      width?: number;
      height?: number;
      left?: number;
      top?: number;
      hidden?: boolean;
    }
  >;
};
type Info = {
  name: string;
  author: { name: string; url?: string };
  license: { title: string; spdx?: string; url?: string };
  palette: boolean;
};

export type RawSet = {
  id: string;
  category: VectorSet["category"];
  style: string;
  name: string;
  author: string;
  authorUrl?: string;
  sourceUrl: string;
  license: string;
  licenseUrl: string;
  version: string;
  mono: boolean;
  method: string;
  evidence: string;
  items: [string, Vector][];
  rejected?: Record<string, number>;
  trademark?: boolean;
};

async function iconify(
  id: string,
  category: VectorSet["category"],
  style: string,
): Promise<RawSet> {
  const { version, dist } = await json<{
    version: string;
    dist: { tarball: string };
  }>(`https://registry.npmjs.org/@iconify-json/${id}/latest`);
  const dir = join(cache, "npm", `${id}-${version}`);
  if (!existsSync(join(dir, "package/icons.json"))) {
    const tarball = join(cache, "npm", `${id}-${version}.tgz`);
    save(tarball, await download(dist.tarball, { max: 60_000_000 }));
    mkdirSync(dir, { recursive: true });
    // Only two known data files leave the archive.
    execFileSync("tar", [
      "-xzf",
      tarball,
      "-C",
      dir,
      "package/icons.json",
      "package/info.json",
    ]);
  }
  const info = readJson<Info>(join(dir, "package/info.json"));
  const data = readJson<IconifySet>(join(dir, "package/icons.json"));
  return {
    id,
    category,
    style,
    name: info.name,
    author: info.author.name,
    authorUrl: info.author.url,
    sourceUrl: info.author.url ?? `https://icon-sets.iconify.design/${id}/`,
    license: info.license.spdx ?? info.license.title,
    licenseUrl: info.license.url ?? "",
    version,
    mono: !info.palette,
    method: `npm package @iconify-json/${id}`,
    evidence: `info.json license.spdx = ${info.license.spdx}`,
    trademark: style === TRADEMARK || undefined,
    items: Object.entries(data.icons)
      .filter(([name, icon]) => !icon.hidden && !SKIN.test(name))
      .map(([name, icon]) => [
        name,
        {
          b: icon.body,
          w: icon.width ?? data.width ?? 16,
          h: icon.height ?? data.height ?? 16,
          ...(icon.left && { x: icon.left }),
          ...(icon.top && { y: icon.top }),
        },
      ]),
  };
}

const wanted = [
  ...Object.entries(ICONS).map((e) => ["icons", ...e] as const),
  ...Object.entries(ILLUSTRATIONS).map((e) => ["illustrations", ...e] as const),
].flatMap(([category, style, ids]) =>
  ids.split(" ").map((id) => ({ category, style, id })),
);
const raw: RawSet[] = new Array(wanted.length);
await pool(wanted, 6, async (w, i) => {
  raw[i] = await iconify(w.id, w.category, w.style);
});
raw.push(...(await extraSets()));

const packs = join(publicDir, "packs");
rmSync(packs, { recursive: true, force: true });
const seen = new Map<string, string>();
const sets: VectorSet[] = [];
const index: Record<string, VectorIndex> = { icons: {}, illustrations: {} };
const sources: DesignSource[] = [];
const uniqueNames: Record<string, Set<string>> = {
  icons: new Set(),
  illustrations: new Set(),
};
for (const set of raw) {
  const { rejected, reject } = tally();
  Object.assign(rejected, set.rejected);
  const kept: [string, Vector][] = [];
  let duplicates = 0;
  for (const [name, vector] of set.items) {
    if (!isDesignLicense(vector.l ?? set.license)) {
      reject(`Licence not accepted: ${vector.l ?? set.license}`);
      continue;
    }
    if (review.rejected[`${set.category}/${set.id}/${name}`]) {
      reject("Manual review");
      continue;
    }
    const problem = svgProblem(vector.b);
    if (problem) {
      reject(`Unsafe or unsupported SVG: ${problem}`);
      continue;
    }
    // Same shapes, ignoring ids, spacing and number formatting.
    const key = sha(
      vector.b
        .replace(/\s+id="[^"]*"/g, "")
        .replace(/#[\w.-]+(?=\))/g, "#")
        .replace(/\s+/g, " "),
    ).slice(0, 24);
    if (seen.has(key)) {
      duplicates++;
      continue;
    }
    seen.set(key, `${set.id}/${name}`);
    kept.push([name, vector]);
  }
  if (kept.length) {
    kept.sort(([a], [b]) => (a < b ? -1 : 1));
    const total = kept.reduce((n, [, v]) => n + v.b.length, 0);
    // About 300 kB a pack, so one page of results stays a small download.
    const pack = Math.min(
      200,
      Math.max(10, Math.round(300_000 / (total / kept.length) / 10) * 10),
    );
    for (let at = 0; at < kept.length; at += pack)
      save(
        join(packs, set.id, `${at / pack}.json`),
        JSON.stringify(
          Object.fromEntries(kept.slice(at, at + pack)) as VectorPack,
        ),
      );
    const bases = new Set(kept.map(([n]) => baseName(n)));
    for (const b of bases) uniqueNames[set.category]!.add(`${set.id}/${b}`);
    index[set.category]![set.id] = kept.map(([n]) => n).join("\n");
    const step = Math.max(1, Math.floor(kept.length / 12));
    sets.push({
      id: set.id,
      category: set.category,
      name: set.name,
      author: set.author,
      authorUrl: set.authorUrl,
      sourceUrl: set.sourceUrl,
      license: set.license as VectorSet["license"],
      licenseUrl: set.licenseUrl,
      version: set.version,
      count: kept.length,
      unique: bases.size,
      pack,
      style: set.style,
      mono: set.mono,
      stroke:
        kept.filter(([, v]) => v.b.includes("stroke-width")).length >
        kept.length * 0.6,
      trademark: set.trademark,
      samples: kept
        .filter((_, i) => i % step === 0)
        .slice(0, 12)
        .map(([n]) => n),
    });
  }
  sources.push({
    id: set.id,
    name: set.name,
    category: set.category,
    url: set.sourceUrl,
    method: set.method,
    license: set.license,
    evidence: set.evidence,
    version: set.version,
    found:
      set.items.length +
      Object.values(set.rejected ?? {}).reduce((a, b) => a + b, 0),
    published: kept.length,
    duplicates,
    rejected,
    importedAt: new Date().toISOString(),
  });
}
save(join(publicDir, "sets.json"), JSON.stringify(sets));
for (const [category, value] of Object.entries(index))
  save(join(publicDir, `${category}-index.json`), JSON.stringify(value));
record(sources);
const size = readdirSync(packs, { recursive: true }).reduce(
  (sum, f) => sum + statSync(join(packs, String(f))).size,
  0,
);
for (const c of ["icons", "illustrations"])
  console.log(
    c,
    sets.filter((s) => s.category === c).reduce((n, s) => n + s.count, 0),
    "unique",
    uniqueNames[c]!.size,
  );
for (const s of sources)
  if (Object.keys(s.rejected).length || s.duplicates > 50)
    console.log(s.id, s.published, s.duplicates, JSON.stringify(s.rejected));
console.log("pack MB", (size / 1e6).toFixed(1), AGENT);
