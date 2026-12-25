import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

const requiredRoutes = [
  "/",
  "/tools",
  "/search",
  "/collections",
  "/collections/everyday-essentials",
  "/collections/student-toolkit",
  "/collections/developer-toolkit",
  "/collections/business-toolkit",
  "/collections/creator-toolkit",
  "/collections/document-productivity",
  "/collections/image-essentials",
  "/collections/finance-percentages",
  "/pdf",
  "/image",
  "/video",
  "/audio",
  "/text",
  "/files",
  "/calculators",
  "/converters",
  "/developer",
  "/generators",
  "/studio",
  "/finance",
  "/learn",
  "/games",
  "/quizzes",
  "/templates",
  "/explore",
  "/career",
  "/daily",
  "/wellness",
  "/topics/calculators/everyday",
  "/topics/calculators/finance",
  "/topics/converters/length",
  "/topics/converters/mass",
  "/topics/converters/temperature",
  "/topics/text/count",
  "/topics/text/compare",
  "/topics/files/inspect",
  "/topics/developer/format",
  "/topics/developer/validate",
  "/topics/developer/encode",
  "/topics/developer/decode",
  "/topics/developer/hash",
  "/topics/generators/visual",
  "/topics/generators/identifiers",
  "/topics/image/analyze",
  "/topics/pdf/inspect",
  "/topics/pdf/edit",
  "/topics/pdf/organize",
  "/topics/pdf/extract",
  "/topics/image/convert",
  "/topics/image/resize",
  "/topics/image/compress",
  "/topics/image/crop",
  "/topics/video/inspect",
  "/topics/text/transform",
  "/topics/files/convert",
  "/topics/files/organize",
  "/topics/files/extract",
  "/topics/files/compress",
  "/pdf/pdf-inspector",
  "/pdf/pdf-page-previewer",
  "/pdf/pdf-page-extractor",
  "/pdf/pdf-page-rotator",
  "/image/resize",
  "/image/compress",
  "/image/convert",
  "/image/crop",
  "/files/zip-creator",
  "/files/zip-inspector",
  "/files/csv-to-json",
  "/files/json-to-csv",
  "/text/encoding-converter",
  "/video/media-metadata-inspector",
  "/calculators/percentage",
  "/converters/length",
  "/text/word-counter",
  "/developer/json-formatter",
  "/generators/qr-code",
  "/image/metadata",
  "/developer/sha256",
  "/generators/uuid",
  "/developer/base64",
  "/developer/url-encoder",
  "/files/csv-inspector",
  "/text/text-diff",
  "/favorites",
  "/recent",
  "/workspace",
  "/workspace/favorites",
  "/workspace/recent",
  "/workspace/saved",
  "/workspace/collections",
  "/workspace/files",
  "/workspace/projects",
  "/workspace/workflows",
  "/workspace/downloads",
  "/workspace/settings",
  "/workflows",
  "/workflows/templates",
  "/workflows/my-workflows",
  "/workflows/new",
  "/workflows/json-checksum",
  "/workflows/json-checksum/executions",
  "/workflows/run/image-website-optimization",
  "/developers",
  "/developers/docs",
  "/developers/quickstart",
  "/developers/tools",
  "/developers/tools/percentage_calculator",
  "/developers/tools/json_formatter",
  "/developers/api",
  "/developers/api-reference",
  "/developers/mcp",
  "/developers/mcp/remote",
  "/developers/mcp/local",
  "/developers/sdk",
  "/developers/sdk/typescript",
  "/developers/sdk/python",
  "/developers/cli",
  "/developers/integrations",
  "/developers/playground",
  "/developers/authentication",
  "/developers/errors",
  "/developers/rate-limits",
  "/developers/changelog",
  "/developers/dashboard",
  "/developers/api-keys",
  "/developers/usage",
  "/developers/executions",
  "/developers/settings",
  "/agents",
  "/agents/tools",
  "/agents/tools/percentage_calculator",
  "/agents/tools/json_formatter",
  "/agents/mcp",
  "/agents/integrations",
  "/agents/workflows",
  "/agents/local",
  "/agents/remote",
  "/agents/get-started",
  "/login",
  "/register",
  "/forgot-password",
  "/reset-password",
  "/verify-email",
  "/account",
  "/account/profile",
  "/account/security",
  "/account/devices",
  "/account/preferences",
  "/account/privacy",
  "/account/notifications",
  "/account/subscription",
  "/account/delete",
  "/settings",
  "/pricing",
  "/about",
  "/contact",
  "/help",
  "/help/getting-started",
  "/help/search-and-shortcuts",
  "/help/favorites-and-recent",
  "/help/workspace-and-saved-work",
  "/help/offline-and-privacy",
  "/help/developer-api-and-mcp",
  "/feedback",
  "/faq",
  "/privacy",
  "/terms",
  "/cookies",
  "/accessibility",
  "/security",
  "/status",
  "/changelog",
  "/blog",
  "/blog/phase-1-product-foundation",
  "/blog/privacy-by-default-not-by-slogan",
  "/blog/building-one-registry-for-humans-and-agents",
  "/roadmap",
  "/mobile",
];

