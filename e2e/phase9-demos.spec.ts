import { expect, test } from "@playwright/test";

/**
 * Deterministic recording scenarios for the visual generators.
 *
 * Run with video enabled to capture demos:
 *   pnpm exec playwright test e2e/phase9-demos.spec.ts --project=desktop --video=on
 *
 * Every scenario fixes its inputs and seed so the same frames are produced on
 * each run. Assertions check the real rendered preview, not a mock.
 */
test.describe("visual generator demos", () => {
  test.use({ viewport: { width: 1280, height: 900 } });

  test("QR customisation demo", async ({ page }) => {
    await page.goto("/generators/codes");
    await page.getByLabel("Capability").selectOption("qr_universal");
    await page
      .getByLabel("Text or URL", { exact: true })
      .fill("https://utilora.com/generators");
    await page.getByLabel("Size (px)").fill("512");
    await page.getByLabel("Error correction").selectOption("H");
    await page.getByLabel("Foreground hex value").fill("#0f172a");
    await page.getByLabel("Background hex value").fill("#f8fafc");
    await page.getByRole("button", { name: "Generate", exact: true }).click();
    await expect(page.getByAltText("Generated SVG preview")).toBeVisible();
  });

  test("colour palette demo", async ({ page }) => {
    await page.goto("/generators/design");
    await page.getByLabel("Capability").selectOption("palette");
    await page.getByLabel("Base colour hex value").fill("#0eac81");
    await page.getByLabel("Scheme").selectOption("triadic");
    await page.getByLabel("Colours", { exact: true }).fill("6");
    await page.getByLabel("Seed").fill("demo-palette");
    await expect(page.getByAltText("Generated SVG preview")).toBeVisible();
    await page.getByRole("tab", { name: "Table (6)" }).click();
    await expect(
      page.locator(".developer-output .data-table tbody tr"),
    ).toHaveCount(6);
  });

  test("mesh gradient demo", async ({ page }) => {
    await page.goto("/generators/design");
    await page.getByLabel("Capability").selectOption("mesh_gradient");
    await page
      .getByLabel("Colours (comma separated)")
      .fill("#0f172a, #d3fa72, #0eac81, #8656f5");
    await page.getByLabel("Blobs").fill("8");
    await page.getByLabel("Seed").fill("demo-mesh");
    await expect(page.getByAltText("Generated SVG preview")).toBeVisible();
  });

  test("invoice creation demo", async ({ page }) => {
    await page.goto("/generators/documents");
    await page.getByLabel("Your company").fill("Utilora Studio");
    await page.getByLabel("Client name").fill("Northwind Labs");
    await page.getByLabel("Document number").fill("INV-DEMO-001");
    await page
      .getByLabel(/Line items/)
      .fill(
        "Design system audit|1|1200\nComponent library|3|450\nDocumentation|2|300",
      );
    await page.getByLabel("Discount value").fill("10");
    await page.getByLabel("Tax rate (%)").fill("8");
    const frame = page.frameLocator(
      'iframe[title="Generated document preview"]',
    );
    await expect(frame.getByRole("heading", { name: "Invoice" })).toBeVisible();
    await expect(frame.getByText("INV-DEMO-001").first()).toBeVisible();
    await expect(frame.getByText("$3,061.80")).toBeVisible();
  });

  test("decision wheel demo", async ({ page }) => {
    await page.goto("/generators/everyday");
    await page.getByLabel("Capability").selectOption("decision_wheel");
    await page
      .getByLabel(/Options \(label\|weight\)/)
      .fill("Ship it|3\nReview once more|1\nTake a walk|1");
    await page.getByLabel("Seed").fill("demo-wheel");
    await expect(page.getByAltText("Generated SVG preview")).toBeVisible();
    await page.getByRole("tab", { name: /Table/ }).click();
    await expect(
      page.locator(".developer-output .data-table tbody tr"),
    ).toHaveCount(3);
  });
});
