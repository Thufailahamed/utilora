#!/usr/bin/env node
/**
 * Captures every canonical ad placement using the development placeholder
 * provider (no provider script, ad request or impression is generated).
 *
 * Usage:
 *   MONETIZATION_BASE_URL=http://127.0.0.1:5487 node scripts/capture-monetization-screenshots.mjs
 */
import { chromium } from "@playwright/test";
import { mkdirSync } from "node:fs";

const baseUrl = (
  process.env.MONETIZATION_BASE_URL ?? "http://127.0.0.1:5487"
).replace(/\/$/, "");
const chromePath = process.env.UTILORA_CHROME_PATH;
const outDir = "docs/screenshots/phase13";
mkdirSync(outDir, { recursive: true });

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

const sidebarPlacements = new Set([
  "category_desktop_sidebar",
  "tool_desktop_sidebar",
]);

function placeholderConfig() {
  return {
    version: 1,
    environment: "development",
    managed: true,
    enabled: true,
    updatedAt: "2026-12-23T00:00:00.000Z",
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
          reservedHeightDesktop: sidebarPlacements.has(id) ? 600 : 300,
          reservedHeightMobile: id === "mobile_anchor" ? 104 : 260,
        },
      ]),
    ),
    placements: Object.fromEntries(
      placementIds.map((id) => [
        id,
        {
          enabled: true,
          desktopEnabled: id !== "mobile_anchor",
          tabletEnabled:
            id !== "tool_desktop_sidebar" && id !== "category_desktop_sidebar",
          mobileEnabled:
            id !== "tool_desktop_sidebar" && id !== "category_desktop_sidebar",
          minViewportWidth:
            id === "tool_desktop_sidebar"
              ? 1880
              : id === "category_desktop_sidebar"
                ? 1180
                : 0,
          minContentLength: 0,
          maxPerPage: id === "homepage_between_sections" ? 2 : 1,
        },
      ]),
    ),
    categoryRules: {},
    deviceRules: {
      desktop: {
        enabled: true,
        anchorEnabled: false,
        sidebarEnabled: true,
        maxPlacements: 3,
      },
      tablet: {
        enabled: true,
        anchorEnabled: true,
        sidebarEnabled: false,
        maxPlacements: 2,
      },
      mobile: {
        enabled: true,
        anchorEnabled: true,
        sidebarEnabled: false,
        maxPlacements: 2,
      },
    },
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

async function createContext(browser, viewport) {
  const context = await browser.newContext({
    viewport,
    serviceWorkers: "block",
  });
  await context.addInitScript(() => {
    window.localStorage.setItem(
      "utilora.consent.v2",
      JSON.stringify({
        version: 2,
        status: "custom",
        analytics: false,
        advertising: true,
        personalization: false,
        decidedAt: "2026-12-23T00:00:00.000Z",
        source: "utilora",
      }),
    );
  });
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
  await context.route("**/api/v1/analytics/collect", (route) =>
    route.fulfill({ status: 202, json: { accepted: 1 } }),
  );
  return context;
}

async function capture({
  browser,
  filename,
  path,
  selector,
  viewport = { width: 1440, height: 1000 },
  scroll = "auto",
  waitFor = selector,
  top = false,
}) {
  const context = await createContext(browser, viewport);
  const page = await context.newPage();
  await page.goto(`${baseUrl}${path}`, {
    waitUntil: "networkidle",
    timeout: 60000,
  });
  await page.waitForSelector(waitFor, { timeout: 15000 });
  if (top) {
    await page.evaluate(() => window.scrollTo(0, 0));
  } else {
    const target = page.locator(selector).first();
    await target.scrollIntoViewIfNeeded();
    if (scroll === "center") {
      await page.evaluate((sel) => {
        const element = document.querySelector(sel);
        if (!element) return;
        const rect = element.getBoundingClientRect();
        window.scrollBy({
          top: rect.top - window.innerHeight / 2 + rect.height / 2,
          behavior: "instant",
        });
      }, selector);
    }
  }
  await page.waitForTimeout(450);
  await page.screenshot({
    path: `${outDir}/${filename}`,
    fullPage: false,
    animations: "disabled",
  });
  const slots = await page.locator(".ad-slot-placeholder").count();
  console.log(
    `${filename} · ${path} · ${viewport.width}x${viewport.height} · visible slot previews: ${slots}`,
  );
  await context.close();
}

