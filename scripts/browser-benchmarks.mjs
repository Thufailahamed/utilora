#!/usr/bin/env node
// Measures real production-page JS weight and browser interaction timings.
// Usage:
//   pnpm --filter @utilora/web start --hostname 127.0.0.1 --port 5487
//   UTILORA_CHROME_PATH="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" \
//     node scripts/browser-benchmarks.mjs
import { gzipSync } from "node:zlib";
import { mkdir, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import { chromium } from "@playwright/test";

const { PDFDocument } = createRequire(
  new URL("../packages/pdf-engine/package.json", import.meta.url),
)("pdf-lib");

const baseUrl = process.env.BENCHMARK_URL ?? "http://127.0.0.1:5487";
const executablePath = process.env.UTILORA_CHROME_PATH;
const browser = await chromium.launch({
  executablePath: executablePath || undefined,
});
const context = await browser.newContext({
  viewport: { width: 1280, height: 900 },
});
const page = await context.newPage();

const bundleRoutes = [
  "/",
  "/tools",
  "/calculators/percentage",
  "/image",
  "/image/resize",
  "/image/compress",
  "/image/convert",
  "/image/crop",
  "/image/ocr",
  "/pdf",
  "/pdf/extract-pages",
  "/pdf/organize",
  "/text/word-counter",
];

const bundleResults = [];
for (const route of bundleRoutes) {
  const response = await fetch(`${baseUrl}${route}`);
  const html = await response.text();
  const scripts = [...html.matchAll(/<script[^>]+src="([^"]+)"/g)].map(
    (match) => match[1],
  );
  let raw = 0;
  let gzip = 0;
  const chunks = [];
  for (const source of new Set(scripts)) {
    const url = new URL(source, baseUrl);
    if (url.origin !== new URL(baseUrl).origin) continue;
    const asset = await fetch(url);
    if (!asset.ok) continue;
    const bytes = Buffer.from(await asset.arrayBuffer());
    raw += bytes.length;
    gzip += gzipSync(bytes, { level: 9 }).length;
    chunks.push({
      path: url.pathname,
      raw: bytes.length,
      gzip: gzipSync(bytes, { level: 9 }).length,
    });
  }
  bundleResults.push({
    route,
    status: response.status,
    scriptCount: chunks.length,
    rawJsBytes: raw,
    gzipJsBytes: gzip,
    chunks,
  });
}

async function measureNavigation(route) {
  const started = Date.now();
  await page.goto(`${baseUrl}${route}`, { waitUntil: "load" });
  const nav = await page.evaluate(() => {
    const entry = performance.getEntriesByType("navigation")[0];
    const paints = performance.getEntriesByType("paint");
    const fcp = paints.find((paint) => paint.name === "first-contentful-paint");
    const source = entry && "toJSON" in entry ? entry.toJSON() : {};
    return {
      ttfbMs: Math.round(source.responseStart ?? 0),
      domContentLoadedMs: Math.round(source.domContentLoadedEventEnd ?? 0),
      loadMs: Math.round(source.loadEventEnd ?? 0),
      fcpMs: Math.round(fcp?.startTime ?? 0),
      transferSize: source.transferSize ?? 0,
    };
  });
  return { route, observedGotoMs: Date.now() - started, ...nav };
}

const navigationResults = [];
for (const route of bundleRoutes) {
  navigationResults.push(await measureNavigation(route));
}

const interactionResults = [];

async function measureInteraction(name, route, action, expectText) {
  await page.goto(`${baseUrl}${route}`, { waitUntil: "networkidle" });
  const started = Date.now();
  await action();
  await page
    .locator(expectText)
    .first()
    .waitFor({ state: "visible", timeout: 30000 });
  const elapsedMs = Date.now() - started;
  const meta = await page
    .locator(".result-meta")
    .first()
    .textContent()
    .catch(() => "");
  interactionResults.push({
    name,
    route,
    elapsedMs,
    resultMeta: (meta ?? "").replace(/\s+/g, " ").trim(),
  });
}

await measureInteraction(
  "Word counter via Web Worker",
  "/text/word-counter",
  () => page.getByRole("button", { name: "Count text" }).click(),
  ".metric-grid",
);
await measureInteraction(
  "CSV to JSON (worker-eligible text/data tool)",
  "/files/csv-to-json",
  () => page.getByRole("button", { name: "Convert to JSON" }).click(),
  ".code-output",
);
await measureInteraction(
  "Image resizer (example PNG → default resize)",
  "/image/resize",
  () => page.getByRole("button", { name: "Resize image", exact: true }).click(),
  ".processing-result-summary",
);
await measureInteraction(
  "Image converter PNG → AVIF (lazy AVIF WASM)",
  "/image/convert",
  async () => {
    await page.selectOption("#field-image_converter-format", "avif");
    await page
      .getByRole("button", { name: "Convert image", exact: true })
      .click();
  },
  ".processing-result-summary",
);
await measureInteraction(
  "Image background remover (default Auto: local U²-Netp)",
  "/image/remove-background",
  () =>
    page
      .getByRole("button", { name: "Remove background", exact: true })
      .click(),
  ".processing-result-summary",
);
await measureInteraction(
  "PDF page extractor (generated 2-page PDF, one page kept)",
  "/pdf/extract-pages",
  async () => {
    const doc = await PDFDocument.create();
    doc.addPage();
    doc.addPage();
    await page.locator('.pt > input[type="file"]').setInputFiles({
      name: "two.pdf",
      mimeType: "application/pdf",
      buffer: Buffer.from(await doc.save()),
    });
    await page.locator(".pt-grid .pt-card").first().click();
    await page.locator(".pt-run").click();
  },
  ".pt-done",
);

const environment = await page.evaluate(() => ({
  userAgent: navigator.userAgent,
  platform: navigator.platform,
  hardwareConcurrency: navigator.hardwareConcurrency,
  deviceMemoryGb: navigator.deviceMemory ?? null,
  crossOriginIsolated: self.crossOriginIsolated,
  viewport: `${window.innerWidth}×${window.innerHeight}`,
}));
const browserVersion = browser.version();
const output = {
  measuredAt: new Date().toISOString(),
  baseUrl,
  browser: {
    name: "Chromium (system Google Chrome if UTILORA_CHROME_PATH set)",
    version: browserVersion,
  },
  environment,
  notes: [
    "Bundle sizes sum same-origin script tags in the server HTML and measure raw and gzip-9 bytes; they do not include lazily loaded dynamic engine chunks.",
    "Interaction timings include Playwright click/dispatch and locator waiting overhead and are single-run observations, not statistically rigorous benchmarks.",
  ],
  bundleResults,
  navigationResults,
  interactionResults,
};
const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const target = resolve(repoRoot, "docs/benchmarks/browser-benchmarks.json");
await mkdir(dirname(target), { recursive: true });
await writeFile(target, `${JSON.stringify(output, null, 2)}\n`);
console.log(
  JSON.stringify(
    {
      browser: browserVersion,
      environment,
      bundles: bundleResults.map((item) => ({
        route: item.route,
        raw: item.rawJsBytes,
        gzip: item.gzipJsBytes,
      })),
      navigation: navigationResults.map((item) => ({
        route: item.route,
        ttfb: item.ttfbMs,
        fcp: item.fcpMs,
        load: item.loadMs,
      })),
      interactions: interactionResults,
    },
    null,
    2,
  ),
);
await browser.close();
