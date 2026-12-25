// Validates imported records and writes the files that the site serves.
// Run: node --experimental-strip-types scripts/home/finish.ts [--prune]
import { existsSync, readdirSync, rmSync, statSync } from "node:fs";
import { join } from "node:path";
import {
  HOME_CATEGORIES,
  homeCredit,
  isHomeCategory,
  isHomeLicense,
  HOME_LICENSES,
  type HomeBrief,
  type HomeCategory,
  type HomeResource,
  type HomeSource,
  type HomeSummary,
} from "../../packages/tool-registry/home/index.ts";
import { HOME_COLLECTIONS } from "../../packages/tool-registry/home/collections.ts";
import { SHARDS, shardOf } from "../../packages/tool-registry/design/index.ts";
import { listPublicFiles, omit, readJson, root, save } from "../design/lib.ts";
import { dataHome, mediaHome, publicHome, review, type Stored } from "./lib.ts";

const registry = join(root, "packages/tool-registry/home");
const files = readdirSync(dataHome).filter((f) => f.endsWith(".json"));
const all: HomeResource[] = [];
const sources: HomeSource[] = [];
const seen = new Set<string>();
for (const file of files.sort()) {
  const { source, items } = readJson<Stored>(join(dataHome, file));
  let published = 0;
  for (const r of items) {
    const key = `${r.category}/${r.id}`;
    if (review.rejected[key]) continue;
    if (seen.has(key)) throw Error(`Repeated id: ${key}`);
    if (!isHomeCategory(r.category)) throw Error(`Category: ${key}`);
    if (!r.author || !/^https:\/\//.test(r.sourceUrl))
      throw Error(`Evidence: ${key}`);
    if (r.type === "hosted") {
      if (!r.license || !isHomeLicense(r.license))
        throw Error(`Licence: ${key}`);
      const preview = r.preview
        ? join(root, "apps/web/public", r.preview)
        : join(mediaHome, r.category, `${r.id}.webp`);
      if (!existsSync(preview)) throw Error(`Preview: ${key}`);
      if (
        r.model &&
        !existsSync(join(mediaHome, r.model.path.replace("/home-library/", "")))
      )
        throw Error(`Model: ${key}`);
    } else if (r.license || r.preview || r.files.length)
      throw Error(`External listing holds a file: ${key}`);
    seen.add(key);
    published++;
    all.push({ ...r, name: cleanName(r.name) });
  }
  sources.push({ ...source, published });
}

/** Drops file numbers that some uploaders leave in the title. */
function cleanName(name: string) {
  const text = name
    .replace(/\s*\([0-9a-f]{8}-[0-9a-f-]*\)?/gi, "")
    .replace(/\s*-?\s*geograph\.org\.uk(\s*-\s*\d+)?/gi, "")
    .replace(/^IMG[ _-]+/i, "")
    .trim();
  return text || name;
}

const brief = (r: HomeResource): HomeBrief => ({
  ...omit(r, "facts", "files", "sourceUrl", "description"),
  tags: r.tags.slice(0, 6),
  colors: r.colors.slice(0, 4),
});
const featured: Record<string, HomeBrief[]> = {};
const pool: HomeBrief[] = [];
const counts = {} as HomeSummary["counts"];
const licenses: Record<string, number> = {};
for (const { slug } of HOME_CATEGORIES) {
  const list = all.filter((r) => r.category === slug);
  counts[slug as HomeCategory] = {
    hosted: list.filter((r) => r.type === "hosted").length,
    external: list.filter((r) => r.type === "external").length,
  };
  for (const r of list)
    if (r.license) licenses[r.license] = (licenses[r.license] ?? 0) + 1;
  // Alternate types so the first screen shows the range; links come last.
  const groups = new Map<string, HomeResource[]>();
  for (const r of list) {
    const key =
      r.type === "external"
        ? "~external"
        : `${r.source === "usda-plants" || r.styles[0] === "Historic" ? "z" : "a"}${r.kind}`;
    groups.set(key, [...(groups.get(key) ?? []), r]);
  }
  const lanes = [...groups]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([, v]) => v);
  const externals = groups.get("~external") ?? [];
  const hosted = lanes.filter((l) => l !== externals);
  const mixed: HomeResource[] = [];
  for (let i = 0; hosted.some((l) => l[i]); i++)
    for (const l of hosted) if (l[i]) mixed.push(l[i]!);
  const briefs = [...mixed, ...externals].map(brief);
  save(join(publicHome, `${slug}.json`), JSON.stringify(briefs));
  featured[slug] = briefs.slice(0, 36);
  pool.push(...briefs);
}
// A collection with only a few entries would be a thin page.
const collections = Object.fromEntries(
  HOME_COLLECTIONS.map((c) => {
    const items = pool.filter((r) => r.type === "hosted" && c.match(r));
    return [c.slug, { count: items.length, items: items.slice(0, 36) }];
  }).filter(([, v]) => (v as { count: number }).count >= 8),
);
const shards: Record<string, HomeResource>[] = Array.from(
  { length: SHARDS },
  () => ({}),
);
for (const r of all)
  shards[shardOf(`${r.category}/${r.id}`)]![`${r.category}/${r.id}`] = r;
