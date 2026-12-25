// Gradient acquisition pipeline. Run: node --experimental-strip-types scripts/gradients/import.ts
// Downloaded repositories are read as data only: JSON, CSS text and literal
// values from a TypeScript AST. Nothing from a source is imported or executed.
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import {
  cssSvg,
  gridDistance,
  isSafeCss,
  type Gradient,
  type Layer,
} from "../../packages/tool-registry/gradients/index.ts";
import { analyse, classify, SIZE } from "./analyse.ts";
import { isStepped, rampCss, readRamp } from "./ramps.ts";

// Licence policy and publication lifecycle are shared with template acquisition.
import {
  assertTransition,
  LIFECYCLE_ORDER,
} from "../../packages/template-acquisition/lifecycle.ts";
import { LICENSE_RULES } from "../../packages/template-acquisition/licenses.ts";

const root = new URL("../..", import.meta.url).pathname;
const require = createRequire(join(root, "packages/image-engine/package.json"));
const rootRequire = createRequire(join(root, "package.json"));
const ts = rootRequire("typescript") as typeof import("typescript");
const cache = join(root, "node_modules/.cache/gradients");
const publicDir = join(root, "apps/web/public/gradients");
const dataDir = join(root, "packages/tool-registry/gradients");
const config = JSON.parse(
  readFileSync(join(root, "scripts/gradients/sources.json"), "utf8"),
);
const review = JSON.parse(
  readFileSync(join(root, "scripts/gradients/review.json"), "utf8"),
) as { rejected: Record<string, string> };

type Candidate = {
  source: string;
  name: string;
  path: string;
  css?: NonNullable<Gradient["css"]>;
  raster?: string;
  tags?: string[];
};
type Rejection = { source: string; name: string; reason: string };
const rejected: Rejection[] = [];

/* ── Acquisition ───────────────────────────────────────────────────────── */

function retry(run: () => void, attempts = 3) {
  for (let i = 1; ; i++) {
    try {
      return run();
    } catch (error) {
      if (i >= attempts) throw error;
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, i * 2000);
    }
  }
}

function git(args: string[], cwd?: string) {
  return execFileSync("git", args, { cwd, encoding: "utf8" }).trim();
}

type Source = {
  id: string;
  name: string;
  creator: string;
  repo: string;
  commit: string;
  license: string;
  /** Defaults to GitHub. */
  host?: "https://gitlab.com";
  /** Folder of one collection inside a shared repository. */
  folder?: string;
};

function fetchRepo(source: Source) {
  // Collections from one repository share a checkout.
  const dir = join(cache, source.folder ? "cpt-city" : source.id);
  if (!existsSync(join(dir, ".git"))) {
    rmSync(dir, { recursive: true, force: true });
    retry(() => {
      git([
        "clone",
        "-q",
        "--depth",
        "1",
        "--no-recurse-submodules",
        `${source.host ?? "https://github.com"}/${source.repo}`,
        dir,
      ]);
    });
  }
  if (source.commit && git(["rev-parse", "HEAD"], dir) !== source.commit) {
    retry(() => {
      git(["fetch", "-q", "--depth", "1", "origin", source.commit], dir);
    });
    git(["checkout", "-q", source.commit], dir);
  }
  return dir;
}

/** Refuse symlinks and oversized files from a downloaded tree. */
function read(dir: string, path: string, max = 8_000_000): Buffer {
  const full = join(dir, path);
  const info = statSync(full, { throwIfNoEntry: true })!;
  if (execFileSync("find", [full, "-type", "l"]).length)
    throw Error(`Symlink refused: ${path}`);
  if (info.size > max) throw Error(`File too large: ${path}`);
  return readFileSync(full);
}
const text = (dir: string, path: string) => read(dir, path).toString("utf8");

/* ── Static literal extraction ─────────────────────────────────────────── */

