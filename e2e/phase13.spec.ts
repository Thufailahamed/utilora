import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

// Service workers bypass page.route; Playwright offline coverage lives in the
// website-first spec, while Phase 13 needs deterministic CSP/route control.
test.use({ serviceWorkers: "block" });

const PLACEMENTS = [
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
] as const;

type MockConfigOptions = {
  anchor?: boolean;
  pageRules?: {
    id: string;
    pattern: string;
    mode: "exclude";
    reason: string | null;
  }[];
  placeholder?: boolean;
};

function makeConfig(options: MockConfigOptions = {}) {
  const placeholder = options.placeholder === true;
  return {
    version: 1,
    environment: placeholder ? "development" : "production",
    managed: true,
    enabled: true,
    updatedAt: "2026-12-23T00:00:00.000Z",
    provider: {
      enabled: true,
      publisherId: placeholder ? null : "ca-pub-1234567890123456",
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
      PLACEMENTS.map((id, index) => [
        id,
        {
          id,
          placementId: id,
          providerId: placeholder ? "placeholder" : "adsense",
          label: id,
          slotId: placeholder ? null : String(1234567890 + index),
          format: "responsive-display",
          layoutKey: null,
          responsive: true,
          enabled: true,
          reservedHeightDesktop: 300,
          reservedHeightMobile: 260,
        },
      ]),
    ),
    placements: options.anchor
      ? {
          mobile_anchor: {
            enabled: true,
            desktopEnabled: false,
            tabletEnabled: true,
            mobileEnabled: true,
            minViewportWidth: 0,
            minContentLength: 0,
            maxPerPage: 1,
          },
        }
      : undefined,
    pageRules: options.pageRules,
    categoryRules: {},
    deviceRules: options.anchor
      ? {
          mobile: {
            enabled: true,
            anchorEnabled: true,
            sidebarEnabled: false,
            maxPlacements: 2,
          },
        }
      : undefined,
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
      firstPartyEnabled: true,
    },
  };
}

type RouteState = {
  scriptRequests: number;
  analytics: unknown[];
};

async function installRoutes(
  page: Page,
  options: MockConfigOptions & {
    blockScript?: boolean;
    acceptCsp?: boolean;
  } = {},
): Promise<RouteState> {
  const state: RouteState = { scriptRequests: 0, analytics: [] };
  const configBody = {
    configured: true,
    config: makeConfig(options),
    region: "global",
    managed: true,
    runtimeEnabled: true,
    source: "runtime",
  };
  await page.route("**/*", async (route) => {
    const request = route.request();
    const url = request.url();
    if (new URL(url).pathname === "/sw.js") {
      // Keep page.route able to inspect document CSP headers on subsequent
      // navigations; offline behavior is covered by the website-first spec.
      return route.fulfill({
        status: 200,
        contentType: "application/javascript",
        body: "",
      });
    }
    if (url.includes("/api/monetization/config")) {
      return route.fulfill({ json: configBody });
    }
    if (url.includes("/api/v1/analytics/collect")) {
      try {
        state.analytics.push(JSON.parse(request.postData() ?? "{}"));
      } catch {
        state.analytics.push({ malformed: true });
      }
      return route.fulfill({ status: 202, json: { accepted: 1 } });
    }
    if (url.startsWith("https://pagead2.googlesyndication.com/")) {
      state.scriptRequests += 1;
      if (options.blockScript) return route.abort();
      return route.fulfill({
        status: 200,
        contentType: "application/javascript",
        headers: { "Cache-Control": "no-store" },
        body: "window.__testAdsenseLoaded = (window.__testAdsenseLoaded || 0) + 1; window.adsbygoogle = window.adsbygoogle || [];",
      });
    }
    if (options.placeholder && url.startsWith("https://")) {
      return route.abort();
    }
    if (request.resourceType() === "document" && options.acceptCsp !== false) {
      const response = await route.fetch();
      const headers = { ...response.headers() };
      const csp = headers["content-security-policy"];
      if (csp) {
        headers["content-security-policy"] = csp
          .replace(
            "script-src 'self'",
            "script-src 'self' https://pagead2.googlesyndication.com https://googleads.g.doubleclick.net https://tpc.googlesyndication.com https://www.googletagservices.com",
          )
          .replace(
            "img-src 'self' data: blob:",
            "img-src 'self' data: blob: https://*.googlesyndication.com https://*.doubleclick.net https://*.gstatic.com",
          )
          .replace(
            "connect-src 'self'",
            "connect-src 'self' https://pagead2.googlesyndication.com https://googleads.g.doubleclick.net https://*.doubleclick.net https://*.googlesyndication.com",
          )
          .replace(
            "frame-src 'self' blob:;",
            "frame-src 'self' blob: https://googleads.g.doubleclick.net https://tpc.googlesyndication.com https://*.googlesyndication.com https://*.doubleclick.net;",
          );
      }
      return route.fulfill({ response, headers });
    }
    return route.continue();
  });
  return state;
}