test("all required routes respond successfully", async ({ request }) => {
  test.setTimeout(120_000);
  const failures: string[] = [];
  for (const path of requiredRoutes) {
    const response = await request.get(path);
    if (response.status() !== 200)
      failures.push(`${path} → ${response.status()}`);
  }
  expect(failures).toEqual([]);
});

test("unknown routes return 404 and unpublished categories are noindex", async ({
  request,
}) => {
  expect((await request.get("/this-page-does-not-exist")).status()).toBe(404);
  for (const path of ["/audio", "/games", "/career", "/wellness"]) {
    const response = await request.get(path);
    expect(response.status()).toBe(200);
    expect(await response.text()).toMatch(/noindex/);
  }
});

test("workspace supports collections end to end", async ({ page }) => {
  await page.goto("/calculators/percentage");
  await page.getByRole("button", { name: "Save to collection" }).click();
  const dialog = page.getByRole("dialog", { name: "Save to collection" });
  await expect(dialog).toBeVisible();
  await dialog.getByLabel("New collection").fill("E2E set");
  await dialog.getByRole("button", { name: "Create" }).click();
  await expect(dialog.getByRole("button", { name: /E2E set/ })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await dialog.getByRole("button", { name: "Done" }).click();

  await page.goto("/workspace/collections");
  await expect(page.locator(".workspace-item-title strong").first()).toHaveText(
    "E2E set",
  );
  await expect(
    page.getByRole("link", { name: "Percentage calculator" }),
  ).toBeVisible();

  await page.getByRole("button", { name: "Rename E2E set" }).click();
  const rename = page.getByRole("dialog", { name: "Rename collection" });
  await rename.getByLabel("Collection name").fill("Renamed set");
  await rename.getByRole("button", { name: "Save name" }).click();
  await expect(page.locator(".workspace-item-title strong").first()).toHaveText(
    "Renamed set",
  );

  await page
    .getByLabel("Add a tool to Renamed set")
    .selectOption("json_formatter");
  await expect(
    page.getByRole("link", { name: "JSON formatter and validator" }),
  ).toBeVisible();

  await page.getByRole("button", { name: "Delete Renamed set" }).click();
  const confirm = page.getByRole("dialog", { name: "Delete this collection?" });
  await confirm.getByRole("button", { name: "Delete collection" }).click();
  await expect(page.getByText("No collections yet")).toBeVisible();
});

test("workspace supports local file save, rename and delete", async ({
  page,
}) => {
  await page.goto("/workspace/files");
  await page.getByLabel("Choose a file to save locally").setInputFiles({
    name: "note.txt",
    mimeType: "text/plain",
    buffer: Buffer.from("hello local"),
  });
  await expect(page.locator(".workspace-item-title strong").first()).toHaveText(
    "note.txt",
  );
  await page.getByRole("button", { name: "Rename note.txt" }).click();
  const rename = page.getByRole("dialog", { name: "Rename saved file" });
  await rename.getByLabel("File name").fill("renamed.txt");
  await rename.getByRole("button", { name: "Save name" }).click();
  await expect(page.locator(".workspace-item-title strong").first()).toHaveText(
    "renamed.txt",
  );
  await page.getByRole("button", { name: "Delete renamed.txt" }).click();
  await page
    .getByRole("dialog", { name: "Delete this local file?" })
    .getByRole("button", { name: "Delete file" })
    .click();
  await expect(page.getByText("No files saved locally")).toBeVisible();
});

test("workspace supports projects and downloads", async ({ page }) => {
  await page.goto("/workspace/projects");
  await page.getByRole("button", { name: "New project" }).click();
  const dialog = page.getByRole("dialog", { name: "New project" });
  await dialog.getByLabel("Project name").fill("Launch plan");
  await dialog
    .getByLabel("Description")
    .fill("Tools for launching the new site.");
  await dialog
    .getByRole("button", { name: "Percentage calculator", exact: true })
    .click();
  await dialog.getByRole("button", { name: "Create project" }).click();
  await expect(page.getByText("Launch plan", { exact: true })).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Percentage calculator" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Delete Launch plan" }).click();
  await page
    .getByRole("dialog", { name: "Delete this project?" })
    .getByRole("button", { name: "Delete project" })
    .click();
  await expect(page.getByText("No projects yet")).toBeVisible();

  await page.goto("/calculators/percentage");
  await page.getByRole("button", { name: "Calculate percentage" }).click();
  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download", exact: true }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toBe("utilora-percentage-result.txt");
  await page.goto("/workspace/downloads");
  await expect(page.getByText("utilora-percentage-result.txt")).toBeVisible();
  await page.getByRole("button", { name: "Clear history" }).click();
  await page
    .getByRole("dialog", { name: "Clear download history?" })
    .getByRole("button", { name: "Clear history" })
    .click();
  await expect(page.getByText("No downloads recorded yet")).toBeVisible();
});

