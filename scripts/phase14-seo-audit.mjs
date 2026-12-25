/**
 * Phase 14 technical SEO crawl against a locally running production build.
 *
 * Usage:
 *   AUDIT_BASE_URL=http://127.0.0.1:5487 node scripts/phase14-seo-audit.mjs
 * Optional: SEO_AUDIT_MAX_PAGES=200 for a quick smoke run.
 *
 * Checks: sitemap index + child sitemaps, unique/valid URLs, HTTP status,
 * unique titles/descriptions, canonical URL, robots noindex, single h1,
 * JSON-LD presence, Open Graph/Twitter metadata, robots.txt, and internal
 * links discovered while crawling. Writes docs/seo-audit-results.json.
 */
import { mkdirSync, writeFileSync } from "node:fs";

const BASE = (process.env.AUDIT_BASE_URL ?? "http://127.0.0.1:5487").replace(
  /\/$/,
  "",
);
const MAX_PAGES = Number(process.env.SEO_AUDIT_MAX_PAGES ?? 0);
const CONCURRENCY = Number(process.env.SEO_AUDIT_CONCURRENCY ?? 24);

const issues = [];
const issueCounts = {};
function addIssue(type, url, detail) {
  issueCounts[type] = (issueCounts[type] ?? 0) + 1;
  if (issues.length < 500) issues.push({ type, url, detail });
}

async function fetchText(path, attempts = 2) {
  let lastError;
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    try {
      const response = await fetch(`${BASE}${path}`, {
        headers: { "User-Agent": "UtiloraPhase14SeoAudit/1.0 (+local)" },
      });
      const text = await response.text();
      return { status: response.status, text, headers: response.headers };
    } catch (error) {
      lastError = error;
    }
  }
  throw lastError;
}

function extractMatches(text, pattern) {
  return [...text.matchAll(pattern)].map((match) => match[1] ?? match[0]);
}

function decodeEntities(value) {
  return value
    .replaceAll("&amp;", "&")
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">")
    .replaceAll("&quot;", '"')
    .replaceAll("&#x27;", "'")
    .replaceAll("&#39;", "'");
}

function parseSitemapXml(xml) {
  if (xml.includes("<sitemapindex")) {
    return {
      type: "index",
      locations: extractMatches(xml, /<sitemap>\s*<loc>([^<]+)<\/loc>/g),
    };
  }
  return {
    type: "urlset",
    locations: extractMatches(xml, /<url>\s*<loc>([^<]+)<\/loc>/g),
  };
}

function toLocalPath(url) {
  try {
    const parsed = new URL(url);
    return `${parsed.pathname}${parsed.search}`;
  } catch {
    return url;
  }
}

const started = Date.now();
const sitemapIndexResponse = await fetchText("/sitemap.xml");
const sitemapIndex = parseSitemapXml(sitemapIndexResponse.text);
const sitemapFileUrls = sitemapIndex.locations.map(toLocalPath);
const sitemapFiles = [];
const urlSet = new Set();
const duplicateUrls = [];
for (const filePath of sitemapFileUrls) {
  const response = await fetchText(filePath);
  const parsed = parseSitemapXml(response.text);
  const urls = parsed.locations.map(toLocalPath);
  sitemapFiles.push({
    file: filePath,
    status: response.status,
    type: parsed.type,
    urlCount: urls.length,
  });
  if (response.status !== 200) {
    addIssue(
      "sitemap-http",
      filePath,
      `Sitemap returned HTTP ${response.status}`,
    );
  }
  if (parsed.type !== "urlset") {
    addIssue("sitemap-format", filePath, "Child sitemap is not a urlset");
  }
  if (urls.length > 50_000) {
    addIssue(
      "sitemap-size",
      filePath,
      `${urls.length} URLs exceeds 50,000 limit`,
    );
  }
  for (const url of urls) {
    if (urlSet.has(url)) duplicateUrls.push(url);
    urlSet.add(url);
  }
}

const robots = await fetchText("/robots.txt");
const robotsText = robots.text;
if (robots.status !== 200)
  addIssue("robots-http", "/robots.txt", `HTTP ${robots.status}`);
