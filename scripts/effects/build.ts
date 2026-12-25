// Builds the effects library from scripts/effects/src and the collected
// shaders. Run: node --experimental-strip-types scripts/effects/build.ts
// Then run posters.ts for new or changed effects.
import {
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";
import { format } from "prettier";
import { createHash } from "node:crypto";
import {
  EFFECT_SUBJECTS,
  EFFECT_TRIGGERS,
  effectDocument,
  isCollectedPage,
  type EffectBrief,
  type EffectCode,
  type EffectSourcePart,
} from "../../packages/tool-registry/effects/index.ts";
import { SHARDS, shardOf } from "../../packages/tool-registry/design/index.ts";
import {
  canRunTransition,
  transitionHeader,
} from "../../packages/tool-registry/effects/transition.ts";

const root = join(import.meta.dirname, "../..");
const here = (p: string) => join(import.meta.dirname, p);
const publicDir = join(root, "apps/web/public/design/effects");
const registry = join(root, "packages/tool-registry/effects");
const pictures = (
  JSON.parse(readFileSync(here("pictures.json"), "utf8")) as { key: string }[]
).map((p) => ({
  src: `/design/effects/img/${p.key}.webp`,
  alt: "",
}));
const pick = (i: number) => pictures[i % pictures.length]!;

/* ---------- Helpers ---------- */
const kit = new Map<string, string>();
for (const part of readFileSync(here("kit.js"), "utf8")
  .split(/^\/\/ @kit /m)
  .slice(1)) {
  const cut = part.indexOf("\n");
  kit.set(part.slice(0, cut).trim(), part.slice(cut + 1).trim());
}
/** Helpers that a script uses, with the ones those need, in kit order. */
function withKit(js: string) {
  const need = new Set<string>();
  const visit = (code: string) => {
    for (const [name, body] of kit)
      if (
        !need.has(name) &&
        new RegExp(
          `(?<![\\w.$"-])${name}\\(|(?<![\\w.$"-])${name}\\b(?=[\\s)?;&|,]|\\.)`,
        ).test(code.replace(/\/\/.*$/gm, ""))
      ) {
        need.add(name);
        visit(body);
      }
  };
  visit(js);
  const used = [...kit]
    .filter(([name]) => need.has(name))
    .map(([, body]) => body);
  return used.length ? `${used.join("\n\n")}\n\n${js}` : js;
}

const img = (i: number) => `<img src="${pick(i).src}" alt="">`;
const expand = (s: string) =>
  s
    .replace(/\{\{img:(\d+)\}\}/g, (_, i) => img(+i))
    .replace(/\{\{imgs:(\d+)(?::(\d+))?\}\}/g, (_, n, from = 0) =>
      Array.from({ length: +n }, (_, i) => img(+from + i)).join("\n"),
    )
    .replace(
      /\{\{cells:(\d+)(?::(\d+))?(?::(\w+))?\}\}/g,
      (_, n, from = 0, name = "cell") =>
        Array.from(
          { length: +n },
          (_, i) => `<div class="${name}">${img(+from + i)}</div>`,
        ).join("\n"),
    )
    .replace(
      /\{\{list:(\d+)(?::(\d+))?\}\}/g,
      (_, n, from = 0) =>
        `[${Array.from({ length: +n }, (_, i) => `"${pick(+from + i).src}"`).join(", ")}]`,
    );

const autoplay = readFileSync(here("autoplay.js"), "utf8");
const list: (EffectBrief & { v: string })[] = [];
const codes: Record<string, EffectCode> = {};
const version = (code: unknown) =>
  createHash("sha1").update(JSON.stringify(code)).digest("hex").slice(0, 8);

/* ---------- Originals ---------- */
const pagesDir = join(publicDir, "pages");
mkdirSync(pagesDir, { recursive: true });
// Pages from other projects are finished files that collect/import.mjs wrote.
const { sources, items } = JSON.parse(
  readFileSync(here("collected.json"), "utf8"),
) as {
  sources: Record<string, unknown>;
  items: EffectBrief[];
};
const refusedPages = JSON.parse(
  readFileSync(here("refused.json"), "utf8"),
) as Record<string, string>;
const finished = new Set(
  items.filter((e) => !refusedPages[e.id]).map((e) => e.id),
);
for (const folder of [pagesDir, join(publicDir, "code")])
  for (const f of readdirSync(folder))
    if (
      !f.startsWith("theme-") &&
      !finished.has(f.replace(/\.(html|json)$/, ""))
    )
      rmSync(join(folder, f));
const subjects = new Set<string>(EFFECT_SUBJECTS.map((s) => s.slug));
const triggers = new Set<string>(EFFECT_TRIGGERS.map((s) => s.slug));
const order = JSON.parse(readFileSync(here("order.json"), "utf8")) as string[];
const files = readdirSync(here("src")).map((f) => f.replace(".html", ""));
files.sort((a, b) => a.localeCompare(b));
for (const id of files) {
  const source = expand(readFileSync(here(`src/${id}.html`), "utf8"));
  const [, head, body] = source.match(/^<!--\n([\s\S]*?)\n-->\n([\s\S]*)$/)!;
  const meta = Object.fromEntries(
    head!
      .split("\n")
      .map((l) => [
        l.slice(0, l.indexOf(":")),
        l.slice(l.indexOf(":") + 1).trim(),
      ]),
  );
  const split = (s = "") =>
    s
      .split(",")
      .map((x) => x.trim())
      .filter(Boolean);
  const css = body!.match(/<style>\n?([\s\S]*?)<\/style>/)?.[1] ?? "";
  const js = body!.match(/<script>\n?([\s\S]*?)<\/script>/)?.[1] ?? "";
  const html = body!
    .replace(/<style>[\s\S]*?<\/style>/, "")
    .replace(/<script>[\s\S]*?<\/script>/, "")
    .trim();
  // Undo the indent of the source file, then format what visitors read.
  const flat = (text: string) => text.replace(/^ {2}/gm, "").trim();
  const tidy = async (text: string, parser: string) =>
    text ? (await format(text, { parser })).trim() : "";
  const code = {
    html: await tidy(html, "html"),
    css: await tidy(flat(css), "css"),
    js: js.trim() ? await tidy(withKit(flat(js)), "babel") : "",
  };
  const brief: EffectBrief = {
    id,
    name: meta.name!,
    summary: meta.summary!,
    triggers: split(meta.triggers) as EffectBrief["triggers"],
    subject: meta.subject as EffectBrief["subject"],
    tech: (meta.tech
      ? split(meta.tech)
      : ["CSS", "JavaScript"]) as EffectBrief["tech"],
    tags: split(meta.tags),
    author: "Utilora",
    source: "utilora",
    license: "MIT",
    autoplay: meta.auto as EffectBrief["autoplay"],
  };
  if (
    !brief.name ||
    !brief.summary ||
    !subjects.has(brief.subject) ||
    !brief.triggers.length ||
    brief.triggers.some((t) => !triggers.has(t))
  )
    throw Error(`Incomplete description in ${id}`);
  list.push({ ...brief, v: version(code) });
  codes[id] = code;
  writeFileSync(join(pagesDir, `${id}.html`), effectDocument(brief, code));
}

/* ---------- Collected transitions ---------- */
const shaders = JSON.parse(
  readFileSync(here("transitions.json"), "utf8"),
) as Record<string, string>;
const refused = JSON.parse(readFileSync(here("review.json"), "utf8")) as Record<
  string,
  string
>;
const skipped: Record<string, number> = {};
const clip = (s: string) => {
  // Long descriptions stop after the first full clause.
  const text = s[0]!.toUpperCase() + s.slice(1);
  if (text.length <= 240) return text.replace(/\.?$/, ".");
  const cut = text.slice(0, 240);
  const at = Math.max(
    cut.lastIndexOf("; "),
    cut.lastIndexOf(". "),
    cut.lastIndexOf(": "),
  );
  const end =
    at > 50
      ? at
      : cut.lastIndexOf(", ") > 50
        ? cut.lastIndexOf(", ")
        : cut.lastIndexOf(" ");
  return `${text.slice(0, end)}.`;
};
for (const [file, source] of Object.entries(shaders)) {
  const why =
    refused[file] ??
    (canRunTransition(source)
      ? ""
      : "Needs an extra picture or another licence");
  if (why) {
    skipped[why] = (skipped[why] ?? 0) + 1;
    continue;
  }
  const h = transitionHeader(source);
  const words = file
    .replace(/([a-z\d])([A-Z])/g, "$1 $2")
    .replace(/([A-Z])([A-Z][a-z])/g, "$1 $2");
  const id = `${words.toLowerCase().replaceAll(" ", "-")}-transition`;
  list.push({
    id,
    name: words[0] + words.slice(1).toLowerCase(),
    summary: clip(h.description),
    triggers: ["click"],
    subject: "transitions",
    tech: ["WebGL"],
    tags: h.tags,
    author: h.author,
    source: "gl-transitions",
    license: "MIT",
    autoplay: "click",
    file,
    v: version(source),
  });
}
/* ---------- Pages from other projects ---------- */
for (const e of items) {
  if (refusedPages[e.id]) continue;
  if (!subjects.has(e.subject) || e.triggers.some((t) => !triggers.has(t)))
    throw Error(`Incomplete description in ${e.id}`);
  list.push({
    ...e,
    v: version(readFileSync(join(pagesDir, `${e.id}.html`), "utf8")),
  });
}
const names = new Set<string>();
for (const e of list) {
  if (names.has(e.id)) throw Error(`Two effects are called ${e.id}`);
  names.add(e.id);
}

for (const id of order)
  if (!names.has(id))
    throw Error(`order.json names ${id}, which does not exist`);
// Picked effects first, then the other originals, then the other transitions.
const rank = (e: EffectBrief) =>
  order.indexOf(e.id) + 1 || (e.file ? 4000 : isCollectedPage(e) ? 2000 : 1000);
list.sort((a, b) => rank(a) - rank(b));
// Measured by flashes.ts. These never play until someone starts them.
const flashing = JSON.parse(
  readFileSync(here("flashes.json"), "utf8"),
) as string[];
for (const e of list)
  if (flashing.includes(e.id))
    Object.assign(e, { flashes: true, autoplay: "none" });

const write = (path: string, data: unknown) =>
  writeFileSync(path, `${JSON.stringify(data)}\n`);
write(join(registry, "catalog.json"), list);
write(join(publicDir, "catalog.json"), list);
write(join(registry, "files.json"), {
  pictures: pictures.map((p) => p.src),
  credits: JSON.parse(readFileSync(here("pictures.json"), "utf8")),
});
write(join(registry, "sources.json"), sources);
write(here("codes.json"), codes);
// The website renders effect pages on request and cannot read this folder
// then, so the source text is published too, in small parts.
const parts: EffectSourcePart[] = Array.from({ length: SHARDS }, () => ({
  codes: {},
  shaders: {},
}));
for (const [id, code] of Object.entries(codes))
  parts[shardOf(id)]!.codes[id] = code;
for (const { file } of list)
  if (file) parts[shardOf(file)]!.shaders[file] = shaders[file]!;
mkdirSync(join(publicDir, "source"), { recursive: true });
parts.forEach((part, i) => write(join(publicDir, `source/${i}.json`), part));
writeFileSync(
  join(registry, "autoplay.ts"),
  await format(
    `// Written by scripts/effects/build.ts from autoplay.js.\nexport const AUTOPLAY = ${JSON.stringify(autoplay.replace(/^\/\/.*\n/gm, "").replace(/^\s+/gm, ""))};\n`,
    { parser: "typescript" },
  ),
);
console.log(
  list.length,
  "effects",
  files.length,
  "originals",
  "skipped",
  skipped,
);
