import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { createRequire } from "node:module";

const { PDFDocument, StandardFonts } = createRequire(
  `${process.cwd()}/packages/pdf-engine/package.json`,
)("pdf-lib") as typeof import("pdf-lib");

const PICTURE =
  "iVBORw0KGgoAAAANSUhEUgAAACgAAAAeCAIAAADRv8uKAAAAK0lEQVR4nO3NMQ0AAAgDsElBMtKQhAw4mvRvqudExGKxWCwWi8VisVj8N1545Qhq37q4oQAAAABJRU5ErkJggg==";

const JPEG_BASE64 =
  "/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAYEBQYFBAYGBQYHBwYIChAKCgkJChQODwwQFxQYGBcUFhYaHSUfGhsjHBYWICwgIyYnKSopGR8tMC0oMCUoKSj/2wBDAQcHBwoIChMKChMoGhYaKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCj/wAARCAAQABADASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwDr6KKK+xPjD//Z";

async function makePdf(name: string, pages: number, picture = false) {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  for (let i = 0; i < pages; i += 1)
    doc
      .addPage([595, 842])
      .drawText(`${name} page ${i + 1}`, { x: 60, y: 740, size: 28, font });
  if (picture)
    doc.getPage(0).drawImage(await doc.embedPng(PICTURE), {
      x: 60,
      y: 500,
      width: 160,
      height: 120,
    });
  return {
    name: `${name}.pdf`,
    mimeType: "application/pdf",
    buffer: Buffer.from(await doc.save()),
  };
}

async function expectNoOverflow(page: Page) {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(1);
}

test("universal search routes natural-language tasks and landing pages are indexable", async ({
  page,
}) => {
  await page.goto("/search?q=Compress%20PDF%20to%20200KB");
  await expect(
    page.getByRole("link", { name: /Compress PDF to target size/i }).first(),
  ).toBeVisible();
  await expect(page.locator(".search-result").first()).toBeVisible();

  await page.goto("/search?q=Convert%20HEIC%20to%20JPG");
  await expect(
    page.getByRole("link", { name: /HEIC to JPG converter/i }).first(),
  ).toBeVisible();
  await page.goto("/search?q=heic");
  await expect(page.locator("mark").first()).toBeVisible();

  await page.goto("/compress-pdf-to-200kb");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Compress a PDF to 200 KB",
  );
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
    "href",
    /\/compress-pdf-to-200kb$/,
  );
  await expect(page.locator('meta[property="og:image"]')).toHaveAttribute(
    "content",
    /\/og-default\.png$/,
  );
  expect(
    await page.locator('script[type="application/ld+json"]').count(),
  ).toBeGreaterThanOrEqual(2);
  const ldText = await page
    .locator('script[type="application/ld+json"]')
    .allInnerTexts();
  const ld = ldText.join(" ");
  expect(ld).toContain("FAQPage");
  expect(ld).toContain("WebApplication");
  await expect(
    page.locator("#field-pdf_compress_to_size-targetSize"),
  ).toHaveValue("200");
  await expectNoOverflow(page);
});

test("PDF target-size landing page compresses a real PDF and resets", async ({
  page,
}) => {
  test.setTimeout(90_000);
  await page.goto("/compress-pdf-to-200kb");
  await expect(page.locator("html")).toHaveAttribute(
    "data-tool-warmed",
    "true",
    { timeout: 30_000 },
  );
  const file = await makePdf("landing-report", 2, true);
  await page.locator('input[type="file"]').first().setInputFiles(file);
  await expect(page.locator(".processing-file-card")).toContainText(
    "landing-report.pdf",
  );
  await page.getByRole("button", { name: "Compress to target size" }).click();
  await expect(
    page
      .locator(".tool-panel")
      .nth(1)
      .getByRole("button", { name: "Download" }),
  ).toBeVisible({ timeout: 60_000 });
  await expect(page.locator(".form-error")).toHaveCount(0);
  await expect(page.locator(".tool-panel").nth(1)).toContainText(
    /KB|target|size/i,
  );

  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page
      .locator(".tool-panel")
      .nth(1)
      .getByRole("button", { name: "Download" })
      .click(),
  ]);
  expect(download.suggestedFilename()).toMatch(/\.pdf$/i);

  await page.getByRole("button", { name: "Reset" }).click();
  await expect(page.locator(".processing-file-card")).toHaveCount(1);
  await expect(page.locator(".processing-file-card")).toContainText(/example/i);
});

test("JPG to PNG page converts a real JPEG and downloads a PNG", async ({
  page,
}) => {
  await page.goto("/image/jpg-to-png");
  await expect(page.locator("html")).toHaveAttribute(
    "data-tool-warmed",
    "true",
    { timeout: 30_000 },
  );
  await page
    .locator('input[type="file"]')
    .first()
    .setInputFiles({
      name: "sample.jpg",
      mimeType: "image/jpeg",
      buffer: Buffer.from(JPEG_BASE64, "base64"),
    });
  await expect(page.locator(".processing-file-card")).toContainText(
    "sample.jpg",
  );
  await page.locator('form.tool-panel button[type="submit"]').click();
  await expect(
    page
      .locator(".tool-panel")
      .nth(1)
      .getByRole("button", { name: "Download" }),
  ).toBeVisible({ timeout: 30_000 });
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page
      .locator(".tool-panel")
      .nth(1)
      .getByRole("button", { name: "Download" })
      .click(),
  ]);
  expect(download.suggestedFilename()).toMatch(/\.png$/i);
});

