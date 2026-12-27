// Adds photos to the Tech catalogue after build.mjs.
//   node scripts/tech/examples.mjs <folder of originals> [picks.json]
// scripts/tech/photo-picks.json lists hand-checked photos from Wikimedia Commons:
//   examples: one photo per kind or series, shown with a label
//   own:      products of the catalogue whose photo also serves as an example
//   exact:    photos of the very product, by slug
// Originals are read from <folder>/<id>. A photo that is already converted is kept.
import {
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  realpathSync,
  writeFileSync,
} from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";

const [from, picksFile = "scripts/tech/photo-picks.json"] =
  process.argv.slice(2);
if (!from) throw Error("Give the folder of originals.");
const sharp = createRequire(
  realpathSync("apps/web/node_modules/next/package.json"),
)("sharp");
const SITE = "apps/web/public";
const DATA = join(SITE, "tech/data");
const read = (f) => JSON.parse(readFileSync(f, "utf8"));
const picks = read(picksFile);
mkdirSync(join(SITE, "tech/photos/kind"), { recursive: true });

async function convert(id, out, size) {
  const target = join(SITE, out);
  if (existsSync(join(from, id)) && !existsSync(target))
    await sharp(join(from, id), { limitInputPixels: 6e7 })
      .rotate()
      .resize(size, size, { fit: "inside", withoutEnlargement: true })
      .webp({ quality: 78 })
      .toFile(target);
  if (!existsSync(target)) return null;
  const { width, height } = await sharp(target).metadata();
  return { w: width, h: height };
}

const folder = (d) =>
  readdirSync(join(DATA, d))
    .filter((f) => f.endsWith(".json"))
    .map((f) => join(DATA, d, f));

// Example photos.
const examples = {};
for (const { category, ...p } of picks.examples) {
  // Where the photo came from is not part of the published list.
  delete p.commons;
  const file = `/tech/photos/kind/${p.id}.webp`;
  const size = await convert(p.id, file.slice(1), 800);
  if (!size) {
    console.warn("no original for", p.id);
    continue;
  }
  (examples[category] ??= []).push({ ...p, file, ...size });
}
const all = Object.assign({}, ...folder("items").map(read));
for (const { category, slug } of picks.own) {
  const { name, brand, photo } = all[slug];
  (examples[category] ??= []).push({
    id: slug,
    title: name,
    brand,
    words: [],
    ...photo,
  });
}
writeFileSync(
  "packages/tech-engine/data/examples.json",
  `${JSON.stringify(examples, null, 1)}\n`,
);

// Photos of the exact product: mark every copy of its row and its own record.
const done = new Map();
for (const p of picks.exact) {
  const size = await convert(p.slug, `tech/photos/${p.slug}.webp`, 640);
  if (size)
    done.set(p.slug, {
      file: `/tech/photos/${p.slug}.webp`,
      ...size,
      author: p.author,
      license: p.license,
      url: p.url,
    });
}
function mark(node) {
  if (Array.isArray(node)) node.forEach(mark);
  else if (node && typeof node === "object") {
    if (
      typeof node.s === "string" &&
      typeof node.n === "string" &&
      done.has(node.s)
    )
      node.p = 1;
    Object.values(node).forEach(mark);
  }
}
const patch = (file, change, space) => {
  const before = readFileSync(file, "utf8");
  const data = JSON.parse(before);
  change(data);
  const after = JSON.stringify(data, null, space);
  if (after !== before.trimEnd()) writeFileSync(file, after);
};
for (const f of [
  ...folder("lists"),
  ...folder("brands"),
  join(DATA, "home.json"),
])
  patch(f, mark);
for (const f of folder("items"))
  patch(f, (shard) => {
    for (const [slug, photo] of done)
      if (shard[slug]) shard[slug].photo = photo;
  });
patch(
  "packages/tech-engine/data/summary.json",
  (s) => {
    for (const [slug, c] of Object.entries(s.categories))
      c.photos = read(join(DATA, "lists", `${slug}.json`)).filter(
        (r) => r.p,
      ).length;
    s.photos = Object.values(s.categories).reduce((n, c) => n + c.photos, 0);
    console.log({
      photos: s.photos,
      exact: done.size,
      examples: picks.examples.length,
    });
  },
  1,
);
