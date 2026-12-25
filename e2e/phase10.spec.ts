import { expect, test, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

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
  await expect(page.locator(".result-hero")).toBeVisible({ timeout: 30_000 });
  return page.locator(".tool-panel").nth(1);
}

test("Finance hub exposes the 100-calculator directory and filters", async ({
  page,
}) => {
  await page.goto("/finance", { waitUntil: "networkidle" });
  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    "Finance",
  );
  await expect(page.getByText("100 financial calculators")).toBeVisible();
  await page
    .getByPlaceholder("Search 100 finance calculators…")
    .fill("compound");
  await expect(
    page.locator('a[href="/finance/compound-interest"]').first(),
  ).toBeVisible();
  await page.getByPlaceholder("Search 100 finance calculators…").fill("");
  await page.getByRole("button", { name: /^Investing/ }).click();
  await expect(
    page.locator('a[href="/finance/portfolio-allocation"]').first(),
  ).toBeVisible();
  await expectNoOverflow(page);
  await expectNoAxeViolations(page, "/finance");
});

test("Compound interest calculator shows a formatted result, chart and report actions", async ({
  page,
}) => {
  await page.goto("/finance/compound-interest", { waitUntil: "networkidle" });
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Compound Interest Calculator",
  );
  await page.locator("#field-compound_interest-principal").fill("10000");
  await page.locator("#field-compound_interest-annualRate").fill("5");
  await page.locator("#field-compound_interest-years").fill("10");
  const result = await runCalculator(page);
  await expect(result).toContainText("Final balance");
  await expect(result).toContainText("$");
  await expect(result.locator(".finance-chart").first()).toBeVisible();
  await expect(
    result.getByRole("heading", {
      name: "Charts, scenarios and report",
      level: 3,
    }),
  ).toBeVisible();
  await expect(result.getByText("Recent calculations")).toBeVisible();
  await page.getByRole("button", { name: "Save current" }).click();
  await page.getByRole("button", { name: "Save current" }).click();
  await expect(
    result.getByRole("heading", { name: "Scenario comparison", level: 3 }),
  ).toBeVisible();
  const csvDownload = page.waitForEvent("download");
  await result.getByRole("button", { name: "CSV", exact: true }).click();
  expect((await csvDownload).suggestedFilename()).toMatch(/\.csv$/);
  const svgDownload = page.waitForEvent("download");
  await result.getByRole("button", { name: "SVG" }).first().click();
  expect((await svgDownload).suggestedFilename()).toMatch(/\.svg$/);
  const pdfDownload = page.waitForEvent("download", { timeout: 60_000 });
  await result.getByRole("button", { name: "PDF report" }).click();
  expect((await pdfDownload).suggestedFilename()).toMatch(/\.pdf$/);
  await expectNoOverflow(page);
  await expectNoAxeViolations(page, "compound interest");
});

test("Finance sliders update the calculation inputs", async ({ page }) => {
  await page.goto("/finance/mortgage", { waitUntil: "networkidle" });
  const slider = page.locator("#field-mortgage_calculator-annualRate-range");
  await expect(slider).toBeVisible();
  await slider.fill("5.5");
  await expect(
    page.locator("#field-mortgage_calculator-annualRate"),
  ).toHaveValue("5.5");
  const result = await runCalculator(page);
  await expect(result).toContainText("Total monthly payment");
  await expect(result.locator(".finance-chart").first()).toBeVisible();
});

test("Tax calculator names its jurisdiction and tax year", async ({ page }) => {
  await page.goto("/finance/income-tax", { waitUntil: "networkidle" });
  await page.locator("#field-income_tax-grossIncome").fill("85000");
  const result = await runCalculator(page);
  await expect(result).toContainText("United States federal");
  await expect(result).toContainText("2025");
  await expect(result).toContainText("Marginal rate");
});

test("Finance workflow runs in the website runner", async ({ page }) => {
  await page.goto("/workflows/run/finance-unit-economics", {
    waitUntil: "networkidle",
  });
  await expect(
    page.getByRole("heading", { name: "CAC → LTV → ratio", level: 1 }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Calculate unit economics" }).click();
  await expect(page.getByText("LTV-to-CAC", { exact: true })).toBeVisible();
});

test("Finance pages do not overflow at 320 px", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto("/finance", { waitUntil: "networkidle" });
  await expectNoOverflow(page);
  await page.goto("/finance/loan-amortization", { waitUntil: "networkidle" });
  await expectNoOverflow(page);
});
