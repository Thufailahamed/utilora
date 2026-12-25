import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { mkdir } from "node:fs/promises";
import { examplePngBytes } from "../packages/tool-registry/fixtures.ts";

const SHOTS = "docs/screenshots/phase4";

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

test("workflow templates list all six runnable image workflows and the runner runs locally", async ({
  page,
  isMobile,
}) => {
  test.setTimeout(120_000);
  test.skip(Boolean(isMobile), "Desktop workflow interaction flow");
  await page.goto("/workflows/templates", { waitUntil: "networkidle" });
  await expect(
    page.getByRole("heading", { name: /6 image workflows runnable/i }),
  ).toBeVisible();
  await expect(page.locator('a[href^="/workflows/run/"]')).toHaveCount(6);
  await expect(
    page.locator("#image-workflows-heading").locator(".."),
  ).toContainText("6 image workflows");
  await expect(
    page.getByText(
      "Website runner UI for the engine-tested PDF and image workflows",
    ),
  ).toHaveCount(0);

  await page.goto("/workflows/run/image-website-optimization", {
    waitUntil: "networkidle",
  });
  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    "Website image optimization",
  );
  await expectNoOverflow(page);
  const axe = await new AxeBuilder({ page }).analyze();
  expect(axe.violations).toEqual([]);

  // Invalid upload is rejected honestly with an accessible alert.
  await page.locator('input[type="file"]').setInputFiles({
    name: "notes.txt",
    mimeType: "text/plain",
    buffer: Buffer.from("not an image"),
  });
  await expect(page.getByRole("alert").first()).toContainText(
    /could not be used|not allowed/i,
  );
  await expect(page.locator(".image-workflow-upload")).toHaveCount(0);

  await page.locator('input[type="file"]').setInputFiles({
    name: "hero.png",
    mimeType: "image/png",
    buffer: Buffer.from(examplePngBytes),
  });
  await expect(page.locator(".image-workflow-upload")).toContainText(
    "hero.png",
  );
  await page.selectOption(
    "#workflow-field-image-website-optimization-format",
    "webp",
  );
  await shot(page, "image-workflow-runner");
  await page.getByRole("button", { name: "Run workflow", exact: true }).click();
  await expect(page.locator(".image-workflow-step")).toHaveCount(4);
  await expect(page.locator(".image-workflow-result")).toContainText(
    "Completed locally",
    { timeout: 45_000 },
  );
  await expect(page.locator(".image-workflow-step.is-completed")).toHaveCount(
    4,
  );
  await expect(
    page.locator(".image-workflow-output .metric-card strong").first(),
  ).toContainText(/\.webp$/i);
  await expect(page.locator(".image-workflow-preview img")).toBeVisible();
  const downloadPromise = page.waitForEvent("download");
  await page.locator(".image-workflow-download").click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toMatch(/\.webp$/i);
  const bytes = await download.createReadStream();
  const chunks: Buffer[] = [];
  for await (const chunk of bytes) chunks.push(Buffer.from(chunk));
  const output = Buffer.concat(chunks);
  expect(output.length).toBeGreaterThan(20);
  expect(output.subarray(8, 12).toString("latin1")).toBe("WEBP");
  await shot(page, "image-workflow-result");
  const axeResult = await new AxeBuilder({ page }).analyze();
  expect(axeResult.violations).toEqual([]);
});

test("document preparation workflow auto-fills crop dimensions and produces a PDF", async ({
  page,
  isMobile,
}) => {
  test.setTimeout(120_000);
  test.skip(Boolean(isMobile), "Desktop workflow interaction flow");
  await page.goto("/workflows/run/image-document-preparation", {
    waitUntil: "networkidle",
  });
  await page.locator('input[type="file"]').setInputFiles({
    name: "scan.png",
    mimeType: "image/png",
    buffer: Buffer.from(examplePngBytes),
  });
  await expect(
    page.locator("#workflow-field-image-document-preparation-width"),
  ).toHaveValue("2");
  await expect(
    page.locator("#workflow-field-image-document-preparation-height"),
  ).toHaveValue("2");
  await page.getByRole("button", { name: "Run workflow", exact: true }).click();
  await expect(page.locator(".image-workflow-result")).toContainText(
    "Completed locally",
    { timeout: 45_000 },
  );
  await expect(
    page.locator(".image-workflow-output .metric-card strong").first(),
  ).toContainText(/\.pdf$/i);
  await expect(page.locator(".image-workflow-pdf")).toBeVisible();
  await shot(page, "image-workflow-document-result");
});

test("image workflow runner is usable and accessible on mobile", async ({
  page,
}) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/workflows/run/image-website-optimization", {
    waitUntil: "networkidle",
  });
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expectNoOverflow(page);
  const axe = await new AxeBuilder({ page }).analyze();
  expect(axe.violations).toEqual([]);
});
