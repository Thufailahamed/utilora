// End-to-end check of profiles, scores, reports, daily progress, online play,
// layout and offline use. Needs the site (with UTILORA_PLAY_API_URL), the Play
// API and the games origin running.
import { chromium } from "@playwright/test";

const site = process.env.SITE ?? "http://localhost:3060";
const browser = await chromium.launch({ channel: "chrome" });
let failed = 0;
const check = (ok, message) => {
  console.log(`${ok ? "ok  " : "FAIL"} ${message}`);
  if (!ok) failed++;
};
async function open(viewport = { width: 1280, height: 860 }) {
  const context = await browser.newContext({ viewport });
  const page = await context.newPage();
  page.setDefaultTimeout(30_000);
  page.on("dialog", (d) => d.accept());
  return { context, page };
}
const game = async (page, slug) => {
  await page.goto(`${site}/play/${slug}`, { waitUntil: "load" });
  await page.locator(".pl-stage iframe").waitFor();
  await page.locator(".pl-loading").waitFor({ state: "detached" });
  return page.frameLocator(".pl-stage iframe");
};
const step = async (name, work) => {
  try {
    await work();
  } catch (error) {
    check(false, `${name}: ${error.message.slice(0, 900)}`);
  }
};

const a = await open();
const name = `Tester ${Date.now() % 100000}`;
let key = "";

await step("profile", async () => {
  await a.page.goto(`${site}/play/profile`, { waitUntil: "networkidle" });
  await a.page.getByLabel("Public name").fill(name);
  await a.page.getByRole("button", { name: "Create profile" }).click();
  key = await a.page.locator(".pl-key code").innerText();
  check(key.length >= 40, "profile created and key shown once");
  const stored = await a.page.evaluate(() => JSON.stringify(localStorage));
  check(!stored.includes(key), "key is not kept in localStorage");
});

await step("leaderboard", async () => {
  const frame = await game(a.page, "2048");
  await a.page.waitForTimeout(6000);
  await frame.locator("body").click();
  for (let i = 0; i < 40; i++)
    await a.page.keyboard.press(
      ["ArrowLeft", "ArrowUp", "ArrowRight", "ArrowDown"][i % 4],
    );
  await a.page.locator(".pl-best").waitFor();
  await a.page.waitForTimeout(2500);
  await a.page.getByRole("button", { name: "All time" }).click();
  await a.page.locator(".pl-board li", { hasText: name }).waitFor();
  check(true, "score reached the leaderboard");
  await a.page.getByRole("button", { name: `Favorite 2048` }).first().click();
});

await step("report", async () => {
  await a.page.getByRole("button", { name: "Report", exact: true }).click();
  await a.page.getByRole("button", { name: "Send" }).click();
  await a.page.getByText("The report was sent").waitFor();
  check(true, "problem report sent");
});

await step("sync", async () => {
  await a.page.waitForTimeout(3500);
  const b = await open();
  await b.page.goto(`${site}/play/profile`, { waitUntil: "networkidle" });
  await b.page.getByLabel("Profile key").fill(key);
  await b.page.getByRole("button", { name: "Sign in" }).click();
  await b.page.getByText(`Signed in as`).waitFor();
  const favorites = await b.page.evaluate(() =>
    localStorage.getItem("play.favorites"),
  );
  check(favorites?.includes("2048"), "favorites followed to a second browser");
  await b.context.close();
});

await step("daily", async () => {
  const frame = await game(a.page, "mini-sudoku");
  await frame.locator("body").evaluate(() =>
    window.Utilora.emit("daily", {
      diff: "easy",
      date: new Date().toISOString().slice(0, 10),
    }),
  );
  await a.page.goto(`${site}/play/daily`, { waitUntil: "networkidle" });
  await a.page.locator(".pl-done", { hasText: "Solved" }).first().waitFor();
  check(true, "a solved daily board shows on the daily page");
});

await step("online", async () => {
  const host = await open();
  const h = await game(host.page, "tic-tac-toe");
  // First visits show the rules sheet; close it as a player would.
  await h.locator(".man-backdrop").waitFor();
  await h.locator("body").press("Escape");
  await h.locator("#mode").selectOption("online");
  const invite = h.locator(".net-row input[readonly]").first();
  await invite.waitFor();
  const link = await invite.inputValue();
  check(
    link.startsWith(`${site}/play/tic-tac-toe#join=`),
    "invite link points at the site page",
  );
  const guest = await open();
  await guest.page.goto(link, { waitUntil: "load" });
  const g = guest.page.frameLocator(".pl-stage iframe");
  const reply = g.locator(".net-row input[readonly]").first();
  await reply.waitFor();
  await g.locator("body").press("Escape");
  await h.locator("#net-reply").fill(await reply.inputValue());
  await h.getByRole("button", { name: "connect" }).click();
  await h.getByText("Connected.").waitFor();
  await h.locator("#board > *").nth(4).click();
  await g.locator("#board > *").nth(4).filter({ hasText: /\S/ }).waitFor();
  check(true, "two browsers connected and a move arrived");
  await host.context.close();
  await guest.context.close();
});

await step("layout", async () => {
  const phone = await open({ width: 375, height: 760 });
  for (const path of [
    "",
    "/daily",
    "/profile",
    "/leaderboards",
    "/policies",
    "/games",
    "/chess",
  ]) {
    await phone.page.goto(`${site}/play${path}`, { waitUntil: "load" });
    await phone.page.waitForTimeout(700);
    const extra = await phone.page.evaluate(
      () => document.documentElement.scrollWidth - innerWidth,
    );
    check(extra <= 1, `no sideways scroll at 375px: /play${path}`);
  }
  check(
    await phone.page.locator(".pl-bottom").isVisible(),
    "bottom bar on phones",
  );
  await phone.context.close();
});

await step("offline", async () => {
  const page = await a.context.newPage();
  const url = "http://localhost:3061/wg/snake/index.html";
  await page.goto(url);
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.waitForTimeout(500);
  await page.reload();
  await a.context.setOffline(true);
  await page.reload();
  check(
    (await page.locator("canvas").count()) > 0,
    "visited game opens offline",
  );
  await a.context.setOffline(false);
});

await step("cleanup", async () => {
  await a.page.goto(`${site}/play/profile`, { waitUntil: "networkidle" });
  await a.page.getByRole("button", { name: "Delete profile" }).click();
  await a.page.getByRole("button", { name: "Create profile" }).waitFor();
  check(true, "profile deleted");
});

await browser.close();
console.log(failed ? `${failed} failed` : "all passed");
process.exit(failed ? 1 : 0);
