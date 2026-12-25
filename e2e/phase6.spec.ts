import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { mkdir } from "node:fs/promises";

const SHOTS = "docs/screenshots/phase6";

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

async function runCalculator(page: Page) {
  await page.locator(".tool-run-row button[type=submit]").click();
  await page.waitForSelector(".result-meta", { timeout: 30_000 });
  return page.locator(".tool-panel").nth(1);
}

test("Calculators homepage lists real calculators and passes axe", async ({
  page,
  isMobile,
}) => {
  await page.goto("/calculators", { waitUntil: "networkidle" });
  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    "Calculators",
  );
  const search = page.getByRole("searchbox", { name: "Search tools" });
  await search.fill("basic calculator");
  await expect(
    page.locator('a[href="/calculators/basic"]').first(),
  ).toBeVisible();
  await search.fill("fraction");
  await expect(
    page.locator('a[href="/calculators/fractions"]').first(),
  ).toBeVisible();
  await expectNoOverflow(page);
  await expectNoAxeViolations(page, "/calculators");
  if (!isMobile) await shot(page, "calculators-home", true);
});

test("Basic calculator evaluates an expression locally", async ({
  page,
  isMobile,
}) => {
  await page.goto("/calculators/basic", { waitUntil: "networkidle" });
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Basic calculator",
  );
  await page.locator("#field-basic_calculator-expression").fill("12 + 8 * 3");
  const result = await runCalculator(page);
  await expect(result).toContainText("Result");
  await expect(result).toContainText("36");
  await expectNoOverflow(page);
  await expectNoAxeViolations(page, "basic calculator");
  if (!isMobile) await shot(page, "basic-calculator");
});

test("Fraction calculator returns a simplified mixed number", async ({
  page,
}) => {
  await page.goto("/calculators/fractions", { waitUntil: "networkidle" });
  await page.locator("#field-fraction_calculator-numerator1").fill("1");
  await page.locator("#field-fraction_calculator-denominator1").fill("2");
  await page.locator("#field-fraction_calculator-numerator2").fill("3");
  await page.locator("#field-fraction_calculator-denominator2").fill("4");
  const result = await runCalculator(page);
  await expect(result).toContainText("Simplified fraction");
  await expect(result).toContainText("5/4");
  await expect(result).toContainText("1 1/4");
});

test("GCD calculator accepts a list of numbers", async ({ page }) => {
  await page.goto("/calculators/gcd", { waitUntil: "networkidle" });
  await page.locator("#field-gcd_calculator-values").fill("24, 36, 60");
  const result = await runCalculator(page);
  await expect(result).toContainText("12");
});

test("A domain error is explained instead of returning a fake number", async ({
  page,
}) => {
  await page.goto("/calculators/logarithm", { waitUntil: "networkidle" });
  await page.locator("#field-logarithm_calculator-value").fill("0");
  await page.locator(".tool-run-row button[type=submit]").click();
  await expect(page.locator(".form-error")).toContainText(
    /greater than zero/i,
    {
      timeout: 30_000,
    },
  );
});

test("Mobile calculator layout has no horizontal overflow", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/calculators/basic", { waitUntil: "networkidle" });
  await expectNoOverflow(page);
  await page.goto("/calculators", { waitUntil: "networkidle" });
  await expectNoOverflow(page);
});
