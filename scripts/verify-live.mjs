#!/usr/bin/env node
// Verifies a deployed Utilora website (and optionally its API companion).
// Usage: BASE_URL=https://... API_URL=https://... UTILORA_CHROME_PATH=... node scripts/verify-live.mjs
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { chromium } from "@playwright/test";

const baseUrl = (process.env.BASE_URL ?? "").replace(/\/$/, "");
const apiUrl = (process.env.API_URL ?? "").replace(/\/$/, "");
if (!baseUrl) {
  console.error("BASE_URL is required.");
  process.exit(1);
}
const results = {
  baseUrl,
  apiUrl: apiUrl || null,
  checkedAt: new Date().toISOString(),
  checks: [],
  failures: [],
};
function check(name, ok, detail = "") {
  results.checks.push({ name, ok: Boolean(ok), detail });
  if (!ok) results.failures.push(`${name}${detail ? `: ${detail}` : ""}`);
  console.log(`${ok ? "PASS" : "FAIL"} ${name}${detail ? ` — ${detail}` : ""}`);
}

async function get(path, init) {
  const started = Date.now();
  const response = await fetch(`${baseUrl}${path}`, {
    redirect: "manual",
    ...init,
  });
  const text = await response.text();
  return {
    status: response.status,
    headers: response.headers,
    text,
    ms: Date.now() - started,
  };
}

const assetSizeCache = new Map();
async function head(path) {
  const cached = assetSizeCache.get(path);
  if (cached) return cached;
  const started = Date.now();
  const response = await fetch(`${baseUrl}${path}`, {
    redirect: "manual",
  });
  // Compressed responses may omit content-length; read the real bytes once and
  // cache the size for duplicate assertions.
  const bytes = await response.arrayBuffer();
  const result = {
    status: response.status,
    headers: response.headers,
    length: bytes.byteLength,
    ms: Date.now() - started,
  };
  assetSizeCache.set(path, result);
  return result;
}

// Required public routes from the browser E2E suite.
const e2eSource = await readFile(
  resolve(process.cwd(), "e2e/phase1.spec.ts"),
  "utf8",
);
const arrayMatch = /const requiredRoutes = \[([\s\S]*?)\n\];/.exec(e2eSource);
const legacyRouteReplacements = new Map([
  ["/pdf/pdf-inspector", "/pdf/info"],
  ["/pdf/pdf-page-extractor", "/pdf/extract-pages"],
  ["/pdf/pdf-page-rotator", "/pdf/rotate"],
]);
const requiredRoutes = arrayMatch
  ? [...arrayMatch[1].matchAll(/"([^"]+)"/g)].map(
      (match) => legacyRouteReplacements.get(match[1]) ?? match[1],
    )
  : ["/", "/tools", "/image", "/pdf", "/video", "/files", "/text"];

const home = await get("/");
check("Homepage responds 200", home.status === 200, `HTTP ${home.status}`);
const csp = home.headers.get("content-security-policy") ?? "";
check(
  "Homepage has CSP without unsafe-eval",
  csp.includes("default-src 'self'") && !csp.includes("'unsafe-eval'"),
);
if (apiUrl)
  check(
    "CSP connect-src includes configured API origin",
    csp.includes(apiUrl),
    apiUrl,
  );
check(
  "Homepage canonical uses deployed origin",
  home.text.includes(`rel="canonical" href="${baseUrl}"`),
);
check("Homepage title present", /<title>[^<]+<\/title>/.test(home.text));

const sitemap = await get("/sitemap.xml");
check(
  "Sitemap 200 and uses deployed origin",
  sitemap.status === 200 && sitemap.text.includes(baseUrl),
  `HTTP ${sitemap.status}`,
);
check(
  "Sitemap contains no localhost",
  !/localhost|127\.0\.0\.1/.test(sitemap.text),
);
const sitemapUrls = [...sitemap.text.matchAll(/<loc>([^<]+)<\/loc>/g)].map(
  (m) => m[1],
);
check(
  "Sitemap lists published routes",
  sitemapUrls.length > 50,
  `${sitemapUrls.length} URLs`,
);
check(
  "Sitemap includes Phase 3 PDF and Phase 4 image tool routes",
  [
    "/pdf/merge",
    "/pdf/compress-to-size",
    "/pdf/ocr",
    "/pdf/redact",
    "/pdf/compare",
    "/image/heic-to-jpg",
    "/image/heic-to-png",
    "/image/ocr",
    "/image/remove-background",
    "/image/upscale",
    "/image/remove-object",
    "/workflows/run/image-website-optimization",
  ].every((route) => sitemapUrls.includes(`${baseUrl}${route}`)),
);
// Sweep every PDF and image tool route published in the sitemap plus the explicit E2E routes.
const sitemapPdfRoutes = sitemapUrls
  .filter((url) => /^\/pdf\/[^/]+$/.test(new URL(url).pathname))
  .map((url) => new URL(url).pathname);
