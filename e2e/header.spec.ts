import { expect, test } from "@playwright/test";

test("menus open on hover, follow the pointer and close on leave", async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, "The mobile header uses the drawer");
  await page.goto("/pricing");
  const header = page.locator(".site-header");
  const nav = header.getByRole("navigation", { name: "Primary" });
  await nav.getByRole("button", { name: "Tools" }).hover();
  const tools = nav.getByRole("region", { name: "Tools menu" });
  await expect(tools).toBeVisible();
  // The sheet covers the 80px header plus the open menu.
  await expect
    .poll(() =>
      header.evaluate((el) => {
        const height = (s: string) =>
          el.querySelector<HTMLElement>(s)!.offsetHeight;
        return height(".sh-sheet") - height(".sh-menu");
      }),
    )
    .toBe(80);
  // Pointing at one row quiets the others.
  await tools.getByRole("link", { name: /^PDF/ }).hover();
  const color = (at: number) =>
    tools
      .locator(".sh-row-title")
      .nth(at)
      .evaluate((el) => getComputedStyle(el).color);
  await expect
    .poll(async () => (await color(0)) === (await color(1)))
    .toBe(false);
  await nav.getByRole("button", { name: "Developers" }).hover();
  await expect(
    nav.getByRole("region", { name: "Developers menu" }),
  ).toBeVisible();
  await expect(tools).toHaveCount(0);
  await page.mouse.move(640, 880);
  await expect(nav.getByRole("region")).toHaveCount(0);
});

test("account menu replaces an open menu", async ({ page, isMobile }) => {
  test.skip(isMobile, "The mobile header uses the drawer");
  await page.goto("/pricing");
  const nav = page.getByRole("navigation", { name: "Primary" });
  await nav.getByRole("button", { name: "Design" }).click();
  await expect(nav.getByRole("region")).toBeVisible();
  await page.getByRole("button", { name: "Account menu" }).click();
  await expect(page.getByRole("menu")).toBeVisible();
  await expect(nav.getByRole("region")).toHaveCount(0);
});

test("every menu link opens a page", async ({ page, request, isMobile }) => {
  test.skip(isMobile, "The mobile header uses the drawer");
  await page.goto("/pricing");
  const nav = page.getByRole("navigation", { name: "Primary" });
  const hrefs = new Set<string>();
  for (const name of ["Tools", "Design", "Home", "Developers"]) {
    await nav.getByRole("button", { name }).press("Enter");
    const panel = nav.getByRole("region", { name: `${name} menu` });
    await expect(panel).toBeVisible();
    for (const href of await panel
      .getByRole("link")
      .evaluateAll((all) => all.map((a) => a.getAttribute("href")!)))
      hrefs.add(href);
  }
  expect(hrefs.size).toBeGreaterThan(25);
  for (const href of hrefs)
    expect((await request.get(href)).status(), href).toBe(200);
});

test("the drawer opens search and keeps the header bar", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/pricing");
  await page.getByRole("button", { name: "Open navigation menu" }).click();
  const drawer = page.getByRole("dialog", { name: "Site navigation" });
  await expect(
    drawer.getByRole("button", { name: "Close navigation menu" }),
  ).toBeFocused();
  await drawer.getByRole("button", { name: "Search", exact: true }).click();
  await expect(drawer).toHaveCount(0);
  await expect(
    page.getByRole("dialog", { name: "Universal search" }),
  ).toBeVisible();
});

test("the theme toggle is in the account menu or the drawer", async ({
  page,
  isMobile,
}) => {
  await page.goto("/pricing");
  const html = page.locator("html");
  const before = await html.getAttribute("data-theme");
  await page
    .getByRole("button", {
      name: isMobile ? "Open navigation menu" : "Account menu",
    })
    .click();
  await page.getByRole("button", { name: "Toggle color theme" }).click();
  await expect(html).not.toHaveAttribute("data-theme", before!);
});
