import { test, expect, type Locator } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

test("core tool flow: search, execute, favorite, save, theme and workspace", async ({
  page,
}) => {
  await page.goto("/tools");
  await page.getByLabel("Search tools").fill("percentage");
  await page
    .getByRole("link", { name: /percentage calculator/i })
    .first()
    .click();
  await expect(page).toHaveURL(/\/calculators\/percentage$/);
  await page.getByLabel("First number").fill("20");
  await page.getByLabel("Second number").fill("150");
  await page.getByRole("button", { name: "Calculate percentage" }).click();
  await expect(page.locator(".result-hero-value")).toHaveText("30");

  const favorite = page.getByRole("button", {
    name: /Add favorite: Percentage calculator/,
  });
  await favorite.click();
  await expect(
    page.getByRole("button", { name: /Favorited: Percentage calculator/ }),
  ).toHaveAttribute("aria-pressed", "true");

  await page.getByRole("button", { name: "Save result" }).click();
  await expect(page.getByText("Saved in your local workspace.")).toBeVisible();

  const beforeTheme = await page.locator("html").getAttribute("data-theme");
  const account = page.getByRole("button", { name: "Account menu" });
  if (await account.isVisible()) await account.click();
  else await page.getByRole("button", { name: "Open navigation menu" }).click();
  await page.getByRole("button", { name: "Toggle color theme" }).click();
  const afterTheme = await page.locator("html").getAttribute("data-theme");
  expect(afterTheme).not.toBe(beforeTheme);
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", afterTheme!);

  await page.goto("/workspace/saved");
  await expect(
    page.getByRole("heading", { name: "Percentage calculator" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "View output" }).click();
  await expect(page.locator(".workspace-item-preview pre")).toContainText("30");
  await page
    .getByRole("button", { name: "Delete Percentage calculator" })
    .click();
  await page.getByRole("button", { name: "Delete calculation" }).click();
  await expect(page.getByText("No saved calculations yet")).toBeVisible();
});

test("homepage has no automatically detected accessibility violations", async ({
  page,
}) => {
  await page.goto("/");
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  expect(results.violations).toEqual([]);
});

test("visited public tool remains available offline", async ({
  page,
  context,
}) => {
  await page.goto("/");
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.reload();
  await page.goto("/calculators/percentage");
  await page.reload();
  await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller));
  // Lazy execution/result chunks are warmed after hydration; wait until they
  // are cached before simulating going offline.
  await page.waitForFunction(
    () => document.documentElement.dataset.toolWarmed === "true",
  );
  await context.setOffline(true);
  try {
    await page.reload();
    await page.getByRole("button", { name: "Calculate percentage" }).click();
    await expect(page.locator(".result-hero-value")).toHaveText("30");
  } finally {
    await context.setOffline(false);
  }
});

test("tools directory syncs filters, views and search with the URL", async ({
  page,
}) => {
  await page.goto("/tools");
  await expect(page.locator("article.tool-card")).toHaveCount(24);
  const mobileFilterToggle = page.getByRole("button", { name: "Filters" });
  if (await mobileFilterToggle.isVisible().catch(() => false)) {
    await mobileFilterToggle.click();
  }
  await page
    .locator(".filter-panel")
    .getByRole("button", { name: /^Developer/ })
    .click();
  await expect(page).toHaveURL(/category=developer/);
  await expect(page.locator("article.tool-card")).toHaveCount(13);

  await page.getByRole("button", { name: "List view" }).click();
  await expect(page).toHaveURL(/view=list/);
  await expect(page.locator(".tool-grid")).toHaveClass(/is-list/);

  await page.getByLabel("Search tools").fill("JSON");
  await expect(page).toHaveURL(/q=JSON/);
  await expect(page.locator("article.tool-card").first()).toBeVisible();
  const jsonResultCount = await page.locator("article.tool-card").count();
  expect(jsonResultCount).toBeGreaterThanOrEqual(1);
  await page.reload();
  await expect(page.getByLabel("Search tools")).toHaveValue("JSON");
  await expect(page.locator("article.tool-card")).toHaveCount(jsonResultCount);
  await expect(
    page.getByRole("link", { name: /JSON formatter/ }),
  ).toBeVisible();

  await page.getByRole("button", { name: "Clear search" }).click();
  await expect(page.locator("article.tool-card")).toHaveCount(13);
});

