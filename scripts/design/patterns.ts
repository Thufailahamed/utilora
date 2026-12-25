// Vector patterns. Source files are read as text; none of them is executed.
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type {
  DesignSource,
  PatternResource,
} from "../../packages/tool-registry/design/index.ts";
import { svgProblem } from "../../packages/tool-registry/design/svg.ts";
import {
  cache,
  download,
  json,
  record,
  review,
  save,
  saveList,
  sha,
  slug,
  tally,
} from "./lib.ts";

type Draft = Omit<PatternResource, "id" | "source" | "seamless">;
const seen = new Set<string>();
const sources: DesignSource[] = [];
function publish(
  source: Omit<
    DesignSource,
    | "category"
    | "found"
    | "published"
    | "duplicates"
    | "rejected"
    | "importedAt"
  >,
  drafts: Draft[],
) {
  const { rejected, reject } = tally();
  let duplicates = 0;
  const items: PatternResource[] = [];
  for (const draft of drafts) {
    const id = `${slug(draft.name)}-${source.id}`;
    const problem = svgProblem(draft.body);
    const key = sha(draft.body.replace(/\s+/g, " "));
    if (review.rejected[`patterns/${id}`]) reject("Manual review");
    else if (problem) reject(`Unsafe or unsupported SVG: ${problem}`);
    else if (seen.has(key)) duplicates++;
    else {
      seen.add(key);
      items.push({ ...draft, id, source: source.id, seamless: true });
    }
  }
  saveList("patterns", source.id, items);
  sources.push({
    ...source,
    category: "patterns",
    found: drafts.length,
    published: items.length,
    duplicates,
    rejected,
    importedAt: new Date().toISOString(),
  });
  console.log(source.id, items.length, duplicates, rejected);
}

const git = join(cache, "git");
const commit = (name: string) =>
  execFileSync("git", ["-C", join(git, name), "rev-parse", "HEAD"], {
    encoding: "utf8",
  }).trim();

