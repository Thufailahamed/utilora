import { readFile } from "node:fs/promises";
import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import catalog from "../packages/tool-registry/gradients/catalog.json" with { type: "json" };

const raster = catalog.find((g) => g.source === "rayst")!;
const noOverflow = () =>
  document.documentElement.scrollWidth <= window.innerWidth + 1;

test("gallery search, favorites, viewer and bulk download", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  await page.goto("/gradients", { waitUntil: "networkidle" });
  const cards = page.locator(".grad-grid > li");
  await expect(page.getByRole("status").first()).toContainText("designs");
  await expect(cards).toHaveCount(36);
  // Lazy images only load once on screen.
  const art = cards.first().locator("img");
  await art.evaluate((i) => i.scrollIntoView({ block: "center" }));
  await expect
    .poll(() => art.evaluate((i: HTMLImageElement) => i.naturalWidth))
    .toBeGreaterThan(0);
  await page.getByRole("searchbox").fill("sunrise drift");
  await expect(cards).toHaveCount(1);
  await page.getByRole("button", { name: "Favorite Sunrise Drift" }).click();
  await page.getByRole("searchbox").fill("");
  await page.getByRole("button", { name: "Favorites", exact: true }).click();
  await expect(cards).toHaveCount(1);
  await page.getByRole("button", { name: /Preview Sunrise/ }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toBeHidden();
  await page.getByRole("checkbox", { name: /Select Sunrise/ }).check();
  const [file] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: "Download 1 as CSS" }).click(),
  ]);
  expect(await readFile(await file.path(), "utf8")).toContain("MIT");
  expect(await page.evaluate(noOverflow)).toBe(true);
  expect(
    (await new AxeBuilder({ page }).include(".grad").analyze()).violations,
  ).toEqual([]);
  expect(errors).toEqual([]);
});

test("detail downloads PNG at 4K, SVG and CSS", async ({ page }) => {
  await page.goto("/gradients/sunrise-drift", { waitUntil: "networkidle" });
  await page.getByLabel("Size").selectOption({ label: "4K 3840×2160" });
  for (const format of ["PNG", "SVG", "CSS"]) {
    const [file] = await Promise.all([
      page.waitForEvent("download"),
      page.getByRole("button", { name: format, exact: true }).click(),
    ]);
    const bytes = await readFile(await file.path());
    if (format === "PNG") {
      expect(bytes.readUInt32BE(16)).toBe(3840);
      expect(bytes.readUInt32BE(20)).toBe(2160);
      expect(bytes.length).toBeGreaterThan(50_000);
    } else expect(bytes.toString()).toContain("linear-gradient");
  }
  expect(await page.evaluate(noOverflow)).toBe(true);
  expect(
    (await new AxeBuilder({ page }).include(".grad").analyze()).violations,
  ).toEqual([]);
});

test("studio original plays and exports native 4K", async ({ page }) => {
  await page.goto("/gradients/orchid-silk", { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Play motion" }).click();
  await expect(page.locator(".grad-live[data-ready]")).toHaveCount(1);
  await page.getByLabel("Size").selectOption({ label: "4K 3840×2160" });
  const [png] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: "PNG", exact: true }).click(),
  ]);
  const bytes = await readFile(await png.path());
  expect(bytes.readUInt32BE(16)).toBe(3840);
  expect(bytes.readUInt32BE(20)).toBe(2160);
  // A blank canvas would compress to a few kilobytes.
  expect(bytes.length).toBeGreaterThan(500_000);
  expect(
    (await new AxeBuilder({ page }).include(".grad").analyze()).violations,
  ).toEqual([]);
});

test("hero swaps artwork, and packs lead to their collection", async ({
  page,
}) => {
  await page.goto("/gradients", { waitUntil: "networkidle" });
  await expect(page.locator(".grad-stage .grad-live[data-ready]")).toHaveCount(
    1,
  );
  await page.getByRole("button", { name: "Show Magma Ember" }).click();
  await expect(
    page.getByRole("link", { name: "Magma Ember" }).first(),
  ).toBeAttached();
  await page.getByRole("button", { name: "Pause motion" }).click();
  await expect(page.getByRole("button", { name: "Play motion" })).toBeVisible();
  await page
    .getByRole("link", { name: /Reeded Glass/ })
    .first()
    .click();
  await page.waitForURL("**/gradients/collections/reeded");
  await expect(page.locator(".grad-grid > li")).toHaveCount(12);
});

test("chips and swatches filter, mobile has no overflow", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/gradients", { waitUntil: "networkidle" });
  const count = page.getByRole("status").filter({ hasText: "designs" });
  await page.getByRole("button", { name: "Studio originals" }).click();
  await expect(count).toContainText("144 of");
  await page.getByRole("button", { name: "Violet", exact: true }).click();
  await expect(count).not.toContainText("144 of");
  expect(await page.evaluate(noOverflow)).toBe(true);
  expect(
    (await new AxeBuilder({ page }).include(".grad").analyze()).violations,
  ).toEqual([]);
});

test("raster page offers no upscaled size", async ({ page }) => {
  await page.goto(`/gradients/${raster.id}`, { waitUntil: "networkidle" });
  await expect(page.getByLabel("Size").locator("option")).toHaveText([
    `Original ${raster.file!.width}×${raster.file!.height}`,
    "1080×1080",
  ]);
  const [file] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: "PNG", exact: true }).click(),
  ]);
  expect((await readFile(await file.path())).length).toBe(raster.file!.bytes);
});

test("applies a gradient in the template editor", async ({ page }) => {
  page.on("dialog", (d) => d.accept());
  await page.goto("/gradients/sunrise-drift", { waitUntil: "networkidle" });
  await page.getByRole("link", { name: "Use in ZappyKit Templates" }).click();
  await page.waitForURL("**/templates");
  await page.goto("/templates/typst-invoice-pro", { waitUntil: "networkidle" });
  const edit = page
    .getByRole("button", { name: /edit|customize|use/i })
    .first();
  await edit.click();
  await page.getByText("Gradient background").click();
  await page.getByRole("button", { name: "Apply Sunrise Drift" }).click();
  await expect(page.getByText("Applied Sunrise Drift.")).toBeVisible();
});

test("collections, sources and missing ids", async ({ page }) => {
  await page.goto("/gradients/collections/grainy");
  await expect(page.locator(".grad-grid > li").first()).toBeVisible();
  await page.goto("/gradients/sources");
  await expect(page.getByRole("link", { name: "Grainient" })).toBeVisible();
  expect((await page.goto("/gradients/not-a-design"))!.status()).toBe(404);
});
