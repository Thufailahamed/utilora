// Illustration repositories that are not on Iconify. Files come from pinned
// git checkouts and are cleaned with SVGO before the shared allowlist check.
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type {
  DesignLicense,
  Vector,
} from "../../packages/tool-registry/design/index.ts";
import { cache, readJson, save, slug, tally } from "./lib.ts";
import type { RawSet } from "./vectors.ts";

const git = join(cache, "git");
type Svgo = {
  optimize: (text: string, config: object) => { data: string };
};

function checkout(repo: string, name: string, paths: string[]) {
  const dir = join(git, name);
  const run = (...args: string[]) =>
    execFileSync("git", args, { encoding: "utf8", stdio: "pipe" }).trim();
  if (!existsSync(dir)) {
    run(
      "clone",
      "--depth=1",
      "--filter=blob:none",
      "--no-checkout",
      `https://github.com/${repo}`,
      dir,
    );
    run("-C", dir, "sparse-checkout", "set", "--no-cone", ...paths);
    run("-C", dir, "checkout");
  }
  return { dir, commit: run("-C", dir, "rev-parse", "HEAD") };
}

export async function svgCleaner() {
  const entry = join(cache, "tools/svgo/node_modules/svgo/lib/svgo-node.js");
  if (!existsSync(entry))
    throw Error(
      "Install the cleaner first: npm i --prefix node_modules/.cache/design/tools/svgo --ignore-scripts svgo@4",
    );
  const { optimize } = (await import(entry)) as Svgo;
  return (text: string): Vector => {
    const { data } = optimize(text, {
      multipass: false,
      floatPrecision: 2,
      plugins: [
        "removeDoctype",
        "removeXMLProcInst",
        "removeComments",
        "removeMetadata",
        "removeTitle",
        "removeDesc",
        "removeEditorsNSData",
        "cleanupAttrs",
        { name: "inlineStyles", params: { onlyMatchedOnce: false } },
        "convertStyleToAttrs",
        "removeStyleElement",
        "cleanupIds",
        "removeUselessDefs",
        "cleanupNumericValues",
        "convertColors",
        "removeUnknownsAndDefaults",
        "convertPathData",
        "removeEmptyContainers",
        "removeUnusedNS",
        "removeXMLNS",
      ],
    });
    const root = data.match(/^\s*<svg([^>]*)>([\s\S]*)<\/svg>\s*$/);
    if (!root) throw Error("no root element");
    const attribute = (name: string) =>
      root[1]!.match(new RegExp(`(?:^|\\s)${name}="([^"]*)"`))?.[1];
    const box = attribute("viewBox")
      ?.trim()
      .split(/[\s,]+/)
      .map(Number) ?? [
      0,
      0,
      parseFloat(attribute("width") ?? ""),
      parseFloat(attribute("height") ?? ""),
    ];
    if (box.length !== 4 || !box.every(Number.isFinite) || box[2]! <= 0)
      throw Error("no dimensions");
    const inherited = ["fill", "stroke", "stroke-width", "fill-rule"]
      .map((n) => [n, attribute(n)])
      .filter(([, v]) => v)
      .map(([n, v]) => ` ${n}="${v}"`)
      .join("");
    const n = (v: number) => Math.round(v * 100) / 100;
    return {
      b: inherited ? `<g${inherited}>${root[2]}</g>` : root[2]!,
      w: n(box[2]!),
      h: n(box[3]!),
      ...(box[0] && { x: n(box[0]) }),
      ...(box[1] && { y: n(box[1]) }),
    };
  };
}

const svgFiles = (dir: string) =>
  readdirSync(dir, { recursive: true })
    .map(String)
    .filter((f) => f.endsWith(".svg"))
    .sort();

