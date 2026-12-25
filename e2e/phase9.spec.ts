import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

test("Generators landing exposes the 100-capability toolbox", async ({
  page,
}) => {
  await page.goto("/generators");
  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    "Make one.",
  );
  await expect(page.locator(".hb-find [role=status]")).toHaveText(
    "100 generators",
  );
  const search = page.getByLabel("Filter generators");
  await search.fill("palette");
  await expect(
    page.getByRole("link", { name: "Color Palette" }).first(),
  ).toBeVisible();
  await search.fill("invoice");
  await expect(
    page.getByRole("link", { name: "Invoice", exact: true }),
  ).toBeVisible();
});

test("Design workspace previews generated SVG live", async ({ page }) => {
  await page.goto("/generators/design");
  await expect(
    page.getByRole("heading", { name: "Design asset generator", level: 1 }),
  ).toBeVisible();
  await expect(page.getByAltText("Generated SVG preview")).toBeVisible();
  await page.getByLabel("Capability").selectOption("mesh_gradient");
  await expect(page.getByAltText("Generated SVG preview")).toBeVisible();
  await expect(page.getByRole("tab", { name: /Files \(/ })).toBeVisible();
});

test("Codes workspace renders a scannable QR preview", async ({ page }) => {
  await page.goto("/generators/codes");
  await page.getByLabel("Capability").selectOption("qr_wifi");
  await expect(page.getByAltText("Generated SVG preview")).toBeVisible();
  await page.getByRole("tab", { name: "Files (2)" }).click();
  await expect(page.getByText("wifi-qr.svg")).toBeVisible();
  await expect(page.getByText("wifi-qr.png")).toBeVisible();
});

test("Document workspace previews an invoice and downloads a PDF", async ({
  page,
}) => {
  await page.goto("/generators/documents");
  const frame = page.frameLocator('iframe[title="Generated document preview"]');
  await expect(frame.getByRole("heading", { name: "Invoice" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Print" })).toBeVisible();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "PDF", exact: true }).click();
  const file = await download;
  expect(file.suggestedFilename()).toMatch(/\.pdf$/);
});

test("Secret generators wait for an explicit Generate action", async ({
  page,
}) => {
  await page.goto("/generators/random");
  await expect(
    page.getByRole("heading", {
      name: "Password and random generator",
      level: 1,
    }),
  ).toBeVisible();
  await expect(page.locator(".developer-output .data-table")).toHaveCount(0);
  await page.getByRole("button", { name: "Generate", exact: true }).click();
  await expect(
    page.locator(".developer-output .data-table tbody tr").first(),
  ).toBeVisible();
});

test("Everyday wheel and education Sudoku generate real output", async ({
  page,
}) => {
  await page.goto("/generators/everyday");
  await page.getByLabel("Capability").selectOption("spin_wheel");
  await expect(page.getByAltText("Generated SVG preview")).toBeVisible();
  await page.goto("/generators/education");
  await page.getByLabel("Capability").selectOption("sudoku");
  await page.getByRole("button", { name: "Generate", exact: true }).click();
  await expect(
    page.locator('iframe[title="Generated document preview"]'),
  ).toBeVisible();
  await expect(
    page
      .frameLocator('iframe[title="Generated document preview"]')
      .getByRole("heading", { name: "Sudoku" })
      .first(),
  ).toBeVisible();
});

test("Generator workflow runs in the website runner", async ({ page }) => {
  await page.goto("/workflows/run/mock-json-to-csv");
  await expect(
    page.getByRole("heading", { name: "Mock dataset → JSON → CSV", level: 1 }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Generate dataset" }).click();
  await expect(page.getByText("Formatted JSON", { exact: true })).toBeVisible();
  await expect(page.getByText("CSV", { exact: true })).toBeVisible();
});

test("Generator workspace does not overflow at 320 px", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto("/generators/design");
  await expect(
    page.getByRole("heading", { name: "Design asset generator", level: 1 }),
  ).toBeVisible();
  const overflow = await page.evaluate(
    () =>
      document.documentElement.scrollWidth -
      document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(1);
});

test("generator pages have no automatically detected accessibility violations", async ({
  page,
}) => {
  for (const path of [
    "/generators",
    "/generators/design",
    "/generators/documents",
  ]) {
    await page.goto(path);
    const results = await new AxeBuilder({ page }).analyze();
    expect(
      results.violations.map((violation) => violation.id),
      path,
    ).toEqual([]);
  }
});
