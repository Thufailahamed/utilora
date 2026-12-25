/**
 * Phase 14 local lab audit: performance, accessibility and responsive overflow.
 * Requires a running production build (UTILORA_NEXT_DIST_DIR=.next-p14 next start).
 *
 * Usage:
 *   AUDIT_BASE_URL=http://127.0.0.1:5490 node scripts/phase14-browser-audit.mjs
 */
import { createRequire } from "node:module";
import { existsSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "@playwright/test";

const BASE = (process.env.AUDIT_BASE_URL ?? "http://127.0.0.1:5490").replace(
  /\/$/,
  "",
);
const require = createRequire(import.meta.url);
let axePath = null;
try {
  axePath = require.resolve("axe-core/axe.min.js");
} catch {
  const pnpmDir = join(process.cwd(), "node_modules/.pnpm");
  if (existsSync(pnpmDir)) {
    const dir = readdirSync(pnpmDir).find((entry) =>
      entry.startsWith("axe-core@"),
    );
    if (dir) {
      const candidate = join(pnpmDir, dir, "node_modules/axe-core/axe.min.js");
      if (existsSync(candidate)) axePath = candidate;
    }
  }
}

const PAGES = [
  ["home", "/"],
  ["tools", "/tools"],
  ["category-pdf", "/pdf"],
  ["category-image", "/image"],
  ["category-calculators", "/calculators"],
  ["category-converters", "/converters"],
  ["category-text", "/text"],
  ["category-developer", "/developer"],
  ["category-generators", "/generators"],
  ["category-finance", "/finance"],
  ["category-daily", "/daily"],
  ["category-video", "/video"],
  ["category-audio", "/audio"],
  ["tool-percentage", "/calculators/percentage"],
  ["tool-pdf-compress", "/pdf/compress-to-size"],
  ["tool-image-compress", "/image/compress"],
  ["tool-jpg-to-png", "/image/jpg-to-png"],
  ["tool-word-count", "/text/word-counter"],
  ["tool-heic", "/image/heic-to-jpg"],
  ["pair-inches-cm", "/converters/pairs/inches-to-centimeters"],
  ["landing-compress-pdf-100", "/compress-pdf-to-100kb"],
  ["landing-compress-pdf-200", "/compress-pdf-to-200kb"],
  ["landing-compress-image-100", "/compress-image-to-100kb"],
  ["landing-jpg-to-png", "/jpg-to-png"],
  ["landing-heic-to-jpg", "/heic-to-jpg"],
  ["landing-remove-background", "/remove-image-background"],
  ["landing-wifi-qr", "/wifi-qr-code-generator"],
  ["landing-monthly-loan", "/monthly-loan-payment-calculator"],
  ["landing-mortgage", "/mortgage-payment-calculator"],
  ["blog-index", "/blog"],
  ["developers", "/developers"],
  ["agents", "/agents"],
];

const OVERFLOW_PATHS = [
  "/",
  "/tools",
  "/pdf",
  "/calculators/percentage",
  "/pdf/compress-to-size",
  "/image/compress",
  "/compress-pdf-to-100kb",
  "/compress-pdf-to-200kb",
  "/jpg-to-png",
  "/heic-to-jpg",
  "/wifi-qr-code-generator",
  "/monthly-loan-payment-calculator",
  "/mortgage-payment-calculator",
  "/converters/pairs/inches-to-centimeters",
];

const AXE_PAGES = [
  ["home", "/"],
  ["tools", "/tools"],
  ["tool-percentage", "/calculators/percentage"],
  ["tool-pdf-compress", "/pdf/compress-to-size"],
  ["landing-compress-pdf-200", "/compress-pdf-to-200kb"],
  ["landing-wifi-qr", "/wifi-qr-code-generator"],
  ["landing-monthly-loan", "/monthly-loan-payment-calculator"],
  ["category-image", "/image"],
  ["search", "/search"],
];

const browser = await chromium.launch({
  executablePath:
    process.env.UTILORA_CHROME_PATH ??
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  headless: true,
});
const context = await browser.newContext({
  viewport: { width: 1440, height: 900 },
  serviceWorkers: "block",
});
await context.addInitScript(() => {
  window.__p14 = { lcp: 0, cls: 0, longTasks: 0, longTaskMs: 0 };
  try {
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        if (entry.startTime > 0) window.__p14.lcp = entry.startTime;
      }
    }).observe({ type: "largest-contentful-paint", buffered: true });
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        if (!entry.hadRecentInput) window.__p14.cls += entry.value;
      }
    }).observe({ type: "layout-shift", buffered: true });
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        window.__p14.longTasks += 1;
        window.__p14.longTaskMs += entry.duration;
      }
    }).observe({ type: "longtask", buffered: true });
  } catch {}
});

