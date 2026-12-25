import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const PHOTO = resolve("apps/web/public/gallery/files.webp");

async function openPhoto(page: Page) {
  await page.goto("/image", { waitUntil: "networkidle" });
  await page.locator('.im-hero input[type="file"]').setInputFiles(PHOTO);
  await expect(
    page.getByRole("heading", { name: "What should we do?" }),
  ).toBeVisible();
}

const option = (page: Page, name: string) =>
  page.locator(".im-options button").filter({
    has: page.getByText(name, { exact: true }),
  });

async function expectSound(page: Page) {
  // Section headings fade in with the scroll; measure them at rest.
  await page.emulateMedia({ reducedMotion: "reduce" });
  const overflow = await page.evaluate(
    () =>
      document.documentElement.scrollWidth -
      document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(1);
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(
    violations.map(({ id, nodes }) => [id, nodes.map((node) => node.html)]),
  ).toEqual([]);
}

test("an uploaded image is edited, chained, undone and downloaded on /image", async ({
  page,
}, info) => {
  const uploads: string[] = [];
  page.on("request", (request) => {
    if (request.method() !== "GET") uploads.push(request.url());
  });
  await openPhoto(page);
  await expect(page.locator(".im-bar")).toContainText("508 × 508 · WebP");
  await expectSound(page);
  await page.screenshot({
    path: `test-results/image-studio-${info.project.name}.png`,
  });

  await option(page, "Convert").click();
  await page.getByRole("radio", { name: "PNG" }).check();
  await page.getByRole("button", { name: "Convert", exact: true }).click();
  await expect(page.locator(".im-save")).toContainText("Download PNG");
  await expect(page.getByLabel("Compare before and after")).toBeVisible();

  // The next edit works on the result, and changing it replaces only itself.
  await page.getByRole("button", { name: "All edits" }).click();
  await option(page, "Resize").click();
  await page.locator('.im-field input[type="range"]').fill("200");
  await page.getByRole("button", { name: "Resize", exact: true }).click();
  await expect(page.locator(".im-bar")).toContainText("200 × 200 · PNG");
  await page.locator('.im-field input[type="range"]').fill("300");
  await page.getByRole("button", { name: "Resize", exact: true }).click();
  await expect(page.locator(".im-bar")).toContainText("300 × 300 · PNG");
  await expectSound(page);

  const waiting = page.waitForEvent("download");
  await page.locator(".im-save").click();
  const file = await waiting;
  expect(file.suggestedFilename()).toBe("files-resized.png");
  const bytes = readFileSync(await file.path());
  expect(bytes.subarray(1, 4).toString()).toBe("PNG");
  expect(bytes.readUInt32BE(16)).toBe(300);

  await page.getByRole("button", { name: "Undo" }).click();
  await expect(page.locator(".im-bar")).toContainText("508 × 508 · PNG");
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(page.locator(".im-bar")).toContainText("508 × 508 · WebP");
  await expect(page.locator(".im-save")).toHaveCount(0);
  await page.getByRole("button", { name: "Close image" }).click();
  await expect(page.locator(".im-drop")).toBeFocused();
  expect(uploads).toEqual([]);
});

test("a tool with its own page opens with the image already loaded", async ({
  page,
}) => {
  await openPhoto(page);
  await page.getByRole("searchbox", { name: "Find an edit" }).fill("by hand");
  await option(page, "Crop by hand").click();
  await expect(page).toHaveURL(/\/image\/crop/);
  await expect(page.locator(".tool-panel").first()).toContainText("files.webp");
  await page.goBack();
  await expect(page.locator(".im-bar")).toContainText("files.webp");
});

test("samples run, live sliders preview, and bad files are refused", async ({
  page,
}) => {
  await page.goto("/image", { waitUntil: "networkidle" });
  await page.locator('.im-hero input[type="file"]').setInputFiles({
    name: "notes.png",
    mimeType: "image/png",
    buffer: Buffer.from("not an image"),
  });
  await expect(page.locator(".im-problem")).toBeVisible();
  await page.getByRole("button", { name: /^Lose the color/ }).click();
  await expect(page.locator(".im-save")).toContainText("Download WebP");
  await expect(page.locator(".im-problem")).toHaveCount(0);
  await page.getByLabel("Intensity").fill("40");
  await expect(page.locator(".im-shot")).toHaveCSS("filter", "grayscale(0.4)");
});

test("formats the browser cannot draw still open and convert", async ({
  page,
}) => {
  const { exampleHeicBytes, exampleTiffBytes } =
    (await import("../packages/tool-registry/fixtures.ts")) as unknown as Record<
      string,
      number[]
    >;
  await page.goto("/image", { waitUntil: "networkidle" });
  for (const [name, bytes] of [
    ["photo.heic", exampleHeicBytes],
    ["scan.tiff", exampleTiffBytes],
  ] as const) {
    await page.locator('.im-hero input[type="file"]').setInputFiles({
      name,
      mimeType: "application/octet-stream",
      buffer: Buffer.from(bytes!),
    });
    await expect(page.locator(".im-bar")).toContainText(name, {
      timeout: 30_000,
    });
    await option(page, "Convert").click();
    await page.getByRole("button", { name: "Convert", exact: true }).click();
    await expect(page.locator(".im-save")).toContainText("Download JPG", {
      timeout: 30_000,
    });
  }
});
