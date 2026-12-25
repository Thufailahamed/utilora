// Card pictures for the Play pages: the real board of each running game, framed
// on its category tone. Needs the games origin up (scripts/serve-games.mjs).
//   node scripts/card-art.mjs [slug...]          public/play/cards, 800 by 600
//   node scripts/card-art.mjs --cut slug...      public/play/boards, board alone
//   node scripts/card-art.mjs --hero slug...     public/play/hero, 1600 by 900
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";
import { tones } from "./skin.mjs";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../../web");
const origin = process.env.NEXT_PUBLIC_GAMES_ORIGIN ?? "http://localhost:3061";
const args = process.argv.slice(2);
const hero = args.includes("--hero");
const cut = args.includes("--cut");
const only = args.filter((a) => !a.startsWith("--"));
const games = JSON.parse(
  readFileSync(join(root, "lib/play/registry.generated.json"), "utf8"),
).filter((g) => !only.length || only.includes(g.slug));
const out = join(
  root,
  `public/play/${hero ? "hero" : cut ? "boards" : "cards"}`,
);
mkdirSync(out, { recursive: true });

// These draw a whole scene, so the picture runs edge to edge.
const scene = new Set([
  "hexgl",
  "hextris",
  "parable-of-the-polygons",
  "radius-raid",
  "space-pi",
  "elematter",
  "turret-lines",
  "space-huggers",
]);
const size = hero ? { width: 1600, height: 900 } : { width: 800, height: 600 };

const browser = await chromium.launch({
  executablePath: process.env.UTILORA_CHROME_PATH,
  channel: process.env.UTILORA_CHROME_PATH ? undefined : "chrome",
});

async function start(page, slug, entry) {
  const mid = [size.width / 2, size.height / 2];
  const steps = {
    // Its menu is laid out on a fixed 800 by 600 stage in the middle.
    "radius-raid": () => page.mouse.click(mid[0], mid[1] - 18),
    "space-pi": () => page.getByText("Play Game").first().click(),
    elematter: () => page.mouse.click(...mid),
    "turret-lines": () => page.locator("canvas, img").nth(1).click(),
    hextris: () => page.locator("#startBtn").click(),
    hexgl: async () => {
      await page.locator("#start").click();
      await page.locator("#step-2").click();
      await page.waitForTimeout(12000);
      await page.keyboard.down("ArrowUp");
    },
  };
  const run =
    steps[slug] ??
    (entry.startsWith("wg/")
      ? () =>
          page.locator("#btn-start").evaluate((b) => b.click(), null, {
            timeout: 8000,
          })
      : null);
  if (run)
    await run().catch((e) =>
      console.log("start failed", slug, e.message.split("\n")[0]),
    );
  if (slug === "2048")
    for (const k of "Left Up Right Down Left Up Left Down Left Up Right Up Left Down Left Up".split(
      " ",
    )) {
      await page.keyboard.press(`Arrow${k}`);
      await page.waitForTimeout(140);
    }
  // These clear their words after a moment; deal again just before the picture.
  if (["alphabetize", "word-recall"].includes(slug))
    await page.locator("#do-new").click();
  const settle = {
    hextris: 7000,
    hexgl: 5000,
    "radius-raid": 5000,
    "space-huggers": 2500,
    "cave-copter": 150,
    "ant-flap": 150,
    alphabetize: 150,
    "word-recall": 150,
  };
  await page.waitForTimeout(settle[slug] ?? 700);
}

/** The box around the playing area, without menus, scores or help text. */
const measure = (page) =>
  page.evaluate(() => {
    const seen = (e) => {
      const r = e.getBoundingClientRect();
      return r.width > 30 && r.height > 20 ? r : null;
    };
    const stage =
      document.querySelector("#game-stage > .stage-main") ??
      document.querySelector("#game-stage");
    let boxes = [];
    if (stage) {
      const rows = [];
      for (const e of stage.querySelectorAll(".scoreboard,.status,.hint"))
        e.remove();
      // Rows holding only controls are not part of the board.
      for (const e of [...stage.children])
        if (
          e.matches(".row") &&
          !e.querySelector("canvas,svg") &&
          stage.children.length > 1 &&
          e.querySelector("button,select,input") &&
          e.querySelectorAll("button").length < 5 &&
          e.getBoundingClientRect().height < 60
        ) {
          rows.push(e);
          e.style.display = "none";
        }
      const walk = (e) => {
        const wide = e.getBoundingClientRect().width > 640;
        if (wide && e.children.length && !e.matches("canvas,svg"))
          [...e.children].forEach(walk);
        else boxes.push(seen(e));
      };
      [...stage.children].forEach(walk);
      if (!boxes.some(Boolean)) {
        // The controls are the game here.
        for (const e of rows) e.style.display = "";
        boxes = [seen(stage)];
      }
    } else {
      const area = [
        ".game-container",
        "#board",
        ".board-area",
        ".board",
        "canvas",
        "#wrap",
        ".wrap svg",
        "#panel",
        ".panel",
      ]
        .flatMap((s) => [...document.querySelectorAll(s)])
        .find((e) => {
          const r = seen(e);
          return r && r.width > 180 && r.height > 120;
        });
      if (area) boxes = [seen(area)];
    }
    boxes = boxes.filter(Boolean);
    if (!boxes.length) return null;
    const x = Math.min(...boxes.map((r) => r.left));
    const y = Math.min(...boxes.map((r) => r.top)) + scrollY;
    return {
      x,
      y,
      width: Math.max(...boxes.map((r) => r.right)) - x,
      height: Math.max(...boxes.map((r) => r.bottom)) + scrollY - y,
    };
  });