{
  type Item = {
    title: string;
    slug: string;
    mode: string;
    width: number;
    height: number;
    tags: string[];
    path: string;
  };
  const text = readFileSync(
    join(git, "pattern-monster/src/routes/_index.js"),
    "utf8",
  );
  const start = text.indexOf("[");
  const items = JSON.parse(
    text.slice(start, text.lastIndexOf("]") + 1),
  ) as Item[];
  const colors = ["#2b2b31", "#ecc94b", "#f56565", "#9f7aea", "#4299e1"];
  publish(
    {
      id: "pattern-monster",
      name: "Pattern Monster",
      url: "https://github.com/catchspider2002/svelte-svg-patterns",
      method: "GitHub repository",
      license: "MIT",
      evidence: "LICENSE.md, copyright pattern.monster",
      version: commit("pattern-monster"),
    },
    items.map((p) => {
      const parts = p.path.split("~");
      return {
        name: p.title.replace(" - ", " "),
        author: "pattern.monster",
        sourceUrl: `https://pattern.monster/${p.slug}/`,
        license: "MIT",
        tags: p.tags,
        kind: p.tags[0] ?? "geometric",
        width: p.width,
        height: p.height,
        colors: colors.slice(0, parts.length + 1),
        body: parts
          .map((part, i) => {
            const paint = p.mode.startsWith("stroke")
              ? `fill="none" stroke="$${i + 1}" stroke-width="1"${p.mode === "stroke-join" ? ' stroke-linecap="square"' : ""}`
              : `fill="$${i + 1}"`;
            return `<g ${paint}>${part}</g>`;
          })
          .join(""),
      };
    }),
  );
}
{
  const { version, dist } = await json<{
    version: string;
    dist: { tarball: string };
  }>("https://registry.npmjs.org/hero-patterns/latest");
  const dir = join(cache, "npm", `hero-patterns-${version}`);
  if (!existsSync(dir)) {
    save(`${dir}.tgz`, await download(dist.tarball));
    mkdirSync(dir, { recursive: true });
    execFileSync("tar", ["-xzf", `${dir}.tgz`, "-C", dir]);
  }
  const text = readFileSync(
    join(dir, "package/dist/hero-patterns.es.js"),
    "utf8",
  );
  const names = new Map(
    text
      .slice(text.lastIndexOf("export"))
      .matchAll(/([\w$]+) as (\w+)/g)
      .map((m) => [m[1]!, m[2]!] as const),
  );
  const drafts: Draft[] = [];
  for (const m of text.matchAll(
    /([\w$]+)=\([^)]*\)=>"url\('data:image\/svg\+xml,([^"]*)"\.concat\([^,]*,"([^"]*)"\)\.concat\(\w+,"([^"]*)'\)"\)/g,
  )) {
    const name = names.get(m[1]!);
    if (!name) continue;
    const svg = decodeURIComponent(`${m[2]}000${m[3]}1${m[4]}`);
    const root = svg.match(/^<svg([^>]*)>([\s\S]*)<\/svg>$/);
    const box = root?.[1]!.match(/viewBox="0 0 ([\d.]+) ([\d.]+)"/);
    const size = [
      Number(box?.[1] ?? root?.[1]!.match(/width="([\d.]+)/)?.[1]),
      Number(box?.[2] ?? root?.[1]!.match(/height="([\d.]+)/)?.[1]),
    ];
    if (!root || !size.every(Boolean)) continue;
    drafts.push({
      name: name
        .replace(/([a-z])([A-Z])/g, "$1 $2")
        .toLowerCase()
        .replace(/^./, (c) => c.toUpperCase()),
      author: "Steve Schoger",
      sourceUrl: "https://heropatterns.com/",
      license: "CC-BY-4.0",
      tags: ["hero patterns", "background"],
      kind: "background",
      width: size[0]!,
      height: size[1]!,
      colors: ["#f7f7f7", "#9c92ac"],
      body: `<g fill="$1">${root[2]!.replace(/ fill="#000"| fill-opacity="1"/g, "")}</g>`,
    });
  }
  publish(
    {
      id: "hero-patterns",
      name: "Hero Patterns",
      url: "https://heropatterns.com/",
      method: "npm package hero-patterns, artwork by Steve Schoger",
      license: "CC-BY-4.0",
      evidence: "heropatterns.com states CC BY 4.0",
      version,
    },
    drafts,
  );
}
{
  const dir = join(git, "patternfills/src/patterns");
  const files = execFileSync("find", [dir, "-name", "*.svg"], {
    encoding: "utf8",
  })
    .trim()
    .split("\n")
    .sort();
  publish(
    {
      id: "pattern-fills",
      name: "Pattern Fills",
      url: "https://github.com/iros/patternfills",
      method: "GitHub repository",
      license: "MIT",
      evidence: "LICENSE, copyright 2014 Irene Ros",
      version: commit("patternfills"),
    },
    files.map((file) => {
      const text = readFileSync(file, "utf8")
        .replaceAll("<%= background %>", "$0")
        .replaceAll("<%= foreground %>", "$1");
      const root = text.match(/<svg([^>]*)>([\s\S]*)<\/svg>/)!;
      const side = (n: string) =>
        Number(root[1]!.match(new RegExp(`${n}=['"]([\\d.]+)`))![1]);
      const name = file.split("/").pop()!.replace(".svg", "");
      return {
        name: name.replaceAll("-", " ").replace(/^./, (c) => c.toUpperCase()),
        author: "Irene Ros",
        sourceUrl: "https://github.com/iros/patternfills",
        license: "MIT",
        tags: ["chart fill", ...name.split("-").filter((w) => !/\d/.test(w))],
        kind: "chart fill",
        width: side("width"),
        height: side("height"),
        colors: ["#ffffff", "#343434"],
        body: root[2]!.trim(),
      };
    }),
  );
}
record(sources);
