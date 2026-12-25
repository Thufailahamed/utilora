import { expect, test } from "@playwright/test";

test("Converters landing exposes search, categories, pairs and workspace", async ({
  page,
}) => {
  await page.goto("/converters");
  await expect(
    page.getByRole("heading", { name: "Converters", level: 1 }),
  ).toBeVisible();
  await expect(page.getByLabel("Universal conversion search")).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Start with a common pair" }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Try a conversion now" }),
  ).toBeVisible();
  await page.getByLabel("Universal conversion search").fill("100 cm to inches");
  await page
    .getByRole("button", { name: "Convert", exact: true })
    .first()
    .click();
  await expect(page.locator(".converter-search-result")).toContainText("39.37");
});

test("Length converter converts, swaps and explains the result", async ({
  page,
}) => {
  await page.goto("/converters/length");
  await expect(
    page.getByRole("heading", { name: "Unit converter", level: 1 }),
  ).toBeVisible();
  await page.getByLabel("Value", { exact: true }).fill("1");
  await page.getByLabel("From", { exact: true }).fill("km");
  await page.getByLabel("To", { exact: true }).fill("mi");
  await expect(page.locator(".result-hero-value")).toContainText("0.621");
  await page.getByRole("button", { name: "Show formula and steps" }).click();
  await expect(
    page.getByRole("heading", { name: "Step by step" }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Quick conversion table" }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Swap source and target units" })
    .click();
  await expect(page.getByLabel("From", { exact: true })).toHaveValue("mi");
  await expect(page.locator(".result-hero-value")).toContainText("1.609");
});

test("Cooking and number-base converters run their real engines", async ({
  page,
}) => {
  await page.goto("/converters/cooking");
  await page.getByLabel("Conversion").selectOption("g_cups_to_grams");
  await page.getByLabel("Value", { exact: true }).fill("1");
  await expect(page.locator(".result-hero-value")).toContainText("g");

  await page.goto("/converters/digital");
  await page.getByLabel("Conversion").selectOption("f_binary");
  await page.getByLabel("Value", { exact: true }).fill("11111111");
  await page.getByLabel("From", { exact: true }).fill("binary");
  await page.getByLabel("To", { exact: true }).fill("decimal");
  await expect(page.locator(".result-hero-value")).toContainText("255");
});

test("Converter pages do not overflow a 320 px viewport", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto("/converters/design");
  await expect(
    page.getByRole("heading", { name: "Design converter", level: 1 }),
  ).toBeVisible();
  const overflow = await page.evaluate(
    () =>
      document.documentElement.scrollWidth -
      document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(1);
});
