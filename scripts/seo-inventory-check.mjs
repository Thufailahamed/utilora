/**
 * Offline SEO sitemap & inventory validator for ZappyKit.
 *
 * Reads the built static sitemaps in apps/web/.next/server/app/ (or fetches
 * from a local server via --base http://127.0.0.1:5491), validates XML,
 * protocol limits (50,000 URLs / 50 MB uncompressed), uniqueness across
 * children, and optionally compares against a local GSC CSV or plain URL list.
 *
 * Usage:
 *   node scripts/seo-inventory-check.mjs
 *   node scripts/seo-inventory-check.mjs --gsc path/to/urls.csv
 */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";

const MAX_URLS = 50_000;
const MAX_BYTES = 50 * 1024 * 1024;
const SITE = (process.env.SITE_URL ?? "https://zappykit.com").replace(
  /\/$/,
  "",
);

function parseArgs(argv) {
  const opt = (name) => {
    const idx = argv.indexOf(name);
    return idx >= 0 ? argv[idx + 1] : undefined;
  };
  return { gscPath: opt("--gsc") };
}

function loadUrlList(gscPath, baseOrigin) {
  if (!gscPath) {
    return {
      synthetic: true,
      urls: [
        `${baseOrigin}/`,
        `${baseOrigin}/tools`,
        `${baseOrigin}/pdf/merge`,
        `${baseOrigin}/status`,
        `${baseOrigin}/tech/smartwatches`,
        `${baseOrigin}/discover/site/krita`,
        `${baseOrigin}/nonexistent-legacy-route`,
      ],
    };
  }
  const raw = readFileSync(resolve(gscPath), "utf8");
  const urls = raw
    .split(/\r?\n/)
    .map((line) => line.split(",")[0]?.trim().replace(/^"|"$/g, ""))
    .filter((cell) => cell && /^https?:\/\//i.test(cell));
  return { synthetic: false, urls };
}

function extractLocs(xml) {
  return [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) =>
    m[1]
      .replaceAll("&amp;", "&")
      .replaceAll("&lt;", "<")
      .replaceAll("&gt;", ">")
      .replaceAll("&quot;", '"')
      .replaceAll("&apos;", "'"),
  );
}

function main() {
  const root = resolve("apps/web/.next/server/app");
  const indexFile = join(root, "sitemap.xml.body");
  if (!existsSync(indexFile)) {
    console.error(
      "Missing apps/web/.next/server/app/sitemap.xml.body. Run build first.",
    );
    process.exit(1);
  }
  const indexXml = readFileSync(indexFile, "utf8");
  const sitemapsDir = join(root, "sitemaps");
  const bodyFiles = existsSync(sitemapsDir)
    ? readdirSync(sitemapsDir).filter((f) => f.endsWith(".xml.body"))
    : [];

  const seen = new Set();
  const duplicates = [];
  const errors = [];
  const summary = [];
  let detectedOrigin = SITE;

  if (!indexXml.includes("<sitemapindex"))
    errors.push("Root sitemap index missing <sitemapindex>");

  for (const file of bodyFiles) {
    const xml = readFileSync(join(sitemapsDir, file), "utf8");
    const bytes = Buffer.byteLength(xml, "utf8");
    const locs = extractLocs(xml);
    if (locs.length > MAX_URLS)
      errors.push(`${file}: ${locs.length} entries exceeds ${MAX_URLS}`);
    if (bytes > MAX_BYTES)
      errors.push(`${file}: ${bytes} bytes exceeds ${MAX_BYTES}`);
    if (!xml.includes("<urlset")) errors.push(`${file}: missing <urlset>`);

    for (const loc of locs) {
      if (seen.size === 0) {
        try {
          detectedOrigin = new URL(loc).origin;
        } catch {}
      }
      if (seen.has(loc)) duplicates.push(loc);
      seen.add(loc);
    }
    summary.push({
      file: file.replace(/\.body$/, ""),
      count: locs.length,
      bytes,
    });
  }

  const { synthetic, urls } = loadUrlList(
    parseArgs(process.argv.slice(2)).gscPath,
    detectedOrigin,
  );
  const intentionalExclusions = new Set([
    `${detectedOrigin}/status`,
    `${detectedOrigin}/tech/smartwatches`,
    `${detectedOrigin}/discover/site/krita`,
  ]);
  const classification = {
    exactMatches: [],
    intentionalExclusions: [],
    missing: [],
  };
  for (const url of urls) {
    if (seen.has(url)) classification.exactMatches.push(url);
    else if (intentionalExclusions.has(url))
      classification.intentionalExclusions.push(url);
    else classification.missing.push(url);
  }

  console.log(
    JSON.stringify(
      {
        detectedOrigin,
        sitemapFiles: bodyFiles.length,
        uniqueLocations: seen.size,
        duplicates: duplicates.length,
        errors,
        gscComparison: { synthetic, ...classification },
        sitemaps: summary.slice(0, 15),
      },
      null,
      2,
    ),
  );
  if (errors.length > 0 || duplicates.length > 0) process.exitCode = 1;
}

main();