const page = await context.newPage();
const perfPages = [];
for (const [name, path] of PAGES) {
  const started = Date.now();
  const response = await page.goto(`${BASE}${path}`, {
    waitUntil: "load",
    timeout: 60_000,
  });
  await page.waitForTimeout(900);
  const metrics = await page.evaluate(() => {
    const resources = performance.getEntriesByType("resource");
    const nav = performance.getEntriesByType("navigation")[0];
    const sizeOf = (entry) =>
      entry.transferSize || entry.encodedBodySize || entry.decodedBodySize || 0;
    const transferBytes =
      resources.reduce((sum, entry) => sum + sizeOf(entry), 0) +
      sizeOf(nav || {});
    const jsBytes = resources
      .filter((entry) => /\.js(\?|$)/.test(entry.name))
      .reduce((sum, entry) => sum + sizeOf(entry), 0);
    return {
      lcpMs: Math.round(window.__p14.lcp * 10) / 10,
      cls: Math.round(window.__p14.cls * 10000) / 10000,
      longTasks: window.__p14.longTasks,
      longTaskMs: Math.round(window.__p14.longTaskMs),
      transferBytes,
      jsBytes,
      domNodes: document.getElementsByTagName("*").length,
    };
  });
  perfPages.push({
    name,
    path,
    status: response?.status() ?? 0,
    durationMs: Date.now() - started,
    ...metrics,
    lcpTargetMet: metrics.lcpMs > 0 && metrics.lcpMs <= 2500,
    clsTargetMet: metrics.cls <= 0.1,
  });
}

// Lab interaction latency on a representative tool (not a field INP claim).
let interaction = null;
try {
  await page.goto(`${BASE}/calculators/percentage`, { waitUntil: "load" });
  await page.waitForFunction(
    () => document.documentElement.dataset.toolWarmed === "true",
    undefined,
    { timeout: 30_000 },
  );
  await page.getByLabel("First number").fill("20");
  await page.getByLabel("Second number").fill("150");
  const t0 = performance.now();
  await page.getByRole("button", { name: "Calculate percentage" }).click();
  await page.locator(".result-hero-value").waitFor({ timeout: 10_000 });
  interaction = {
    page: "/calculators/percentage",
    action: "calculate 20% of 150",
    clickToResultMs: Math.round((performance.now() - t0) * 10) / 10,
    resultText: await page.locator(".result-hero-value").innerText(),
  };
} catch (error) {
  interaction = { error: String(error).slice(0, 300) };
}

// Responsive overflow sweep.
const overflow = [];
for (const path of OVERFLOW_PATHS) {
  const entry = { path, widths: {}, failures: [] };
  await page.goto(`${BASE}${path}`, { waitUntil: "load" });
  for (const width of [320, 360, 390, 768, 1024, 1280, 1440, 1920]) {
    await page.setViewportSize({ width, height: 900 });
    await page.waitForTimeout(120);
    const delta = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    entry.widths[width] = delta;
    if (delta > 1) entry.failures.push({ width, overflowPx: delta });
  }
  overflow.push(entry);
}
await page.setViewportSize({ width: 1440, height: 900 });

// Accessibility scans (light + dark) on representative pages.
const accessibility = [];
if (axePath) {
  for (const theme of ["light", "dark"]) {
    for (const [name, path] of AXE_PAGES) {
      await page.emulateMedia({ colorScheme: theme });
      await page.goto(`${BASE}${path}`, { waitUntil: "load" });
      await page.addScriptTag({ path: axePath });
      const result = await page.evaluate(async () => {
        const axe = window.axe;
        const output = await axe.run(document, {
          runOnly: {
            type: "tag",
            values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"],
          },
        });
        return {
          violations: output.violations.map((violation) => ({
            id: violation.id,
            impact: violation.impact,
            help: violation.help,
            nodes: violation.nodes.slice(0, 5).map((node) => node.target),
            count: violation.nodes.length,
          })),
          passes: output.passes.length,
          incomplete: output.incomplete.length,
        };
      });
      accessibility.push({ name, path, theme, ...result });
    }
  }
} else {
  accessibility.push({
    error: "axe-core not found in node_modules; axe scans skipped",
  });
}

