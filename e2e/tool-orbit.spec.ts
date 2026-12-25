import { test, expect } from "@playwright/test";

test("category shortcuts respect pause, keyboard focus and reduced motion", async ({
  page,
  isMobile,
}) => {
  await page.goto("/");
  const shortcuts = page.getByRole("navigation", {
    name: "Category shortcuts",
  });
  const images = shortcuts.locator('[data-category="image"]');
  await expect(images).toHaveAttribute("href", "/image");
  const tile = images.locator(".tool-icon");
  const pause = shortcuts.getByRole("checkbox", {
    name: "Pause icon animations",
  });
  if (!isMobile) {
    await expect(tile).toHaveCSS("animation-name", "key-float");
    await pause.focus();
    await page.keyboard.press("Space");
    await expect(tile).toHaveCSS("animation-play-state", "paused");
    await expect(shortcuts.locator(".orbit-core svg")).toHaveCSS(
      "animation-play-state",
      "paused",
    );
    await page.keyboard.press("Space");
    await expect(tile).toHaveCSS("animation-play-state", "running");
  } else {
    await expect(pause).toBeHidden();
  }
  await images.focus();
  await expect(images.locator(".orbit-label")).toHaveCSS("opacity", "1");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(tile).toHaveCSS("animation-name", "none");
  await expect(pause).toBeHidden();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/image$/);
});

test("home gallery artwork loads and both hero actions work", async ({
  page,
}) => {
  await page.goto("/");
  const gallery = page.getByRole("navigation", { name: "Category shortcuts" });
  const pictures = gallery.locator("img");
  await expect(pictures).toHaveCount(6);
  await expect
    .poll(() =>
      pictures.evaluateAll((nodes) =>
        nodes.every((node) => (node as HTMLImageElement).naturalWidth > 0),
      ),
    )
    .toBe(true);
  const search = page.getByRole("button", {
    name: "Search tools",
    exact: true,
  });
  await search.click();
  const dialog = page.getByRole("dialog", { name: "Universal search" });
  await expect(dialog).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await page.getByRole("link", { name: "Explore tools", exact: true }).click();
  await expect(page).toHaveURL(/\/tools$/);
});