test("Wi-Fi QR landing page opens with the Wi-Fi capability preselected and generates a code", async ({
  page,
}) => {
  await page.goto("/wifi-qr-code-generator");
  await expect(page.getByLabel("Network name (SSID)")).toHaveValue(
    "Guest Wi-Fi",
  );
  await expect(page.getByLabel("Security")).toHaveValue("WPA");
  await page.getByRole("button", { name: "Generate", exact: true }).click();
  await expect(
    page
      .locator(
        'img[alt="Generated SVG preview"], [aria-label="Generated output views"], .generator-preview',
      )
      .first(),
  ).toBeVisible({ timeout: 30_000 });
  await expect(page.getByText(/QR Code|SVG|PNG/i).first()).toBeVisible();
});

test("monthly loan payment landing calculator computes, copies, downloads and resets", async ({
  page,
  context,
  isMobile,
  browserName,
}) => {
  await page.goto("/monthly-loan-payment-calculator");
  await expect(page.locator("#field-universal_loan-principal")).toHaveValue(
    "20000",
  );
  await expect(page.locator("#field-universal_loan-annualRate")).toHaveValue(
    "7",
  );
  await expect(page.locator("#field-universal_loan-years")).toHaveValue("5");

  await page.locator('form.tool-panel button[type="submit"]').click();
  await expect(page.locator(".result-hero-value").first()).toContainText(
    "396.02",
    {
      timeout: 20_000,
    },
  );

  if (!isMobile && browserName === "chromium") {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  }
  await page.getByRole("button", { name: "Copy result" }).click();
  await expect(page.getByRole("button", { name: "Copied" })).toBeVisible();
  if (!isMobile && browserName === "chromium") {
    const clipboard = await page.evaluate(() => navigator.clipboard.readText());
    expect(clipboard).toContain("396.02");
  }

  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: "Download" }).click(),
  ]);
  expect(download.suggestedFilename().length).toBeGreaterThan(0);

  await page.locator("#field-universal_loan-principal").fill("12345");
  await page.getByRole("button", { name: "Reset" }).click();
  await expect(page.locator("#field-universal_loan-principal")).toHaveValue(
    "20000",
  );
});

test("percentage tool supports calculate, copy, download, reset and favorites in search", async ({
  page,
  context,
  isMobile,
  browserName,
}) => {
  await page.goto("/calculators/percentage");
  await page.getByLabel("First number").fill("50");
  await page.getByLabel("Second number").fill("200");
  await page.getByRole("button", { name: "Calculate percentage" }).click();
  await expect(page.locator(".result-hero-value")).toHaveText("100");

  if (!isMobile && browserName === "chromium") {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  }
  await page.getByRole("button", { name: "Copy result" }).click();
  await expect(page.getByRole("button", { name: "Copied" })).toBeVisible();
  if (!isMobile && browserName === "chromium") {
    const clipboard = await page.evaluate(() => navigator.clipboard.readText());
    expect(clipboard).toContain("100");
  }
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: "Download" }).click(),
  ]);
  expect(download.suggestedFilename().length).toBeGreaterThan(0);

  await page.getByRole("button", { name: "Reset" }).click();
  await expect(page.getByLabel("First number")).toHaveValue("20");
  await expect(page.getByLabel("Second number")).toHaveValue("150");

  await page.goto("/search");
  await expect(
    page.getByRole("heading", { name: "Pick up where you left off" }),
  ).toBeVisible();
  await page.goto("/calculators/percentage");
  await page
    .getByRole("button", { name: /Add favorite: Percentage calculator/i })
    .click();
  await page.goto("/search");
  await expect(
    page.getByRole("heading", { name: "Tools you starred" }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: /Percentage calculator/i }).first(),
  ).toBeVisible();
});

test("landing pages pass automated accessibility checks in light and dark themes", async ({
  page,
}) => {
  for (const theme of ["light", "dark"] as const) {
    await page.addInitScript(
      (value) => localStorage.setItem("utilora.theme", value),
      theme,
    );
    for (const path of [
      "/compress-pdf-to-200kb",
      "/monthly-loan-payment-calculator",
      "/wifi-qr-code-generator",
    ]) {
      await page.goto(path);
      await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
      await expectNoOverflow(page);
      const results = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
        .analyze();
      expect(
        results.violations.map((violation) => [
          violation.id,
          violation.nodes.map((node) => node.target),
        ]),
      ).toEqual([]);
    }
  }
});

test("the old HEIC and JPG pages lead to the tool pages", async ({
  page,
  request,
}) => {
  for (const slug of ["heic-to-jpg", "jpg-to-png"]) {
    const old = await request.get(`/${slug}`, { maxRedirects: 0 });
    expect(old.status()).toBe(308);
    expect(old.headers().location).toBe(`/image/${slug}`);
    await page.goto(`/${slug}`);
    await expect(page).toHaveURL(new RegExp(`/image/${slug}$`));
    await expect(
      page.getByRole("heading", { name: /^When to use/ }),
    ).toBeVisible();
    await expect(page.locator(`a[href="/${slug}"]`)).toHaveCount(0);
  }
});