test("command palette supports keyboard search, navigation and escape", async ({
  page,
}) => {
  await page.goto("/");
  await page.keyboard.press("Control+K");
  const dialog = page.getByRole("dialog", { name: "Universal search" });
  await expect(dialog).toBeVisible();
  const input = dialog.getByRole("combobox", { name: "Search ZappyKit" });
  await expect(input).toBeFocused();
  await input.fill("percent");
  await expect(
    dialog.getByRole("option", { name: /Percentage calculator/ }),
  ).toBeVisible();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/calculators\/percentage$/);

  await page.goto("/");
  await page.keyboard.press("Control+K");
  await expect(
    page.getByRole("dialog", { name: "Universal search" }),
  ).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(
    page.getByRole("dialog", { name: "Universal search" }),
  ).toHaveCount(0);
});

test("mobile website drawer opens category navigation", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page.getByRole("button", { name: "Open navigation menu" }).click();
  const drawer = page.getByRole("dialog", { name: "Site navigation" });
  await expect(drawer).toBeVisible();
  await drawer.getByText("Calculations & conversions").click();
  await drawer
    .getByRole("link", { name: /Calculators/ })
    .first()
    .click();
  await expect(page).toHaveURL(/\/calculators$/);
  await expect(drawer).toHaveCount(0);
});

test("search page supports highlighted results, filters and empty states", async ({
  page,
}) => {
  await page.goto("/search?q=qr");
  await expect(
    page.getByRole("link", { name: /QR code generator/ }),
  ).toBeVisible();
  await expect(page.locator("mark").first()).toBeVisible();
  await expect(page.getByText(/results? for/)).toBeVisible();

  await page.getByLabel("Search tools").fill("zzzzzz");
  await expect(page.getByText(/No tools match/)).toBeVisible();
  await page.getByRole("button", { name: "Clear search" }).click();
  await expect(page.getByText("Suggested searches")).toBeVisible();
});

test("audio is published and planned categories stay noindex", async ({
  page,
}) => {
  const audio = await page.goto("/audio");
  expect(audio?.status()).toBe(200);
  await expect(page.locator('meta[name="robots"]')).not.toHaveAttribute(
    "content",
    /noindex/,
  );
  await expect(
    page.locator('a[href="/audio/audio-trimmer"]').first(),
  ).toBeVisible();

  const studio = await page.goto("/studio");
  expect(studio?.status()).toBe(200);
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
    "content",
    /noindex/,
  );
  await expect(page.getByText("0 published tools")).toBeVisible();
  await expect(
    page.getByText("Nothing is published in this division yet"),
  ).toBeVisible();
  await expect(page.locator("article.tool-card")).toHaveCount(0);
});