shards.forEach((s, i) =>
  save(join(publicHome, "items", `${i}.json`), JSON.stringify(s)),
);
save(
  join(publicHome, "CREDITS.txt"),
  `Pictures and models shown by Utilora Home\nPictures were resized and saved as WebP. Models were simplified and saved as GLB.\n\nLicences\n${Object.entries(
    HOME_LICENSES,
  )
    .map(([k, v]) => `  ${k}: ${v.url}`)
    .join("\n")}\n\n${all
    .filter((r) => r.type === "hosted" && !r.preview)
    .map(homeCredit)
    .join("\n")}\n`,
);

if (process.argv.includes("--prune")) {
  const keep = new Set(
    all.flatMap((r) => [
      `${r.category}/${r.id}.webp`,
      ...(r.model ? [r.model.path.replace("/home-library/", "")] : []),
    ]),
  );
  for (const dir of [...HOME_CATEGORIES.map((c) => c.slug), "models"])
    if (existsSync(join(mediaHome, dir)))
      for (const f of readdirSync(join(mediaHome, dir)))
        if (!keep.has(`${dir}/${f}`)) rmSync(join(mediaHome, dir, f));
}
const size = (
  dir: string,
  test: (f: string) => boolean,
  count = (path: string) => statSync(path).size,
) =>
  readdirSync(dir, { recursive: true })
    .map(String)
    .filter(test)
    .reduce((n, f) => n + count(join(dir, f)), 0);
const summary: HomeSummary = {
  updatedAt: new Date().toISOString(),
  counts,
  bytes: {
    previews: size(mediaHome, (f) => f.endsWith(".webp")),
    models: size(mediaHome, (f) => f.endsWith(".glb")),
    data: size(publicHome, (f) => /\.(json|txt)$/.test(f)),
  },
  files: size(
    mediaHome,
    (f) => /\.(webp|glb)$/.test(f),
    () => 1,
  ),
  shared: all.filter((r) => r.preview).length,
  licenses,
  sources,
};
save(join(publicHome, "summary.json"), JSON.stringify(summary));
save(join(registry, "summary.json"), JSON.stringify(summary));
save(join(registry, "featured.json"), JSON.stringify(featured));
save(join(registry, "collections.json"), JSON.stringify(collections));
const total = listPublicFiles();
console.log(
  counts,
  "files",
  summary.files,
  "all public files",
  total.files,
  "MB",
  Math.round((summary.bytes.previews + summary.bytes.models) / 1e6),
);
if (total.files > 19_000)
  console.warn(
    "Close to the 20,000 static file limit. Move more files to R2 before importing more.",
  );
