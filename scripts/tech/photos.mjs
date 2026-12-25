// Converts downloaded product photos to small WebP files.
//   node scripts/tech/photos.mjs <cache folder> <folder of photos named by slug>
// Run build.mjs afterwards: it links a photo only when it is listed in photo-sizes.json.
import { mkdirSync, readdirSync, realpathSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";

const [cache, from] = process.argv.slice(2);
if (!cache || !from) throw Error("Give the cache folder and the photo folder.");
// Next.js brings sharp, so the project needs no dependency of its own.
const sharp = createRequire(
  realpathSync("apps/web/node_modules/next/package.json"),
)("sharp");
const OUT = "apps/web/public/tech/photos";
mkdirSync(OUT, { recursive: true });
const files = readdirSync(from).filter((f) => /^[a-z0-9-]+$/.test(f));
const sizes = {};
const failed = [];
const next = async () => {
  for (let f = files.pop(); f; f = files.pop())
    try {
      const { width, height } = await sharp(join(from, f), {
        limitInputPixels: 6e7,
      })
        .rotate()
        .resize(640, 640, { fit: "inside", withoutEnlargement: true })
        .webp({ quality: 78 })
        .toFile(join(OUT, `${f}.webp`));
      sizes[f] = [width, height];
    } catch (e) {
      failed.push(`${f}: ${e.message}`);
    }
};
await Promise.all([next(), next(), next(), next()]);
writeFileSync(join(cache, "photo-sizes.json"), JSON.stringify(sizes));
console.log({ converted: Object.keys(sizes).length, failed });