const browser = await chromium.launch({
  executablePath: chromePath || undefined,
});

try {
  await capture({
    browser,
    filename: "01-homepage_between_sections-desktop.png",
    path: "/",
    selector: '.ad-slot[data-placement="homepage_between_sections"]',
    waitFor: '.ad-slot[data-placement="homepage_between_sections"]',
  });

  await capture({
    browser,
    filename: "02-category_desktop_sidebar-desktop.png",
    path: "/tools",
    selector: '.ad-slot[data-placement="category_desktop_sidebar"]',
    waitFor: '.ad-slot[data-placement="category_desktop_sidebar"]',
    scroll: "center",
  });

  await capture({
    browser,
    filename: "03-category_infeed-desktop.png",
    path: "/tools",
    selector: '.ad-slot[data-placement="category_infeed"]',
    waitFor: '.ad-slot[data-placement="category_infeed"]',
    scroll: "center",
  });

  await capture({
    browser,
    filename: "04-category_below_content-desktop.png",
    path: "/pdf",
    selector: '.ad-slot[data-placement="category_below_content"]',
    waitFor: '.ad-slot[data-placement="category_below_content"]',
    scroll: "center",
  });

  await capture({
    browser,
    filename: "05-tool_desktop_sidebar-wide-desktop.png",
    path: "/calculators/percentage",
    selector: '.ad-slot[data-placement="tool_desktop_sidebar"]',
    waitFor: '.ad-slot[data-placement="tool_desktop_sidebar"]',
    viewport: { width: 1920, height: 1080 },
    top: true,
  });

  await capture({
    browser,
    filename: "06-tool_below_result-desktop.png",
    path: "/calculators/percentage",
    selector: '.ad-slot[data-placement="tool_below_result"]',
    waitFor: '.ad-slot[data-placement="tool_below_result"]',
    scroll: "center",
  });

  await capture({
    browser,
    filename: "07-tool_related_content-desktop.png",
    path: "/calculators/percentage",
    selector: '.ad-slot[data-placement="tool_related_content"]',
    waitFor: '.ad-slot[data-placement="tool_related_content"]',
    scroll: "center",
  });

  await capture({
    browser,
    filename: "08-article_incontent-desktop.png",
    path: "/blog/phase-1-product-foundation",
    selector: '.ad-slot[data-placement="article_incontent"]',
    waitFor: '.ad-slot[data-placement="article_incontent"]',
    scroll: "center",
  });

  await capture({
    browser,
    filename: "09-article_end-desktop.png",
    path: "/blog/phase-1-product-foundation",
    selector: '.ad-slot[data-placement="article_end"]',
    waitFor: '.ad-slot[data-placement="article_end"]',
    scroll: "center",
  });

  await capture({
    browser,
    filename: "10-mobile_anchor-mobile.png",
    path: "/",
    selector: '.ad-slot[data-placement="mobile_anchor"]',
    waitFor: '.ad-slot[data-placement="mobile_anchor"]',
    viewport: { width: 390, height: 844 },
    top: true,
  });

  await capture({
    browser,
    filename: "11-developer_docs_article_end-desktop.png",
    path: "/developers/docs",
    selector: '.ad-slot[data-placement="article_end"]',
    waitFor: '.ad-slot[data-placement="article_end"]',
    scroll: "center",
  });

  await capture({
    browser,
    filename: "12-pdf_tool_below_result-desktop.png",
    path: "/pdf/info",
    selector: '.ad-slot[data-placement="tool_below_result"]',
    waitFor: '.ad-slot[data-placement="tool_below_result"]',
    scroll: "center",
  });
} finally {
  await browser.close();
}