async function acceptConsentBeforeLoad(page: Page) {
  await page.addInitScript(() => {
    // Seed once per tab so later navigations (including after withdrawal) keep
    // whatever consent state the test has changed.
    if (window.sessionStorage.getItem("phase13-consent-seeded") === "1") return;
    window.sessionStorage.setItem("phase13-consent-seeded", "1");
    window.localStorage.setItem(
      "utilora.consent.v2",
      JSON.stringify({
        version: 2,
        status: "accepted_all",
        analytics: true,
        advertising: true,
        personalization: true,
        decidedAt: "2026-12-23T00:00:00.000Z",
        source: "utilora",
      }),
    );
  });
}

async function readConsentModeEntries(page: Page) {
  return page.evaluate(() => {
    const dataLayer =
      (window as Window & { dataLayer?: unknown[] }).dataLayer ?? [];
    return dataLayer.map((entry) =>
      Array.prototype.slice.call(entry as unknown[]),
    );
  });
}

test("privacy choices page is honest when monetization is unconfigured", async ({
  page,
  request,
}) => {
  expect((await request.get("/ads.txt")).status()).toBe(404);
  await page.goto("/privacy-choices");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Your privacy choices, in one place.",
  );
  await expect(
    page.getByText(
      "No optional analytics or advertising provider is configured in this build.",
    ),
  ).toBeVisible();
  await expect(page.locator(".ad-slot")).toHaveCount(0);
  await expect(page.locator("script[data-utilora-adsense]")).toHaveCount(0);
  await expect(
    page.getByRole("region", { name: "Privacy consent" }),
  ).toHaveCount(0);
});

test("rejecting non-essential consent keeps ad scripts unloaded and Consent Mode denied", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1366, height: 900 });
  const state = await installRoutes(page);
  await page.goto("/");
  const banner = page.getByRole("region", { name: "Privacy consent" });
  await expect(banner).toBeVisible();
  await expect(page.locator(".ad-slot")).toHaveCount(0);
  await expect(page.locator("script[data-utilora-adsense]")).toHaveCount(0);
  expect(state.scriptRequests).toBe(0);

  let entries = await readConsentModeEntries(page);
  expect(
    entries.some(
      (entry) =>
        entry[0] === "consent" &&
        entry[1] === "default" &&
        entry[2]?.ad_storage === "denied" &&
        entry[2]?.analytics_storage === "denied",
    ),
  ).toBe(true);

  await banner.getByRole("button", { name: "Reject non-essential" }).click();
  await expect(banner).toHaveCount(0);
  await expect(page.locator(".ad-slot")).toHaveCount(0);
  await expect(page.locator("script[data-utilora-adsense]")).toHaveCount(0);
  expect(state.scriptRequests).toBe(0);
  const stored = await page.evaluate(() =>
    JSON.parse(window.localStorage.getItem("utilora.consent.v2") ?? "{}"),
  );
  expect(stored).toMatchObject({
    status: "rejected_all",
    analytics: false,
    advertising: false,
  });
  entries = await readConsentModeEntries(page);
  expect(
    entries.some(
      (entry) =>
        entry[0] === "consent" &&
        entry[1] === "update" &&
        entry[2]?.ad_storage === "denied",
    ),
  ).toBe(true);
});

