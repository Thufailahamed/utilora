// Turns imported records into the files the site serves. Safe to run again.
// Run: node --experimental-strip-types scripts/design/finish.ts [--prune]
// Use --prune only when no importer is running.
import { existsSync, readdirSync, rmSync, statSync } from "node:fs";
import { join } from "node:path";
import {
  baseName,
  DESIGN_CATEGORIES,
  DESIGN_LICENSES,
  isDesignLicense,
  LISTED,
  SHARDS,
  shardOf,
  type DesignCategory,
  type DesignSource,
  type DesignSummary,
  type ListedBrief,
  type ListedResource,
  type VectorIndex,
  type VectorPack,
  type VectorSet,
} from "../../packages/tool-registry/design/index.ts";
import {
  omit,
  download,
  listPath,
  publicDir,
  readJson,
  review,
  root,
  save,
} from "./lib.ts";

const registry = join(root, "packages/tool-registry/design");
const counts = {} as DesignSummary["counts"];
const bytes = {} as DesignSummary["bytes"];
const size = (path: string): number =>
  !existsSync(path)
    ? 0
    : statSync(path).isFile()
      ? statSync(path).size
      : readdirSync(path).reduce((n, f) => n + size(join(path, f)), 0);

const sets = readJson<VectorSet[]>(join(publicDir, "sets.json"));
const uniqueVectors = { icons: 0, illustrations: 0 };
for (const category of ["icons", "illustrations"] as const) {
  const index = readJson<VectorIndex>(
    join(publicDir, `${category}-index.json`),
  );
  const names = new Set<string>();
  counts[category] = 0;
  for (const [set, list] of Object.entries(index))
    for (const name of list.split("\n")) {
      counts[category]++;
      names.add(`${set}/${baseName(name)}`);
    }
  uniqueVectors[category] = names.size;
  bytes[category] = sets
    .filter((s) => s.category === category)
    .reduce((n, s) => n + size(join(publicDir, "packs", s.id)), 0);
}

let fontStyles = 0;
const featured: Record<string, ListedBrief[]> = {};
for (const category of LISTED) {
  const all = readJson<ListedResource[]>(listPath(category), []).filter((r) => {
    if (!isDesignLicense(r.license)) throw Error(`Licence: ${r.id}`);
    if (!r.author || !r.sourceUrl) throw Error(`Evidence: ${r.id}`);
    return !review.rejected[`${category}/${r.id}`];
  });
  // Mix sources and kinds so the first screen shows the range.
  const groups = new Map<string, ListedResource[]>();
  for (const r of all) {
    const key =
      category === "fonts" || category === "mockups"
        ? r.kind
        : category === "patterns"
          ? r.source
          : `${r.source}/${r.kind}`;
    groups.set(key, [...(groups.get(key) ?? []), r]);
  }
  const mixed: ListedResource[] = [];
  const lists = [...groups.values()];
  for (let i = 0; mixed.length < all.length; i++)
    for (const list of lists) if (list[i]) mixed.push(list[i]!);
  const brief = mixed.map((r) => {
    const rest = omit(
      r,
      "description",
      "files",
      "originals",
      "copyright",
      "sourceUrl",
      "preview",
      "file",
      "bytes",
    );
    return { ...rest, tags: r.tags.slice(0, 8) } as unknown as ListedBrief;
  });
  save(join(publicDir, `${category}.json`), JSON.stringify(brief));
  featured[category] = brief.slice(0, 48);
  const shards: Record<string, ListedResource>[] = Array.from(
    { length: SHARDS },
    () => ({}),
  );
  for (const r of all) shards[shardOf(r.id)]![r.id] = r;
  rmSync(join(publicDir, "items", category), { recursive: true, force: true });
  shards.forEach((s, i) =>
    save(join(publicDir, "items", category, `${i}.json`), JSON.stringify(s)),
  );
  // A preview without a hosted record belongs to a withdrawn item, or to an import
  // that is still running, so removal has to be asked for.
  const known = new Set(
    all.filter((r) => !("link" in r && r.link)).map((r) => r.id),
  );
  if (process.argv.includes("--prune") && existsSync(join(publicDir, category)))
    for (const file of readdirSync(join(publicDir, category)))
      if (
        !known.has(file.replace(/(-700|-mask)?\.\w+$/, "")) &&
        !known.has(file.replace(/\.\w+$/, ""))
      )
        rmSync(join(publicDir, category, file));
  counts[category] = all.length;
  bytes[category] =
    size(join(publicDir, category)) +
    size(join(publicDir, `${category}.json`)) +
    size(join(publicDir, "items", category));
  if (category === "fonts")
    fontStyles = all.reduce((n, r) => n + ("styles" in r ? r.styles : 0), 0);
}