test("settings persist real privacy and appearance controls", async ({
  page,
}) => {
  await page.goto("/settings");
  const recentSwitch = page.getByRole("switch", { name: "Save recent tools" });
  await expect(recentSwitch).toHaveAttribute("aria-checked", "true");
  await recentSwitch.click();
  await expect(recentSwitch).toHaveAttribute("aria-checked", "false");
  await page.reload();
  await expect(
    page.getByRole("switch", { name: "Save recent tools" }),
  ).toHaveAttribute("aria-checked", "false");
  await page.getByRole("switch", { name: "Save recent tools" }).click();

  const motionSwitch = page.getByRole("switch", { name: "Reduce motion" });
  await motionSwitch.click();
  await expect(page.locator("html")).toHaveAttribute(
    "data-reduce-motion",
    "true",
  );
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute(
    "data-reduce-motion",
    "true",
  );
  await page.getByRole("switch", { name: "Reduce motion" }).click();
});

test("developer portal, playground and Agent Hub present grounded content", async ({
  page,
}) => {
  await page.goto("/developers");
  await expect(
    page.getByRole("link", { name: /Start the quickstart/ }),
  ).toBeVisible();
  await page.goto("/developers/tools/percentage_calculator");
  await expect(page.getByText("percentage_calculator").first()).toBeVisible();
  await expect(page.getByRole("heading", { name: "Schemas" })).toBeVisible();
  await page.goto("/developers/api-reference");
  await expect(
    page.getByRole("heading", { name: "Execution endpoint" }),
  ).toBeVisible();
  await expect(
    page.getByText(/POST \/api\/v1\/tools\/percentage_calculator\/execute/),
  ).toBeVisible();
  // Examples load when a tool is opened, and a failed load can be repeated.
  const endpoint = page.locator("details", {
    has: page.getByText("POST /api/v1/tools/percentage_calculator/execute", {
      exact: true,
    }),
  });
  await expect(page.getByText("input.json")).toHaveCount(0);
  await page.route("**/developers/examples/*", (route) => route.abort());
  await endpoint.locator("summary").click();
  await expect(endpoint.getByRole("status")).toContainText(
    "The examples could not be loaded.",
  );
  await page.unroute("**/developers/examples/*");
  await endpoint.getByRole("button", { name: "Try again" }).click();
  await expect(endpoint.getByLabel("input.json")).toContainText('"mode": "of"');
  await expect(endpoint.getByLabel("output.json")).toBeVisible();

  await page.goto("/developers/playground");
  await expect(
    page.getByText("Real requests only — nothing is simulated"),
  ).toBeVisible();
  const runButton = page.getByRole("button", { name: "Execute API request" });
  await expect(runButton).toBeDisabled();
  await page.locator("#playground-key").fill("ut_test_key_not_real");
  await expect(runButton).toBeEnabled();
  // Simulate an unreachable API so the playground must show a real failure
  // state instead of a fake success.
  await page.route("**/api/v1/tools/*/execute", (route) => route.abort());
  await runButton.click();
  await expect(page.getByText("Request not completed")).toBeVisible({
    timeout: 10_000,
  });
  await expect(page.getByText("Success", { exact: true })).toHaveCount(0);
  // Other tools are loaded in the browser when they are chosen.
  const request = page.locator(".playground-request-preview");
  await expect(request).toContainText("/tools/percentage_calculator/execute");
  await page.locator("#playground-tool").selectOption("json_formatter");
  await expect(request).toContainText("/tools/json_formatter/execute", {
    timeout: 15_000,
  });
  await page.getByRole("button", { name: "Reset" }).click();
  await expect(request).toContainText("/tools/percentage_calculator/execute");

  await page.goto("/agents/tools");
  await page.getByLabel("Search agent tools").fill("json");
  await expect(
    page.getByRole("link", { name: /JSON formatter/ }),
  ).toBeVisible();
  await page.getByRole("link", { name: /JSON formatter/ }).click();
  await expect(page).toHaveURL(/\/agents\/tools\/json_formatter$/);
  await expect(page.getByText("json_formatter").first()).toBeVisible();
  await expect(page.getByText("Input and output schemas")).toBeVisible();
});