export async function extraSets(): Promise<RawSet[]> {
  const clean = await svgCleaner();
  const build = (
    base: Omit<RawSet, "items" | "category" | "mono" | "version" | "rejected">,
    repo: { dir: string; commit: string },
    folder: string,
    describe: (file: string) => {
      name: string;
      by?: string;
      l?: string;
      u?: string;
    } | null = (f) => ({
      name: f
        .split("/")
        .pop()!
        .replace(/\.svg$/, ""),
    }),
  ): RawSet => {
    const state = join(cache, "clean", `${base.id}-${repo.commit}-1.json`);
    if (existsSync(state)) return readJson<RawSet>(state);
    const { rejected, reject } = tally();
    const items = new Map<string, Vector>();
    for (const file of svgFiles(join(repo.dir, folder))) {
      const meta = describe(file);
      if (!meta) {
        reject("No author or licence record");
        continue;
      }
      const text = readFileSync(join(repo.dir, folder, file), "utf8");
      if (text.length > 600_000) {
        reject("Over 600 kB");
        continue;
      }
      try {
        const vector = clean(text);
        let name = slug(meta.name);
        for (let n = 2; items.has(name); n++) name = `${slug(meta.name)}-${n}`;
        items.set(name, {
          ...vector,
          ...(meta.by && { by: meta.by }),
          ...(meta.l && { l: meta.l as DesignLicense }),
          ...(meta.u && { u: meta.u }),
        });
      } catch {
        reject("Could not be parsed");
      }
    }
    const set: RawSet = {
      ...base,
      category: "illustrations",
      mono: false,
      version: repo.commit,
      items: [...items],
      rejected,
    };
    save(state, JSON.stringify(set));
    return set;
  };
  const by4 = "https://creativecommons.org/licenses/by/4.0/";
  const cc0 = "https://creativecommons.org/publicdomain/zero/1.0/";

  const souk = checkout("Novissium/iconsouk-illustrated", "iconsouk", [
    "/svg/",
  ]);
  const bio = checkout("duerrsimon/bioicons", "bioicons", ["/static/icons/"]);
  const gophers = checkout("MariaLetta/free-gophers-pack", "gophers", [
    "*.svg",
  ]);
  const people = checkout("Calinou/humaaans", "humaaans", ["*.svg"]);
  const authors = readJson<Record<string, string>>(
    join(bio.dir, "static/icons/authors.json"),
  );
  const folderLicense: Record<string, string> = {
    "cc-0": "CC0-1.0",
    "cc-by-3.0": "CC-BY-3.0",
    "cc-by-4.0": "CC-BY-4.0",
    "cc-by-sa-3.0": "CC-BY-SA-3.0",
    "cc-by-sa-4.0": "CC-BY-SA-4.0",
    mit: "MIT",
    bsd: "BSD-3-Clause",
  };
  return [
    build(
      {
        id: "iconsouk-illustrated",
        style: "Spot illustrations",
        name: "Illustrated by Novissium",
        author: "Novissium",
        authorUrl: "https://novissium.com",
        sourceUrl: "https://github.com/Novissium/iconsouk-illustrated",
        license: "CC-BY-4.0",
        licenseUrl: by4,
        method: "GitHub repository",
        evidence: "LICENSE and README state CC BY 4.0 for the artwork",
      },
      souk,
      "svg",
    ),
    build(
      {
        id: "bioicons",
        style: "Science",
        name: "Bioicons",
        author: "Bioicons contributors",
        authorUrl: "https://bioicons.com",
        sourceUrl: "https://github.com/duerrsimon/bioicons",
        license: "CC-BY-4.0",
        licenseUrl: by4,
        method: "GitHub repository",
        evidence: "Licence folder and author folder of each file",
      },
      bio,
      "static/icons",
      (file) => {
        // <licence>/<category>/<author>/<name>.svg
        const [license, , author, name] = file.split("/");
        if (!name || !folderLicense[license!]) return null;
        const by = author!.replace(/_/g, " ").trim();
        return {
          name: name.replace(/\.svg$/, ""),
          by,
          l: folderLicense[license!],
          u: authors[by] ?? authors[author!],
        };
      },
    ),
    build(
      {
        id: "free-gophers-pack",
        style: "Characters",
        name: "Free Gophers Pack",
        author: "Maria Letta",
        authorUrl: "https://github.com/MariaLetta",
        sourceUrl: "https://github.com/MariaLetta/free-gophers-pack",
        license: "CC0-1.0",
        licenseUrl: cc0,
        method: "GitHub repository",
        evidence: "LICENSE is CC0 1.0 and the repository holds only artwork",
      },
      gophers,
      ".",
      (f) => ({
        name: `gopher-${f
          .split("/")
          .pop()!
          .replace(/\.svg$/, "")}`,
      }),
    ),
    build(
      {
        id: "humaaans",
        style: "Characters",
        name: "Humaaans",
        author: "Pablo Stanley",
        authorUrl: "https://www.humaaans.com",
        sourceUrl: "https://github.com/Calinou/humaaans",
        license: "CC-BY-4.0",
        licenseUrl: by4,
        method: "GitHub repository",
        evidence: "LICENSE.md is CC BY 4.0; mirror of the author's release",
      },
      people,
      ".",
      (f) => ({
        name: f
          .replace(/^Flat Assets\//, "")
          .replace(/^Single Pieces\//, "")
          .replace(/\.svg$/, ""),
      }),
    ),
  ];
}
