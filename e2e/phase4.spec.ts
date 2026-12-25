import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { readFile } from "node:fs/promises";
import { mkdir } from "node:fs/promises";
import * as ImageEngine from "../packages/image-engine/index.ts";

const SHOTS = "docs/screenshots/phase4";

async function spanishOcrPng() {
  const surface = await ImageEngine.createDrawCanvas(1000, 260, "node");
  const ctx = surface.context;
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, 1000, 260);
  ctx.fillStyle = "#111111";
  ctx.font = "bold 48px Arial";
  ctx.fillText("HOLA MUNDO", 48, 90);
  ctx.fillText("TEXTO EN ESPANOL", 48, 175);
  const image = ctx.getImageData(0, 0, 1000, 260);
  return Buffer.from(
    await ImageEngine.encodeRaster(
      {
        width: 1000,
        height: 260,
        data: new Uint8ClampedArray(image.data),
      },
      { format: "png" },
    ),
  );
}

async function shot(page: Page, name: string, fullPage = false) {
  await mkdir(SHOTS, { recursive: true });
  await page.screenshot({ path: `${SHOTS}/${name}.png`, fullPage });
}

async function expectNoOverflow(page: Page) {
  const overflow = await page.evaluate(
    () =>
      document.documentElement.scrollWidth -
      document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(1);
}

async function expectNoAxeViolations(page: Page, label = "page") {
  // Scroll-linked fades are measured at rest.
  await page.emulateMedia({ reducedMotion: "reduce" });
  const axe = await new AxeBuilder({ page }).analyze();
  expect(axe.violations, label).toEqual([]);
}

async function desktopOnly(isMobile: boolean | undefined) {
  test.skip(
    Boolean(isMobile),
    "Desktop interaction flow; mobile coverage is checked in the mobile layout test.",
  );
}

async function runImageTool(page: Page, label: string) {
  await page.getByRole("button", { name: label, exact: true }).first().click();
  await page.waitForSelector(".result-meta", { timeout: 60_000 });
  return page.locator(".tool-panel").nth(1);
}

test("Image homepage exposes the real 80-tool catalog, search, JSON-LD and passes axe", async ({
  page,
  isMobile,
}) => {
  const errors: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  await page.goto("/image", { waitUntil: "networkidle" });
  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    "Every image task",
  );
  await expect(page.locator("#image-catalog")).toContainText("80");
  await expect(page.locator(".im-group")).toHaveCount(8);
  await expect(page.locator(".im-tool")).toHaveCount(80);
  // Every tool has its own drawing, not the line-icon fallback.
  await expect(
    page.locator('.im-tool svg.pd-icon[viewBox="0 0 48 48"]'),
  ).toHaveCount(80);
  await page
    .getByRole("searchbox", { name: "Search image tools" })
    .fill("50 KB");
  await expect(page.locator(".pdf-home-search-results")).toContainText(
    "Compress image to target size",
  );
  await page
    .getByRole("searchbox", { name: "Search image tools" })
    .fill("remove background");
  await expect(page.locator(".pdf-home-search-results")).toContainText(
    "Image background remover",
  );
  await page
    .getByRole("searchbox", { name: "Search image tools" })
    .fill("not-a-real-image-tool");
  await expect(page.locator(".pdf-home-search")).toContainText(
    "No published image tool matches",
  );
  const jsonLd = await page
    .locator('script[type="application/ld+json"]')
    .allTextContents();
  expect(jsonLd.join(" ")).toContain("CollectionPage");
  expect(jsonLd.join(" ")).toContain("FAQPage");
  expect(jsonLd.join(" ")).toContain("80");
  await expectNoOverflow(page);
  await expectNoAxeViolations(page, "/image");
  await shot(page, isMobile ? "image-home-mobile" : "image-home");
  expect(errors).toEqual([]);
});

