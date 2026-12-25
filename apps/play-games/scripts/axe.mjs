// Automated accessibility rules on the Play pages, dark and light, desktop and phone.
import AxeBuilder from "@axe-core/playwright";
import { chromium } from "@playwright/test";

const site = process.env.SITE_URL ?? "http://localhost:3060";
const browser = await chromium.launch({ channel: "chrome" });
let found = 0;
for (const [colorScheme, width] of [
  ["dark", 1280],
  ["light", 375],
]) {
  const context = await browser.newContext({
    colorScheme,
    viewport: { width, height: 860 },
  });
  const page = await context.newPage();
  page.setDefaultNavigationTimeout(180_000);
  for (const path of [
    "",
    "/games?q=sudok",
    "/daily",
    "/profile",
    "/leaderboards",
    "/policies",
    "/category/action",
    "/collection/two-player",
    "/chess",
  ]) {
    await page.goto(`${site}/play${path}`);
    await page.waitForTimeout(2500);
    const { violations } = await new AxeBuilder({ page })
      .include(".pl")
      .exclude("iframe")
      .analyze();
    for (const v of violations) {
      found++;
      console.log(
        `${colorScheme} ${width} /play${path}: ${v.id} (${v.nodes.length}) ${v.nodes[0].target.join(" ")}`,
      );
    }
  }
  await context.close();
}
await browser.close();
console.log(found ? `${found} violations` : "no violations");
process.exit(found ? 1 : 0);