// A few drawings per set for server-rendered cards.
const samples: Record<string, VectorPack> = {};
for (const set of sets) {
  const names = readJson<VectorIndex>(
    join(publicDir, `${set.category}-index.json`),
  )[set.id]!.split("\n");
  const picked: VectorPack = {};
  let weight = 0;
  for (const name of set.samples) {
    const file = join(
      publicDir,
      "packs",
      set.id,
      `${Math.floor(names.indexOf(name) / set.pack)}.json`,
    );
    const v = readJson<VectorPack>(file)[name]!;
    if (weight + v.b.length > 24_000) continue;
    weight += v.b.length;
    picked[name] = v;
    if (Object.keys(picked).length === 8) break;
  }
  samples[set.id] = picked;
}

// Licence texts travel with the files, as MIT, BSD, Apache and OFL require.
const texts = [
  "MIT",
  "ISC",
  "Apache-2.0",
  "BSD-3-Clause",
  "OFL-1.1",
  "CC0-1.0",
  "CC-BY-4.0",
  "CC-BY-3.0",
];
for (const id of texts)
  save(
    join(publicDir, "licenses", `${id}.txt`),
    await download(
      `https://raw.githubusercontent.com/spdx/license-list-data/v3.27.0/text/${id}.txt`,
    ),
  );
const sources = readJson<DesignSource[]>(
  join(root, "scripts/design/sources.json"),
);
save(
  join(publicDir, "licenses", "NOTICE.txt"),
  "Third-party design resources served by Utilora\n\n" +
    sources
      .filter((s) => s.published)
      .map(
        (s) =>
          `${s.name}\n  Category: ${s.category}\n  Source: ${s.url}\n  Licence: ${s.license}\n  Version: ${s.version}\n  Evidence: ${s.evidence}\n`,
      )
      .join("\n") +
    "\nFont copyright notices:\n\n" +
    readJson<ListedResource[]>(listPath("fonts"), [])
      .map((f) =>
        "copyright" in f
          ? `${f.name}: ${f.copyright} (${DESIGN_LICENSES[f.license].label})`
          : "",
      )
      .join("\n") +
    "\n",
);

const files = readdirSync(publicDir, { recursive: true }).filter((f) =>
  statSync(join(publicDir, String(f))).isFile(),
).length;
const summary: DesignSummary = {
  updatedAt: new Date().toISOString(),
  counts,
  uniqueVectors,
  fontStyles,
  bytes,
  files,
  sources,
};
save(join(publicDir, "summary.json"), JSON.stringify(summary));
for (const [name, value] of Object.entries({
  summary,
  sets,
  samples,
  featured,
}))
  save(join(registry, `${name}.json`), JSON.stringify(value));
console.log(
  Object.fromEntries(
    DESIGN_CATEGORIES.map((c) => [c.slug, counts[c.slug as DesignCategory]]),
  ),
  "unique",
  uniqueVectors,
  "styles",
  fontStyles,
  "files",
  files,
  "MB",
  Math.round(Object.values(bytes).reduce((a, b) => a + b, 0) / 1e6),
);