test("HEIC to JPG and HEIC to PNG decode real HEIC fixtures locally in the browser", async ({
  page,
  isMobile,
}) => {
  await desktopOnly(isMobile);
  const errors: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  await page.goto("/image/heic-to-jpg", { waitUntil: "networkidle" });
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "HEIC to JPG converter",
  );
  await expect(page.locator(".processing-file-card")).toContainText(
    "example.heic",
  );
  const jpgResult = await runImageTool(page, "Convert HEIC to JPG");
  await expect(jpgResult).toContainText("heic-converted.jpg");
  await expect(jpgResult).toContainText("libheif");
  await expect(jpgResult).toContainText("64 × 48 px");
  const jpgDownload = page.waitForEvent("download");
  await page
    .locator(".result-actions")
    .getByRole("button", { name: "Download", exact: true })
    .click();
  const jpg = await jpgDownload;
  expect(jpg.suggestedFilename()).toBe("heic-converted.jpg");
  const jpgPath = await jpg.path();
  const jpgBytes = await readFile(jpgPath!);
  expect(jpgBytes.subarray(0, 3).toString("hex")).toBe("ffd8ff");
  await shot(page, "image-heic-to-jpg-result");

  await page.goto("/image/heic-to-png", { waitUntil: "networkidle" });
  const pngResult = await runImageTool(page, "Convert HEIC to PNG");
  await expect(pngResult).toContainText("heic-converted.png");
  await expect(pngResult).toContainText("libheif");
  const pngDownload = page.waitForEvent("download");
  await page
    .locator(".result-actions")
    .getByRole("button", { name: "Download", exact: true })
    .click();
  const png = await pngDownload;
  expect(png.suggestedFilename()).toBe("heic-converted.png");
  const pngPath = await png.path();
  const pngBytes = await readFile(pngPath!);
  expect(pngBytes.subarray(0, 8).toString("hex")).toBe("89504e470d0a1a0a");
  await shot(page, "image-heic-to-png-result");
  expect(errors).toEqual([]);
});

test("Universal converter creates a real AVIF in the browser, compares before/after and downloads it", async ({
  page,
  isMobile,
}) => {
  await desktopOnly(isMobile);
  const errors: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  await page.goto("/image/convert", { waitUntil: "networkidle" });
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Universal image converter",
  );
  await expect(page.locator(".image-workspace")).toBeVisible();
  await expect(page.locator(".processing-file-card")).toContainText(
    "example.png",
  );
  await page.selectOption("#field-image_converter-format", "avif");
  await shot(page, "image-converter-before");
  const result = await runImageTool(page, "Convert image");
  await expect(result).toContainText("converted-image.avif");
  await expect(result).toContainText("AVIF");
  await expect(result).toContainText("Actual size change");
  await expect(page.locator(".image-workspace-view-modes")).toBeVisible();
  await page
    .locator(".image-workspace-view-modes")
    .getByRole("button", { name: "Result", exact: true })
    .click();
  await expect(page.locator(".image-workspace-split-slider")).toHaveCount(0);
  await page
    .locator(".image-workspace-view-modes")
    .getByRole("button", { name: "Before / After", exact: true })
    .click();
  await expect(page.locator(".image-workspace-split-slider")).toBeVisible();
  const downloadPromise = page.waitForEvent("download");
  await page
    .locator(".result-actions")
    .getByRole("button", { name: "Download", exact: true })
    .click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toBe("converted-image.avif");
  const filePath = await download.path();
  const bytes = await readFile(filePath!);
  expect(bytes.length).toBeGreaterThan(100);
  expect(bytes.subarray(4, 12).toString("latin1")).toContain("ftypavif");
  await shot(page, "image-converter-result");
  expect(errors).toEqual([]);
});

test("Image compressor and target-size compressor report real sizes and success", async ({
  page,
  isMobile,
}) => {
  await desktopOnly(isMobile);
  await page.goto("/image/compress", { waitUntil: "networkidle" });
  const compressed = await runImageTool(page, "Compress image");
  await expect(compressed).toContainText("compressed-image.jpg");
  await expect(compressed).toContainText("Original");
  await expect(compressed).toContainText("Actual size change");
  const downloadPromise = page.waitForEvent("download");
  await page
    .locator(".result-actions")
    .getByRole("button", { name: "Download", exact: true })
    .click();
  expect((await downloadPromise).suggestedFilename()).toBe(
    "compressed-image.jpg",
  );
  await shot(page, "image-compressor-result");

  await page.goto("/image/compress-to-size", { waitUntil: "networkidle" });
  const target = await runImageTool(page, "Compress to target size");
  await expect(target).toContainText("Target size reached");
  await expect(target).toContainText("Final quality");
  await expectNoAxeViolations(page, "/image/compress-to-size");
  await shot(page, "image-compress-to-size-result");
});

