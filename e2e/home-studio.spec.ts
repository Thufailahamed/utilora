import { expect, test } from "@playwright/test";

test("preview effects, adjust the split by keyboard and open tool search", async ({
  page,
}) => {
  await page.goto("/");
  const preview = page.getByRole("region", { name: "Try an edit." });
  const sepia = preview.getByRole("button", { name: "Sepia" });
  await sepia.click();
  await expect(sepia).toHaveAttribute("aria-pressed", "true");
  await expect(preview.getByRole("link")).toHaveAttribute(
    "href",
    "/image/sepia",
  );
  const slider = preview.getByRole("slider");
  await slider.press("Home");
  await slider.press("ArrowRight");
  await expect(slider).toHaveAttribute(
    "aria-valuetext",
    "1% original, 99% Sepia",
  );
  await page.locator(".studio-end button").click();
  await expect(
    page.getByRole("dialog", { name: "Universal search" }),
  ).toBeVisible();
});

test("category cursor follows the pointer and respects motion preferences", async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, "Touchscreens use native controls");
  await page.goto("/");
  const image = page.locator('.orbit-link[data-category="image"]');
  await image.hover();
  const pointer = page.locator(".studio-pointer");
  await expect(pointer).toBeVisible();
  await expect(pointer).toContainText(/\d+ tools/);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(pointer).toBeHidden();
});
