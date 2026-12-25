// Every game must load inside the site player and complete the SDK handshake,
// and the Play pages must not overflow on a phone. Needs both servers running.
import { readFileSync } from "node:fs";
import { chromium } from "@playwright/test";

const site = process.env.SITE_URL ?? "http://localhost:3060";
const games = JSON.parse(
  readFileSync(
    new URL("../../web/lib/play/registry.generated.json", import.meta.url),
    "utf8",
  ),
);
const browser = await chromium.launch({ channel: "chrome" });
const failures = [];
const check = (ok, message) => ok || failures.push(message);

const desktop = await browser.newPage({
  viewport: { width: 1360, height: 860 },
});
// A dev server compiles each route on first visit.
desktop.setDefaultNavigationTimeout(180_000);
for (const game of games) {
  await desktop.goto(`${site}/play/${game.slug}`, { waitUntil: "load" });
  if (game.heavy) await desktop.locator(".pl-start").click();
  const loaded = await desktop
    .locator(".pl-stage iframe")
    .waitFor({ timeout: 60_000 })
    .then(() =>
      desktop
        .locator(".pl-loading")
        .waitFor({ state: "detached", timeout: 20_000 }),
    )
    .then(
      () => true,
      () => false,
    );
  check(loaded, `${game.slug}: no ready message from the game`);
}

// Real interaction: keys reach 2048 and the score comes back through the SDK.
await desktop.goto(`${site}/play/2048`);
const frame = desktop.frameLocator(".pl-stage iframe");
await frame.locator(".tile").first().waitFor();
await frame.locator("body").click({ position: { x: 20, y: 20 } });
for (let i = 0; i < 40; i++)
  await desktop.keyboard.press(
    ["ArrowLeft", "ArrowUp", "ArrowRight", "ArrowDown"][i % 4],
  );
check(
  await desktop
    .locator(".pl-best")
    .waitFor({ timeout: 8000 })
    .then(
      () => true,
      () => false,
    ),
  "2048: high score did not reach the page",
);

// Favorites and recents persist.
await desktop.locator(".pl-toolbar .pl-tool[aria-pressed]").first().click();
await desktop.goto(`${site}/play/favorites`);
await desktop
  .locator(".pl-card")
  .first()
  .waitFor({ timeout: 15_000 })
  .catch(() => {});
check(
  (await desktop.locator(".pl-card").count()) === 1,
  "favorites: saved game missing",
);
await desktop.goto(`${site}/play/games?q=sudok`);
await desktop.waitForTimeout(800);
check(
  (await desktop.locator(".pl-card").count()) >= 2,
  "search: expected two sudoku games",
);

const phone = await browser.newPage({
  viewport: { width: 375, height: 740 },
  hasTouch: true,
  isMobile: true,
});
for (const path of [
  "/play",
  "/play/games",
  "/play/chess",
  "/play/credits",
  "/play/category/puzzle",
]) {
  // A dev server can abort the first navigation while it compiles the route.
  await phone.goto(`${site}${path}`).catch(() => phone.goto(`${site}${path}`));
  await phone.waitForTimeout(500);
  const extra = await phone.evaluate(
    () => document.documentElement.scrollWidth - innerWidth,
  );
  check(extra <= 1, `${path}: ${extra}px horizontal overflow on a phone`);
}
await phone.goto(`${site}/play/chess`);
await phone.waitForTimeout(2500);
await phone
  .screenshot({ path: process.env.SHOT ?? "/dev/null", type: "jpeg" })
  .catch(() => {});

await browser.close();
console.log(
  failures.length ? failures.join("\n") : `ok: ${games.length} games`,
);
process.exit(failures.length ? 1 : 0);