test("accepting consent initializes one AdSense script and renders placements across templates", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await acceptConsentBeforeLoad(page);
  const state = await installRoutes(page);

  await page.goto("/");
  await expect(
    page.locator('.ad-slot[data-placement="homepage_between_sections"]'),
  ).toHaveCount(2);
  await expect(page.locator("script[data-utilora-adsense]")).toHaveCount(1);
  await expect(page.locator("script[data-utilora-adsense]")).toHaveAttribute(
    "src",
    /client=ca-pub-1234567890123456/,
  );
  await expect(page.locator("script[data-utilora-adsense]")).toHaveAttribute(
    "data-loaded",
    "true",
  );
  expect(state.scriptRequests).toBe(1);
  const entries = await readConsentModeEntries(page);
  expect(
    entries.some(
      (entry) =>
        entry[0] === "consent" &&
        entry[1] === "update" &&
        entry[2]?.ad_storage === "granted" &&
        entry[2]?.ad_personalization === "granted",
    ),
  ).toBe(true);

  const beforeCalculator = state.scriptRequests;
  await page.goto("/calculators/percentage");
  await expect(
    page.locator('.ad-slot[data-placement="tool_desktop_sidebar"]'),
  ).toBeVisible();
  await expect(
    page.locator('.ad-slot[data-placement="tool_below_result"]'),
  ).toBeVisible();
  await expect(page.locator("script[data-utilora-adsense]")).toHaveCount(1);
  await expect(page.locator("script[data-utilora-adsense]")).toHaveAttribute(
    "data-loaded",
    "true",
  );
  // Two eligible units on this page share one centralized script load.
  expect(state.scriptRequests - beforeCalculator).toBe(1);
  await expect(page.locator(".tool-workbench .ad-slot")).toHaveCount(0);
  await page.getByLabel("First number").fill("20");
  await page.getByLabel("Second number").fill("150");
  await page.getByRole("button", { name: "Calculate percentage" }).click();
  await expect(page.locator(".result-hero-value")).toHaveText("30");
  await expect(
    page.locator('.ad-slot[data-placement="tool_below_result"]'),
  ).toBeVisible();

  await page.goto("/blog/phase-1-product-foundation");
  await expect(
    page.locator('.ad-slot[data-placement="article_incontent"]'),
  ).toBeVisible();
  await expect(
    page.locator('.ad-slot[data-placement="article_end"]'),
  ).toBeVisible();

  await page.goto("/pdf");
  await expect(
    page.locator('.ad-slot[data-placement="category_below_content"]'),
  ).toBeAttached();

  await page.goto("/tools");
  await expect(
    page.locator('.ad-slot[data-placement="category_desktop_sidebar"]'),
  ).toBeVisible();
  await expect(
    page.locator('.ad-slot[data-placement="category_below_content"]'),
  ).toBeAttached();

  const serializedEvents = JSON.stringify(state.analytics);
  expect(serializedEvents).toContain('"type":"pageview"');
  expect(serializedEvents).toContain('"type":"tool_view"');
  expect(serializedEvents).toContain('"type":"tool_complete"');
  expect(serializedEvents).toContain('"type":"ad_event"');
  expect(serializedEvents).not.toContain('"a":20');
  expect(serializedEvents).not.toContain('"b":150');
});

test("withdrawing consent stops ads and Global Privacy Control forces opt-out", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1366, height: 900 });
  await acceptConsentBeforeLoad(page);
  const state = await installRoutes(page);
  await page.goto("/");
  await expect(
    page.locator('.ad-slot[data-placement="homepage_between_sections"]'),
  ).toHaveCount(2);
  await expect(page.locator("script[data-utilora-adsense]")).toHaveAttribute(
    "data-loaded",
    "true",
  );
  const loadsBefore = state.scriptRequests;

  await page.goto("/privacy-choices");
  await page.getByRole("button", { name: "Withdraw consent" }).click();
  await expect(page.locator(".ad-slot")).toHaveCount(0);
  const stored = await page.evaluate(() =>
    JSON.parse(window.localStorage.getItem("utilora.consent.v2") ?? "{}"),
  );
  expect(stored.status).toBe("withdrawn");
  const entries = await readConsentModeEntries(page);
  expect(
    entries.some(
      (entry) =>
        entry[0] === "consent" &&
        entry[1] === "update" &&
        entry[2]?.ad_storage === "denied" &&
        entry[2]?.analytics_storage === "denied",
    ),
  ).toBe(true);

  await page.goto("/");
  await expect(page.locator(".ad-slot")).toHaveCount(0);
  await expect(page.locator("script[data-utilora-adsense]")).toHaveCount(0);
  await expect(
    page.getByRole("region", { name: "Privacy consent" }),
  ).toHaveCount(0);
  expect(state.scriptRequests).toBe(loadsBefore);
});