test("Crop workspace drags crop handles, updates pixel inputs and exports the matching crop", async ({
  page,
  isMobile,
}) => {
  await desktopOnly(isMobile);
  await page.goto("/image/crop", { waitUntil: "networkidle" });
  await page.waitForFunction(
    () =>
      document.querySelector<HTMLInputElement>("#field-image_cropper-width")
        ?.value === "2" &&
      document.querySelector<HTMLInputElement>("#field-image_cropper-height")
        ?.value === "2",
  );
  const overlay = page.locator(".image-workspace-overlay");
  await page.waitForFunction(() => {
    const element = document.querySelector(".image-workspace-overlay");
    return element ? element.getBoundingClientRect().width >= 80 : false;
  });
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
  const result = await runImageTool(page, "Crop image");
  await expect(result).toContainText("cropped-image.png");
  await expect(result).toContainText("Result dimensions");
  await expect(result).toContainText("1 × 1 px");
  await expect(page.locator(".processing-compare-grid")).toContainText(
    "Original",
  );
  await shot(page, "image-crop-result");
});

test("Background remover, privacy region editor and object remover are real local interactions", async ({
  page,
  isMobile,
}) => {
  await desktopOnly(isMobile);
  await page.goto("/image/remove-background", { waitUntil: "networkidle" });
  const background = await runImageTool(page, "Remove background");
  await expect(background).toContainText("Transparent PNG");
  await expect(background).toContainText("neural-u2netp");
  await expect(background).toContainText(/U²-Netp|U2-Netp/);
  await expect(background).toContainText(/neural segmentation/i);
  await shot(page, "image-remove-background-result");
  // Classical mode remains real and explicitly labelled.
  await page.selectOption("#field-image_remove_background-method", "classical");
  await page
    .getByRole("button", { name: "Remove background", exact: true })
    .click();
  await expect(page.locator(".tool-panel").nth(1)).toContainText(
    "classical-border-color-flood",
  );

  await page.goto("/image/blur-face", { waitUntil: "networkidle" });
  await page.waitForFunction(
    () =>
      document.querySelector<HTMLTextAreaElement>(
        "#field-image_blur_face-regions",
      )?.value === "",
  );
  const overlay = page.locator(".image-workspace-overlay");
  await overlay.scrollIntoViewIfNeeded();
  const overlayBox = await overlay.boundingBox();
  expect(overlayBox).not.toBeNull();
  await page.mouse.move(
    overlayBox!.x + overlayBox!.width * 0.2,
    overlayBox!.y + overlayBox!.height * 0.2,
  );
  await page.mouse.down();
  await page.mouse.move(
    overlayBox!.x + overlayBox!.width * 0.8,
    overlayBox!.y + overlayBox!.height * 0.8,
    { steps: 6 },
  );
  await page.mouse.up();
  await expect(page.locator("#field-image_blur_face-regions")).not.toHaveValue(
    "",
  );
  await expect(page.locator(".image-workspace-region-box")).toHaveCount(1);
  const privacy = await runImageTool(page, "Apply privacy blur");
  await expect(privacy).toContainText("privacy-protected.png");
  await expect(privacy).toContainText("Regions processed");
  await shot(page, "image-blur-face-result");

  await page.goto("/image/remove-object", { waitUntil: "networkidle" });
  await page.waitForFunction(
    () =>
      document.querySelector<HTMLTextAreaElement>(
        "#field-image_remove_object-regions",
      )?.value === "",
  );
  const regionOverlay = page.locator(".image-workspace-overlay");
  await regionOverlay.scrollIntoViewIfNeeded();
  const regionBox = await regionOverlay.boundingBox();
  await page.mouse.move(
    regionBox!.x + regionBox!.width * 0.25,
    regionBox!.y + regionBox!.height * 0.25,
  );
  await page.mouse.down();
  await page.mouse.move(
    regionBox!.x + regionBox!.width * 0.75,
    regionBox!.y + regionBox!.height * 0.75,
    { steps: 5 },
  );
  await page.mouse.up();
  const removed = await runImageTool(page, "Remove selected objects");
  await expect(removed).toContainText("object-removed.png");
  await expect(removed).toContainText("neural-migan");
  await expect(removed).toContainText(/MI-GAN/i);
});