const sitemapImageRoutes = sitemapUrls
  .filter((url) => /^\/image\/[^/]+$/.test(new URL(url).pathname))
  .map((url) => new URL(url).pathname);
for (const route of [...sitemapPdfRoutes, ...sitemapImageRoutes]) {
  if (!requiredRoutes.includes(route)) requiredRoutes.push(route);
}
check(
  "Every published PDF tool appears in the sitemap",
  sitemapPdfRoutes.length >= 47,
  `${sitemapPdfRoutes.length} PDF tool URLs`,
);
check(
  "Every published image tool appears in the sitemap",
  sitemapImageRoutes.length >= 80,
  `${sitemapImageRoutes.length} image tool URLs`,
);
for (const [legacy, canonical] of legacyRouteReplacements) {
  const redirectResponse = await get(legacy);
  check(
    `Legacy route ${legacy} redirects to ${canonical}`,
    redirectResponse.status === 308 &&
      (redirectResponse.headers.get("location") ?? "").endsWith(canonical),
    `HTTP ${redirectResponse.status} -> ${redirectResponse.headers.get("location")}`,
  );
}
for (const assetPath of [
  "/pdfjs/pdf.worker.min.mjs",
  "/pdfjs/cmaps/Adobe-GB1-UCS2.bcmap",
  "/ocr/worker.min.js",
  "/ocr/tesseract-core-simd-lstm.wasm.js",
  "/ocr/eng.traineddata.gz",
]) {
  const asset = await get(assetPath);
  check(
    `Static PDF asset ${assetPath} is served`,
    asset.status === 200 && asset.text.length > 100,
    `HTTP ${asset.status} ${asset.text.length} bytes`,
  );
}
for (const assetPath of [
  "/heic/heic-decoder.wasm",
  "/image-models/ort/ort-wasm-simd-threaded.mjs",
  "/image-models/ort/ort-wasm-simd-threaded.wasm",
  "/image-models/u2netp.onnx",
  "/image-models/migan_pipeline_v2.onnx.part1",
  "/image-models/migan_pipeline_v2.onnx.part2",
  "/image-models/swin2sr_lightweight_x2.onnx",
  "/ocr/spa.traineddata.gz",
  "/ocr/osd.traineddata.gz",
  "/ocr/tesseract-core-simd.wasm.js",
]) {
  const asset = await head(assetPath);
  check(
    `Static Phase 4 asset ${assetPath} is served`,
    asset.status === 200 && asset.length > 1000,
    `HTTP ${asset.status} ${asset.length} bytes`,
  );
}
const miGanPartsOk = await Promise.all([
  head("/image-models/migan_pipeline_v2.onnx.part1"),
  head("/image-models/migan_pipeline_v2.onnx.part2"),
]);
check(
  "MI-GAN model parts stay under 25 MiB Workers asset cap",
  miGanPartsOk.every(
    (asset) =>
      asset.status === 200 &&
      asset.length > 0 &&
      asset.length < 25 * 1024 * 1024,
  ),
  miGanPartsOk.map((asset) => `${asset.status}:${asset.length}`).join(" + "),
);

const robots = await get("/robots.txt");
check(
  "Robots 200 and references deployed sitemap",
  robots.status === 200 && robots.text.includes(`${baseUrl}/sitemap.xml`),
);
check("Robots has no localhost", !/localhost|127\.0\.0\.1/.test(robots.text));

const manifest = await get("/manifest.webmanifest");
const manifestJson = manifest.status === 200 ? JSON.parse(manifest.text) : null;
check(
  "PWA manifest 200 and valid JSON",
  manifest.status === 200 && manifestJson?.icons?.length >= 2,
);
if (manifestJson?.icons) {
  for (const icon of manifestJson.icons) {
    const iconResponse = await get(icon.src);
    check(
      `Manifest icon ${icon.src} reachable`,
      iconResponse.status === 200,
      `HTTP ${iconResponse.status}`,
    );
  }
}
const sw = await get("/sw.js");
check(
  "Service worker route responds 200 JS",
  sw.status === 200 &&
    (sw.headers.get("content-type") ?? "").includes("javascript"),
  `HTTP ${sw.status} ${sw.headers.get("content-type")}`,
);

