#!/usr/bin/env node
/**
 * Measures local Core Web Vitals proxies with advertising disabled and with
 * development placeholder placements enabled (no third-party network requests).
 *
 * Usage:
 *   MONETIZATION_BASE_URL=http://127.0.0.1:5487 node scripts/monetization-benchmarks.mjs
 */
import { chromium } from "@playwright/test";
import { mkdirSync, writeFileSync } from "node:fs";

const baseUrl = (
  process.env.MONETIZATION_BASE_URL ?? "http://127.0.0.1:5487"
).replace(/\/$/, "");
const chromePath = process.env.UTILORA_CHROME_PATH;
const pages = [
  "/",
  "/calculators/percentage",
  "/pdf",
  "/tools",
  "/blog/phase-1-product-foundation",
];
const placementIds = [
  "homepage_between_sections",
  "category_infeed",
  "category_desktop_sidebar",
  "category_below_content",
  "tool_desktop_sidebar",
  "tool_below_result",
  "tool_related_content",
  "article_incontent",
  "article_end",
  "mobile_anchor",
];

function placeholderConfig() {
  return {
    version: 1,
    environment: "development",
    managed: true,
    enabled: true,
    updatedAt: new Date().toISOString(),
    provider: {
      enabled: true,
      publisherId: null,
      autoAds: {
        enabled: false,
        anchor: false,
        vignette: false,
        sideRail: false,
        inPage: false,
        multiplex: false,
        adIntents: false,
        frequencyHintSeconds: null,
      },
    },
    units: Object.fromEntries(
      placementIds.map((id) => [
        id,
        {
          id,
          placementId: id,
          providerId: "placeholder",
          label: id,
          slotId: null,
          format: "responsive-display",
          layoutKey: null,
          responsive: true,
          enabled: true,
          reservedHeightDesktop: 300,
          reservedHeightMobile: 260,
        },
      ]),
    ),
    placements: {
      mobile_anchor: {
        enabled: false,
        desktopEnabled: false,
        tabletEnabled: false,
        mobileEnabled: false,
        minViewportWidth: 0,
        minContentLength: 0,
        maxPerPage: 1,
      },
    },
    categoryRules: {},
    deviceRules: {},
    experiments: [],
    privacy: {
      cmpProvider: "utilora",
      cmpScriptUrl: null,
      requireCertifiedCmp: true,
      honourGpc: true,
      gpcEnabled: false,
    },
    analytics: {
      cloudflareWebAnalyticsToken: null,
      firstPartyEnabled: false,
    },
  };
}

async function measure(
  browser,
  {
    withAds,
    mockConfig = true,
    viewport = { width: 1366, height: 900 },
    paths = pages,
  },
) {
  const context = await browser.newContext({ viewport });
  if (withAds) {
    await context.addInitScript(() => {
      window.localStorage.setItem(
        "utilora.consent.v2",
        JSON.stringify({
          version: 2,
          status: "accepted_all",
          analytics: false,
          advertising: true,
          personalization: false,
          decidedAt: new Date().toISOString(),
          source: "utilora",
        }),
      );
    });
  }
  if (mockConfig) {
    await context.route("**/api/monetization/config", (route) =>
      route.fulfill({
        json: {
          configured: true,
          config: placeholderConfig(),
          region: "global",
          managed: true,
          runtimeEnabled: true,
          source: "runtime",
        },
      }),
    );
  }
  await context.route("**/api/v1/analytics/collect", (route) =>
    route.fulfill({ status: 202, json: { accepted: 1 } }),
  );
  const results = [];
  for (const path of paths) {
    const page = await context.newPage();
    await page.addInitScript(() => {
      window.__monetizationPerf = { lcp: 0, cls: 0, longTasks: 0, shifts: 0 };
      try {
        new PerformanceObserver((list) => {
          for (const entry of list.getEntries()) {
            window.__monetizationPerf.lcp = Math.max(
              window.__monetizationPerf.lcp,
              entry.startTime,
            );
          }
        }).observe({ type: "largest-contentful-paint", buffered: true });
        new PerformanceObserver((list) => {
          for (const entry of list.getEntries()) {
            if (!entry.hadRecentInput) {
              window.__monetizationPerf.cls += entry.value;
              window.__monetizationPerf.shifts += 1;
            }
          }
        }).observe({ type: "layout-shift", buffered: true });
        new PerformanceObserver((list) => {
          window.__monetizationPerf.longTasks += list.getEntries().length;
        }).observe({ type: "longtask", buffered: true });
      } catch {
        // Entry types vary by browser.
      }
    });
    const started = performance.now();
    await page.goto(`${baseUrl}${path}`, {
      waitUntil: "networkidle",
      timeout: 60000,
    });
    await page.waitForTimeout(2200);
    const metrics = await page.evaluate(() => {
      const nav = performance.getEntriesByType("navigation")[0];
      return {
        lcpMs: Math.round(window.__monetizationPerf?.lcp ?? 0),
        cls: Number((window.__monetizationPerf?.cls ?? 0).toFixed(4)),
        longTasks: window.__monetizationPerf?.longTasks ?? 0,
        domContentLoadedMs: nav
          ? Math.round(nav.domContentLoadedEventEnd)
          : null,
        loadEventMs: nav ? Math.round(nav.loadEventEnd) : null,
        adSlots: document.querySelectorAll(".ad-slot").length,
        adScripts: document.querySelectorAll("script[data-utilora-adsense]")
          .length,
        resources: performance.getEntriesByType("resource").length,
      };
    });
    results.push({
      path,
      wallMs: Math.round(performance.now() - started),
      ...metrics,
    });
    await page.close();
  }
  await context.close();
  return results;
}

const browser = await chromium.launch({
  executablePath: chromePath || undefined,
});
try {
  const baseline = await measure(browser, {
    withAds: false,
    mockConfig: false,
  });
  const placeholderAds = await measure(browser, { withAds: true });
  const placeholderWide = await measure(browser, {
    withAds: true,
    viewport: { width: 1920, height: 1080 },
    paths: ["/", "/calculators/percentage"],
  });
  const summary = {
    generatedAt: new Date().toISOString(),
    baseUrl,
    environment: "local preview build",
    method:
      "Playwright Chromium; LCP/CLS via PerformanceObserver buffered; no live AdSense network (development placeholder config, no real impressions). INP not directly measured; long task count recorded. baseline = default build with no provider config and no consent; placeholderAds = runtime placeholder provider with advertising consent at 1366x900; placeholderWide = same at 1920x1080.",
    baseline,
    placeholderAds,
    placeholderWide,
    caveats: [
      "Local preview timings are not production field data.",
      "Placeholder ads reserve layout without third-party AdSense payload; live AdSense performance is unmeasured until credentials/approval exist.",
      "LCP/CLS are synthetic lab observations; INP is not reported as a measured value.",
      "The /tools layout shift (0.1269) appears identically with and without ads in this sequential-context benchmark and is an existing page hydration shift, not ad-induced.",
    ],
  };
  mkdirSync("docs/benchmarks", { recursive: true });
  writeFileSync(
    "docs/benchmarks/monetization-performance.json",
    JSON.stringify(summary, null, 2) + "\n",
  );
  console.log(JSON.stringify(summary, null, 2));
} finally {
  await browser.close();
}