test("Metadata viewer shows EXIF/GPS and metadata remover verifies all metadata removed", async ({
  page,
  isMobile,
}) => {
  await desktopOnly(isMobile);
  await page.goto("/image/metadata", { waitUntil: "networkidle" });
  const report = await runImageTool(page, "Inspect image");
  await expect(report).toContainText("EXIF metadata");
  await expect(report).toContainText("Utilora");
  await expect(report).toContainText("Test Camera");
  await expect(report).toContainText("GPS location is embedded in this file");
  await expect(report).toContainText("51.5");
  await expect(report).toContainText("Remove Image Metadata");
  await expectNoAxeViolations(page, "/image/metadata");
  await shot(page, "image-metadata-viewer");
  const jsonDownload = page.waitForEvent("download");
  await page
    .locator(".result-actions")
    .getByRole("button", { name: "Download", exact: true })
    .click();
  expect((await jsonDownload).suggestedFilename()).toBe(
    "image-metadata-report.json",
  );

  await page.goto("/image/remove-metadata", { waitUntil: "networkidle" });
  const cleaned = await runImageTool(page, "Remove metadata");
  await expect(cleaned).toContainText("metadata-removed.jpg");
  await expect(cleaned).toContainText("Remaining metadata check");
  await expect(cleaned).toContainText("EXIF: removed");
  await expect(cleaned).toContainText("GPS: removed");
  await shot(page, "image-remove-metadata-result");
});

test("Palette extractor, image comparison modes and OCR render rich results", async ({
  page,
  isMobile,
}) => {
  test.setTimeout(120_000);
  await desktopOnly(isMobile);
  await page.goto("/image/color-palette", { waitUntil: "networkidle" });
  const palette = await runImageTool(page, "Extract palette");
  await expect(palette.locator(".palette-swatch").first()).toBeVisible();
  expect(
    await palette.locator(".palette-swatch").count(),
  ).toBeGreaterThanOrEqual(2);
  await expect(palette).toContainText("--palette-1:");
  await expect(palette.locator(".palette-swatch").first()).toContainText(
    "rgb(",
  );
  await shot(page, "image-color-palette");

  await page.goto("/image/compare", { waitUntil: "networkidle" });
  const comparison = await runImageTool(page, "Compare images");
  await expect(comparison.locator(".image-compare-view")).toBeVisible();
  await expect(comparison).toContainText("Changed pixels");
  await expect(comparison).toContainText("Exact RGBA match");
  await comparison
    .getByRole("button", { name: "Before / After slider" })
    .click();
  await expect(comparison.locator(".image-compare-slider")).toBeVisible();
  await comparison.getByRole("button", { name: "Difference heatmap" }).click();
  await expect(comparison.locator(".image-compare-diff img")).toBeVisible();
  await comparison.getByRole("button", { name: "Side by side" }).click();
  await expect(
    comparison.locator(".processing-compare-grid figure"),
  ).toHaveCount(2);
  await shot(page, "image-compare-result");
  await expectNoAxeViolations(page, "/image/compare");

  await page.goto("/image/ocr", { waitUntil: "networkidle" });
  const ocr = await runImageTool(page, "Extract text");
  await expect(ocr).toContainText("UTILORA OCR", { timeout: 90_000 });
  await expect(ocr).toContainText("English");
  await expect(ocr).toContainText("Confidence");
  await expect(ocr).toContainText("OSD orientation");
  await expect(page.locator(".result-meta")).toContainText(
    "Processed in your browser",
  );
  await shot(page, "image-ocr-result");

  // Multilingual OCR: upload a generated Spanish fixture and select the Spanish model.
  await page.selectOption("#field-image_ocr-language", "spa");
  await page
    .locator('input[type="file"]')
    .first()
    .setInputFiles({
      name: "spanish.png",
      mimeType: "image/png",
      buffer: await spanishOcrPng(),
    });
  await expect(page.locator(".processing-file-card")).toContainText(
    "spanish.png",
  );
  await page.getByRole("button", { name: "Extract text", exact: true }).click();
  const spanish = page.locator(".tool-panel").nth(1);
  await expect(spanish).toContainText("Spanish", { timeout: 90_000 });
  await expect(spanish).toContainText(/HOLA|MUNDO|ESPANOL/i);
  await expect(spanish).toContainText("OSD orientation");
  await shot(page, "image-ocr-spanish-result");
});