const validPerf = perfPages.filter((item) => item.status === 200);
const summary = {
  pagesTested: perfPages.length,
  pagesOk: validPerf.length,
  averageLcpMs: Math.round(
    validPerf.reduce((sum, item) => sum + item.lcpMs, 0) /
      Math.max(1, validPerf.length),
  ),
  maxLcpMs: Math.max(...validPerf.map((item) => item.lcpMs)),
  lcpWithinTarget: validPerf.filter((item) => item.lcpTargetMet).length,
  maxCls: Math.max(...validPerf.map((item) => item.cls)),
  clsWithinTarget: validPerf.filter((item) => item.clsTargetMet).length,
  totalLongTasks: validPerf.reduce((sum, item) => sum + item.longTasks, 0),
  maxLongTaskMs: Math.max(0, ...validPerf.map((item) => item.longTaskMs)),
  overflowChecks: overflow.reduce(
    (sum, item) => sum + Object.keys(item.widths).length,
    0,
  ),
  overflowFailures: overflow.reduce(
    (sum, item) => sum + item.failures.length,
    0,
  ),
  axeScans: accessibility.filter((item) => !item.error).length,
  axeViolations: accessibility.reduce(
    (sum, item) => sum + (item.violations?.length ?? 0),
    0,
  ),
  axeViolationNodes: accessibility.reduce(
    (sum, item) =>
      sum +
      (item.violations ?? []).reduce(
        (total, violation) => total + violation.count,
        0,
      ),
    0,
  ),
  interaction,
};
const result = {
  generatedAt: new Date().toISOString(),
  baseUrl: BASE,
  environment: {
    browser: "Google Chrome (Playwright Chromium channel)",
    viewport: "1440x900 desktop, overflow sweep 320-1920",
    note: "Local production build with ads disabled by default. Lab measurements only; INP is not a field measurement and Core Web Vitals field data requires real users.",
  },
  summary,
  pages: perfPages,
  overflow,
  accessibility,
};
writeFileSync(
  "docs/performance-results.json",
  `${JSON.stringify(result, null, 2)}\n`,
);
writeFileSync(
  "docs/accessibility-results.json",
  `${JSON.stringify(
    {
      generatedAt: result.generatedAt,
      method:
        "axe-core tags wcag2a/wcag2aa/wcag21a/wcag21aa/wcag22aa in Chrome via Playwright against production build; light and dark color schemes; manual screen-reader/zoom checks remain pending.",
      scans: accessibility,
      summary: {
        scans: summary.axeScans,
        pagesWithViolations: accessibility.filter(
          (item) => (item.violations?.length ?? 0) > 0,
        ).length,
        totalViolations: summary.axeViolations,
        totalViolationNodes: summary.axeViolationNodes,
      },
    },
    null,
    2,
  )}\n`,
);
console.log(
  `Browser audit: ${summary.pagesOk}/${summary.pagesTested} pages 200; LCP avg ${summary.averageLcpMs} ms (max ${summary.maxLcpMs}, within target ${summary.lcpWithinTarget}/${summary.pagesOk}); CLS max ${summary.maxCls}; long tasks ${summary.totalLongTasks}; overflow failures ${summary.overflowFailures}/${summary.overflowChecks}; axe violations ${summary.axeViolations} across ${summary.axeScans} scans`,
);
if (summary.overflowFailures) {
  for (const item of overflow)
    if (item.failures.length)
      console.log("overflow:", item.path, JSON.stringify(item.failures));
}
if (summary.axeViolations) {
  const seen = new Map();
  for (const scan of accessibility)
    for (const violation of scan.violations ?? []) {
      const key = `${scan.theme}:${violation.id}`;
      if (!seen.has(key))
        seen.set(key, {
          theme: scan.theme,
          id: violation.id,
          impact: violation.impact,
          help: violation.help,
          example: { page: scan.path, nodes: violation.nodes },
        });
    }
  console.log("axe issues:", JSON.stringify([...seen.values()], null, 2));
}
await browser.close();
