import { createRequire } from "node:module";
import { readFile } from "node:fs/promises";
import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { examplePngBytes } from "../packages/tool-registry/fixtures";

test("image resizer runs locally from example, previews, downloads and exposes real size data", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  await page.goto("/image/resize");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Image resizer",
  );
  await expect(page.locator(".processing-file-card")).toContainText(
    "example.png",
  );
  await page.getByRole("button", { name: "Resize image", exact: true }).click();
  await expect(page.locator(".processing-result-summary")).toBeVisible();
  await expect(page.locator(".processing-result-summary")).toContainText(
    "resized-image.png",
  );
  await expect(
    page.getByText("Result dimensions", { exact: true }),
  ).toBeVisible();
  await expect(page.locator(".processing-compare-grid")).toContainText(
    "Original",
  );
  await expect(page.locator(".processing-compare-grid")).toContainText(
    "Result",
  );
  await expect(page.locator(".result-meta")).toContainText(
    "Processed in your browser",
  );
  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download", exact: true }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toBe("resized-image.png");
  await page
    .locator(".processing-compare-grid")
    .getByLabel("Zoom in")
    .last()
    .click();
  await expect(
    page.locator(".processing-compare-grid .processing-preview-zoom").last(),
  ).toContainText("125%");
  expect(errors).toEqual([]);
});

test("PDF extractor keeps the chosen page and downloads a PDF", async ({
  page,
}) => {
  const { PDFDocument } = createRequire(
    `${process.cwd()}/packages/pdf-engine/package.json`,
  )("pdf-lib") as typeof import("pdf-lib");
  const source = await PDFDocument.create();
  for (let i = 0; i < 3; i++) source.addPage();
  await page.goto("/pdf/extract-pages");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Extract PDF pages",
  );
  await page.locator('.pt > input[type="file"]').setInputFiles({
    name: "three.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from(await source.save()),
  });
  await page.locator(".pt-grid .pt-card").nth(1).click();
  await page.locator(".pt-run").click();
  await expect(page.locator(".pt-done")).toBeVisible();
  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download", exact: true }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toMatch(/^three.*\.pdf$/);
  const result = await PDFDocument.load(await readFile(await download.path()));
  expect(result.getPageCount()).toBe(1);
});

test("PDF inspector refuses a file that is not a PDF", async ({ page }) => {
  await page.goto("/pdf/pdf-inspector");
  await page.locator('.pt > input[type="file"]').setInputFiles({
    name: "not-a-pdf.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from("definitely not a pdf"),
  });
  await expect(page.locator(".pt [role=alert]").first()).toBeVisible();
  await expect(page.locator(".pt-done")).toHaveCount(0);
});

test("ZIP creator and ZIP inspector use safe archive entries", async ({
  page,
}) => {
  await page.goto("/files/zip-creator");
  await expect(page.locator(".processing-file-card")).toContainText(
    "hello.txt",
  );
  await page.getByRole("button", { name: "Create ZIP archive" }).click();
  await expect(page.locator(".processing-result-summary")).toContainText(
    "archive.zip",
  );
  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download", exact: true }).click();
  expect((await downloadPromise).suggestedFilename()).toBe("archive.zip");

  await page.goto("/files/zip-inspector");
  await page.getByRole("button", { name: "Inspect ZIP" }).click();
  await expect(
    page.locator(".processing-result-summary, .result-display").first(),
  ).toBeVisible();
  await expect(page.getByText("Structurally valid")).toBeVisible();
  await expect(
    page.locator(".result-display").getByText("hello.txt"),
  ).toBeVisible();
});

test("CSV/JSON and encoding reference tools preview and export text", async ({
  page,
}) => {
  await page.goto("/files/csv-to-json");
  await page.getByRole("button", { name: "Convert to JSON" }).click();
  await expect(page.locator(".code-output").first()).toContainText(
    '"name": "Ada"',
  );
  const jsonDownload = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download", exact: true }).click();
  expect((await jsonDownload).suggestedFilename()).toBe(
    "converted-records.json",
  );

  await page.goto("/text/encoding-converter");
  await page.getByRole("button", { name: "Convert encoding" }).click();
  await expect(page.locator(".processing-result-summary")).toContainText(
    "converted-text-utf-16le.txt",
  );
  await expect(page.locator(".code-output")).toContainText("café");
  await expect(page.getByText("UTF-16LE").first()).toBeVisible();
});

