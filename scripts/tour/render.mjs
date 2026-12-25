/* Renders the five homepage tour films.

   node scripts/tour/render.mjs --sheet out.jpg cutout 0 5 0.2   frames 0-5 s, one every 0.2 s
   node scripts/tour/render.mjs --events events.json             sound cues for sound.py
   node scripts/tour/render.mjs --frames dir search merge        1080p60 JPEG frames
   node scripts/tour/render.mjs --posters dir                    one still per film

   plates.py prepares the photographs (credits in photos/CREDITS.md), and
   sound.py and master.sh turn frames into films.
   Needs ffmpeg and Chrome (UTILORA_CHROME_PATH or Playwright's own). */
import { spawnSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  renameSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "../..");
const FPS = 60;
const PICTURES = [
  ...["phone", "desk", "paper", "coins", "field"].map((n) => `plates/${n}.jpg`),
  ...["screen", "finger", "dog", "plant"].map((n) => `plates/${n}.webp`),
  ...[
    "lake",
    "lake-compressed",
    "corgi",
    "beach",
    "snow",
    "patio",
    "pool",
    "dinner",
    "runner",
    "laptop",
  ].map((n) => `photos/${n}.jpg`),
];
const [mode, target, ...rest] = process.argv.slice(2);
const url = (file, type) =>
  `data:${type};base64,${readFileSync(file).toString("base64")}`;
const next = realpathSync(join(root, "apps/web/node_modules/next"));
const html = `<!doctype html><style>
@font-face{font-family:Geist;font-weight:100 900;src:url(${url(join(root, "apps/web/app/fonts/geist-latin.woff2"), "font/woff2")})}
@font-face{font-family:GMono;font-weight:100 900;src:url(${url(join(next, "dist/next-devtools/server/font/geist-mono-latin.woff2"), "font/woff2")})}
</style>`;

const browser = await chromium.launch({
  executablePath: process.env.UTILORA_CHROME_PATH,
  args:
    process.platform === "darwin" ? ["--enable-gpu", "--use-angle=metal"] : [],
});
async function open(scale) {
  const page = await browser.newPage();
  page.on("pageerror", (error) => {
    throw error;
  });
  await page.setContent(html);
  for (const file of ["kit.js", "films.js", "stage.js"])
    await page.addScriptTag({ path: join(here, file) });
  await page.evaluate((o) => prepare(o), {
    scale,
    icons: JSON.parse(readFileSync(join(here, "icons.json"), "utf8")),
    meta: JSON.parse(readFileSync(join(here, "plates/meta.json"), "utf8")),
    pictures: Object.fromEntries(
      PICTURES.map((file) => [
        file.replace(/^.*\/|\.\w+$/g, "").replace("-c", "C"),
        url(
          join(here, file),
          `image/${file.endsWith("webp") ? "webp" : "jpeg"}`,
        ),
      ]),
    ),
  });
  return page;
}
const shoot = async (page, ...args) =>
  Buffer.from(await page.evaluate((a) => shoot(...a), args), "base64");

if (mode === "--sheet") {
  const [name, from, to, step, scale = 0.3334] = rest;
  const page = await open(Number(scale));
  const dir = mkdtempSync(join(tmpdir(), "tour-"));
  let n = 0;
  for (let t = Number(from); t < Number(to) - 1e-6; t += Number(step))
    writeFileSync(
      join(dir, `${String(n++).padStart(3, "0")}.jpg`),
      await shoot(page, name, t, 1, 0, 0.9),
    );
  const cols = Math.min(4, n);
  spawnSync(
    "ffmpeg",
    `-v error -y -i ${dir}/%03d.jpg -vf tile=${cols}x${Math.ceil(n / cols)}:padding=6 -frames:v 1 ${target}`.split(
      " ",
    ),
    { stdio: "inherit" },
  );
  rmSync(dir, { recursive: true });
} else if (mode === "--events") {
  const page = await open(0.1);
  writeFileSync(
    target,
    await page.evaluate(() =>
      JSON.stringify(
        Object.fromEntries(
          Object.entries(films).map(([name, { length, events }]) => [
            name,
            { length, events },
          ]),
        ),
      ),
    ),
  );
} else if (mode === "--posters") {
  mkdirSync(target, { recursive: true });
  const page = await open(0.75);
  for (const name of await page.evaluate(() => Object.keys(films))) {
    const at = await page.evaluate((n) => films[n].still, name);
    writeFileSync(
      join(target, `${name}.webp`),
      await shoot(page, name, at, 1, 0, 0.82, "image/webp"),
    );
  }
} else if (mode === "--frames") {
  const jobs = [];
  const pages = await Promise.all([0, 1, 2, 3].map(() => open(1)));
  for (const name of rest) {
    const length = await pages[0].evaluate((n) => films[n].length, name);
    mkdirSync(join(target, name), { recursive: true });
    for (let i = 0; i < Math.round(length * FPS); i++) jobs.push([name, i]);
  }
  const started = Date.now();
  let made = 0;
  await Promise.all(
    pages.map(async (page) => {
      for (let job; (job = jobs.shift());) {
        const [name, i] = job;
        const file = join(target, name, `${String(i).padStart(5, "0")}.jpg`);
        if (existsSync(file)) continue;
        // Written under another name first, so a stop never leaves half a frame.
        writeFileSync(
          `${file}.tmp`,
          await shoot(page, name, i / FPS, 0, 0.5 / FPS, 0.94),
        );
        renameSync(`${file}.tmp`, file);
        made++;
      }
    }),
  );
  console.log(
    made,
    "frames,",
    Math.round((Date.now() - started) / Math.max(1, made)),
    "ms each",
  );
}
await browser.close();
