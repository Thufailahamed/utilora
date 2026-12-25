/**
 * Turns render-folders.py output into the files the site serves.
 * node --experimental-strip-types scripts/art/finish-folders.mjs <renders>
 * Icons that are already newer than their render are skipped.
 */
import { existsSync, mkdirSync, statSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import {
  FOLDERS,
  folderFile,
  folderThumb,
} from "../../packages/tool-registry/folders/index.ts";

// sharp arrives with Next.js.
const require = createRequire(
  createRequire(
    new URL("../../apps/web/package.json", import.meta.url),
  ).resolve("next/package.json"),
);
const sharp = require("sharp");
const source = process.argv[2];
const site = new URL("../../apps/web/public", import.meta.url).pathname;
for (const dir of ["icons", "thumbs"])
  mkdirSync(join(site, "folders", dir), { recursive: true });

const SIZE = 1024;
// Intermediates only, so skip PNG compression.
const FAST = { compressionLevel: 0 };
const time = (path) => (existsSync(path) ? statSync(path).mtimeMs : 0);

/** Light spill around lit shapes, kept inside the folder outline. */
async function glow(art) {
  const spill = (sigma) =>
    sharp(art)
      .flatten({ background: "#000" })
      .linear(1.35, -90)
      .modulate({ saturation: 1.7 })
      .blur(sigma)
      .png(FAST)
      .toBuffer();
  const lit = await sharp(art)
    .flatten({ background: "#000" })
    .composite([
      { input: await spill(44), blend: "screen" },
      { input: await spill(14), blend: "screen" },
    ])
    .removeAlpha()
    .toBuffer();
  const alpha = await sharp(art).extractChannel("alpha").toBuffer();
  return sharp(lit).joinChannel(alpha).png(FAST).toBuffer();
}

let written = 0;
async function finish(folder) {
  const render = join(source, `${folder.art}.png`);
  const out = join(site, folderFile(folder.id));
  const thumb = join(site, folderThumb(folder.id));
  const made = Math.min(time(out), time(thumb));
  if (made && (!existsSync(render) || made > time(render))) return;
  written++;
  let art = await sharp(render).resize(SIZE, SIZE).png(FAST).toBuffer();
  if (folder.id.startsWith("neon-") && folder.family) art = await glow(art);
  // A soft contact shadow, so the icon also sits well on a light desktop.
  const { data: alpha } = await sharp(art)
    .extractChannel("alpha")
    .blur(16)
    .raw()
    .toBuffer({ resolveWithObject: true });
  for (let i = 0; i < alpha.length; i++) alpha[i] *= 0.28;
  const shadow = await sharp({
    create: { width: SIZE, height: SIZE, channels: 3, background: "#000" },
  })
    .joinChannel(alpha, { raw: { width: SIZE, height: SIZE, channels: 1 } })
    .png(FAST)
    .toBuffer();
  const lowered = await sharp(shadow)
    .extract({ left: 0, top: 0, width: SIZE, height: SIZE - 14 })
    .extend({ top: 14, background: "#0000" })
    .png(FAST)
    .toBuffer();
  const icon = await sharp(lowered)
    .composite([{ input: art }])
    .png(FAST)
    .toBuffer();
  await sharp(icon)
    .webp({ quality: 90, alphaQuality: 95, effort: 4 })
    .toFile(out);
  await sharp(icon)
    .resize(400, 400)
    .webp({ quality: 84, effort: 4 })
    .toFile(thumb);
}
for (let i = 0; i < FOLDERS.length; i += 6)
  await Promise.all(FOLDERS.slice(i, i + 6).map(finish));

// Share image: a grid of icons, no text.
const varied = FOLDERS.filter((f) => f.collection !== "satin");
const cover = Array.from(
  { length: 15 },
  (_, i) => varied[Math.floor(((i + 0.35) * varied.length) / 15)],
);
await sharp({
  create: { width: 1200, height: 630, channels: 3, background: "#f7f7f7" },
})
  .composite(
    await Promise.all(
      cover.map(async (f, i) => ({
        input: await sharp(join(site, folderThumb(f.id)))
          .resize(220)
          .toBuffer(),
        left: 26 + (i % 5) * 232,
        top: -8 + Math.floor(i / 5) * 212,
      })),
    ),
  )
  .jpeg({ quality: 88 })
  .toFile(join(site, "folders/cover.jpg"));
console.log(`${written} written, ${FOLDERS.length} folder icons in total`);
