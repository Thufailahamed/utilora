// Finds transitions that flash more than once within a second (WCAG 2.3.1
// allows three) and writes their ids to flashes.json. Run after build.ts, then build
// again: node --experimental-strip-types scripts/effects/flashes.ts
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "@playwright/test";
import {
  effectDocument,
  type EffectBrief,
} from "../../packages/tool-registry/effects/index.ts";
import {
  transitionCode,
  transitionPictures,
} from "../../packages/tool-registry/effects/transition.ts";

const root = join(import.meta.dirname, "../..");
const read = <T>(p: string) =>
  JSON.parse(readFileSync(join(root, p), "utf8")) as T;
const list = read<EffectBrief[]>(
  "packages/tool-registry/effects/catalog.json",
).filter((e) => e.file);
const { pictures } = read<{ pictures: string[] }>(
  "packages/tool-registry/effects/files.json",
);
const shaders = read<Record<string, string>>(
  "scripts/effects/transitions.json",
);

/** Runs in the page: the most flashes in any second. */
const measure = `(() => {
  const FPS = 60, n = Math.round(duration / 1000 * FPS), W = 32, H = 20;
  const small = document.createElement("canvas"); small.width = W; small.height = H;
  const c = small.getContext("2d", { willReadFrequently: true });
  const light = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
  const rows = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n; progress = t * t * (3 - 2 * t); draw();
    c.drawImage(canvas, 0, 0, W, H);
    const d = c.getImageData(0, 0, W, H).data;
    rows.push(Array.from({ length: W * H }, (_, k) => 0.2126 * light(d[k * 4]) + 0.7152 * light(d[k * 4 + 1]) + 0.0722 * light(d[k * 4 + 2])));
  }
  // A flash is a large area getting brighter together, then darker, or the
  // reverse. Pictures that slide past change both ways at once and do not count.
  const STEP = 5, ways = [];
  for (let i = 0; i + STEP <= n; i++) {
    let net = 0;
    for (let k = 0; k < W * H; k++) {
      const a = rows[i][k], b = rows[i + STEP][k];
      if (Math.abs(b - a) >= 0.1 && Math.min(a, b) < 0.8) net += Math.sign(b - a);
    }
    const way = Math.abs(net) >= W * H / 4 ? Math.sign(net) : 0;
    if (way && way !== ways.at(-1)?.way) ways.push({ way, i });
  }
  let worst = 0;
  for (const { i } of ways) worst = Math.max(worst, Math.floor(ways.filter((w) => w.i >= i && w.i < i + FPS).length / 2));
  return worst;
})()`;

const browser = await chromium.launch({
  executablePath: process.env.UTILORA_CHROME_PATH,
  args: ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist"],
});
const found: [string, number][] = [];
const queue = [...list];
await Promise.all(
  Array.from({ length: 4 }, async () => {
    const page = await browser.newPage({
      viewport: { width: 480, height: 300 },
    });
    await page.route("**/*", (route) => {
      const path = new URL(route.request().url()).pathname;
      if (path.endsWith(".webp"))
        return route.fulfill({
          body: readFileSync(join(root, "apps/web/public", path)),
          contentType: "image/webp",
          headers: { "access-control-allow-origin": "*" },
        });
      const e = list.find((x) => path === `/${x.id}`);
      return e
        ? route.fulfill({
            contentType: "text/html",
            body: effectDocument(
              e,
              transitionCode(
                shaders[e.file!]!,
                transitionPictures(e.id, pictures),
              ),
            ),
          })
        : route.abort();
    });
    for (let e = queue.shift(); e; e = queue.shift()) {
      await page.goto(`http://effects.test/${e.id}`);
      await page.waitForFunction("slides.length > 0");
      const worst = (await page.evaluate(measure)) as number;
      // Two is already close to the limit of three, so stop there.
      if (worst > 1) found.push([e.id, worst]);
    }
  }),
);
await browser.close();
found.sort((a, b) => b[1] - a[1]);
// Pages from other projects are measured by collect/flashes.mjs. Keep those.
const file = join(import.meta.dirname, "flashes.json");
const kept = (JSON.parse(readFileSync(file, "utf8")) as string[]).filter(
  (id) => !id.endsWith("-transition"),
);
writeFileSync(
  file,
  `${JSON.stringify([...kept, ...found.map((f) => f[0])].sort(), null, 1)}\n`,
);
console.log(found.length, "flash too often", found);
