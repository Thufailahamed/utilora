import { expect, test } from "@playwright/test";

test("Developer landing exposes the 120-capability toolbox", async ({
  page,
}) => {
  await page.goto("/developer");
  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    "Get the meaning.",
  );
  await expect(page.locator(".hb-find [role=status]")).toHaveText(
    "120 developer tools",
  );
  const search = page.getByLabel("Filter developer tools");
  await search.fill("subnet");
  await expect(
    page.getByRole("link", { name: "IPv4 Subnet Calculator" }),
  ).toBeVisible();
  await search.fill("cryptography aes");
  await expect(
    page.getByRole("link", { name: "AES Encryption and Decryption" }),
  ).toBeVisible();
});

test("JSON workspace runs a capability and shows structured output", async ({
  page,
}) => {
  await page.goto("/developer/json");
  await expect(
    page.getByRole("heading", { name: "JSON developer tools", level: 1 }),
  ).toBeVisible();
  await page.getByLabel("Capability").selectOption("json_tree");
  await expect(
    page.locator(".developer-output pre.developer-code"),
  ).toContainText("tools");
  await page.getByRole("tab", { name: "Tree" }).click();
  await expect(page.locator(".developer-tree")).toContainText("live");
});

test("CSS workspace returns CSS and a sandboxed preview", async ({ page }) => {
  await page.goto("/developer/web");
  await page.getByLabel("Capability").selectOption("css_gradient");
  await expect(
    page.locator(".developer-output pre.developer-code"),
  ).toContainText("linear-gradient");
  await page.getByRole("tab", { name: "Preview" }).click();
  await expect(page.getByTitle("Sandboxed output preview")).toBeVisible();
});

test("API workspace runs an IPv4 subnet capability", async ({ page }) => {
  await page.goto("/developer/api");
  await page.getByLabel("Capability").selectOption("ipv4_subnet");
  await page.getByRole("button", { name: "Run", exact: true }).click();
  await expect(
    page.locator(".developer-output pre.developer-code"),
  ).toContainText("Netmask");
});

test("Developer workspace does not overflow at 320 px", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto("/developer/encoding");
  await expect(
    page.getByRole("heading", { name: "Encoding developer tools", level: 1 }),
  ).toBeVisible();
  const overflow = await page.evaluate(
    () =>
      document.documentElement.scrollWidth -
      document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(1);
});
