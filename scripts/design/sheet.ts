// Contact sheet of previews, for the manual quality check.
// Run: node --experimental-strip-types scripts/design/sheet.ts <category> <out.jpg> [source] [page]
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { ImageResource } from "../../packages/tool-registry/design/index.ts";
import { canvasModule, listPath, publicDir, thumbPath } from "./lib.ts";

const { createCanvas, loadImage } = canvasModule();

const [category, out, source, page] = process.argv.slice(2);
if (!category || !out) throw Error("Usage: sheet.ts <category> <out.jpg>");
const items = (
  JSON.parse(readFileSync(listPath(category as "wallpapers"), "utf8")) as (
    ImageResource | { body: string; source: string }
  )[]
).filter(
  (r): r is ImageResource => !("body" in r) && (!source || r.source === source),
);
const COLS = 12;
const ROWS = 8;
// Without a page number the sheet samples the whole list.
const step = page ? 1 : Math.max(1, Math.floor(items.length / (COLS * ROWS)));
const start = Number(page ?? 0) * COLS * ROWS;
const canvas = createCanvas(COLS * 130, ROWS * 130);
const c = canvas.getContext("2d");
c.font = "10px sans-serif";
for (let i = 0; i < COLS * ROWS; i++) {
  const at = start + i * step;
  const r = items[at];
  if (!r) break;
  const image = await loadImage(
    readFileSync(
      r.link
        ? thumbPath(category, r.id)
        : join(publicDir, category, `${r.id}.webp`),
    ),
  );
  const x = (i % COLS) * 130;
  const y = Math.floor(i / COLS) * 130;
  const k = Math.min(128 / image.width, 114 / image.height);
  c.drawImage(image, x, y, image.width * k, image.height * k);
  c.fillStyle = "#fff";
  c.fillText(`${at} ${r.id}`.slice(0, 24), x, y + 125);
}
writeFileSync(out, canvas.toBuffer("image/jpeg", 80));
