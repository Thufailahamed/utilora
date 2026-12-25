import { test, expect } from "@playwright/test";
import { registry } from "../packages/tool-registry/index";

test("each published workbench fits its viewport and exposes a primary action", async ({
  page,
  isMobile,
}) => {
  test.setTimeout(3_600_000);
  const widths = isMobile ? [390, 320] : [1366, 940];
  // Optional shard filter so a heavily loaded machine can sweep in parts:
  // UTILORA_SWEEP_CATEGORIES=daily,finance
  const only = process.env.UTILORA_SWEEP_CATEGORIES?.split(",")
    .map((value) => value.trim())
    .filter(Boolean);
  const tools = only
    ? registry.filter((tool) => only.includes(tool.category))
    : registry;
  let swept = 0;
  for (const tool of tools) {
    swept += 1;
    if (swept % 25 === 0) console.log(`swept ${swept}/${tools.length}`);
    const route = `/${tool.category}/${tool.slug}`;
    await test.step(route, async () => {
      await page.goto(route, { waitUntil: "domcontentloaded" });
      // A streaming page can briefly hold the heading twice.
      await expect(page.locator("h1").first()).toHaveText(tool.name);
      await expect(
        page
          .locator(
            tool.category === "pdf"
              ? ".pt-choose, .pt-run"
              : '.tool-run-row button[type="submit"]',
          )
          .first(),
      ).toBeVisible();
      await page.evaluate(() => document.fonts.ready);
      for (const width of widths) {
        await page.setViewportSize({ width, height: isMobile ? 844 : 960 });
        const clipped = await page.evaluate(() => {
          const issues: string[] = [];
          if (document.documentElement.scrollWidth > innerWidth + 1)
            issues.push("page");
          for (const el of document.querySelectorAll(
            ".tool-page-actions > button, .tool-workbench button, .pt button, .tool-panel, .tool-panel-head, .tool-fields, .tool-form",
          )) {
            if (el.clientWidth && el.scrollWidth > el.clientWidth + 2)
              issues.push(el.className);
          }
          return issues;
        });
        expect.soft(clipped, `${route} at ${width}px`).toEqual([]);
      }
    });
  }
});
