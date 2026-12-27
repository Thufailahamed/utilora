import { test, expect } from "@playwright/test";
import path from "node:path";

const SCREENSHOT_DIR =
  "C:/Users/itsme/.gemini/antigravity/brain/cca3d6ce-bb83-4805-93b7-d6a732d0aef2/screenshots";

const VIEWPORTS = [
  { name: "desktop-1920x1080", width: 1920, height: 1080 },
  { name: "desktop-1440x900", width: 1440, height: 900 },
  { name: "laptop-1366x768", width: 1366, height: 768 },
  { name: "tablet-768x1024", width: 768, height: 1024 },
  { name: "mobile-390x844", width: 390, height: 844 },
  { name: "mobile-360x800", width: 360, height: 800 },
];

test.describe("Utilora Watch — Phase 12 Visual & E2E Verification", () => {
  test("captures screenshots across 6 viewports with zero console/overflow/image errors", async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });
    page.on("pageerror", (err) => consoleErrors.push(err.message));

    for (const vp of VIEWPORTS) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.goto("/watch", { waitUntil: "networkidle" });

      const hasOverflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth + 2,
      );
      expect(hasOverflow, `Horizontal overflow detected at ${vp.name}`).toBe(
        false,
      );

      const brokenImages = await page.evaluate(() => {
        return Array.from(document.querySelectorAll("img"))
          .filter((img) => img.complete && img.naturalWidth === 0)
          .map((img) => img.src);
      });
      expect(brokenImages, `Broken images at ${vp.name}`).toEqual([]);

      await page.screenshot({
        path: path.join(SCREENSHOT_DIR, `watch-${vp.name}.png`),
        fullPage: false,
      });
    }

    // Also capture tools hub on desktop
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/watch/tools", { waitUntil: "networkidle" });
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, "watch-tools-1440x900.png"),
      fullPage: false,
    });

    expect(consoleErrors).toEqual([]);
  });

  test("complete user journey: keyboard search, detail, watchlist, register, migrate, stats, recommendations, tools, episode tracking, privacy", async ({
    page,
    browser,
  }) => {
    const unique = Date.now();

    // Keyboard search shortcut (Ctrl+K) + Escape
    await page.goto("/watch");
    await page.keyboard.press("Control+k");
    await expect(
      page.getByRole("dialog", { name: "Search titles" }),
    ).toBeVisible();
    await page.keyboard.press("Escape");

    // 1. Search for a movie via Discovery
    await page.goto("/watch/discover?q=Silent+Orbit");
    await expect(
      page.getByText("Chronicle of the Silent Orbit").first(),
    ).toBeVisible();

    // 2. Open movie details + browser back check
    await page.getByText("Chronicle of the Silent Orbit").first().click();
    await expect(page).toHaveURL(
      /\/watch\/movie\/chronicle-of-the-silent-orbit/,
    );
    await page.goBack();
    await expect(page).toHaveURL(/\/watch\/discover/);
    await page.goForward();

    // 3. Add to anonymous watchlist
    await page.getByLabel("Watchlist Status").selectOption("want_to_watch");
    await expect(page.getByText(/Saved locally|Synced/)).toBeVisible();

    // 4. Refresh and verify persistence
    await page.reload();
    await expect(page.getByLabel("Watchlist Status")).toHaveValue(
      "want_to_watch",
    );

    // 5. Register an account & 6. Migrate anonymous watchlist
    await page.goto("/watch/auth");
    await page.getByRole("button", { name: "Create Account" }).click();
    await page
      .locator('input[type="email"]')
      .fill(`user_${unique}@utilora.dev`);
    await page.locator('input[type="text"]').nth(0).fill(`user_${unique}`);
    await page.locator('input[type="text"]').nth(1).fill(`User ${unique}`);
    await page.locator('input[type="password"]').fill("securepass123");
    await page
      .getByRole("button", { name: /Create Account & Migrate Watchlist/i })
      .click();
    await expect(page.getByText(`@user_${unique}`)).toBeVisible();

    // Verify migrated item appears in DB-backed library
    await page.goto("/watch/library");
    await expect(page.getByText("Chronicle of the Silent Orbit")).toBeVisible();

    // 7. Mark movie as watched & 8. Verify statistics update
    await page.goto("/watch/movie/chronicle-of-the-silent-orbit");
    await page.getByLabel("Watchlist Status").selectOption("completed");
    await page.waitForTimeout(300);
    await page.goto("/watch/stats");
    await expect(
      page.getByText("Completed Titles", { exact: true }),
    ).toBeVisible();
    await expect(page.getByText("1", { exact: true }).first()).toBeVisible();

    // 9. Personalized recommendations (/watch/recommendations) & Mood (/watch/mood)
    await page.goto("/watch/recommendations");
    await expect(page.getByText("Recommended tonight")).toBeVisible();
    await page.goto("/watch/mood");
    await page.getByRole("button", { name: "Find My Next Watch" }).click();
    await expect(page.getByText("Recommended For You")).toBeVisible();

    // 10. Apply advanced filters
    await page.goto("/watch/discover?mediaType=documentary&maxRuntime=90");
    await expect(page.getByText("Beneath the Pack Ice").first()).toBeVisible();

    // 11. Track a television episode
    await page.goto("/watch/tv/glass-meridian");
    await page
      .getByRole("button", { name: /Mark Zero Margin as watched/i })
      .click();
    await expect(page.getByText(/1 \/ 4 episodes watched/)).toBeVisible();

    // Verify key new interactive tools render & compute
    await page.goto("/watch/tools/tonight");
    await page.getByRole("button", { name: /Get Tonight's Picks/i }).click();
    await expect(page.locator("article.uw-card").first()).toBeVisible();

    await page.goto("/watch/tools/compatibility");
    await expect(page.getByText(/% Taste Compatibility/)).toBeVisible();

    await page.goto("/watch/tools/bracket");
    await expect(page.getByText(/Round of/)).toBeVisible();

    // Public profile route
    await page.goto(`/watch/u/user_${unique}`);
    await expect(page.getByText(`@user_${unique}`)).toBeVisible();

    // 12. Verify private data cannot be accessed by another user (isolated context)
    const otherContext = await browser.newContext();
    const otherPage = await otherContext.newPage();
    const libRes = await otherPage.request.get("/api/watch/library");
    expect(libRes.status()).toBe(401);
    const statsRes = await otherPage.request.get("/api/watch/stats");
    expect(statsRes.status()).toBe(401);
    await otherContext.close();
  });
});
