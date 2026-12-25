import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
test("Discover search, profiles and local workspace", async ({ page }) => {
  await page.goto("/discover", { waitUntil: "domcontentloaded" });
  await expect(
    page.getByRole("searchbox", { name: "Search websites and apps" }),
  ).toBeEnabled({ timeout: 30000 });
  const search = page.getByRole("searchbox", {
    name: "Search websites and apps",
  });
  await search.fill("free alternatives to Photoshop");
  await expect(page.locator(".dc-card")).toContainText(["Photopea"]);
  await page.getByRole("button", { name: "Save Photopea" }).click();
  await page.getByRole("button", { name: "Compare Photopea" }).click();
  await page.getByRole("link", { name: "About Photopea" }).click();
  await expect(
    page.getByRole("heading", { name: "How to use Photopea" }),
  ).toBeVisible();
  await page.goto("/discover/favorites", { waitUntil: "domcontentloaded" });
  await expect(page.locator(".dc-card").first()).toContainText("Photopea");
  await page.goto("/discover/compare", { waitUntil: "domcontentloaded" });
  await expect(page.locator("table")).toContainText("Photopea");
  await page.getByRole("button", { name: "Compare The Aviator" }).click();
  await expect(page.locator("table")).toContainText("The Aviator");
});
async function pick(page: Page, menu: string, option: string) {
  const bar = page.getByRole("group", { name: "Filter websites" });
  const trigger = bar.locator(".dc-menu > button", { hasText: menu });
  await expect(trigger).toBeEnabled({ timeout: 30000 });
  await trigger.click();
  await bar
    .getByRole("group", { name: menu + " options" })
    .getByRole("button", { name: option, exact: true })
    .click();
}
test("Discover filter menus and homepage thumbnails", async ({ page }) => {
  await page.goto("/discover", { waitUntil: "domcontentloaded" });
  await pick(page, "Category", "Games & entertainment");
  await pick(page, "Awards", "Awwwards");
  await expect(page.locator(".dc-card")).toHaveCount(1);
  await expect(page.locator(".dc-card")).toContainText("The Aviator");
  await page.getByRole("button", { name: "Reset filters (2)" }).click();
  await expect(page.locator(".dc-spotlight")).toContainText("The Aviator");
  await expect(page.locator(".dc-card")).toHaveCount(10);
  await page.getByRole("button", { name: "Category", exact: true }).click();
  await page.getByLabel("Search category options").fill("travel");
  await expect(
    page.locator(".dc-menu .dc-options:visible li button"),
  ).toHaveCount(1);
  await page.keyboard.press("Escape");
  await expect(
    page.getByRole("button", { name: "Category", exact: true }),
  ).toBeFocused();
  await page.getByRole("button", { name: "More", exact: true }).click();
  await pick(page, "Preview", "Homepage screenshot");
  await page.getByLabel("Sort websites").selectOption("Name");
  await expect(page.locator(".dc-card").first()).toContainText(
    "2027 Design Report",
  );
  await expect(page.locator(".dc-preview img")).toHaveCount(10);
  for (const img of await page.locator(".dc-preview img").all()) {
    await img.scrollIntoViewIfNeeded();
    await expect
      .poll(() => img.evaluate((el: HTMLImageElement) => el.naturalWidth))
      .toBe(960);
  }
});
test("Discover category tiles open a filtered gallery", async ({ page }) => {
  await page.goto("/discover/categories", { waitUntil: "domcontentloaded" });
  await page.getByRole("link", { name: /^Travel & maps/ }).click();
  await expect(
    page.getByRole("heading", { level: 1, name: /Travel & maps/ }),
  ).toBeVisible({ timeout: 30000 });
  await expect(page.locator(".dc-card")).toHaveCount(10);
  await expect(page.locator(".dc-preview").first()).toBeVisible();
  // Subjects recorded with the newer listings appear as categories too.
  await page.goto("/discover?subject=Real+estate", {
    waitUntil: "domcontentloaded",
  });
  await expect(
    page.getByRole("heading", { level: 1, name: /Real estate/ }),
  ).toBeVisible({ timeout: 30000 });
});
test("Discover layout, views and accessibility", async ({ page }) => {
  await page.goto("/discover/inspiration", { waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: "More", exact: true }).click();
  await pick(page, "Technology", "WebGL");
  await expect(page.locator(".dc-card")).toHaveCount(2);
  for (const view of ["list", "compact", "grid"]) {
    await page.getByRole("button", { name: view + " view" }).click();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
  }
  await page.getByRole("button", { name: "Category", exact: true }).click();
  const result = await new AxeBuilder({ page })
    .include(".discover")
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  expect(
    result.violations.map((v) => [v.id, v.nodes.map((n) => n.target)]),
  ).toEqual([]);
});
test("Discover profiles show the measured design theme", async ({ page }) => {
  await page.goto("/discover/site/loopsii", { waitUntil: "domcontentloaded" });
  await expect(
    page.getByRole("heading", { name: "Design theme" }),
  ).toBeVisible();
  await expect(page.locator(".dc-faces")).toContainText("Saans");
  await expect(page.locator(".dc-theme")).toContainText("Astro");
  await expect(async () => {
    await page.getByRole("button", { name: /^Background #/ }).click();
    await expect(page.locator(".dc-copied")).toContainText(/#[0-9a-f]{6}/, {
      timeout: 1000,
    });
  }).toPass();
  for (const img of await page.locator(".dc-phone, .dc-views img").all()) {
    await img.scrollIntoViewIfNeeded();
    await expect
      .poll(() => img.evaluate((el: HTMLImageElement) => el.naturalWidth))
      .toBeGreaterThan(500);
  }
  await page.goto("/discover/site/neal-fun", { waitUntil: "domcontentloaded" });
  await expect(
    page.getByRole("heading", { name: "At a glance" }),
  ).toBeVisible();
  await expect(page.locator(".dc-theme")).toHaveCount(0);
});
for (const colorScheme of ["light", "dark"] as const)
  test(
    "Discover pages stay accessible in the " + colorScheme + " theme",
    async ({ page }) => {
      await page.emulateMedia({ colorScheme, reducedMotion: "reduce" });
      for (const path of [
        "",
        "/categories",
        "/collections",
        "/site/photopea",
        "/site/coolors",
      ]) {
        await page.goto("/discover" + path, { waitUntil: "domcontentloaded" });
        await expect(page.locator(".discover h1")).toBeVisible();
        await expect(page.locator("html")).toHaveAttribute(
          "data-theme",
          colorScheme,
        );
        const { violations } = await new AxeBuilder({ page })
          .include(".discover")
          .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
          .analyze();
        expect(
          violations.map((v) => [path, v.id, v.nodes.map((n) => n.target)]),
        ).toEqual([]);
        expect(
          await page.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
        ).toBe(true);
      }
    },
  );
