// Contact sheet for the manual quality check.
// Run: node --experimental-strip-types scripts/home/sheet.ts <category> <source> <out.jpg> [page]
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { canvasModule, readJson } from "../design/lib.ts";
import { dataHome, mediaHome, type Stored } from "./lib.ts";

const [category, source, out, page = "0"] = process.argv.slice(2);
if (!category || !source || !out)
  throw Error("Usage: sheet.ts <category> <source> <out.jpg> [page]");
const { createCanvas, loadImage } = canvasModule();
const { items } = readJson<Stored>(
  join(dataHome, `${category}.${source}.json`),
);
const [COLS, ROWS, W] = [13, 8, 150];
const canvas = createCanvas(COLS * W, ROWS * W);
const c = canvas.getContext("2d");
c.font = "bold 13px sans-serif";
for (let i = 0; i < COLS * ROWS; i++) {
  const at = Number(page) * COLS * ROWS + i;
  const r = items[at];
  if (!r) break;
  const image = await loadImage(
    readFileSync(join(mediaHome, category, `${r.id}.webp`)),
  );
  const [x, y] = [(i % COLS) * W, Math.floor(i / COLS) * W];
  const k = Math.min((W - 2) / image.width, (W - 16) / image.height);
  c.drawImage(image, x, y, image.width * k, image.height * k);
  c.fillStyle = "#ff0";
  c.fillText(`${at} ${r.kind}`.slice(0, 20), x + 2, y + W - 3);
}
writeFileSync(out, canvas.toBuffer("image/jpeg", 82));
console.log(items.length, "items");
