import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { mkdir } from "node:fs/promises";

const SHOTS = "docs/screenshots/phase5";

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
  const axe = await new AxeBuilder({ page }).analyze();
  expect(axe.violations, label).toEqual([]);
}

async function fillText(page: Page, value: string) {
  await page.locator(".tool-form textarea").first().fill(value);
}

async function runTextTool(page: Page) {
  await page.locator(".tool-run-row button[type=submit]").click();
  await page.waitForSelector(".result-meta", { timeout: 30_000 });
  return page.locator(".tool-panel").nth(1);
}

test("Text homepage lists the real 71-tool division and passes axe", async ({
  page,
  isMobile,
}) => {
  await page.goto("/text", { waitUntil: "networkidle" });
  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    "Copy it clean.",
  );
  await expect(page.locator(".hb-find [role=status]")).toHaveText(
    "71 text tools",
  );
  const search = page.getByRole("searchbox", { name: "Filter text tools" });
  await search.fill("duplicate lines");
  await expect(
    page.locator('a[href="/text/remove-duplicate-lines"]').first(),
  ).toBeVisible();
  await search.fill("word counter");
  await expect(
    page.locator('a[href="/text/word-counter"]').first(),
  ).toBeVisible();
  await expectNoOverflow(page);
  await expectNoAxeViolations(page, "/text");
  if (!isMobile) await shot(page, "text-home", true);
});

test("Files homepage lists the real 40-tool division and passes axe", async ({
  page,
  isMobile,
}) => {
  await page.goto("/files", { waitUntil: "networkidle" });
  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    "See what it is.",
  );
  await expect(page.locator(".hb-find [role=status]")).toHaveText(
    "40 file tools",
  );
  const search = page.getByRole("searchbox", { name: "Filter file tools" });
  await search.fill("checksum");
  await expect(page.locator('a[href="/files/checksum"]').first()).toBeVisible();
  await search.fill("extract zip");
  await expect(
    page.locator('a[href="/files/extract-zip"]').first(),
  ).toBeVisible();
  await expectNoOverflow(page);
  await expectNoAxeViolations(page, "/files");
  if (!isMobile) await shot(page, "files-home", true);
});

test("Word counter runs locally and shows real metrics", async ({
  page,
  isMobile,
}) => {
  await page.goto("/text/word-counter", { waitUntil: "networkidle" });
  await fillText(page, "Hello brave new world. Привет мир.");
  const result = await runTextTool(page);
  await expect(result).toContainText("Words");
  await expect(result).toContainText("6");
  await expectNoOverflow(page);
  await expectNoAxeViolations(page, "word counter");
  if (!isMobile) await shot(page, "word-counter");
});

test("Duplicate line cleaner transforms text and keeps result copyable", async ({
  page,
  isMobile,
}) => {
  await page.goto("/text/remove-duplicate-lines", { waitUntil: "networkidle" });
  await fillText(page, "alpha\nbeta\nalpha\ngamma\nbeta");
  const result = await runTextTool(page);
  await expect(result.locator(".code-output")).toContainText("alpha");
  const output = await result.locator(".code-output").innerText();
  expect(output.split("\n")).toEqual(["alpha", "beta", "gamma"]);
  await expectNoOverflow(page);
  if (!isMobile) await shot(page, "text-workspace");
});

test("Markdown preview renders sanitized HTML and never executes script", async ({
  page,
  isMobile,
}) => {
  await page.goto("/text/markdown-preview", { waitUntil: "networkidle" });
  await fillText(
    page,
    "# Hello\n\n**bold** [safe](https://utilora.com)\n\n<script>window.__xss = 1</script>",
  );
  const result = await runTextTool(page);
  await expect(result.locator(".prose h1")).toHaveText("Hello");
  await expect(result.locator(".prose strong")).toHaveText("bold");
  const executed = await page.evaluate(
    () => (window as { __xss?: number }).__xss,
  );
  expect(executed).toBeUndefined();
  await expect(
    result.locator(".prose a[href='https://utilora.com']"),
  ).toHaveCount(1);
  await expectNoAxeViolations(page, "markdown preview");
  if (!isMobile) await shot(page, "markdown-preview");
});

test("Checksum tool verifies a known SHA-256 vector", async ({
  page,
  isMobile,
}) => {
  await page.goto("/files/checksum", { waitUntil: "networkidle" });
  await page
    .locator('input[type="file"]')
    .first()
    .setInputFiles({
      name: "abc.txt",
      mimeType: "text/plain",
      buffer: Buffer.from("abc"),
    });
  const result = await runTextTool(page);
  await expect(result).toContainText(
    "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
  );
  await expectNoAxeViolations(page, "checksum");
  if (!isMobile) await shot(page, "checksum");
});

test("Mobile text layout has no horizontal overflow", async ({
  page,
  isMobile,
}) => {
  test.skip(!isMobile, "Mobile-only layout check.");
  await page.goto("/text/case-converter", { waitUntil: "networkidle" });
  await expectNoOverflow(page);
  await fillText(page, "Hello world");
  await runTextTool(page);
  await expectNoOverflow(page);
  await shot(page, "mobile-text-tool");
});