const adsTxt = await get("/ads.txt");
check(
  "ads.txt remains 404 without configured publisher",
  adsTxt.status === 404,
  `HTTP ${adsTxt.status}`,
);
const missing = await get("/this-page-does-not-exist");
check(
  "Unknown route returns 404",
  missing.status === 404,
  `HTTP ${missing.status}`,
);

// Published and unpublished category behavior.
const pdfCategory = await get("/pdf");
check(
  "/pdf is published and indexable",
  pdfCategory.status === 200 &&
    !pdfCategory.text.includes('name="robots" content="noindex"'),
);
const audioCategory = await get("/audio");
check(
  "/audio stays honest noindex boundary",
  audioCategory.status === 200 && /noindex/.test(audioCategory.text),
);

// Route sweep.
const failedRoutes = [];
let maxMs = 0;
for (let index = 0; index < requiredRoutes.length; index += 5) {
  const batch = requiredRoutes.slice(index, index + 5);
  const outcomes = await Promise.all(
    batch.map(async (route) => ({ route, ...(await get(route)) })),
  );
  for (const outcome of outcomes) {
    maxMs = Math.max(maxMs, outcome.ms);
    if (outcome.status !== 200)
      failedRoutes.push(`${outcome.route} -> ${outcome.status}`);
  }
}
check(
  `Public route sweep (${requiredRoutes.length} routes)`,
  failedRoutes.length === 0,
  failedRoutes.length ? failedRoutes.join(", ") : `max ${maxMs} ms`,
);

// API checks.
if (apiUrl) {
  const health = await fetch(`${apiUrl}/health`);
  const healthJson = await health.json().catch(() => null);
  check(
    "API health reachable",
    health.status === 200 && healthJson?.status === "ok",
    `HTTP ${health.status}`,
  );
  const status = await fetch(`${apiUrl}/api/v1/status`);
  const statusJson = await status.json().catch(() => null);
  check(
    "API status reachable",
    status.status === 200 && statusJson?.status === "available",
  );
  const tools = await fetch(`${apiUrl}/api/v1/tools`);
  const toolsJson = await tools.json().catch(() => null);
  check(
    "API lists 58 published API tools (incl. 34 PDF tools)",
    tools.status === 200 &&
      Array.isArray(toolsJson) &&
      toolsJson.length === 58 &&
      toolsJson.filter((tool) => tool.category === "pdf").length === 34 &&
      toolsJson.filter((tool) => tool.category === "image").length === 7,
    `${Array.isArray(toolsJson) ? toolsJson.length : "invalid"} tools`,
  );
  check(
    "API exposes Phase 3 PDF tools and excludes local-only PDF tools remotely",
    Array.isArray(toolsJson) &&
      toolsJson.some((tool) => tool.id === "pdf_merge") &&
      toolsJson.some((tool) => tool.id === "pdf_compress") &&
      toolsJson.some((tool) => tool.id === "pdf_protect") &&
      toolsJson.some((tool) => tool.id === "pdf_fill_forms") &&
      !toolsJson.some((tool) => tool.id === "pdf_ocr") &&
      !toolsJson.some((tool) => tool.id === "pdf_redact") &&
      !toolsJson.some((tool) => tool.id === "pdf_to_jpg") &&
      !toolsJson.some((tool) => tool.id === "pdf_compare") &&
      !toolsJson.some((tool) => tool.id === "pdf_compress_to_size") &&
      toolsJson.some((tool) => tool.id === "image_converter") &&
      !toolsJson.some((tool) => tool.id === "heic_to_jpg") &&
      !toolsJson.some((tool) => tool.id === "image_ocr") &&
      !toolsJson.some((tool) => tool.id === "image_remove_background"),
  );
  const localOnlyDescribe = await fetch(`${apiUrl}/api/v1/tools/pdf_ocr`);
  check(
    "API hides local-only PDF OCR from tool discovery",
    localOnlyDescribe.status === 404,
    `HTTP ${localOnlyDescribe.status}`,
  );
  const localOnlyBoundary = await fetch(
    `${apiUrl}/api/v1/tools/pdf_ocr/execute`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
    },
  );
  check(
    "Unauthenticated local-only PDF OCR execution remains behind auth boundary",
    [401, 404].includes(localOnlyBoundary.status),
    `HTTP ${localOnlyBoundary.status}`,
  );
  const openapi = await fetch(`${apiUrl}/api/v1/openapi.json`);
  const openapiJson = await openapi.json().catch(() => null);
  check(
    "API OpenAPI document lists 58 paths",
    openapi.status === 200 &&
      Object.keys(openapiJson?.paths ?? {}).length === 58,
    `${Object.keys(openapiJson?.paths ?? {}).length} paths`,
  );
  const unauth = await fetch(
    `${apiUrl}/api/v1/tools/percentage_calculator/execute`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ mode: "of", a: 20, b: 150 }),
    },
  );
  check(
    "API rejects unauthenticated execution with 401",
    unauth.status === 401,
    `HTTP ${unauth.status}`,
  );
  const preflight = await fetch(`${apiUrl}/api/v1/tools`, {
    method: "OPTIONS",
    headers: { Origin: baseUrl, "Access-Control-Request-Method": "GET" },
  });
  check(
    "API CORS allows deployed website origin",
    preflight.status === 204 &&
      preflight.headers.get("access-control-allow-origin") === baseUrl,
    `HTTP ${preflight.status} allow-origin ${preflight.headers.get("access-control-allow-origin")}`,
  );
  const uploadBoundary = await fetch(`${apiUrl}/api/v1/jobs`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ toolId: "percentage_calculator", input: {} }),
  });
  check(
    "API job/upload boundary requires authentication",
    uploadBoundary.status === 401,
    `HTTP ${uploadBoundary.status}`,
  );
}