function literal(node: import("typescript").Node): unknown {
  if (ts.isStringLiteralLike(node)) return node.text;
  if (ts.isNumericLiteral(node)) return Number(node.text);
  if (node.kind === ts.SyntaxKind.TrueKeyword) return true;
  if (node.kind === ts.SyntaxKind.FalseKeyword) return false;
  if (ts.isArrayLiteralExpression(node)) return node.elements.map(literal);
  if (ts.isObjectLiteralExpression(node)) {
    const out: Record<string, unknown> = Object.create(null);
    for (const p of node.properties) {
      if (!ts.isPropertyAssignment(p)) continue;
      const key =
        ts.isIdentifier(p.name) || ts.isStringLiteralLike(p.name)
          ? p.name.text
          : ts.isNumericLiteral(p.name)
            ? p.name.text
            : null;
      if (key && key !== "__proto__") out[key] = literal(p.initializer);
    }
    return out;
  }
  return undefined;
}

/** Value of a named top-level `const`, or the first default-like object. */
function constant(code: string, name: string): unknown {
  const file = ts.createSourceFile("x.ts", code, ts.ScriptTarget.Latest, true);
  let found: unknown;
  const visit = (node: import("typescript").Node) => {
    if (
      found === undefined &&
      ts.isVariableDeclaration(node) &&
      node.name.getText(file) === name &&
      node.initializer
    )
      found = literal(node.initializer);
    else ts.forEachChild(node, visit);
  };
  visit(file);
  return found;
}

/* ── Source adapters ───────────────────────────────────────────────────── */

const linear = (direction: string, stops: string[]) =>
  `linear-gradient(${direction}, ${stops.join(", ")})`;
const single = (
  image: string,
  extra: Partial<Layer> = {},
  base = "#ffffff",
) => ({
  base,
  layers: [{ image: image.replace(/\s+/g, " ").trim(), ...extra }],
});

type AuraItem = {
  id: string;
  name: string;
  category: string;
  base: string;
  dark: boolean;
  grain?: boolean;
  layers: {
    background: string;
    blendMode: string;
    blur: number;
    opacity?: number;
    backgroundSize?: string;
  }[];
};

let tailwind: Record<string, Record<string, string> | string> | undefined;
function tailwindColors() {
  if (tailwind) return tailwind;
  const dir = join(cache, "tailwindcss-3");
  if (!existsSync(join(dir, "package/lib/public/colors.js"))) {
    mkdirSync(dir, { recursive: true });
    retry(() => {
      execFileSync("npm", ["pack", "tailwindcss@3.4.17", "--silent"], {
        cwd: dir,
      });
    });
    execFileSync("tar", ["-xzf", "tailwindcss-3.4.17.tgz"], { cwd: dir });
  }
  tailwind = constant(
    text(dir, "package/lib/public/colors.js"),
    "_default",
  ) as typeof tailwind;
  if (!tailwind?.slate) throw Error("Tailwind palette not found");
  return tailwind;
}