test("auth pages stay disabled and honest", async ({ page }) => {
  await page.goto("/login");
  await expect(
    page.getByText("Accounts are not enabled on this deployment"),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Sign in unavailable" }),
  ).toBeDisabled();
  await expect(page.getByLabel("Email address")).toBeDisabled();
  await page.getByRole("link", { name: "Continue as guest" }).click();
  await expect(page).toHaveURL(/\/$/);
});

test("homepage and representative pages have no broken internal links", async ({
  page,
  request,
}) => {
  test.setTimeout(120_000);
  const pages = [
    "/",
    "/tools",
    "/explore",
    "/calculators",
    "/topics/calculators/everyday",
    "/collections",
    "/developers",
    "/agents",
    "/pricing",
    "/help",
    "/privacy",
  ];
  const hrefs = new Set<string>();
  for (const path of pages) {
    await page.goto(path);
    const found = await page
      .locator('a[href^="/"]')
      .evaluateAll((links) =>
        links.map((link) => link.getAttribute("href") ?? ""),
      );
    for (const href of found) {
      if (!href || href.startsWith("//")) continue;
      hrefs.add(href.split("#")[0] ?? href);
    }
  }
  const failures: string[] = [];
  for (const href of [...hrefs].filter(Boolean)) {
    const response = await request.get(href);
    if (response.status() >= 400)
      failures.push(`${href} → ${response.status()}`);
  }
  expect(failures).toEqual([]);
});

for (const path of [
  "/tools",
  "/calculators/percentage",
  "/topics/calculators/everyday",
  "/developers/docs",
  "/agents",
  "/pricing",
  "/pdf",
  "/roadmap",
]) {
  test(`accessibility scan: ${path}`, async ({ page }) => {
    await page.goto(path);
    const results = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
      .analyze();
    expect(results.violations).toEqual([]);
  });
}