test("Global Privacy Control keeps ads and analytics off even after stored acceptance", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1366, height: 900 });
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "globalPrivacyControl", {
      configurable: true,
      value: true,
    });
  });
  const state = await installRoutes(page);
  await page.goto("/");
  const banner = page.getByRole("region", { name: "Privacy consent" });
  await expect(banner).toBeVisible();
  await expect(banner).toContainText("Global Privacy Control detected");
  await expect(banner.getByRole("button", { name: "Accept all" })).toHaveCount(
    0,
  );
  await expect(page.locator(".ad-slot")).toHaveCount(0);
  await expect(page.locator("script[data-utilora-adsense]")).toHaveCount(0);
  expect(state.scriptRequests).toBe(0);
  let entries = await readConsentModeEntries(page);
  let lastConsent = entries.filter((entry) => entry[0] === "consent").pop();
  expect(lastConsent?.[2]?.ad_storage).toBe("denied");

  // Even a previously stored acceptance cannot override GPC.
  await page.evaluate(() => {
    window.localStorage.setItem(
      "utilora.consent.v2",
      JSON.stringify({
        version: 2,
        status: "accepted_all",
        analytics: true,
        advertising: true,
        personalization: true,
        decidedAt: "2026-12-23T00:00:00.000Z",
        source: "utilora",
      }),
    );
  });
  await page.reload();
  await expect(page.locator(".ad-slot")).toHaveCount(0);
  await expect(page.locator("script[data-utilora-adsense]")).toHaveCount(0);
  await expect(
    page.getByRole("region", { name: "Privacy consent" }),
  ).toHaveCount(0);
  expect(state.scriptRequests).toBe(0);
  entries = await readConsentModeEntries(page);
  lastConsent = entries.filter((entry) => entry[0] === "consent").pop();
  expect(lastConsent?.[2]?.ad_storage).toBe("denied");
});

test("mobile anchor is dismissible and page rules exclude ads without breaking tools", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await acceptConsentBeforeLoad(page);
  await installRoutes(page, {
    anchor: true,
    pageRules: [
      {
        id: "exclude-calculators",
        pattern: "/calculators/*",
        mode: "exclude",
        reason: "Test exclusion",
      },
    ],
  });
  await page.goto("/");
  const anchor = page.locator('.ad-slot[data-placement="mobile_anchor"]');
  await expect(anchor).toBeVisible();
  await expect(page.locator("body")).toHaveClass(/has-anchor-ad/);
  await anchor.getByRole("button", { name: "Dismiss ad" }).click();
  await expect(anchor).toHaveCount(0);
  await expect(page.locator("body")).not.toHaveClass(/has-anchor-ad/);
  expect(
    await page.evaluate(() =>
      window.sessionStorage.getItem("utilora.ads-anchor-dismissed"),
    ),
  ).toBe("1");
  await page.reload();
  await expect(
    page.locator('.ad-slot[data-placement="mobile_anchor"]'),
  ).toHaveCount(0);

  await page.goto("/calculators/percentage");
  await expect(page.locator(".ad-slot")).toHaveCount(0);
  await expect(page.locator("script[data-utilora-adsense]")).toHaveCount(0);
  await page.getByLabel("First number").fill("20");
  await page.getByLabel("Second number").fill("150");
  await page.getByRole("button", { name: "Calculate percentage" }).click();
  await expect(page.locator(".result-hero-value")).toHaveText("30");
});