// Browser checks against the live deployment.
const browser = await chromium.launch({
  executablePath: process.env.UTILORA_CHROME_PATH || undefined,
});
const context = await browser.newContext({
  viewport: { width: 1280, height: 900 },
});
const page = await context.newPage();
const consoleErrors = [];
page.on("console", (message) => {
  const text = message.text();
  // Tesseract's legacy OSD core writes informational notices via console.error.
  const tesseractNotice =
    /LSTM requested, but not present|Invalid resolution 0 dpi|Too few characters\. Skipping this page/.test(
      text,
    );
  if (message.type() === "error" && !tesseractNotice) consoleErrors.push(text);
});
page.on("pageerror", (error) => consoleErrors.push(String(error)));

async function withPage(path, action) {
  consoleErrors.length = 0;
  const response = await page.goto(`${baseUrl}${path}`, {
    waitUntil: "networkidle",
    timeout: 45_000,
  });
  const status = response?.status() ?? 0;
  if (status !== 200) {
    check(`Browser page ${path} responds 200`, false, `HTTP ${status}`);
    return;
  }
  await action();
  check(
    `Browser ${path} has no console/page errors`,
    consoleErrors.length === 0,
    consoleErrors.slice(0, 2).join(" | "),
  );
}

await withPage("/", async () => {
  await page
    .getByRole("heading", { level: 1 })
    .first()
    .waitFor({ state: "visible" });
  const registration = await page.evaluate(async () => {
    if (!("serviceWorker" in navigator)) return "unsupported";
    try {
      const ready = await Promise.race([
        navigator.serviceWorker.ready,
        new Promise((resolve) => setTimeout(() => resolve(null), 5000)),
      ]);
      return ready ? "ready" : "pending";
    } catch {
      return "error";
    }
  });
  check(
    "Service worker registers in the browser",
    registration === "ready",
    String(registration),
  );
});

await withPage("/image/resize", async () => {
  await page.getByRole("button", { name: "Resize image", exact: true }).click();
  await page
    .locator(".processing-result-summary")
    .waitFor({ state: "visible", timeout: 20_000 });
  check(
    "Live image resizer produces a result",
    await page.locator(".processing-result-summary").isVisible(),
  );
  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download", exact: true }).click();
  const download = await downloadPromise;
  check(
    "Live image download works",
    download.suggestedFilename() === "resized-image.png",
    download.suggestedFilename(),
  );
});

