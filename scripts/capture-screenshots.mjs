#!/usr/bin/env node
/**
 * Captures the Phase 1 visual verification set.
 *
 * Usage:
 *   WEB_URL=http://127.0.0.1:5490 \
 *   ADMIN_URL=http://127.0.0.1:3002 \
 *   ADMIN_TOKEN=... \
 *   UTILORA_CHROME_PATH="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" \
 *   node scripts/capture-screenshots.mjs
 */
import { chromium } from "@playwright/test";
import { mkdir } from "node:fs/promises";

const web = process.env.WEB_URL ?? "http://127.0.0.1:3000";
const admin = process.env.ADMIN_URL ?? "http://127.0.0.1:3001";
const adminToken = process.env.ADMIN_TOKEN ?? "";
const executablePath =
  process.env.UTILORA_CHROME_PATH ??
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";

const webShots = [
  ["home", "/"],
  ["tools", "/tools"],
  ["category-calculators", "/calculators"],
  ["category-empty-pdf", "/pdf"],
  ["collection-developer-toolkit", "/collections/developer-toolkit"],
  ["tool-percentage", "/calculators/percentage"],
  ["tool-json", "/developer/json-formatter"],
  ["tool-image", "/image/metadata-inspector"],
  ["tool-text-diff", "/text/text-diff"],
  ["tool-qr-code", "/generators/qr-code"],
  ["search", "/search?q=percent"],
  ["explore", "/explore"],
  ["collections", "/collections"],
  ["workspace", "/workspace"],
  ["workspace-saved", "/workspace/saved"],
  ["workspace-collections", "/workspace/collections"],
  ["workspace-settings", "/workspace/settings"],
  ["settings", "/settings"],
  ["workflows", "/workflows"],
  ["workflows-new", "/workflows/new"],
  ["developers", "/developers"],
  ["developer-docs", "/developers/docs"],
  ["developer-tool-contract", "/developers/tools/percentage_calculator"],
  ["developer-api-reference", "/developers/api-reference"],
  ["developer-playground", "/developers/playground"],
  ["developer-mcp-local", "/developers/mcp/local"],
  ["agents", "/agents"],
  ["agents-tools", "/agents/tools"],
  ["agent-tool-percentage", "/agents/tools/percentage_calculator"],
  ["pricing", "/pricing"],
  ["status", "/status"],
  ["login", "/login"],
  ["mobile-web", "/mobile"],
  ["privacy-draft", "/privacy"],
  ["help", "/help"],
  ["blog", "/blog"],
  ["roadmap", "/roadmap"],
];

const darkShots = [
  ["home", "/"],
  ["tools", "/tools"],
  ["tool-percentage", "/calculators/percentage"],
  ["category-calculators", "/calculators"],
  ["developers", "/developers"],
  ["agents", "/agents"],
];

const adminShots = [
  ["overview", "/"],
  ["categories", "/categories"],
  ["tools", "/tools"],
  ["feature-flags", "/feature-flags"],
  ["feedback", "/feedback"],
  ["api-keys", "/api-keys"],
  ["mcp-tools", "/mcp-tools"],
  ["collections", "/collections"],
  ["health", "/health"],
];

const browser = await chromium.launch({ headless: true, executablePath });
const errors = [];
const out = "docs/screenshots";
await mkdir(`${out}/web/light`, { recursive: true });
await mkdir(`${out}/web/dark`, { recursive: true });
await mkdir(`${out}/admin`, { recursive: true });

async function waitFor(url) {
  for (let attempt = 0; attempt < 40; attempt += 1) {
    try {
      const response = await fetch(url);
      if (response.ok) return;
    } catch {
      // Server not ready yet.
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw new Error(`Timed out waiting for ${url}`);
}

await waitFor(`${web}/`);
const light = await browser.newPage({
  viewport: { width: 1440, height: 1000 },
  colorScheme: "light",
});
light.on("pageerror", (error) => errors.push(`pageerror ${error.message}`));
for (const [name, path] of webShots) {
  await light.goto(web + path, { waitUntil: "networkidle" });
  await light.waitForTimeout(200);
  const overflow = await light.evaluate(
    () => document.documentElement.scrollWidth > innerWidth + 1,
  );
  if (overflow) errors.push(`overflow light ${path}`);
  await light.screenshot({
    path: `${out}/web/light/${name}.png`,
    fullPage: true,
  });
}
await light.close();

await waitFor(`${web}/`);
const dark = await browser.newPage({
  viewport: { width: 1440, height: 1000 },
  colorScheme: "dark",
});
await dark.addInitScript(() => {
  window.localStorage.setItem("utilora.theme", "dark");
});
for (const [name, path] of darkShots) {
  await dark.goto(web + path, { waitUntil: "networkidle" });
  await dark.waitForTimeout(200);
  const overflow = await dark.evaluate(
    () => document.documentElement.scrollWidth > innerWidth + 1,
  );
  if (overflow) errors.push(`overflow dark ${path}`);
  await dark.screenshot({
    path: `${out}/web/dark/${name}.png`,
    fullPage: true,
  });
}
await dark.close();

try {
  await waitFor(`${admin}/`);
  const adminPage = await browser.newPage({
    viewport: { width: 1440, height: 1000 },
  });
  await adminPage.goto(admin, { waitUntil: "networkidle" });
  await adminPage.screenshot({
    path: `${out}/admin/login.png`,
    fullPage: true,
  });
  if (adminToken) {
    await adminPage.locator("#token").fill(adminToken);
    await adminPage.getByRole("button", { name: "Sign in" }).click();
    await adminPage
      .getByRole("heading", { name: "Utilora administration" })
      .waitFor();
    await adminPage.waitForLoadState("networkidle");
    for (const [name, path] of adminShots) {
      await adminPage.goto(admin + path, { waitUntil: "networkidle" });
      await adminPage.screenshot({
        path: `${out}/admin/${name}.png`,
        fullPage: true,
      });
    }
    await adminPage.setViewportSize({ width: 390, height: 844 });
    await adminPage.goto(admin, { waitUntil: "networkidle" });
    await adminPage.screenshot({
      path: `${out}/admin/overview-mobile.png`,
      fullPage: true,
    });
  }
  await adminPage.close();
} catch (error) {
  errors.push(`admin capture skipped: ${String(error)}`);
}

await browser.close();
console.log(
  JSON.stringify(
    {
      captured: {
        light: webShots.length,
        dark: darkShots.length,
        admin: adminToken ? adminShots.length + 2 : 1,
      },
      errors,
    },
    null,
    2,
  ),
);
if (
  errors.some(
    (error) => error.startsWith("overflow") || error.startsWith("pageerror"),
  )
)
  process.exitCode = 1;