test("development placeholders reserve layout without network ad requests", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1366, height: 900 });
  await acceptConsentBeforeLoad(page);
  const state = await installRoutes(page, { placeholder: true });
  await page.goto("/");
  const placeholders = page.locator(".ad-slot-placeholder");
  await expect(placeholders.first()).toBeVisible();
  await expect(placeholders.first()).toContainText(
    "No provider script is loaded and no ad request or impression is generated.",
  );
  await expect(page.locator("script[data-utilora-adsense]")).toHaveCount(0);
  expect(state.scriptRequests).toBe(0);
  await expect(
    page.locator('.ad-slot[data-ad-provider="placeholder"]').first(),
  ).toBeVisible();
});

test("provider script failure degrades gracefully and keeps the homepage usable", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1366, height: 900 });
  await acceptConsentBeforeLoad(page);
  const state = await installRoutes(page, { blockScript: true });
  await page.goto("/");
  await expect(
    page
      .locator('.ad-slot[data-placement="homepage_between_sections"]')
      .first(),
  ).toHaveAttribute("data-ad-state", "unavailable", { timeout: 10000 });
  await expect(
    page.getByText("No advertisement is available here right now.").first(),
  ).toBeVisible();
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  expect(state.scriptRequests).toBeGreaterThan(0);
  // No artificial impression or fake clickable ad is created on failure.
  await expect(page.locator("ins.adsbygoogle")).toHaveCount(0);
});

test("privacy choices and monetization surfaces have no automatically detected axe violations", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1366, height: 900 });
  await page.goto("/privacy-choices");
  const privacyResults = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  expect(privacyResults.violations).toEqual([]);

  await installRoutes(page, { placeholder: true });
  await page.goto("/");
  const banner = page.getByRole("region", { name: "Privacy consent" });
  await expect(banner).toBeVisible();
  const bannerResults = await new AxeBuilder({ page })
    .include(".ad-consent-banner")
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  expect(bannerResults.violations).toEqual([]);
  await banner.getByRole("button", { name: "Accept all" }).click();
  await expect(page.locator(".ad-slot-placeholder").first()).toBeVisible();
  const homeAdResults = await new AxeBuilder({ page })
    .include(".ad-slot")
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  expect(homeAdResults.violations).toEqual([]);

  await page.goto("/calculators/percentage");
  await expect(page.locator(".ad-slot-placeholder").first()).toBeVisible();
  const toolAdResults = await new AxeBuilder({ page })
    .include(".ad-slot")
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  expect(toolAdResults.violations).toEqual([]);
});

test("Cloudflare Web Analytics loads only after analytics consent", async ({
  page,
}) => {
  const beacon = "https://static.cloudflareinsights.com/beacon.min.js";
  let requests = 0;
  await page.route("**/*", async (route) => {
    const request = route.request();
    if (request.url() === beacon) {
      requests += 1;
      return route.fulfill({
        contentType: "text/javascript",
        headers: { "Access-Control-Allow-Origin": "*" },
        body: "window.__beacon = document.querySelector('script[data-cf-beacon]')?.dataset.cfBeacon;",
      });
    }
    if (request.url().includes("/api/monetization/config")) {
      const config = makeConfig();
      config.enabled = false;
      config.analytics.cloudflareWebAnalyticsToken = "test_token_1234" as never;
      return route.fulfill({
        json: { config, region: "global", managed: true, runtimeEnabled: true },
      });
    }
    if (request.resourceType() === "document") {
      const response = await route.fetch();
      const headers = { ...response.headers() };
      headers["content-security-policy"] = headers[
        "content-security-policy"
      ]!.replace(
        "script-src 'self'",
        "script-src 'self' https://static.cloudflareinsights.com",
      );
      return route.fulfill({ response, headers });
    }
    return route.continue();
  });
  const banner = page.getByRole("region", { name: "Privacy consent" });
  await page.goto("/about");
  await expect(banner).toBeVisible();
  expect(requests).toBe(0);
  await banner.getByRole("button", { name: "Reject non-essential" }).click();
  await expect(banner).toBeHidden();
  await page.reload();
  await page.waitForLoadState("networkidle");
  expect(requests).toBe(0);

  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await banner.getByRole("button", { name: "Accept all" }).click();
  await expect
    .poll(() =>
      page.evaluate(() => (window as never as { __beacon?: string }).__beacon),
    )
    .toBe('{"token":"test_token_1234"}');
  expect(requests).toBe(1);
});