await withPage("/pdf/extract-pages", async () => {
  await page.getByRole("button", { name: "Extract pages" }).click();
  await page
    .locator(".processing-result-summary")
    .waitFor({ state: "visible", timeout: 20_000 });
  check(
    "Live PDF extractor renders preview",
    await page.locator(".processing-pdf-frame").isVisible(),
  );
  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download", exact: true }).click();
  const download = await downloadPromise;
  check(
    "Live PDF extractor download works",
    download.suggestedFilename() === "extracted-pages.pdf",
    download.suggestedFilename(),
  );
});

await withPage("/pdf/merge", async () => {
  await page
    .locator(".pdf-org-card")
    .first()
    .waitFor({ state: "visible", timeout: 20_000 });
  await page.getByRole("button", { name: "Merge PDFs", exact: true }).click();
  await page
    .locator(".processing-result-summary")
    .waitFor({ state: "visible", timeout: 30_000 });
  const summary =
    (await page.locator(".processing-result-summary").textContent()) ?? "";
  check(
    "Live PDF merge produces merged.pdf preview",
    summary.includes("merged.pdf"),
  );
});

await withPage("/pdf/organize", async () => {
  await page
    .locator(".pdf-org-card canvas")
    .first()
    .waitFor({ state: "visible", timeout: 20_000 });
  check(
    "Live visual page organizer renders thumbnails",
    (await page.locator(".pdf-org-card").count()) === 2,
  );
  await page.getByRole("button", { name: "Rotate page 1 right" }).click();
  await page
    .getByRole("button", { name: "Export organized PDF", exact: true })
    .click();
  await page
    .locator(".processing-result-summary")
    .waitFor({ state: "visible", timeout: 30_000 });
  check(
    "Live PDF organizer exports organized.pdf",
    (
      (await page.locator(".processing-result-summary").textContent()) ?? ""
    ).includes("organized.pdf"),
  );
});

await withPage("/pdf/compress", async () => {
  await page.getByRole("button", { name: "Compress PDF", exact: true }).click();
  await page
    .locator(".processing-result-summary")
    .waitFor({ state: "visible", timeout: 30_000 });
  check("Live PDF compression completes honestly", true);
});

await withPage("/pdf/ocr", async () => {
  await page.getByRole("button", { name: "Run OCR", exact: true }).click();
  await page
    .locator(".processing-result-summary")
    .waitFor({ state: "visible", timeout: 60_000 });
  const panelText =
    (await page.locator(".tool-panel").nth(1).textContent()) ?? "";
  check(
    "Live OCR produces searchable PDF using self-hosted Tesseract assets",
    panelText.includes("ocr-searchable.pdf") &&
      panelText.includes("OCR confidence"),
  );
});

await withPage("/pdf/compare", async () => {
  await page
    .locator(".pdf-compare-panel iframe")
    .first()
    .waitFor({ state: "visible", timeout: 20_000 });
  await page.getByRole("button", { name: "Compare PDFs", exact: true }).click();
  await page
    .locator(".processing-result-summary")
    .waitFor({ state: "visible", timeout: 45_000 });
  check(
    "Live PDF comparison produces report",
    (
      (await page.locator(".processing-result-summary").textContent()) ?? ""
    ).includes("pdf-comparison-report.zip"),
  );
});

await withPage("/text/word-counter", async () => {
  await page.getByRole("button", { name: "Count text" }).click();
  await page
    .locator(".metric-grid")
    .waitFor({ state: "visible", timeout: 20_000 });
  const meta = (await page.locator(".result-meta").textContent()) ?? "";
  check(
    "Live Worker execution uses local Web Worker",
    meta.includes("local Web Worker"),
    meta.replace(/\s+/g, " ").trim(),
  );
});

await withPage("/files/csv-to-json", async () => {
  await page.getByRole("button", { name: "Convert to JSON" }).click();
  await page
    .locator(".code-output")
    .first()
    .waitFor({ state: "visible", timeout: 20_000 });
  check(
    "Live CSV→JSON result renders",
    (await page.locator(".code-output").first().textContent())?.includes(
      '"name"',
    ) ?? false,
  );
});

await withPage("/files/zip-creator", async () => {
  await page.getByRole("button", { name: "Create ZIP archive" }).click();
  await page
    .locator(".processing-result-summary")
    .waitFor({ state: "visible", timeout: 20_000 });
  check(
    "Live ZIP creator produces an archive",
    (await page.locator(".processing-result-summary").textContent())?.includes(
      "archive.zip",
    ) ?? false,
  );
});