test("Creative and social workspaces: collage, passport sheet, social preset, thumbnail and favicon ZIP", async ({
  page,
  isMobile,
}) => {
  test.setTimeout(120_000);
  await desktopOnly(isMobile);
  await page.goto("/image/collage", { waitUntil: "networkidle" });
  await expect(page.locator(".processing-file-card")).toHaveCount(2);
  const collage = await runImageTool(page, "Create collage");
  await expect(collage).toContainText("photo-collage.png");
  await expect(collage).toContainText("Layout");
  await expect(page.locator(".processing-compare-grid")).toBeVisible();
  await shot(page, "image-collage-result");

  await page.goto("/image/passport-photo", { waitUntil: "networkidle" });
  await page.selectOption("#field-passport_photo-outputMode", "sheet");
  await page.fill("#field-passport_photo-copies", "2");
  const sheet = await runImageTool(page, "Create passport photo");
  await expect(sheet).toContainText("passport-photo-sheet.jpg");
  await expect(sheet).toContainText("Photos on sheet");
  await expect(sheet).toContainText("verified 2026-12-21");
  await shot(page, "image-passport-sheet-result");

  await page.goto("/image/social-media-resizer", { waitUntil: "networkidle" });
  await page.selectOption("#field-social_media_resizer-preset", "custom");
  await page.fill("#field-social_media_resizer-customWidth", "128");
  await page.fill("#field-social_media_resizer-customHeight", "128");
  const social = await runImageTool(page, "Resize for social media");
  await expect(social).toContainText("128 × 128 px");
  await expect(social).toContainText("Custom 128×128");

  await page.goto("/image/youtube-thumbnail", { waitUntil: "networkidle" });
  const thumbnail = await runImageTool(page, "Create thumbnail");
  await expect(thumbnail).toContainText("1,280 × 720 px");
  await expect(thumbnail).toContainText("youtube-thumbnail");
  await shot(page, "image-youtube-thumbnail-result");

  await page.goto("/image/favicon-generator", { waitUntil: "networkidle" });
  const favicon = await runImageTool(page, "Generate favicons");
  await expect(favicon).toContainText("favicon-package.zip");
  await expect(favicon).toContainText("favicon.ico");
  await expect(favicon).toContainText("site.webmanifest");
  await expect(favicon).toContainText("Favicon HTML snippet");
});