function tailwindClass(token: string): string {
  const value = token.replace(/^(from|via|to)-/, "");
  const arbitrary = value.match(/^\[(#[0-9a-fA-F]{3,8})\]$/);
  if (arbitrary) return arbitrary[1]!;
  if (value === "black") return "#000000";
  if (value === "white") return "#ffffff";
  if (value === "transparent") return "transparent";
  const [family, shade] = value.split("-");
  const color = (tailwindColors()[family!] as Record<string, string>)?.[shade!];
  if (!color) throw Error(`Unknown Tailwind colour ${token}`);
  return color;
}

/** Splits a CSS list at commas outside brackets. */
function splitLayers(value: string): string[] {
  const parts = [""];
  let depth = 0;
  for (const char of value.replace(/\s+/g, " ")) {
    if (char === "(") depth++;
    if (char === ")") depth--;
    if (char === "," && !depth) parts.push("");
    else parts[parts.length - 1] += char;
  }
  return parts.map((part) => part.trim()).filter(Boolean);
}

/** Colour ramps, one per file, converted to CSS without changing colours. */
function ramps(
  source: Source,
  dir: string,
  paths: string[],
  title: (path: string) => string,
): Candidate[] {
  return paths.flatMap((path) => {
    const name = title(path);
    try {
      read(dir, path);
      if (/\bflag\b/i.test(name)) throw Error("Flag, not a background");
      const ramp = readRamp(join(dir, path));
      if (isStepped(ramp)) throw Error("Stepped colour scale, not a gradient");
      return [{ source: source.id, name, path, css: single(rampCss(ramp)) }];
    } catch (error) {
      rejected.push({
        source: source.id,
        name,
        reason: (error as Error).message,
      });
      return [];
    }
  });
}

/** File names carry the only titles, such as "gradient-metal-gold.svg". */
function rampTitle(source: Source, path: string) {
  const file = path
    .split("/")
    .pop()!
    .replace(/\.\w+$/, "")
    .replace(/^(gradient|bhw\d|\d{3})[-_](?=.*[a-z]{3})/i, "")
    .replace(/^tpgl/, "")
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/[-_.]+/g, " ")
    .trim();
  const title = file.replace(/(^|\s)[a-z]/g, (c) => c.toUpperCase());
  // Codes alone say nothing, so they carry the collection's name.
  return /[a-z]{3}/i.test(title.replace(/^bhw/i, ""))
    ? title
    : `${source.name} ${title.replace(/^bhw/i, "")}`.replace(/\s+/g, " ");
}

function cptCity(source: Source, dir: string) {
  const files = readdirSync(join(dir, source.folder!), {
    recursive: true,
    encoding: "utf8",
  })
    .filter((f) => /\.(cpt|svg|PspGradient|lut)$/.test(f))
    .sort();
  return ramps(
    source,
    dir,
    files.map((f) => `${source.folder}/${f}`),
    (path) => rampTitle(source, path),
  );
}

const adapters: Record<string, (dir: string) => Candidate[]> = {
  cmasher(dir) {
    const base = "src/cmasher/colormaps";
    return ramps(
      config.approved.find((s: Source) => s.id === "cmasher"),
      dir,
      readdirSync(join(dir, base))
        .map((name) => `${base}/${name}/${name}_hex.txt`)
        .filter((path) => existsSync(join(dir, path))),
      (path) =>
        path
          .split("/")
          .at(-2)!
          .replace(/^./, (c) => c.toUpperCase()),
    );
  },
  "collectable-colors"(dir) {
    const path = "src/data/backgrounds.js";
    const items = constant(text(dir, path), "backgrounds") as {
      title: string;
      theme: string;
      background: string;
    }[];
    return items.flatMap((g) => {
      const layers = splitLayers(g.background ?? "");
      const base = /gradient\(/.test(layers.at(-1) ?? "")
        ? "#ffffff"
        : (layers.pop() ?? "");
      if (
        !layers.length ||
        layers.some((l) => !/^[a-z-]+gradient\(.*\)$/.test(l))
      ) {
        rejected.push({
          source: "collectable-colors",
          name: g.title,
          reason: "Tiling pattern or unread layer",
        });
        return [];
      }
      return [
        {
          source: "collectable-colors",
          name: `${g.title} ${g.theme}`,
          path,
          css: { base, layers: layers.map((image) => ({ image })) },
        },
      ];
    });
  },
  "tailwind-gradient-presets"(dir) {
    const path = "index.js";
    const items = constant(text(dir, path), "gradients") as Record<
      string,
      { backgroundImage?: string; backgroundColor?: string }
    >;
    return Object.entries(items).flatMap(([key, g]) =>
      g.backgroundImage
        ? [
            {
              source: "tailwind-gradient-presets",
              name: key
                .replace(/^\.bg-(gradient-)?/, "")
                .replace(/-/g, " ")
                .replace(/(^|\s)[a-z]/g, (c) => c.toUpperCase()),
              path,
              css: single(g.backgroundImage, {}, g.backgroundColor),
            },
          ]
        : [],
    );
  },
  aura(dir) {
    const path = "lib/gradients.ts";
    const items = constant(text(dir, path), "GRADIENTS") as AuraItem[];
    const map: Record<string, string> = {
      aura: "aurora",
      mesh: "mesh",
      nebula: "cosmic",
      prism: "geometric",
      lattice: "geometric",
      grain: "grainy",
      glass: "glass",
      flux: "fluid",
    };
    return items.map((g) => ({
      source: "aura",
      name: g.name,
      path,
      tags: [map[g.category]!],
      css: {
        // Same compositing as the source's gallery cards: a theme base per
        // gradient, with light-theme blend modes mapped to multiply.
        base: g.dark ? "#100e0b" : "#faf8f2",
        grain: g.grain || g.category === "grain" || undefined,
        layers: g.layers.map((l) => ({
          image: l.background.replace(/\s+/g, " ").trim(),
          size: l.backgroundSize ?? "cover",
          blend:
            !g.dark &&
            ["hard-light", "soft-light", "screen", "overlay"].includes(
              l.blendMode,
            )
              ? "multiply"
              : l.blendMode,
          blur: Math.min(l.blur, 24) || undefined,
          opacity: l.opacity,
        })),
      },
    }));
  },
  okaybabe(dir) {
    const path = "data/okaybabe-custom.json";
    const data = JSON.parse(text(dir, path));
    return data.gradients.flatMap(
      (g: {
        name: string;
        series: string;
        type: string;
        deg?: number;
        stops?: { color: string; pos: number }[];
      }) => {
        if (!g.stops) {
          rejected.push({
            source: "okaybabe",
            name: g.name,
            reason: `No stop list for ${g.type} definition`,
          });
          return [];
        }
        const stops = g.stops.map((s) => `${s.color} ${s.pos}%`);
        const image =
          g.type === "radial"
            ? `radial-gradient(circle, ${stops.join(", ")})`
            : g.type === "conic"
              ? `conic-gradient(from ${g.deg ?? 0}deg, ${stops.join(", ")})`
              : linear(`${g.deg ?? 135}deg`, stops);
        return [{ source: "okaybabe", name: g.name, path, css: single(image) }];
      },
    );
  },
  "pattern-craft"(dir) {
    const path = "src/data/patterns.ts";
    type P = {
      name: string;
      category: string;
      style: Record<string, string>;
    };
    const items = constant(text(dir, path), "gridPatterns") as P[];
    return items.flatMap((p) => {
      const style = p.style ?? {};
      const skip = (reason: string) => {
        rejected.push({ source: "pattern-craft", name: p.name, reason });
        return [];
      };
      if (p.category === "geometric") return skip("Tiling pattern");
      const extra = Object.keys(style).filter(
        (k) =>
          ![
            "background",
            "backgroundColor",
            "backgroundImage",
            "backgroundSize",
            "backgroundPosition",
            "backgroundRepeat",
          ].includes(k),
      );
      if (extra.length) return skip(`Uses ${extra.join(", ")}`);
      if (/px|url\(/.test(style.backgroundSize ?? ""))
        return skip("Tiling pattern");
      const clean = (v?: string) => v?.replace(/\s+/g, " ").trim();
      const shorthand = clean(style.background);
      const isImage = shorthand?.includes("gradient(");
      const image =
        clean(style.backgroundImage) ?? (isImage ? shorthand : undefined);
      if (!image) return skip("No gradient definition");
      return [
        {
          source: "pattern-craft",
          name: p.name,
          path,
          css: single(
            image,
            {
              size: clean(style.backgroundSize),
              position: clean(style.backgroundPosition),
              repeat: clean(style.backgroundRepeat),
            },
            clean(style.backgroundColor) ??
              (isImage || !shorthand ? "#ffffff" : shorthand),
          ),
        },
      ];
    });
  },
  webgradients(dir) {
    const path = "webgradients.css";
    const out: Candidate[] = [];
    for (const match of text(dir, path).matchAll(
      /\/\*\s*\d+\s+([^*]+?)\s*\*\/\s*\.[\w-]+\s*\{([^}]*)\}/g,
    )) {
      const rules: Record<string, string> = {};
      for (const rule of match[2]!.split(";")) {
        const at = rule.indexOf(":");
        if (at > 0)
          rules[rule.slice(0, at).trim()] = rule
            .slice(at + 1)
            .replace(/\s+/g, " ")
            .trim();
      }
      if (!rules["background-image"]) {
        rejected.push({
          source: "webgradients",
          name: match[1]!,
          reason: "No background-image declaration",
        });
        continue;
      }
      out.push({
        source: "webgradients",
        name: match[1]!,
        path,
        css: single(rules["background-image"], {
          blend: rules["background-blend-mode"]?.replace(/\s/g, ""),
          size: rules["background-size"],
          position: rules["background-position"],
        }),
      });
    }
    return out;
  },
  "open-props"(dir) {
    const path = "src/props.gradients.js";
    const code = text(dir, path).replace(/export default\s*/, "const d = ");
    const items = constant(code, "d") as Record<string, string>;
    return Object.entries(items).flatMap(([key, value]) => {
      const number = key.match(/^--gradient-(\d+)$/)?.[1];
      if (!number || typeof value !== "string") return [];
      const image = value
        .replace(/\s*var\(--gradient-space\)/g, "")
        .replace(/\s+/g, " ")
        .trim();
      return [
        {
          source: "open-props",
          name: `Open Props ${number.padStart(2, "0")}`,
          path,
          css: single(image),
        },
      ];
    });
  },
  hypercolor(dir) {
    const path = "assets/data/gradientsCore.js";
    const items = constant(text(dir, path), "gradientsCore") as {
      name: string;
      direction?: string;
      colors: string;
    }[];
    const sides: Record<string, string> = {
      t: "to top",
      tr: "to top right",
      r: "to right",
      br: "to bottom right",
      b: "to bottom",
      bl: "to bottom left",
      l: "to left",
      tl: "to top left",
    };
    return items.flatMap((g) => {
      try {
        const stops = g.colors.split(/\s+/).map(tailwindClass);
        const direction = g.direction ?? "bg-gradient-to-r";
        const side = direction.match(/^bg-gradient-to-(\w+)$/)?.[1];
        const arbitrary = direction.match(/^bg-\[(.+)\]$/)?.[1];
        const image = side
          ? linear(sides[side]!, stops)
          : arbitrary!
              .replaceAll("_", " ")
              .replace("var(--tw-gradient-stops)", stops.join(", "));
        return [
          { source: "hypercolor", name: g.name, path, css: single(image) },
        ];
      } catch (error) {
        rejected.push({
          source: "hypercolor",
          name: g.name,
          reason: `Unparsed classes: ${(error as Error).message}`,
        });
        return [];
      }
    });
  },
  coolhue(dir) {
    const path = "scripts/coolhue.json";
    return (JSON.parse(text(dir, path)) as string[][]).map((colors, i) => ({
      source: "coolhue",
      name: `CoolHue ${String(i + 1).padStart(2, "0")}`,
      path,
      css: single(linear("135deg", [`${colors[0]} 10%`, `${colors[1]} 100%`])),
    }));
  },
  uigradients(dir) {
    const path = "gradients.json";
    return (
      JSON.parse(text(dir, path)) as { name: string; colors: string[] }[]
    ).map((g) => ({
      source: "uigradients",
      name: g.name,
      path,
      css: single(linear("to right", g.colors)),
    }));
  },
  rayst(dir) {
    return readdirSync(join(dir, "public/gradients"))
      .filter((f) => /^\d+\.gradients\.ray\.st\.png$/.test(f))
      .sort((a, b) => parseInt(a) - parseInt(b))
      .map((f) => ({
        source: "rayst",
        name: `Rayst ${String(parseInt(f)).padStart(2, "0")}`,
        path: `public/gradients/${f}`,
        raster: join(dir, "public/gradients", f),
      }));
  },
};

/* ── Run ───────────────────────────────────────────────────────────────── */

mkdirSync(cache, { recursive: true });
mkdirSync(join(publicDir, "licenses"), { recursive: true });
mkdirSync(join(publicDir, "files"), { recursive: true });
mkdirSync(join(publicDir, "previews"), { recursive: true });

/** What the checked-out licence must say before a source is accepted. */
const TERMS: Record<string, RegExp> = {
  MIT: /Permission is hereby granted, free of charge|informal: MIT/,
  "BSD-3-Clause": /BSD 3-Clause[\s\S]*Redistribution and use/,
  "CC BY 3.0": /informal: Creative Commons Attribution 3\.0\n/,
  "CC BY 4.0": /informal: CC BY 4\.0\n/,
  "CC0 1.0": /informal: CC0\b/,
  "Public domain": /informal: Public domain\n/,
};
function licenseText(source: Source & { licenseFile: string }, dir: string) {
  const license = text(dir, source.licenseFile);
  if (!TERMS[source.license]?.test(license))
    throw Error(`${source.id}: licence text no longer matches`);
  // Public domain is a statement by the author, not a licence with a rule.
  const id = source.license
    .replace(/^CC BY /, "CC-BY-")
    .replace("CC0 ", "CC0-") as keyof typeof LICENSE_RULES;
  const rule = LICENSE_RULES[id];
  if (
    source.license !== "Public domain" &&
    (!rule?.autoApprove || !rule.redistribution || rule.shareAlike)
  )
    throw Error(`${source.id}: ${source.license} needs manual licence review`);
  if (!source.folder) return license;
  const notes = join(source.folder, "Common.notes");
  return [
    `${source.name} by ${source.creator}`,
    `Licence: ${source.license}`,
    "Published in the cpt-city archive with the author's permission.",
    `${source.host}/${source.repo}/-/tree/${source.commit}/${source.folder}`,
    "The colours are unchanged. Utilora converted the files to CSS.",
    "",
    "Licence record in the archive:",
    "",
    license.trim(),
    "",
    existsSync(join(dir, notes)) ? text(dir, notes).trim() : "",
    // The archive links to the MIT text. The licence asks for a full copy.
    /informal: MIT/.test(license) && !/Permission is hereby/.test(license)
      ? `Copyright (c) ${license.match(/- (\d{4})/)?.[1]} ${source.creator}\n\n${mit()}`
      : "",
  ].join("\n");
}
const mit = () => {
  const full = text(join(cache, "uigradients"), "LICENSE.md");
  return full.slice(full.indexOf("Permission is hereby granted"));
};

const sources = [];
const candidates: Candidate[] = [];
for (const source of config.approved) {
  const dir = fetchRepo(source);
  const commit = git(["rev-parse", "HEAD"], dir);
  const license = licenseText(source, dir);
  writeFileSync(join(publicDir, "licenses", `${source.id}.txt`), license);
  const found = source.folder
    ? cptCity(source, dir)
    : adapters[source.id]!(dir);
  candidates.push(...found);
  sources.push({ ...source, commit, discovered: found.length });
  console.log(source.id, found.length);
}

const { chromium } = rootRequire("@playwright/test");
const browser = await chromium.launch({
  executablePath:
    process.env.UTILORA_CHROME_PATH ??
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
});
const page = await browser.newPage();
await page.route("**/*", (route: { abort(): void }) => route.abort());
const napi = require("@napi-rs/canvas");

const slug = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "") || "gradient";

const published: Gradient[] = [];
const duplicates: { id: string; of: string; reason: string }[] = [];
const definitions = new Map<string, Gradient>();
const ids = new Set<string>();

for (const c of candidates) {
  const source = config.approved.find((s: { id: string }) => s.id === c.source);
  const reject = (reason: string) =>
    rejected.push({ source: c.source, name: c.name, reason });
  let id = slug(c.name);
  if (ids.has(id)) id = `${id}-${c.source}`;
  for (let n = 2; ids.has(id); n++) id = `${slug(c.name)}-${c.source}-${n}`;
  if (review.rejected[id]) {
    reject(`Manual review: ${review.rejected[id]}`);
    continue;
  }

  let pixels: Uint8Array | Uint8ClampedArray;
  let type: Gradient["type"];
  let file: Gradient["file"];
  let key: string;
  if (c.css) {
    if (!isSafeCss(c.css)) {
      reject("Failed safe CSS validation");
      continue;
    }
    const unsupported = await page.evaluate(
      (css: { base: string; images: string[] }) =>
        !CSS.supports("background", css.base) ||
        css.images.some((v) => !CSS.supports("background-image", v)),
      { base: c.css.base, images: c.css.layers.map((l) => l.image) },
    );
    if (unsupported) {
      reject("Browser rejects the CSS definition");
      continue;
    }
    key = JSON.stringify(c.css).toLowerCase().replace(/\s/g, "");
    const data = await page.evaluate(
      async (svg: string) => {
        const image = new Image();
        image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
        await image.decode();
        const canvas = document.createElement("canvas");
        canvas.width = canvas.height = 64;
        const context = canvas.getContext("2d")!;
        context.drawImage(image, 0, 0, 64, 64);
        return Array.from(context.getImageData(0, 0, 64, 64).data);
      },
      cssSvg(c.css, 320, 320),
    );
    pixels = Uint8Array.from(data);
    const images = c.css.layers.map((l) => l.image);
    const kinds = new Set(
      images.join(" ").match(/(linear|radial|conic)-gradient/g),
    );
    type =
      images.length > 1 || (images[0]!.match(/gradient\(/g)?.length ?? 0) > 1
        ? "layered"
        : kinds.has("conic-gradient")
          ? "conic"
          : kinds.has("radial-gradient")
            ? "radial"
            : "linear";
  } else {
    const bytes = read(c.raster!, ".", 25_000_000);
    if (bytes.subarray(0, 8).toString("hex") !== "89504e470d0a1a0a") {
      reject("Not a PNG file");
      continue;
    }
    const [w, h] = [bytes.readUInt32BE(16), bytes.readUInt32BE(20)];
    if (Math.min(w, h) < 1024 || w * h > 40_000_000) {
      reject(`Unsupported dimensions ${w}x${h}`);
      continue;
    }
    const image = await napi.loadImage(bytes);
    const small = napi.createCanvas(SIZE, SIZE);
    small.getContext("2d").drawImage(image, 0, 0, SIZE, SIZE);
    pixels = small.getContext("2d").getImageData(0, 0, SIZE, SIZE).data;
    const preview = napi.createCanvas(640, Math.round((640 * h) / w));
    preview
      .getContext("2d")
      .drawImage(image, 0, 0, preview.width, preview.height);
    writeFileSync(
      join(publicDir, "previews", `${id}.webp`),
      preview.toBuffer("image/webp", 82),
    );
    const sha256 = createHash("sha256").update(bytes).digest("hex");
    key = sha256;
    type = "raster";
    file = {
      // Linked at the pinned commit; only the small preview is hosted.
      path: `https://cdn.jsdelivr.net/gh/${source.repo}@${sources.find((s) => s.id === c.source)!.commit}/${c.path}`,
      preview: `/gradients/previews/${id}.webp`,
      width: w,
      height: h,
      bytes: bytes.length,
      sha256,
    };
  }

  const result = analyse(pixels);
  if (result.deviation < 3) {
    reject("Flat or blank render");
    continue;
  }
  const exact = definitions.get(key);
  // Same pixels within about 1% and the same type counts as one design.
  const near =
    exact ??
    published.find(
      (g) => g.type === type && gridDistance(g.grid, result.grid) < 0.012,
    );
  if (near) {
    duplicates.push({
      id,
      of: near.id,
      reason: exact ? "identical definition" : "near-identical render",
    });
    if (near.source !== c.source)
      near.alsoIn = [...new Set([...(near.alsoIn ?? []), source.name])];
    if (file) rmSync(join(publicDir, "previews", `${id}.webp`));
    continue;
  }

  const stops =
    c.css?.layers[0]?.image.match(/#|rgba?\(|hsla?\(/g)?.length ?? 0;
  const gradient: Gradient = {
    id,
    name: c.name.trim(),
    source: c.source,
    creator: source.creator,
    sourceUrl: `${source.host ? `${source.host}/${source.repo}/-` : `https://github.com/${source.repo}`}/blob/${sources.find((s) => s.id === c.source)!.commit}/${c.path}`,
    license: source.license,
    note: source.note,
    type,
    css: c.css,
    file,
    colors: result.colors,
    categories: classify(
      { colors: result.colors, grid: result.grid, type },
      c.tags ?? (type === "raster" ? ["mesh", "soft", "wallpaper"] : []),
    ),
    grid: result.grid,
    rich: type !== "linear" || stops >= 4 || !!c.css?.grain,
  };
  ids.add(id);
  definitions.set(key, gradient);
  published.push(gradient);
}
await browser.close();

// Gallery order: layered work first, ranked by colour range, sources interleaved.
const vividness = (g: Gradient) => {
  const values = g.grid.match(/../g)!.map((v) => parseInt(v, 16));
  let chroma = 0;
  let spread = 0;
  const mean = values.reduce((a, b) => a + b, 0) / values.length;
  for (let i = 0; i < values.length; i += 3) {
    const pixel = values.slice(i, i + 3);
    chroma += Math.max(...pixel) - Math.min(...pixel);
    spread += Math.abs((pixel[0]! + pixel[1]! + pixel[2]!) / 3 - mean);
  }
  return (chroma + spread) / 64 + (g.type === "linear" ? 0 : 40);
};
const turn = new Map<string, number>();
const rank = new Map(
  [...published]
    .sort((a, b) => vividness(b) - vividness(a))
    .map((g) => {
      const n = turn.get(g.source) ?? 0;
      turn.set(g.source, n + 1);
      return [g.id, n];
    }),
);
published.sort(
  (a, b) =>
    Number(b.rich) - Number(a.rich) || rank.get(a.id)! - rank.get(b.id)!,
);

const count = (list: { source: string }[], id: string) =>
  list.filter((x) => x.source === id).length;
// Every published design passes each shared lifecycle stage in order.
LIFECYCLE_ORDER.slice(1).forEach((state, i) =>
  assertTransition(LIFECYCLE_ORDER[i]!, state),
);
const report = {
  generatedAt: new Date().toISOString(),
  totals: {
    discovered: candidates.length,
    published: published.length,
    rich: published.filter((g) => g.rich).length,
    plainLinear: published.filter((g) => !g.rich).length,
    raster: published.filter((g) => g.file).length,
    duplicates: duplicates.length,
    rejected: rejected.length,
    originalBytes: published.reduce((s, g) => s + (g.file?.bytes ?? 0), 0),
  },
  sources: sources.map((s) => ({
    ...s,
    published: count(published, s.id),
    rejected: count(rejected, s.id),
  })),
  external: config.external,
  rejectedSources: config.rejected,
  rejected,
  duplicates,
};

writeFileSync(join(dataDir, "catalog.json"), JSON.stringify(published));
writeFileSync(
  join(dataDir, "report.json"),
  JSON.stringify(report, null, 1) + "\n",
);
writeFileSync(join(publicDir, "index.json"), JSON.stringify(published));
const historyPath = join(root, "scripts/gradients/history.json");
const history = existsSync(historyPath)
  ? JSON.parse(readFileSync(historyPath, "utf8"))
  : [];
history.push({
  at: report.generatedAt,
  ...report.totals,
  commits: Object.fromEntries(sources.map((s) => [s.id, s.commit])),
});
writeFileSync(historyPath, JSON.stringify(history, null, 1) + "\n");
console.log(report.totals);
// Imports replace the whole catalog, so add the Utilora originals back.
await import("./studio.ts");