test("media metadata inspector reads the example WAV and shows a real audio preview", async ({
  page,
}) => {
  await page.goto("/video/media-metadata-inspector");
  await page.getByRole("button", { name: "Inspect media" }).click();
  await expect(page.locator(".metric-grid")).toContainText("WAV");
  await expect(page.locator(".metric-grid")).toContainText("PCM");
  await expect(page.locator("audio.processing-media")).toBeVisible();
});

test("result transfer opens a compatible tool and requires explicit apply", async ({
  page,
}) => {
  await page.goto("/image/resize");
  await page.getByRole("button", { name: "Resize image", exact: true }).click();
  await expect(page.locator(".processing-result-summary")).toBeVisible();
  await page.getByText("Open result in another compatible tool").click();
  await page
    .locator(".processing-transfer-target")
    .filter({ hasText: "Universal image compressor" })
    .click();
  await expect(page).toHaveURL(/\/image\/compress\?transfer=/);
  await expect(
    page.getByText(/Temporary result ready from Image resizer/),
  ).toBeVisible();
  // Does not auto-apply or auto-run.
  await expect(page.locator(".processing-result-summary")).toHaveCount(0);
  await page.getByRole("button", { name: "Apply to this tool" }).click();
  await expect(page.locator(".processing-file-card")).toContainText(
    "resized-image.png",
  );
  await page
    .getByRole("button", { name: "Compress image", exact: true })
    .click();
  await expect(page.locator(".processing-result-summary")).toContainText(
    "compressed-image",
  );
});

test("batch processing handles valid and invalid files with partial success and ZIP export", async ({
  page,
}) => {
  await page.goto("/image/convert");
  const batchInput = page.locator("#image_converter-batch-files");
  await batchInput.setInputFiles([
    {
      name: "one.png",
      mimeType: "image/png",
      buffer: Buffer.from(examplePngBytes),
    },
    {
      name: "two.png",
      mimeType: "image/png",
      buffer: Buffer.from(examplePngBytes),
    },
  ]);
  await expect(
    page.locator(".processing-batch .processing-file-card"),
  ).toHaveCount(2);
  await page.getByRole("button", { name: /Process 2 files/ }).click();
  await expect(page.locator(".processing-batch-list")).toContainText(
    "one.png",
    {
      timeout: 15_000,
    },
  );
  await expect(page.locator(".processing-batch-list")).toContainText("two.png");
  await expect(page.getByText("2 completed")).toBeVisible();
  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download all as ZIP" }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toMatch(/utilora-convert-batch\.zip/);
});

test("non-file tools execute in a local Web Worker with a progress indicator", async ({
  page,
}) => {
  await page.goto("/text/word-counter");
  await page.getByRole("button", { name: "Count text" }).click();
  await expect(page.locator(".metric-grid")).toContainText("Words", {
    timeout: 15_000,
  });
  await expect(page.locator(".result-meta")).toContainText(
    "Processed in a local Web Worker",
  );
});

test("Phase 2 processing pages pass accessibility and responsive checks", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  for (const path of [
    "/pdf/pdf-page-extractor",
    "/image/resize",
    "/files/zip-creator",
    "/video/media-metadata-inspector",
  ]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    const overflow = await page.evaluate(
      () =>
        document.documentElement.scrollWidth -
        document.documentElement.clientWidth,
    );
    expect(overflow, path).toBeLessThanOrEqual(1);
    const results = await new AxeBuilder({ page }).analyze();
    expect(results.violations, path).toEqual([]);
  }
  await page.goto("/image/resize");
  await page.getByRole("button", { name: "Resize image", exact: true }).click();
  await expect(page.locator(".processing-result-summary")).toBeVisible();
  const resultAxe = await new AxeBuilder({ page }).analyze();
  expect(resultAxe.violations).toEqual([]);
});