test("Bulk compressor produces a ZIP and image results transfer to PDF tools locally", async ({
  page,
  isMobile,
}) => {
  test.setTimeout(120_000);
  await desktopOnly(isMobile);
  await page.goto("/image/bulk-compress", { waitUntil: "networkidle" });
  const bulk = await runImageTool(page, "Compress all images");
  await expect(bulk).toContainText("bulk-compressed.zip");
  await expect(bulk).toContainText("Files in archive (2)");
  await expect(bulk).toContainText("photo-a.png");
  const zipDownload = page.waitForEvent("download");
  await page
    .locator(".result-actions")
    .getByRole("button", { name: "Download", exact: true })
    .click();
  expect((await zipDownload).suggestedFilename()).toBe("bulk-compressed.zip");
  await shot(page, "image-bulk-compress-result");

  // Image -> PDF transfer workflow.
  await page.goto("/image/compress", { waitUntil: "networkidle" });
  await runImageTool(page, "Compress image");
  await page.getByText("Open result in another compatible tool").click();
  await page
    .locator(".processing-transfer-target")
    .filter({ hasText: "JPG to PDF" })
    .click();
  await expect(page).toHaveURL(/\/pdf\/jpg-to-pdf\?transfer=/);
  await expect(
    page.getByText(/Temporary result ready from Universal image compressor/),
  ).toBeVisible();
  await page.getByRole("button", { name: "Apply to this tool" }).click();
  await expect(page.locator(".processing-file-card")).toContainText(
    "compressed-image.jpg",
  );
  await page
    .getByRole("button", { name: "Convert JPG to PDF", exact: true })
    .click();
  await page.waitForSelector(".processing-pdf-frame", { timeout: 30_000 });
  await expect(page.locator(".processing-result-summary")).toContainText(
    ".pdf",
  );
  await expect(page.locator(".processing-pdf-frame")).toBeVisible();
});

test("Resize and adjustment workspaces preview settings live and export matching results", async ({
  page,
  isMobile,
}) => {
  await desktopOnly(isMobile);
  await page.goto("/image/resize", { waitUntil: "networkidle" });
  await page.waitForFunction(() => {
    const element = document.querySelector(
      ".image-workspace-overlay, .image-workspace-image",
    );
    return Boolean(element);
  });
  await page.fill("#field-image_resizer-width", "4");
  const resized = await runImageTool(page, "Resize image");
  await expect(resized).toContainText("resized-image.png");
  await expect(resized).toContainText("4 × 4 px");
  await expect(page.locator(".processing-compare-grid")).toContainText(
    "Result",
  );
  await shot(page, "image-resize-result");

  await page.goto("/image/auto-enhance", { waitUntil: "networkidle" });
  const beforeFilter = await page
    .locator(".image-workspace-image-wrap .image-workspace-image")
    .first()
    .evaluate((element) => getComputedStyle(element).filter);
  expect(beforeFilter).not.toBe("none");
  const enhanced = await runImageTool(page, "Auto enhance");
  await expect(enhanced).toContainText("enhanced-image.png");
  await expect(enhanced).toContainText("Auto-enhance analysis");
  await expect(enhanced).toContainText("Luminance percentiles");
  await expect(enhanced).toContainText("not a generative AI model");
  await shot(page, "image-auto-enhance-result");

  await page.goto("/image/brightness", { waitUntil: "networkidle" });
  const image = page
    .locator(".image-workspace-image-wrap .image-workspace-image")
    .first();
  const initialFilter = await image.evaluate((element) => element.style.filter);
  await page.fill("#field-image_brightness-brightness", "80");
  await expect
    .poll(async () => image.evaluate((element) => element.style.filter))
    .not.toBe(initialFilter);
  await shot(page, "image-adjustment-workspace");

  await page.goto("/image/upscale", { waitUntil: "networkidle" });
  const upscaled = await runImageTool(page, "Upscale image");
  await expect(upscaled).toContainText("upscaled-image.png", {
    timeout: 90_000,
  });
  await expect(upscaled).toContainText("neural-swin2sr");
  await expect(upscaled).toContainText(/Swin2SR/i);
  await expect(upscaled).toContainText("4 × 4 px");
  await shot(page, "image-upscale-ai-result");
});

test("Mobile image workspace layouts have no overflow and pass accessibility checks", async ({
  page,
}) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 390, height: 844 });
  for (const path of [
    "/image",
    "/image/compress",
    "/image/crop",
    "/image/passport-photo",
    "/image/compare",
    "/image/color-palette",
  ]) {
    await page.goto(path, { waitUntil: "networkidle" });
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expectNoOverflow(page);
    await expectNoAxeViolations(page, path);
  }
  await page.goto("/image/compress", { waitUntil: "networkidle" });
  await runImageTool(page, "Compress image");
  await expectNoOverflow(page);
  await expectNoAxeViolations(page, "/image/compress result");
  await shot(page, "image-tool-mobile");
});
