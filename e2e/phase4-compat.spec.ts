import { test, expect, type Page } from "@playwright/test";

async function runTool(page: Page, buttonName: string, timeout = 90_000) {
  await page.getByRole("button", { name: buttonName, exact: true }).click();
  await expect(page.locator(".result-meta")).toBeVisible({ timeout });
  return page.locator(".tool-panel").nth(1);
}

test("image home, conversion, HEIC decode and OCR work locally across browsers", async ({
  page,
}) => {
  test.setTimeout(150_000);
  const errors: string[] = [];
  page.on("console", (message) => {
    const text = message.text();
    // Tesseract's legacy core logs informational messages through console.error
    // during OSD initialization on sparse fixtures; these are library notices,
    // not failed page operations.
    const tesseractNotice =
      /LSTM requested, but not present|Invalid resolution 0 dpi|Too few characters\. Skipping this page/.test(
        text,
      );
    if (message.type() === "error" && !tesseractNotice) errors.push(text);
  });

  await page.goto("/image", { waitUntil: "networkidle" });
  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    "Every image task",
  );
  await page
    .getByRole("searchbox", { name: "Search image tools" })
    .fill("HEIC");
  await expect(page.locator(".pdf-home-search-results")).toContainText(
    "HEIC to JPG converter",
  );
  const overflow = await page.evaluate(
    () =>
      document.documentElement.scrollWidth -
      document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(1);

  await page.goto("/image/convert", { waitUntil: "networkidle" });
  const converted = await runTool(page, "Convert image");
  await expect(converted).toContainText(/converted-image\.(jpeg|jpg)/i);
  await expect(converted).toContainText("PNG");

  await page.goto("/image/heic-to-jpg", { waitUntil: "networkidle" });
  await expect(page.locator(".processing-file-card")).toContainText(
    "example.heic",
  );
  const heic = await runTool(page, "Convert HEIC to JPG");
  await expect(heic).toContainText("heic-converted.jpg", { timeout: 60_000 });
  await expect(heic).toContainText("libheif");
  await expect(heic).toContainText("64 × 48 px");

  await page.goto("/image/ocr", { waitUntil: "networkidle" });
  const ocr = await runTool(page, "Extract text", 120_000);
  await expect(ocr).toContainText("UTILORA OCR", { timeout: 120_000 });
  await expect(ocr).toContainText("English");
  await expect(ocr).toContainText("OSD orientation");
  expect(errors).toEqual([]);
});

test("image crop overlay, neural background removal, compare and upscale work in Firefox and WebKit", async ({
  page,
}) => {
  test.setTimeout(180_000);
  await page.goto("/image/crop", { waitUntil: "networkidle" });
  await page.waitForFunction(() => {
    const element = document.querySelector(".image-workspace-overlay");
    return element ? element.getBoundingClientRect().width >= 80 : false;
  });
  const overlay = page.locator(".image-workspace-overlay");
  await overlay.scrollIntoViewIfNeeded();
  const overlayBox = await overlay.boundingBox();
  const handle = page.locator(".image-workspace-crop-handle.is-se");
  const handleBox = await handle.boundingBox();
  expect(overlayBox).not.toBeNull();
  expect(handleBox).not.toBeNull();
  await page.mouse.move(
    handleBox!.x + handleBox!.width / 2,
    handleBox!.y + handleBox!.height / 2,
  );
  await page.mouse.down();
  await page.mouse.move(
    overlayBox!.x + overlayBox!.width * 0.55,
    overlayBox!.y + overlayBox!.height * 0.55,
    { steps: 6 },
  );
  await page.mouse.up();
  await expect(page.locator("#field-image_cropper-width")).toHaveValue("1");
  await expect(page.locator("#field-image_cropper-height")).toHaveValue("1");

  await page.goto("/image/remove-background", { waitUntil: "networkidle" });
  const background = await runTool(page, "Remove background", 120_000);
  await expect(background).toContainText("neural-u2netp", { timeout: 60_000 });
  await expect(background).toContainText(/U²-Netp|U2-Netp/);

  await page.goto("/image/compare", { waitUntil: "networkidle" });
  const comparison = await runTool(page, "Compare images");
  await expect(comparison.locator(".image-compare-view")).toBeVisible();
  await comparison.getByRole("button", { name: "Difference heatmap" }).click();
  await expect(comparison.locator(".image-compare-diff img")).toBeVisible();

  await page.goto("/image/upscale", { waitUntil: "networkidle" });
  const upscaled = await runTool(page, "Upscale image", 120_000);
  await expect(upscaled).toContainText("neural-swin2sr", { timeout: 90_000 });
  await expect(upscaled).toContainText("4 × 4 px");
});

test("AVIF WASM encoding and EXIF metadata removal work in Firefox and WebKit", async ({
  page,
}) => {
  test.setTimeout(150_000);
  await page.goto("/image/convert", { waitUntil: "networkidle" });
  await page.selectOption("#field-image_converter-format", "avif");
  const converted = await runTool(page, "Convert image", 120_000);
  await expect(converted).toContainText("converted-image.avif");
  await expect(converted).toContainText("AVIF");

  await page.goto("/image/metadata", { waitUntil: "networkidle" });
  const report = await runTool(page, "Inspect image");
  await expect(report).toContainText("EXIF metadata");
  await expect(report).toContainText("Test Camera");

  await page.goto("/image/remove-metadata", { waitUntil: "networkidle" });
  const cleaned = await runTool(page, "Remove metadata", 120_000);
  await expect(cleaned).toContainText("metadata-removed.jpg");
  await expect(cleaned).toContainText("EXIF: removed");
  await expect(cleaned).toContainText("GPS: removed");
});
