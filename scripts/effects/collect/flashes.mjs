// Finds collected pages where a large part flashes more than three times in a
// second (WCAG 2.3.1) and writes flashes-pages.<part>.json next to this file.
//   node scripts/effects/collect/flashes.mjs <part> <parts> [ids]
// Each result has the share of points that flash and the share of 75 px blocks
// that flash as a whole. Photographs and letters that move past a point change
// that point, but not a whole block.
import { createRequire } from "node:module";
import { globSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "@playwright/test";

const root = join(import.meta.dirname, "../../..");
const pub = join(root, "apps/web/public");
const [part, parts] = process.argv.slice(2).map(Number);
const sharp = createRequire(import.meta.url)(
  join(
    root,
    globSync("node_modules/.pnpm/sharp@*/node_modules/sharp", { cwd: root })[0],
  ),
);
const read = (p) => JSON.parse(readFileSync(join(root, p), "utf8"));
const refused = read("scripts/effects/refused.json");
const items = read("scripts/effects/collected.json")
  .items.filter((e) => !refused[e.id])
  .filter((e) => !process.argv[4] || process.argv[4].split(",").includes(e.id))
  .filter((_, i) => i % parts === part);
const autoplay = readFileSync(
  join(import.meta.dirname, "../autoplay.js"),
  "utf8",
);
const SECONDS = 2.6;
// A quarter of a ten degree field: 21,824 of the 505,800 pixels in this frame.
const AREA = 21_824 / (900 * 562);
const light = (v) =>
  (v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
const table = Float32Array.from({ length: 256 }, (_, i) => light(i));
const W = 90;
const H = 56;

const BX = 12;
const BY = 8;
/** Average light of each block. */
function blocks(l) {
  const sum = new Float32Array(BX * BY);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++)
      sum[Math.floor((y * BY) / H) * BX + Math.floor((x * BX) / W)] +=
        l[y * W + x] / ((W / BX) * (H / BY));
  return sum;
}

/** Shares of the frame with more than three flashes within one second. */
async function worst(frames) {
  const rows = [];
  for (const { data, time } of frames) {
    const raw = await sharp(Buffer.from(data, "base64"))
      .removeAlpha()
      .resize(W, H, { fit: "fill" })
      .raw()
      .toBuffer();
    const l = new Float32Array(W * H);
    for (let k = 0; k < l.length; k++)
      l[k] =
        0.2126 * table[raw[k * 3]] +
        0.7152 * table[raw[k * 3 + 1]] +
        0.0722 * table[raw[k * 3 + 2]];
    rows.push({ l, time });
  }
  return [
    share(rows),
    share(rows.map(({ l, time }) => ({ l: blocks(l), time }))),
  ];
}

function share(rows) {
  const size = rows[0].l.length;
  let count = 0;
  for (let k = 0; k < size; k++) {
    let low = rows[0].l[k];
    let high = low;
    let way = 0;
    const turns = [];
    for (const { l, time } of rows) {
      const v = l[k];
      low = Math.min(low, v);
      high = Math.max(high, v);
      if (way <= 0 && v - low >= 0.1 && low < 0.8) {
        way = 1;
        high = v;
        turns.push(time);
      } else if (way >= 0 && high - v >= 0.1 && v < 0.8) {
        way = -1;
        low = v;
        turns.push(time);
      }
    }
    if (turns.some((t, i) => turns[i + 7] - t <= 1)) count++;
  }
  return count / size;
}

const browser = await chromium.launch({
  executablePath: process.env.UTILORA_CHROME_PATH,
  args: ["--use-angle=metal", "--enable-gpu"],
});
const found = {};
const queue = [...items];
await Promise.all(
  Array.from({ length: 4 }, async () => {
    const context = await browser.newContext({
      viewport: { width: 900, height: 562 },
    });
    await context.route("**/*", (route) => {
      const path = new URL(route.request().url()).pathname;
      try {
        let body = readFileSync(join(pub, path));
        const html = path.endsWith(".html");
        if (html) {
          const e = items.find((x) => path.endsWith(`/${x.id}.html`));
          body = body
            .toString()
            .replace(
              /<\/body>\s*<\/html>\s*$/,
              () => `<script>${autoplay.replace("MODE", e.autoplay)}</script>`,
            );
        }
        return route.fulfill({
          body,
          contentType: html
            ? "text/html"
            : path.endsWith(".js")
              ? "text/javascript"
              : "image/webp",
        });
      } catch {
        return route.abort();
      }
    });
    for (let e = queue.shift(); e; e = queue.shift()) {
      const page = await context.newPage();
      const cdp = await context.newCDPSession(page);
      const frames = [];
      cdp.on("Page.screencastFrame", ({ data, metadata, sessionId }) => {
        frames.push({ data, time: metadata.timestamp });
        cdp.send("Page.screencastFrameAck", { sessionId }).catch(() => {});
      });
      try {
        await page.goto(
          `http://effects.test/design/effects/pages/${e.id}.html`,
          {
            timeout: 15_000,
          },
        );
        await cdp.send("Page.startScreencast", {
          format: "jpeg",
          quality: 60,
          maxWidth: 180,
          maxHeight: 112,
        });
        await page.waitForTimeout(SECONDS * 1000);
        await cdp.send("Page.stopScreencast");
        if (frames.length > 3) {
          const [points, areas] = await worst(frames);
          if (points > AREA)
            found[e.id] = [+points.toFixed(3), +areas.toFixed(3)];
        }
      } catch (error) {
        found[e.id] = String(error).slice(0, 80);
      }
      await page.close();
    }
    await context.close();
  }),
);
await browser.close();
writeFileSync(
  join(import.meta.dirname, `flashes-pages.${part}.json`),
  JSON.stringify(found),
);
console.log(part, items.length, "pages", found);