test("workflow can be created, executed and inspected", async ({ page }) => {
  await page.goto("/workflows/new");
  await page.getByLabel("Workflow name").fill("Release check");
  await page.getByRole("button", { name: "Save workflow locally" }).click();
  await expect(page).toHaveURL(/\/workflows\/[0-9a-z-]+$/);
  await expect(
    page.getByRole("heading", { name: "Release check" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Format and checksum" }).click();
  await expect(page.getByText("Completed", { exact: true })).toBeVisible();
  await expect(page.locator(".code-output").nth(1)).toContainText(
    /[0-9a-f]{64}/,
  );
  await page.getByRole("link", { name: "Execution history" }).first().click();
  await expect(
    page.getByRole("heading", { name: "Release check" }),
  ).toBeVisible();
  await expect(page.locator(".data-table tbody tr")).toHaveCount(1);
  await page.getByRole("button", { name: "Clear history" }).click();
  await page.getByRole("button", { name: "Clear history" }).last().click();
  await expect(page.getByText("No executions recorded yet")).toBeVisible();
});

test("primary menus stay within the viewport and return focus on Escape", async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, "The mobile header uses the drawer");
  await page.emulateMedia({ reducedMotion: "reduce", colorScheme: "dark" });
  await page.goto("/agents");
  const header = page.locator(".site-header");
  const nav = header.getByRole("navigation", { name: "Primary" });
  for (const width of [1041, 1181, 1470]) {
    await page.setViewportSize({ width, height: 520 });
    await expect(
      header.getByRole("button", { name: "Account menu" }),
    ).toBeInViewport({ ratio: 1 });
    for (const trigger of await nav.getByRole("button").all()) {
      await trigger.hover();
      const panel = nav.getByRole("region");
      await expect(panel).toHaveCSS("animation-name", "none");
      await expect(panel).toBeInViewport({ ratio: 1 });
      await trigger.click();
      await expect(panel).toBeVisible();
      await panel.getByRole("link").first().hover();
      await page.keyboard.press("Escape");
      await expect(panel).toHaveCount(0);
      await expect(trigger).toBeFocused();
    }
  }
  await nav.getByRole("button", { name: "Home" }).press("Enter");
  await expect(nav.getByRole("region")).toBeVisible();
  const scan = await new AxeBuilder({ page }).include(".site-header").analyze();
  expect(scan.violations).toEqual([]);
});

test("examples describe file contents instead of printing them", async ({
  page,
  request,
}) => {
  for (const path of [
    "/developers/tools/video_trim_planner",
    "/agents/tools/video_trim_planner",
    "/video/video-trim-planner",
  ]) {
    const response = await request.get(path);
    expect(response.status(), path).toBe(200);
    expect((await response.body()).length, path).toBeLessThan(600_000);
  }
  await page.goto("/developers/tools/video_trim_planner");
  await expect(
    page.getByText("file contents as a list of numbers").first(),
  ).toBeVisible();
});

/** The notice exists only in builds with analytics or adverts set up. */
async function skipWithoutNotice(notice: Locator) {
  const shown = await notice.waitFor({ timeout: 5000 }).then(
    () => true,
    () => false,
  );
  test.skip(!shown, "This build has no cookie notice");
}

test("the homepage blur stays below the cookie notice", async ({ page }) => {
  await page.goto("/");
  const notice = page.getByRole("region", { name: "Privacy consent" });
  await skipWithoutNotice(notice);
  // The blur ignores the pointer. Let it take part, to see which is on top.
  await page.addStyleTag({
    content: ".hm-melt, .hm-melt i { pointer-events: auto !important; }",
  });
  const covered = await notice.evaluate((element) =>
    [...element.querySelectorAll("a, button")]
      .filter((control) => {
        const box = control.getBoundingClientRect();
        const hit = document.elementFromPoint(
          box.left + box.width / 2,
          box.top + box.height / 2,
        );
        return !control.contains(hit);
      })
      .map((control) => control.textContent),
  );
  expect(covered).toEqual([]);
});

test("the cookie notice leaves the lower menu of Play free", async ({
  page,
}) => {
  await page.goto("/play");
  const notice = page.getByRole("region", { name: "Privacy consent" });
  await skipWithoutNotice(notice);
  const menu = page.getByRole("navigation", { name: "Play shortcuts" });
  for (const [width, height] of [
    [320, 568],
    [412, 839],
    [820, 1180],
  ] as const) {
    await page.setViewportSize({ width, height });
    await expect(menu).toBeInViewport({ ratio: 1 });
    const [above, below] = [
      await notice.boundingBox(),
      await menu.boundingBox(),
    ];
    expect(above!.y).toBeGreaterThan(0);
    expect(above!.y + above!.height).toBeLessThan(below!.y);
  }
});