if (!/sitemap:\s*\S*\/sitemap\.xml/i.test(robotsText)) {
  addIssue(
    "robots-sitemap",
    "/robots.txt",
    "robots.txt does not reference /sitemap.xml",
  );
}
for (const requiredDisallow of [
  "/workspace",
  "/search",
  "/settings",
  "/account",
  "/developers/playground",
]) {
  if (!robotsText.includes(requiredDisallow)) {
    addIssue(
      "robots-disallow",
      "/robots.txt",
      `robots.txt does not disallow ${requiredDisallow}`,
    );
  }
}

let pageUrls = Array.from(urlSet).sort();
const totalSitemapUrls = pageUrls.length;
if (MAX_PAGES > 0) pageUrls = pageUrls.slice(0, MAX_PAGES);

const statusCounts = {};
const titleMap = new Map();
const descriptionMap = new Map();
const missingTitles = [];
const missingDescriptions = [];
const canonicalIssues = [];
const duplicateTitles = [];
const duplicateDescriptions = [];
const internalLinks = new Set();
const crawled = [];
let cursor = 0;

async function crawlWorker() {
  while (cursor < pageUrls.length) {
    const url = pageUrls[cursor++];
    try {
      const response = await fetchText(url, 1);
      const status = response.status;
      statusCounts[String(status)] = (statusCounts[String(status)] ?? 0) + 1;
      if (status !== 200) {
        addIssue("http-status", url, `Returned HTTP ${status}`);
        crawled.push({ url, status });
        continue;
      }
      const html = response.text;
      const head = html.slice(0, Math.max(html.indexOf("</head>") + 7, 50_000));
      const titleMatch = head.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
      const title = titleMatch ? decodeEntities(titleMatch[1].trim()) : "";
      const description = decodeEntities(
        (head.match(
          /<meta[^>]+name=["']description["'][^>]+content=["']([^"']*)["']/i,
        ) ??
          head.match(
            /<meta[^>]+content=["']([^"']*)["'][^>]+name=["']description["']/i,
          ) ??
          [])[1] ?? "",
      ).trim();
      const canonicalMatch =
        head.match(
          /<link[^>]+rel=["']canonical["'][^>]+href=["']([^"']+)["']/i,
        ) ??
        head.match(
          /<link[^>]+href=["']([^"']+)["'][^>]+rel=["']canonical["']/i,
        );
      const canonical = canonicalMatch ? decodeEntities(canonicalMatch[1]) : "";
      const robotsMeta =
        head.match(
          /<meta[^>]+name=["']robots["'][^>]+content=["']([^"']*)["']/i,
        )?.[1] ?? "";
      const h1Count = (html.match(/<h1[\s>]/gi) ?? []).length;
      const jsonLdCount = (html.match(/application\/ld\+json/gi) ?? []).length;
      const ogTitle = /property=["']og:title["']/i.test(head);
      const ogImage = /property=["']og:image["']/i.test(head);
      const twitterCard = /name=["']twitter:card["']/i.test(head);
      const htmlLang = /<html[^>]+lang=["']en["']/i.test(html);

      if (/noindex/i.test(robotsMeta)) {
        addIssue("sitemap-noindex", url, "Sitemap URL declares noindex");
      }
      if (!title) {
        if (missingTitles.length < 100) missingTitles.push(url);
        addIssue("missing-title", url, "Missing <title>");
      } else {
        const list = titleMap.get(title) ?? [];
        list.push(url);
        titleMap.set(title, list);
      }
      if (!description) {
        if (missingDescriptions.length < 100) missingDescriptions.push(url);
        addIssue("missing-description", url, "Missing meta description");
      } else {
        const list = descriptionMap.get(description) ?? [];
        list.push(url);
        descriptionMap.set(description, list);
      }
      if (!canonical) {
        if (canonicalIssues.length < 100)
          canonicalIssues.push({ url, issue: "missing" });
        addIssue("canonical-missing", url, "Missing canonical link");
      } else {
        const canonicalPath = toLocalPath(canonical);
        const expectedPath = url.split("#")[0];
        if (canonicalPath !== expectedPath) {
          if (canonicalIssues.length < 100)
            canonicalIssues.push({ url, canonical, issue: "mismatch" });
          addIssue("canonical-mismatch", url, `Canonical is ${canonical}`);
        }
      }
      if (h1Count !== 1)
        addIssue("heading-h1", url, `Found ${h1Count} h1 elements`);
      if (jsonLdCount === 0)
        addIssue("structured-data", url, "No JSON-LD found");
      if (!ogTitle) addIssue("open-graph-title", url, "Missing og:title");
      if (!ogImage) addIssue("open-graph-image", url, "Missing og:image");
      if (!twitterCard) addIssue("twitter-card", url, "Missing twitter:card");
      if (!htmlLang) addIssue("html-lang", url, "Missing lang=en");

      // Collect internal links for an additional broken-link check.
      for (const match of html.matchAll(/href=["'](\/[^"'#?]*)/g)) {
        const href = match[1];
        if (
          href.startsWith("/_next/") ||
          href.startsWith("/api/") ||
          href.startsWith("/sitemaps/") ||
          /\.(?:png|jpg|jpeg|webp|svg|ico|css|js|woff2?)$/.test(href)
        )
          continue;
        internalLinks.add(href);
      }
      crawled.push({ url, status });
    } catch (error) {
      statusCounts.error = (statusCounts.error ?? 0) + 1;
      addIssue(
        "fetch-error",
        url,
        error instanceof Error ? error.message : String(error),
      );
      crawled.push({ url, status: "error" });
    }
  }
}

await Promise.all(
  Array.from(
    { length: Math.min(CONCURRENCY, Math.max(1, pageUrls.length)) },
    () => crawlWorker(),
  ),
);

for (const [title, urls] of titleMap)
  if (urls.length > 1) {
    if (duplicateTitles.length < 100) duplicateTitles.push({ title, urls });
    addIssue(
      "duplicate-title",
      urls[0],
      `Title shared by ${urls.length} URLs: ${title}`,
    );
  }
for (const [description, urls] of descriptionMap)
  if (urls.length > 1) {
    if (duplicateDescriptions.length < 100)
      duplicateDescriptions.push({ description, urls });
    addIssue(
      "duplicate-description",
      urls[0],
      `Description shared by ${urls.length} URLs: ${description.slice(0, 80)}`,
    );
  }

// Check discovered internal links that were not part of the sitemap.
const crawledPaths = new Set(crawled.map((item) => item.url));
const brokenLinks = [];
const extraLinks = Array.from(internalLinks).filter((href) => {
  const path = href.replace(/\/$/, "") || "/";
  return !crawledPaths.has(path) && !crawledPaths.has(`${path}/`);
});
let extraCursor = 0;
async function linkWorker() {
  while (extraCursor < extraLinks.length) {
    const href = extraLinks[extraCursor++];
    try {
      const response = await fetch(`${BASE}${href}`, {
        redirect: "manual",
        headers: { "User-Agent": "UtiloraPhase14SeoAudit/1.0 (+local)" },
      });
      if (response.status >= 400) {
        if (brokenLinks.length < 100)
          brokenLinks.push({ href, status: response.status });
        addIssue(
          "broken-link",
          href,
          `Internal link returned HTTP ${response.status}`,
        );
      }
    } catch {
      if (brokenLinks.length < 100) brokenLinks.push({ href, status: "error" });
      addIssue("broken-link", href, "Internal link fetch failed");
    }
  }
}
await Promise.all(Array.from({ length: 16 }, () => linkWorker()));

// Explicit noindex / unpublished boundary checks.
const boundaryChecks = [];
for (const [path, expectation] of [
  ["/search", "noindex"],
  ["/studio", "noindex"],
  ["/workspace", "noindex-or-auth"],
  ["/nonexistent-phase14-check", "404"],
]) {
  try {
    const response = await fetch(`${BASE}${path}`, { redirect: "manual" });
    const text = await response.text();
    const noindex =
      /<meta[^>]+name=["']robots["'][^>]+content=["'][^"']*noindex/i.test(text);
    const pass =
      expectation === "noindex"
        ? noindex
        : expectation === "noindex-or-auth"
          ? noindex || [301, 302, 307, 308, 401, 403].includes(response.status)
          : expectation === "404"
            ? response.status === 404
            : false;
    boundaryChecks.push({
      path,
      expectation,
      status: response.status,
      noindex,
      pass,
    });
    if (!pass)
      addIssue(
        "boundary",
        path,
        `Expected ${expectation}; got HTTP ${response.status}`,
      );
  } catch (error) {
    boundaryChecks.push({
      path,
      expectation,
      status: "error",
      noindex: false,
      pass: false,
    });
    addIssue(
      "boundary",
      path,
      error instanceof Error ? error.message : String(error),
    );
  }
}

const unpublishedSitemapPaths = Array.from(urlSet).filter((url) =>
  /^\/(studio|games|quizzes|learn|career|wellness)(\/|$)/.test(url),
);
for (const path of unpublishedSitemapPaths)
  addIssue(
    "sitemap-unpublished",
    path,
    "Unpublished/planned route present in sitemap",
  );

const result = {
  generatedAt: new Date().toISOString(),
  baseUrl: BASE,
  durationMs: Date.now() - started,
  maxPagesLimit: MAX_PAGES || null,
  pagesCrawled: crawled.length,
  sitemapFiles: sitemapFiles.length,
  sitemapUrls: totalSitemapUrls,
  sitemapFileDetails: sitemapFiles,
  duplicateSitemapUrls: duplicateUrls.slice(0, 100),
  statusCounts,
  issueCounts,
  issues,
  duplicateTitles,
  duplicateDescriptions,
  missingTitles,
  missingDescriptions,
  brokenLinks,
  canonicalIssues,
  boundaryChecks,
  unpublishedSitemapPaths,
  integrations: {
    googleSiteVerification: process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION
      ? "configured via NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION at build time"
      : "not configured (NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION unset)",
    bingSiteVerification: process.env.NEXT_PUBLIC_BING_SITE_VERIFICATION
      ? "configured via NEXT_PUBLIC_BING_SITE_VERIFICATION at build time"
      : "not configured (NEXT_PUBLIC_BING_SITE_VERIFICATION unset)",
    googleAnalytics: process.env.NEXT_PUBLIC_GA_ID
      ? "configured via NEXT_PUBLIC_GA_ID"
      : "not configured (no Google Analytics ID)",
    cloudflareWebAnalytics: process.env.NEXT_PUBLIC_CF_WEB_ANALYTICS_TOKEN
      ? "configured via NEXT_PUBLIC_CF_WEB_ANALYTICS_TOKEN"
      : "not configured (no Cloudflare Web Analytics token)",
    indexNow: process.env.INDEXNOW_KEY
      ? "INDEXNOW_KEY present"
      : "not configured (INDEXNOW_KEY unset; submission script remains dry-run)",
    searchConsole: "external account data not connected",
  },
  notes: [
    "Only local crawl + repository metadata are verified. Search Console impressions, clicks, queries and indexation are unavailable without authorized integrations.",
    "External links are not crawled; only internal links discovered on crawled pages are checked.",
    "Run against a production build served with the intended NEXT_PUBLIC_SITE_URL for final canonical verification; this script compares canonical pathnames.",
  ],
};
writeFileSync(
  "docs/seo-audit-results.json",
  `${JSON.stringify(result, null, 2)}\n`,
);
mkdirSync("apps/admin/data", { recursive: true });
writeFileSync(
  "apps/admin/data/seo-audit-results.json",
  `${JSON.stringify(result, null, 2)}\n`,
);
console.log(
  `SEO audit: ${crawled.length} pages crawled from ${sitemapFiles.length} sitemaps (${totalSitemapUrls} URLs), issues: ${JSON.stringify(issueCounts)} in ${result.durationMs} ms`,
);
