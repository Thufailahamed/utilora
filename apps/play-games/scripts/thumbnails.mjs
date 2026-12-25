// Captures a real screenshot of each running game. Needs the games origin up.
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const origin = process.env.NEXT_PUBLIC_GAMES_ORIGIN ?? "http://localhost:3061";
const games = JSON.parse(
  readFileSync(join(root, "../web/lib/play/registry.generated.json"), "utf8"),
);
const only = process.argv.slice(2);
mkdirSync(join(root, "../web/public/play/thumbs"), { recursive: true });

const browser = await chromium.launch({
  executablePath: process.env.UTILORA_CHROME_PATH,
  channel: process.env.UTILORA_CHROME_PATH ? undefined : "chrome",
});
const report = [];
for (const game of games) {
  if (only.length && !only.includes(game.slug)) continue;
  if (
    process.env.SKIP_EXISTING &&
    existsSync(join(root, `../web/public/play/thumbs/${game.slug}.jpg`))
  )
    continue;
  console.log(`… ${game.slug}`);
  try {
    const page = await browser.newPage({
      viewport: { width: 640, height: 480 },
      colorScheme: "dark",
      hasTouch: false,
    });
    const errors = [];
    const external = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
    page.on("request", (r) => {
      if (!r.url().startsWith(origin) && /^https?:/.test(r.url()))
        external.push(r.url());
    });
    page.on(
      "response",
      (r) => r.status() >= 400 && errors.push(`${r.status()} ${r.url()}`),
    );
    // Games show their manual on a first visit; mark it seen.
    await page.addInitScript((slug) => {
      try {
        for (const k of [`man.${slug}`, `manpage:${slug}`, `man:${slug}`])
          localStorage.setItem(k, "1");
      } catch {
        /* ignore */
      }
    }, game.slug);
    await page.goto(`${origin}/${game.entry}`, { waitUntil: "load" });
    await page.waitForTimeout(game.heavy ? 6000 : 1500);
    await page.keyboard.press("Escape");
    // Show play, not the title card.
    if (
      game.entry.startsWith("wg/") ||
      ["radius-raid", "space-pi", "elematter", "turret-lines"].includes(
        game.slug,
      )
    ) {
      const start =
        {
          "radius-raid": () => page.mouse.click(320, 222),
          "space-pi": () => page.getByText("Play Game").first().click(),
          elematter: () => page.mouse.click(320, 240),
          "turret-lines": () => page.locator("canvas, img").nth(1).click(),
        }[game.slug] ??
        (() => page.locator("#btn-start").click({ timeout: 3000 }));
      await start().catch((e) =>
        console.log("start failed", game.slug, e.message.split("\n")[0]),
      );
      await page.waitForTimeout(1200);
    }
    if (game.slug === "hextris") {
      await page
        .locator("#startBtn")
        .click()
        .catch(() => {});
      await page.waitForTimeout(6000);
    }
    if (game.slug === "2048")
      for (const key of [
        "ArrowLeft",
        "ArrowUp",
        "ArrowRight",
        "ArrowDown",
        "ArrowLeft",
      ]) {
        await page.keyboard.press(key);
        await page.waitForTimeout(250);
      }
    if (game.slug === "hexgl") {
      // Start a race so the capture shows gameplay, not the menu.
      await page.locator("#start").click();
      await page.locator("#step-2").click();
      await page.waitForTimeout(15000);
      await page.keyboard.down("ArrowUp");
      await page.waitForTimeout(6000);
    }
    // Frame the board, not the heading.
    const board = page.locator(".panel, .game-container, #container").first();
    if (game.entry.startsWith("wavde/") && (await board.count()))
      await board.evaluate((el) => el.scrollIntoView({ block: "start" }));
    await page.waitForTimeout(400);
    await page.screenshot({
      path: join(root, `../web/public/play/thumbs/${game.slug}.jpg`),
      type: "jpeg",
      quality: 82,
    });
    // Module games: check they drew something, then poke them for runtime errors.
    if (game.entry.startsWith("pixel/")) {
      if (
        !(await page.evaluate(
          () => document.getElementById("game-stage").children.length,
        ))
      )
        errors.push("empty stage");
      for (const key of ["ArrowLeft", "ArrowRight", "ArrowUp", " ", "Enter"])
        await page.keyboard.press(key);
      for (const [x, y] of [
        [320, 260],
        [260, 340],
        [380, 340],
        [320, 420],
      ])
        await page.mouse.click(x, y);
      await page.waitForTimeout(500);
      await page.setViewportSize({ width: 360, height: 720 });
      await page.waitForTimeout(200);
      const extra = await page.evaluate(
        () => document.documentElement.scrollWidth - innerWidth,
      );
      if (extra > 4) errors.push(`phone overflow ${extra}px`);
    }
    report.push({ slug: game.slug, errors, external: [...new Set(external)] });
    await page.close();
  } catch (error) {
    // One crashing game must not stop the run.
    report.push({
      slug: game.slug,
      errors: [error.message.split("\n")[0]],
      external: [],
    });
  }
}
await browser.close();
const bad = report.filter((r) => r.errors.length || r.external.length);
console.log(`captured ${report.length}; with problems: ${bad.length}`);
for (const b of bad)
  console.log(
    b.slug,
    JSON.stringify([...b.errors.slice(0, 3), ...b.external.slice(0, 3)]),
  );