/** Draws the board on its tone and returns WebP bytes. */
const frame = (page, picture, opts) =>
  page.evaluate(
    async ({ picture, tone, shade, size, cut }) => {
      const img = new Image();
      img.src = picture;
      await img.decode();
      const c = document.createElement("canvas");
      Object.assign(c, size);
      const g = c.getContext("2d");
      g.imageSmoothingQuality = "high";
      if (cut) {
        c.width = 640;
        c.height = Math.round((640 * img.height) / img.width);
        g.beginPath();
        g.roundRect(0, 0, c.width, c.height, 24);
        g.clip();
        g.drawImage(img, 0, 0, c.width, c.height);
      } else if (!tone) g.drawImage(img, 0, 0, size.width, size.height);
      else {
        g.fillStyle = tone;
        g.fillRect(0, 0, size.width, size.height);
        g.fillStyle = shade;
        g.fillRect(0, 0, size.width, size.height);
        const ratio = img.width / img.height;
        const w = ratio > 1.45 ? 640 : ratio < 0.8 ? 430 : 496;
        // Thin strips get a taller panel so they still read as a board.
        const h = Math.max(w / ratio, 250);
        const inner = w / ratio;
        // Small boards sit whole in the middle, tall ones run off the edge.
        const y = h < 530 ? (size.height - h) / 2 : 52;
        const x = (size.width - w) / 2;
        const box = () => {
          g.beginPath();
          g.roundRect(x, y, w, h, 22);
        };
        g.save();
        g.shadowColor = "rgb(0 0 0 / 0.38)";
        g.shadowBlur = 46;
        g.shadowOffsetY = 20;
        g.fillStyle = "#191917";
        box();
        g.fill();
        g.restore();
        g.save();
        box();
        g.clip();
        g.drawImage(img, x, y + (h - inner) / 2, w, inner);
        g.restore();
      }
      return c.toDataURL("image/webp", 0.84).split(",")[1];
    },
    { picture, size, ...opts },
  );

const problems = [];
async function capture(game) {
  const full = hero || scene.has(game.slug);
  const page = await browser.newPage({
    viewport: full ? size : { width: 900, height: 1000 },
    deviceScaleFactor: full ? 1 : 1.5,
    colorScheme: "dark",
  });
  try {
    // Games show their manual on a first visit; mark it seen.
    await page.addInitScript((slug) => {
      for (const k of [`man.${slug}`, `manpage:${slug}`, `man:${slug}`])
        localStorage.setItem(k, "1");
    }, game.slug);
    await page.goto(`${origin}/${game.entry}`, { waitUntil: "load" });
    await page.waitForTimeout(game.heavy ? 5000 : 1000);
    await page.keyboard.press("Escape");
    await start(page, game.slug, game.entry);
    let clip;
    if (!full) {
      clip = await measure(page);
      if (!clip) throw new Error("no board found");
      const pad = game.entry.startsWith("pixel/") ? 14 : 0;
      clip = {
        x: Math.max(0, clip.x - pad),
        y: Math.max(0, clip.y - pad),
        width: clip.width + pad * 2,
        height: clip.height + pad * 2,
      };
    }
    const shot = await page.screenshot({
      type: "png",
      ...(clip && { clip, fullPage: true }),
    });
    const canvas = await browser.newPage();
    const shades = [
      "rgb(0 0 0 / 0)",
      "rgb(255 255 255 / 0.22)",
      "rgb(0 0 0 / 0.2)",
    ];
    const data = await frame(
      canvas,
      `data:image/png;base64,${shot.toString("base64")}`,
      {
        tone: full ? null : tones[game.category],
        shade:
          shades[[...game.slug].reduce((n, c) => n + c.charCodeAt(0), 0) % 3],
        cut,
      },
    );
    await canvas.close();
    writeFileSync(join(out, `${game.slug}.webp`), Buffer.from(data, "base64"));
  } catch (e) {
    problems.push(`${game.slug}: ${e.message.split("\n")[0]}`);
  } finally {
    await page.close();
  }
}

let next = 0;
await Promise.all(
  Array.from({ length: hero ? 2 : 8 }, async () => {
    while (next < games.length) {
      const game = games[next++];
      await capture(game);
    }
  }),
);
await browser.close();
console.log(`captured ${games.length - problems.length} of ${games.length}`);
for (const p of problems) console.log(p);
