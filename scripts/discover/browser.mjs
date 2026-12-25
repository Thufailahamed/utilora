// Shared page loading for capture.mjs and inspect.mjs.
// Consent dialogs are hidden, never accepted. Blocked or challenged pages throw.
import { chromium } from "@playwright/test";
import { readFileSync } from "node:fs";

export const catalog = JSON.parse(
  readFileSync(
    new URL(
      "../../packages/tool-registry/discover/catalog.json",
      import.meta.url,
    ),
    "utf8",
  ),
);
const consent = [
  "#onetrust-consent-sdk",
  "#onetrust-banner-sdk",
  "#CybotCookiebotDialog",
  "#CybotCookiebotDialogBodyUnderlay",
  "#usercentrics-root",
  "#usercentrics-cmp-ui",
  "#didomi-host",
  "#qc-cmp2-container",
  ".qc-cmp2-container",
  "#sp_message_container",
  "[id^='sp_message_container']",
  ".fc-consent-root",
  "#truste-consent-track",
  ".truste_overlay",
  ".truste_box_overlay",
  "#cookie-banner",
  ".cookie-banner",
  ".cookie-consent",
  "#cookie-consent",
  "#cookie-notice",
  ".cc-window",
  ".osano-cm-window",
  "#transcend-consent-manager",
  "[aria-label*='cookie' i][role='dialog']",
  "[aria-label*='consent' i][role='dialog']",
  "[class*='cookie-banner' i]",
  "[class*='cookieBanner' i]",
  "[class*='cookie-consent' i]",
  "[class*='CookieConsent' i]",
  "[id*='cookie-banner' i]",
  "[id*='cookieBanner' i]",
];
// Neutral views avoid publishing the operator's approximate location, which
// some sites infer from the network address.
const adjust = {
  openstreetmap: {
    url: "https://www.openstreetmap.org/#map=13/51.5074/-0.1278",
    hide: [".welcome", "#sidebar"],
  },
  stellarium: { block: /geoip|geolocation|ipinfo|ipapi/i, hide: [".tbtitle"] },
  "radio-garden": { block: /\/api\/geo/i, click: [720, 540], wait: 6000 },
  "google-earth": { escape: true },
  "pointer-pointer": { move: [820, 560], wait: 6000 },
  // Skip past the empty advertising slot above the header.
  "atlas-obscura": { scroll: 262 },
  // Long loading or opening sequences.
  "2027-design-report": { wait: 22000 },
  chawan: { wait: 22000 },
  "lando-norris": { wait: 22000 },
  lusion: { wait: 22000 },
  messenger: { wait: 22000 },
  "surya-aditya": { wait: 34000 },
  "the-spark": { wait: 22000 },
  "active-theory": { wait: 22000 },
  synchronized: { wait: 22000 },
  "casa-tori": { wait: 22000 },
  "jaguar-tcs-racing": { wait: 22000 },
  uzu: { wait: 22000 },
  "red-dot-tours": { wait: 22000 },
};
export const launch = () =>
  chromium.launch({
    executablePath:
      process.env.UTILORA_CHROME_PATH ??
      "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    args: ["--use-angle=metal", "--ignore-gpu-blocklist", "--mute-audio"],
  });
export async function open(browser, site, options = {}) {
  const viewport = options.viewport ?? { width: 1440, height: 1080 };
  const context = await browser.newContext({
    viewport,
    locale: "en-US",
    acceptDownloads: false,
    permissions: [],
    ...options.context,
  });
  try {
    const page = await context.newPage();
    const extra = adjust[site.slug] ?? {};
    if (extra.block) await page.route(extra.block, (route) => route.abort());
    await options.before?.(page, context);
    const response = await page.goto(extra.url ?? site.url, {
      waitUntil: "domcontentloaded",
      timeout: 45000,
    });
    await page
      .waitForLoadState("networkidle", { timeout: options.idle ?? 12000 })
      .catch(() => undefined);
    // A constructed stylesheet also works under strict style-src policies.
    await page.evaluate(
      (selectors) => {
        const sheet = new CSSStyleSheet();
        sheet.replaceSync(selectors.join(",") + "{display:none!important}");
        document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
      },
      [...consent, ...(extra.hide ?? [])],
    );
    // Positions are written for the 1440 x 1080 desktop view.
    const at = ([x, y]) => [
      (x * viewport.width) / 1440,
      (y * viewport.height) / 1080,
    ];
    if (extra.click) await page.mouse.click(...at(extra.click));
    if (extra.move) await page.mouse.move(...at(extra.move), { steps: 12 });
    if (extra.scroll && !options.viewport)
      await page.evaluate((y) => scrollTo(0, y), extra.scroll);
    if (extra.escape) await page.keyboard.press("Escape");
    await page.waitForTimeout(extra.wait ?? options.settle ?? 5000);
    await hideCookieNotices(page);
    const title = await page.title();
    const status = response?.status();
    if (
      status >= 400 ||
      /just a moment|attention required|access denied|captcha|are you a robot|security check/i.test(
        title,
      )
    )
      throw new Error("Blocked or challenged (" + status + ")");
    return { page, context, title, status };
  } catch (error) {
    await context.close();
    throw error;
  }
}
export function hideCookieNotices(page) {
  return page.evaluate(() => {
    for (const el of document.querySelectorAll("body *")) {
      const text = el.textContent?.trim() ?? "";
      // Hide floating cookie notices without choosing on a visitor's behalf.
      if (text.length > 1500 || !/cookie/i.test(text)) continue;
      const { width, height } = el.getBoundingClientRect();
      if (
        ["fixed", "sticky"].includes(getComputedStyle(el).position) &&
        width * height < innerWidth * innerHeight * 0.55
      )
        el.style.setProperty("display", "none", "important");
    }
  });
}
export async function each(items, limit, run) {
  const queue = [...items];
  await Promise.all(
    Array.from({ length: limit }, async () => {
      while (queue.length) {
        const item = queue.shift();
        let timer;
        // One stuck page must not hold up the rest.
        await Promise.race([
          run(item),
          new Promise((resolve) => {
            timer = setTimeout(() => {
              console.log(item.slug, "timed out");
              resolve();
            }, 150000);
          }),
        ]);
        clearTimeout(timer);
      }
    }),
  );
}