await withPage("/image/resize", async () => {
  await page.getByRole("button", { name: "Resize image", exact: true }).click();
  await page
    .locator(".processing-result-summary")
    .waitFor({ state: "visible", timeout: 20_000 });
  await page.getByText("Open result in another compatible tool").click();
  await page
    .locator(".processing-transfer-target")
    .filter({ hasText: "Image compressor" })
    .click();
  await page.waitForURL(/\/image\/compress\?transfer=/);
  await page
    .getByText(/Temporary result ready from Image resizer/)
    .waitFor({ state: "visible" });
  await page.getByRole("button", { name: "Apply to this tool" }).click();
  await page
    .locator(".processing-file-card")
    .filter({ hasText: "resized-image.png" })
    .waitFor({ state: "visible" });
  check("Live tool-to-tool transfer applies with confirmation", true);
});

await withPage("/image/heic-to-jpg", async () => {
  await page
    .getByRole("button", { name: "Convert HEIC to JPG", exact: true })
    .click();
  await page
    .locator(".result-meta")
    .waitFor({ state: "visible", timeout: 60_000 });
  await page
    .locator(".tool-panel")
    .nth(1)
    .getByText(/heic-converted\.jpg|HEIC/i)
    .first()
    .waitFor({ state: "visible", timeout: 30_000 });
  const panel = (await page.locator(".tool-panel").nth(1).textContent()) ?? "";
  check(
    "Live HEIC conversion decodes a real file",
    panel.includes("heic-converted.jpg") && /HEIC|libheif/i.test(panel),
    panel.slice(0, 160).replace(/\s+/g, " "),
  );
  const downloadPromise = page.waitForEvent("download");
  await page
    .locator(".result-actions")
    .getByRole("button", { name: "Download", exact: true })
    .click();
  const download = await downloadPromise;
  check(
    "Live HEIC download works",
    download.suggestedFilename() === "heic-converted.jpg",
    download.suggestedFilename(),
  );
});

await withPage("/image/remove-background", async () => {
  await page
    .getByRole("button", { name: "Remove background", exact: true })
    .click();
  await page
    .locator(".result-meta")
    .waitFor({ state: "visible", timeout: 120_000 });
  const panel = (await page.locator(".tool-panel").nth(1).textContent()) ?? "";
  check(
    "Live neural background removal runs local U²-Netp",
    panel.includes("neural-u2netp") && /U²-Netp|U2-Netp/i.test(panel),
  );
});

await withPage("/image/ocr", async () => {
  await page.getByRole("button", { name: "Extract text", exact: true }).click();
  await page
    .locator(".result-meta")
    .waitFor({ state: "visible", timeout: 120_000 });
  await page
    .locator(".tool-panel")
    .nth(1)
    .getByText(/UTILORA OCR/i)
    .first()
    .waitFor({ state: "visible", timeout: 30_000 });
  const panel = (await page.locator(".tool-panel").nth(1).textContent()) ?? "";
  check(
    "Live OCR extracts text with self-hosted model + OSD",
    /UTILORA OCR/i.test(panel) && /OSD orientation/i.test(panel),
  );
});

await withPage("/workflows/run/image-website-optimization", async () => {
  await page
    .getByRole("button", { name: "Run workflow", exact: true })
    .waitFor({ state: "visible", timeout: 20_000 });
  check("Live website workflow runner renders runnable workflow", true);
});

await withPage("/status", async () => {
  const text = (await page.locator("main").textContent()) ?? "";
  const apiReachable =
    !text.includes("returned HTTP 404") && !text.includes("was not reachable");
  check(
    "Live status page reports configured API reachable",
    apiReachable &&
      (text.includes("health endpoint responded with status ok") ||
        text.includes("API status: available")),
    apiReachable
      ? "API checks passed via service binding"
      : "API checks failed on status page",
  );
});

await withPage("/settings", async () => {
  const text = (await page.locator("main").textContent()) ?? "";
  check(
    "Settings shows temporary processing storage controls",
    text.includes("Temporary processing files"),
  );
  check(
    "Settings shows browser capability detection",
    text.includes("Browser processing capabilities") ||
      text.includes("Web Workers"),
  );
});

await browser.close();

console.log(
  JSON.stringify(
    {
      baseUrl,
      apiUrl,
      checks: results.checks.length,
      failures: results.failures,
    },
    null,
    2,
  ),
);
if (results.failures.length > 0) process.exit(1);
