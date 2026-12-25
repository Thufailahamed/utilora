/* Renders the homepage reels from scenes.js.

   node scripts/reels/render.mjs                 all reels to public/home/reels
   node scripts/reels/render.mjs --sheet out.png  contact sheet, to review
   node scripts/reels/render.mjs merge qr         only these

   Needs ffmpeg and Chrome (UTILORA_CHROME_PATH or Playwright's own). */
import { spawn } from "node:child_process";
import { mkdirSync, readFileSync, realpathSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "../..");
const engine = createRequire(join(root, "packages/text-engine/package.json"));
const next = realpathSync(join(root, "apps/web/node_modules/next"));
const QRCode = engine("qrcode");

const FPS = 60;
const LENGTH = 6;
const RATIO = 4 / 3;
/** Moment that works best as a still. */
const STILL = {
  merge: 3.32,
  shrink: 4.3,
  qr: 4.5,
  compound: 4.5,
  pomodoro: 1.45,
  json: 4,
  words: 4.4,
  track: 4.3,
  audio: 4.1,
};

const args = process.argv.slice(2);
const sheet = args.indexOf("--sheet");
const sheetFile = sheet >= 0 ? args.splice(sheet, 2)[1] : null;
const names = args.length ? args : Object.keys(STILL);

const data = (file) => readFileSync(file).toString("base64");
const code = QRCode.create("Everyday tools. All in one place.", {
  errorCorrectionLevel: "M",
}).modules;
const grid = Array.from({ length: code.size }, (_, y) =>
  Array.from({ length: code.size }, (_, x) => Boolean(code.get(y, x))),
);
const html = `<!doctype html><style>
@font-face{font-family:Reel;font-weight:100 900;src:url(data:font/woff2;base64,${data(join(root, "apps/web/app/fonts/geist-latin.woff2"))})}
@font-face{font-family:ReelMono;font-weight:100 900;src:url(data:font/woff2;base64,${data(join(next, "dist/next-devtools/server/font/geist-mono-latin.woff2"))})}
body{margin:0}</style><canvas width="${540 * RATIO}" height="${960 * RATIO}"></canvas>`;

const browser = await chromium.launch({
  executablePath: process.env.UTILORA_CHROME_PATH,
  args:
    process.platform === "darwin" ? ["--enable-gpu", "--use-angle=metal"] : [],
});
async function open() {
  const page = await browser.newPage();
  page.on("pageerror", (error) => {
    throw error;
  });
  await page.setContent(html);
  await page.evaluate(
    async ({ grid, ratio }) => {
      window.QR = grid;
      window.RATIO = ratio;
      await Promise.all([
        document.fonts.load("600 40px Reel", "abc"),
        document.fonts.load("600 40px ReelMono", "abc"),
      ]);
    },
    { grid, ratio: RATIO },
  );
  await page.addScriptTag({ path: join(here, "scenes.js") });
  return page;
}

const still = (page, name, frame, type) =>
  page
    .evaluate(
      ({ name, frame, fps, type }) => {
        window.drawFrame(name, frame, fps);
        return document
          .querySelector("canvas")
          .toDataURL(type, type === "image/webp" ? 0.8 : 0.94);
      },
      { name, frame, fps: FPS, type },
    )
    .then((url) => Buffer.from(url.split(",")[1], "base64"));

const ffmpeg = (args) => {
  const child = spawn("ffmpeg", ["-v", "error", "-y", ...args], {
    stdio: ["pipe", "inherit", "inherit"],
  });
  const done = new Promise((resolve, reject) =>
    child.on("close", (status) =>
      status ? reject(new Error(`ffmpeg exited with ${status}`)) : resolve(),
    ),
  );
  return { child, done };
};

if (sheetFile) {
  const page = await open();
  const cols = 8;
  const { child, done } = ffmpeg([
    ...["-f", "image2pipe", "-c:v", "mjpeg", "-i", "-"],
    ...["-vf", `scale=200:-1,tile=${cols}x${names.length}`],
    ...["-frames:v", "1", sheetFile],
  ]);
  for (const name of names)
    for (let i = 0; i < cols; i++)
      child.stdin.write(
        await still(
          page,
          name,
          Math.round(((i + 0.35) / cols) * LENGTH * FPS),
          "image/jpeg",
        ),
      );
  child.stdin.end();
  await done;
} else {
  const dir = join(root, "apps/web/public/home/reels");
  mkdirSync(dir, { recursive: true });
  const queue = [...names];
  await Promise.all(
    [0, 1, 2].map(async () => {
      const page = await open();
      for (let name; (name = queue.shift());) {
        writeFileSync(
          join(dir, `${name}.webp`),
          await still(page, name, Math.round(STILL[name] * FPS), "image/webp"),
        );
        const { child, done } = ffmpeg([
          ...[
            "-f",
            "image2pipe",
            "-framerate",
            String(FPS),
            "-c:v",
            "mjpeg",
            "-i",
            "-",
          ],
          ...[
            "-vf",
            "scale=in_range=full:out_range=tv:out_color_matrix=bt709,format=yuv420p",
          ],
          ...[
            "-colorspace",
            "bt709",
            "-color_primaries",
            "bt709",
            "-color_trc",
            "bt709",
          ],
          ...[
            "-c:v",
            "libx264",
            "-preset",
            "slow",
            "-crf",
            name === "qr" ? "29" : "26",
          ],
          ...["-movflags", "+faststart", join(dir, `${name}.mp4`)],
        ]);
        for (let frame = 0; frame < LENGTH * FPS; frame++)
          if (!child.stdin.write(await still(page, name, frame, "image/jpeg")))
            await new Promise((resolve) => child.stdin.once("drain", resolve));
        child.stdin.end();
        await done;
        console.log(name);
      }
    }),
  );
}
await browser.close();
