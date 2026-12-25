#!/usr/bin/env node
/** Generates docs/PAGE_INVENTORY.md and docs/page-inventory.json. */
import {
  pages as osPages,
  repos as osRepos,
  pathFor,
  guide,
} from "../packages/tool-registry/opensource/index.ts";
import {
  DESIGN_CATEGORIES,
  LISTED,
} from "../packages/tool-registry/design/index.ts";
import { HOME_CATEGORIES } from "../packages/tool-registry/home/index.ts";
import { FOLDERS } from "../packages/tool-registry/folders/index.ts";
import { COLLECTIONS } from "../packages/tool-registry/gradients/index.ts";
import { readFileSync, writeFileSync } from "node:fs";
import { designs } from "../packages/tool-registry/templates.ts";
import { execFileSync } from "node:child_process";

import {
  sites,
  pages as discoverPages,
  guides,
  pathFor as sitePath,
} from "../packages/tool-registry/discover/index.ts";
const playGames = JSON.parse(
  readFileSync(
    new URL("../apps/web/lib/play/registry.generated.json", import.meta.url),
  ),
);
const playCategories = [...new Set(playGames.map((game) => game.category))];
const playCollections = [
  "daily-challenges",
  "five-minute-breaks",
  "two-player",
  "relaxing",
  "classics",
  "brain-training",
];
const pages = [];
const web = (name, route, division, extra = {}) => {
  pages.push({
    name,
    route,
    platform: "Web",
    division,
    parentNavigation: "Header / category navigation",
    auth: "Guest",
    status: "Fully functional",
    dataDependencies: "Canonical tool registry (static)",
    availableActions: "View",
    seoEligibility: "Indexable",
    testCoverage: "Route sweep (Playwright)",
    knownLimitations: "None identified",
    ...extra,
  });
};

/* Utilora Play */
for (const [name, route] of [
  ["Play home", "/play"],
  ["All games", "/play/games"],
  ["Game credits", "/play/credits"],
  ["Game licensing", "/play/licensing"],
  ["Favorite games", "/play/favorites"],
  ["Recently played games", "/play/recent"],
  ["Daily challenges", "/play/daily"],
  ["Play profile", "/play/profile"],
  ["Game leaderboards", "/play/leaderboards"],
  ["Play privacy and community rules", "/play/policies"],
  ...playCategories.map((id) => [
    `Play category: ${id}`,
    `/play/category/${id}`,
  ]),
  ...playCollections.map((slug) => [
    `Play collection: ${slug}`,
    `/play/collection/${slug}`,
  ]),
  ...playGames.map((game) => [`Play ${game.title}`, `/play/${game.slug}`]),
])
  web(name, route, "Play", {
    parentNavigation: "Header → Play",
    dataDependencies: "Play registry (static), browser storage",
    testCoverage:
      "apps/play-games/scripts/smoke.mjs, smoke-features.mjs, tests/play-*.test.ts",
    seoEligibility: /favorites|recent|profile|leaderboards/.test(route)
      ? "noindex"
      : "Indexable",
  });

/* Utilora Deals */
for (const [name, route] of [
  ["Deals home", "/deals"],
  ["All offers", "/deals/browse"],
  ["Free Radar", "/deals/free"],
  ["Live PC game prices", "/deals/pc-games"],
  ["Offer search", "/deals/search"],
  ["Offer page", "/deals/[slug]"],
  ["Offer category", "/deals/category/[slug]"],
  ["Stores", "/deals/stores"],
  ["Store page", "/deals/store/[slug]"],
  ["Offer collections", "/deals/collections"],
  ["Offer collection", "/deals/collection/[slug]"],
  ["Offers by country", "/deals/countries"],
  ["Country page", "/deals/country/[code]"],
  ["Product prices", "/deals/product/[slug]"],
  ["Buying guides", "/deals/guides"],
  ["Buying guide", "/deals/guides/[slug]"],
  ["How Deals works", "/deals/how-it-works"],
  ["Submit an offer", "/deals/submit"],
  ["Saved offers", "/deals/saved"],
  ["Offer alerts", "/deals/alerts"],
  ["Deals profile", "/deals/profile"],
  ["Newsletter", "/deals/newsletter"],
  ["Merchant area", "/deals/merchant"],
  ["Staff desk", "/deals/desk"],
])
  web(name, route, "Deals", {
    parentNavigation: "Header / Deals",
    dataDependencies: "Deals API (D1)",
    testCoverage: "e2e/deals.spec.ts, apps/api/deals.test.ts",
    seoEligibility:
      /search|saved|alerts|profile|product|merchant|desk|submit/.test(route)
        ? "Noindex"
        : "Indexable",
    knownLimitations:
      "Email, merchant pictures and affiliate feeds need configuration",
  });

/* Utilora Tech */
for (const [name, route] of [
  ["Tech home", "/tech"],
  ["Product category", "/tech/[category]"],
  ["Product page", "/tech/products/[slug]"],
  ["Tech search", "/tech/search"],
  ["Comparisons", "/tech/compare"],
  ["Comparison", "/tech/compare/[slug]"],
  ["Benchmarks", "/tech/benchmarks"],
  ["Benchmark list", "/tech/benchmarks/[kind]"],
  ["Rankings", "/tech/rankings"],
  ["Category ranking", "/tech/rankings/[category]"],
  ["Product finder", "/tech/finder"],
  ["Products under a price", "/tech/best/[slug]"],
  ["Brands", "/tech/brands"],
  ["Brand page", "/tech/brands/[slug]"],
  ["PC builder", "/tech/pc-builder"],
  ["PC build", "/tech/pc-builder/[id]"],
  ["Compatibility check", "/tech/compatibility"],
  ["AI hardware", "/tech/ai-hardware"],
  ["AI models", "/tech/ai-models"],
  ["AI model", "/tech/ai-models/[slug]"],
  ["Game requirements", "/tech/games"],
  ["Game requirement check", "/tech/games/[slug]"],
  ["Tech calculators", "/tech/tools"],
  ["Tech calculator", "/tech/tools/[slug]"],
  ["Tech guides", "/tech/guides"],
  ["Tech guide", "/tech/guides/[slug]"],
  ["Tech glossary", "/tech/glossary"],
  ["Glossary term", "/tech/glossary/[slug]"],
  ["Tech prices", "/tech/deals"],
  ["Saved products and devices", "/tech/saved"],
  ["Embed code", "/tech/embed"],
  ["Tech methods and policies", "/tech/about/[slug]"],
  ["Tech photo credits", "/tech/about/photos"],
])
  web(name, route, "Tech", {
    parentNavigation: "Header / Tech",
    dataDependencies: "Static catalogue, Tech API (D1) for prices and profiles",
    testCoverage: "e2e/tech.spec.ts, tests/tech.test.ts, apps/api/tech.test.ts",
    seoEligibility: /search|saved|deals|best|embed/.test(route)
      ? "Noindex"
      : "Indexable",
    knownLimitations: "Prices need an agreement with a shop",
  });

/* Core product and discovery */
web("Homepage", "/", "Core", {
  parentNavigation: "Logo",
  dataDependencies: "Tool registry, editorial collections, local recents",
  availableActions:
    "Search, jump to tools/categories/collections, open agent/developer/mobile sections",
  testCoverage:
    "Axe (desktop + mobile), responsive overflow 320–1920, route sweep, internal links",
});
web("Tools directory", "/tools", "Core", {
  parentNavigation: "Primary navigation → Tools; footer",
  dataDependencies:
    "Tool registry, favorites/recents (local), URL filter state",
  availableActions:
    "Search, filter category/subcategory/platform/offline/favorites, sort, grid/list, paginate, favorite",
  seoEligibility: "Indexable (dynamic route)",
  testCoverage:
    "E2E URL state/filters/views (desktop + mobile), axe, responsive overflow, route sweep",
});
web("Universal search results", "/search", "Core", {
  parentNavigation: "Header search / command palette",
  dataDependencies: "Tool registry, recent searches (local), URL query state",
  availableActions:
    "Search, filter category/platform, sort, highlight, favorite, clear/reset",
  seoEligibility: "Noindex, follow",
  testCoverage: "E2E search/highlight/empty, responsive overflow, route sweep",
});
web("Command palette", "Global overlay (Cmd/Ctrl+K)", "Core", {
  parentNavigation: "Header search, mobile search icon, homepage hero search",
  dataDependencies:
    "Tool registry, category data, favorites/recents/recent searches (local)",
  availableActions:
    "Keyboard search, grouped results, launch tool/page, repeat recent search",
  seoEligibility: "Not a route",
  testCoverage: "E2E keyboard open/search/Enter/Escape",
});
web("Collections index", "/collections", "Discovery", {
  parentNavigation: "Mega menu, homepage, footer",
  dataDependencies: "Editorial collections + registry",
  availableActions: "Browse curated collections, open detail",
  testCoverage: "Route sweep, responsive overflow",
});
web("Collection detail (8 collections)", "/collections/[slug]", "Discovery", {
  parentNavigation: "Collections index / homepage / mega menu",
  dataDependencies: "Editorial collections, registry tools",
  availableActions:
    "View action collection tools, open tool pages, open other collections",
  testCoverage: "Route sweep for all 8 slugs, internal-link check",
});

/* Product categories */
const categoryRows = [
  [
    "PDF",
    "/pdf",
    "documents",
    "Fully functional",
    "Indexable",
    "Metadata inspection, page preview, extraction and rotation tools; compression/OCR/editing deferred",
  ],
  [
    "Image",
    "/image",
    "images",
    "Fully functional",
    "Indexable",
    "80 image tools: convert (incl. HEIC to JPG/PNG), compress, resize/crop, edit, creative, social, inspection/privacy, OCR; neural AI models and more limits documented",
  ],
  [
    "Video",
    "/video",
    "standard",
    "Fully functional",
    "Indexable",
    "Audio/video metadata inspection tool; trimming/transcoding deferred",
  ],
  [
    "Audio",
    "/audio",
    "standard",
    "Planned",
    "Noindex, follow",
    "No audio tools published; media metadata inspector lives under Video",
  ],
  [
    "Text",
    "/text",
    "standard",
    "Fully functional",
    "Indexable",
    "Counting, statistics, readability, case, cleaning, manipulation, extraction, comparison, encoding, Markdown and speech-plan tools; see TEXT_CAPABILITY_MATRIX.md",
  ],
  [
    "Files",
    "/files",
    "documents",
    "Fully functional",
    "Indexable",
    "ZIP/GZIP/TAR archives, file inspection and checksums, renaming plans, split/join, Base64/hex, binary viewer/editor, CSV/TSV/XLSX and TXT/DOCX conversion; see FILE_CAPABILITY_MATRIX.md",
  ],
  [
    "Calculators",
    "/calculators",
    "calculators",
    "Fully functional",
    "Indexable",
    "399 published calculators across mathematics, science, engineering, construction, statistics and everyday topics",
  ],
  [
    "Converters",
    "/converters",
    "standard",
    "Fully functional",
    "Indexable",
    "150 conversion capabilities across 17 converter tools; universal search, batch, tables and currency provider disclosure",
  ],
  [
    "Developer",
    "/developer",
    "developer",
    "Fully functional",
    "Indexable",
    "Four developer tools",
  ],
  [
    "Generators",
    "/generators",
    "standard",
    "Fully functional",
    "Indexable",
    "QR and UUID generators",
  ],
  [
    "Creative studio",
    "/studio",
    "studio",
    "Planned",
    "Noindex, follow",
    "Application-style preview; no studio editors",
  ],
  [
    "Finance",
    "/finance",
    "calculators",
    "Fully functional",
    "Indexable",
    "100 financial calculators across eight groups: investing, loans, mortgages, savings/retirement, stocks, salary/tax, business and personal finance; charts, saved scenarios, CSV/JSON/PDF reports and seven workflows",
  ],
  [
    "Learn",
    "/learn",
    "learning",
    "Planned",
    "Noindex, follow",
    "Shows real study tools and planned learning preview",
  ],
  [
    "Games",
    "/games",
    "games",
    "Planned",
    "Noindex, follow",
    "Discovery foundation with no games or fake cards",
  ],
  [
    "Quizzes",
    "/quizzes",
    "learning",
    "Planned",
    "Noindex, follow",
    "No quizzes published",
  ],
  [
    "Explore",
    "/explore",
    "discovery (dedicated page)",
    "Fully functional",
    "Indexable",
    "Dedicated discovery hub overrides dynamic category boundary",
  ],
  [
    "Career",
    "/career",
    "standard",
    "Planned",
    "Noindex, follow",
    "No tools published",
  ],
  [
    "Daily",
    "/daily",
    "calculators",
    "Fully functional",
    "Indexable",
    "100 everyday utilities across ten groups: time, productivity, calendar, travel, shopping, household, cooking, family, decisions and digital lists; interactive local workspaces, a personal dashboard and eight workflows",
  ],
  [
    "Wellness",
    "/wellness",
    "standard",
    "Planned",
    "Noindex, follow",
    "No tools published",
  ],
];
for (const [key, name] of Object.entries(discoverPages))
  web(name, "/discover" + (key === "home" ? "" : "/" + key), "Discover", {
    parentNavigation: "Header / Discover",
    status:
      key === "submit" || key === "trending"
        ? "Requires external configuration"
        : "Fully functional",
    availableActions: "Browse, filter, save and compare resources",
    testCoverage: "Selected desktop and mobile Chrome journeys",
    dataDependencies: "Reviewed website snapshot, local workspace, optional D1",
    seoEligibility: [
      "home",
      "inspiration",
      "collections",
      "categories",
      "free",
      "interactive",
    ].includes(key)
      ? "Indexable"
      : "Noindex",
    knownLimitations: "Submissions and engagement require API configuration",
  });
for (const site of sites)
  web(site.name, sitePath(site), "Discover", {
    parentNavigation: "Discover",
    availableActions: "Visit, save, compare and share",
    testCoverage: "Catalog invariants and selected Chrome profiles",
    dataDependencies: "Editorial snapshot",
    seoEligibility: guides[site.slug] ? "Indexable" : "Noindex",
  });
for (const [key, name] of Object.entries(osPages))
  web(
    name,
    key === "home" ? "/opensource" : "/opensource/" + key,
    "Open source",
    {
      dataDependencies: "GitHub REST snapshot, local library",
      seoEligibility: key === "home" ? "Indexable" : "Noindex",
      testCoverage: "Selected Chrome journeys",
      knownLimitations: "Only observed history and selected guides",
    },
  );
for (const r of osRepos)
  web(r.name, pathFor(r), "Open source", {
    dataDependencies: "Public GitHub REST metadata",
    seoEligibility: guide(r) ? "Indexable" : "Noindex",
    testCoverage: "Catalog invariants, selected Chrome journeys",
    knownLimitations: guide(r) ? "Setup not executed" : "Metadata only",
  });
web("Template library", "/templates", "Templates", {
  dataDependencies:
    "Generated design summaries, official form links and verified first-page previews; favorites, local collections and recents stay local",
  availableActions:
    "Search, filter category/subcategory/style/collection/language/size/orientation/pages/format, favorite, add to local collection preview editable designs and open official agency forms",
  testCoverage: "Phase 15 Playwright, layout sweep",
});
for (const d of designs) {
  const imported = Boolean(d.sourceId && d.sourceId !== "utilora-original");
  web(d.title, "/templates/" + d.id, "Templates", {
    parentNavigation: "Template library",
    dataDependencies: imported
      ? "Versioned imported definition, license evidence, attribution metadata and optional local draft"
      : "Versioned original Utilora definition and optional local draft",
    availableActions:
      "Preview, inspect attribution/license/conversion notes, edit, save locally, export " +
      d.formats.join(", "),
    testCoverage: "Phase 15 preview generation and browser checks",
    knownLimitations: imported
      ? `${d.conversionLimitations?.[0] ?? "Converted from a licensed source."} PDF uses standard Latin fonts.`
      : "PDF uses standard Latin fonts. Raster and SVG exports cover the current page.",
  });
}
const gradientCatalog = JSON.parse(
  readFileSync(
    new URL(
      "../packages/tool-registry/gradients/catalog.json",
      import.meta.url,
    ),
    "utf8",
  ),
);
const gradientPage = (name, route, extra = {}) =>
  web(name, route, "Gradients", {
    parentNavigation: "Gradient library",
    dataDependencies: "Imported gradient catalog and local favorites",
    availableActions: "Search, preview, copy and download",
    testCoverage: "Gradient Playwright",
    ...extra,
  });
gradientPage("Gradient library", "/gradients");
gradientPage("Gradient sources and licences", "/gradients/sources");
for (const { slug } of COLLECTIONS)
  gradientPage(
    `Gradient collection: ${slug}`,
    `/gradients/collections/${slug}`,
  );
for (const g of gradientCatalog)
  gradientPage(g.name, `/gradients/${g.id}`, {
    seoEligibility: g.rich ? "Indexable" : "Noindex, follow",
  });
const folderPage = (name, route) =>
  web(name, route, "Folder icons", {
    parentNavigation: "Folder Studio",
    dataDependencies: "Folder catalog and rendered icon files",
    availableActions: "Search, recolour, add a symbol, download, bulk ZIP",
    testCoverage: "Folder Playwright and unit tests",
  });
folderPage("Folder Studio", "/folders");
for (const f of FOLDERS) folderPage(`${f.name} folder`, `/folders/${f.id}`);
const designPage = (name, route, extra = {}) =>
  web(name, route, "Design resources", {
    parentNavigation: "Design resources",
    dataDependencies: "Imported design library files and local favorites",
    availableActions: "Search, preview, copy and download",
    testCoverage: "Design Playwright",
    ...extra,
  });
designPage("Design resources", "/design");
for (const c of ["collections", "sources"])
  designPage(`Design ${c}`, `/design/${c}`);
for (const c of ["search", "favorites"])
  designPage(`Design ${c}`, `/design/${c}`, {
    seoEligibility: "Noindex, follow",
  });
designPage("Web effects", "/design/effects");
designPage("Web effects: one page per effect", "/design/effects/[id]", {
  availableActions:
    "Play, pause, restart, change settings, copy code, download HTML, save",
});
for (const c of DESIGN_CATEGORIES)
  designPage(`Design ${c.slug}`, `/design/${c.slug}`);
for (const c of LISTED)
  designPage(`Design ${c}: one page per resource`, `/design/${c}/[id]`, {
    seoEligibility: "Indexable when the record has enough detail",
  });
for (const s of JSON.parse(
  readFileSync(
    new URL("../packages/tool-registry/design/sets.json", import.meta.url),
    "utf8",
  ),
))
  designPage(`${s.name} ${s.category}`, `/design/${s.category}/${s.id}`);
for (const [, slug] of readFileSync(
  new URL("../apps/web/lib/design-collections.ts", import.meta.url),
  "utf8",
).matchAll(/slug: "([^"]+)"/g))
  designPage(`Design collection: ${slug}`, `/design/collections/${slug}`);
const homePage = (name, route, extra = {}) =>
  web(name, route, "Utilora Home", {
    parentNavigation: "Utilora Home",
    dataDependencies: "Imported home library files and browser storage",
    availableActions: "Search, filter, save, compare and download",
    testCoverage: "Home Playwright and unit tests",
    ...extra,
  });
homePage("Utilora Home", "/home");
homePage("Room planner", "/home/planner", {
  dataDependencies: "Plans in browser storage and home library models",
  availableActions: "Draw, furnish, view in 3D and export",
});
for (const c of ["calculators", "collections", "sources"])
  homePage(`Home ${c}`, `/home/${c}`);
for (const c of ["projects", "compare", "search"])
  homePage(`Home ${c}`, `/home/${c}`, { seoEligibility: "Noindex, follow" });
for (const c of HOME_CATEGORIES) {
  homePage(`Home ${c.slug}`, `/home/${c.slug}`);
  homePage(`Home ${c.slug}: one page per entry`, `/home/${c.slug}/[id]`, {
    seoEligibility: "Indexable when the record has enough detail",
  });
}
for (const slug of Object.keys(
  JSON.parse(
    readFileSync(
      new URL(
        "../packages/tool-registry/home/collections.json",
        import.meta.url,
      ),
      "utf8",
    ),
  ),
))
  homePage(`Home collection: ${slug}`, `/home/collections/${slug}`);
const converterPairSource = readFileSync(
  new URL("../apps/web/lib/converter-pairs.ts", import.meta.url),
  "utf8",
);
const converterPairSlugs = [
  ...converterPairSource.matchAll(/slug: "([^"]+)"/g),
].map((match) => match[1]);
for (const slug of converterPairSlugs) {
  web(
    `${slug.replaceAll("-", " ")} pair`,
    `/converters/pairs/${slug}`,
    "Product categories",
    {
      parentNavigation: "Converters landing page / related pairs",
      dataDependencies: "Canonical conversion engine + converter UI metadata",
      availableActions:
        "Convert, swap, adjust precision, copy, download, open related pairs",
      testCoverage: "Phase 7 converter journeys + route sweep",
    },
  );
}

for (const [name, route, template, status, seo, limitation] of categoryRows) {
  const isExplore = route === "/explore";
  web(
    isExplore ? "Explore product map" : `${name} category`,
    route,
    "Product categories",
    {
      parentNavigation: isExplore
        ? "Footer, mega menu, homepage"
        : "Mega menus, Explore, footer (live only)",
      dataDependencies: isExplore
        ? "Canonical categories, registry counts, editorial collections, recent categories (local)"
        : "Canonical category registry, tools for category",
      status,
      availableActions: isExplore
        ? "Browse live/planned divisions, open published categories, open collections"
        : status === "Fully functional"
          ? "Scoped search, subcategory/task filters, tool cards, related categories"
          : "Read planned structure, continue to live categories/tools",
      seoEligibility: seo,
      testCoverage:
        isExplore || route === "/image" || route === "/calculators"
          ? "Axe, responsive overflow, category/search E2E, route sweep"
          : "Route sweep" +
            (seo.startsWith("Noindex")
              ? ", noindex assertion (sample), empty-state structure"
              : ""),
      knownLimitations: isExplore
        ? "Dedicated discovery hub; registry category entry remains a discovery template, not a tool division"
        : limitation +
          (template !== "standard" ? `; template: ${template}` : ""),
    },
  );
}

/* Subcategories */
web(
  "Subcategory pages (30 populated routes)",
  "/topics/[category]/[topic]",
  "Product categories",
  {
    parentNavigation: "Category task/subcategory cards and tool topic chips",
    dataDependencies:
      "Canonical category registry, subcategory metadata, tools for topic",
    availableActions:
      "Browse published tools for a subcategory, open tools, switch to sibling subcategories, return to category",
    seoEligibility: "Indexable (+ BreadcrumbList/CollectionPage JSON-LD)",
    testCoverage:
      "Route sweep for all 33 routes, 404 checks, navigation E2E, JSON-LD E2E, offline subcategory test, axe, responsive overflow",
    knownLimitations:
      "Only populated subcategories of live categories exist; planned subcategories remain labelled on category pages",
  },
);

/* Tools */
const registrySnapshot = JSON.parse(
  execFileSync(
    process.execPath,
    [
      "--experimental-strip-types",
      "--input-type=module",
      "-e",
      'import { registry, getSubcategoryRoutes } from "./packages/tool-registry/index.ts"; console.log(JSON.stringify({ tools: registry.map((t) => ({ id: t.id, name: t.name, slug: t.slug, category: t.category, remote: t.platforms.includes("api"), mobile: t.platforms.includes("ios") })), subcategoryRoutes: getSubcategoryRoutes().length }));',
    ],
    { encoding: "utf8" },
  ),
);
const pdfTools = registrySnapshot.tools.filter(
  (tool) => tool.category === "pdf",
);
const pdfToolRows = pdfTools.map((tool) => [
  tool.id,
  tool.name,
  `/pdf/${tool.slug}`,
  "Phase 3 PDF",
  "Fully functional",
]);
const imageTools = registrySnapshot.tools.filter(
  (tool) => tool.category === "image",
);
const imageToolRows = imageTools.map((tool) => [
  tool.id,
  tool.name,
  `/image/${tool.slug}`,
  "Phase 4 image",
  "Fully functional",
]);
const calculatorTools = registrySnapshot.tools.filter(
  (tool) =>
    tool.category === "calculators" && tool.id !== "percentage_calculator",
);
const calculatorToolRows = calculatorTools.map((tool) => [
  tool.id,
  tool.name,
  `/calculators/${tool.slug}`,
  "calculator",
  "Fully functional",
]);
const mobileToolIds = new Set(
  registrySnapshot.tools.filter((tool) => tool.mobile).map((tool) => tool.id),
);
const subcategoryRouteCount = registrySnapshot.subcategoryRoutes;

const tools = [
  [
    "percentage_calculator",
    "Percentage calculator",
    "/calculators/percentage",
    "calculator",
    "Fully functional",
  ],
  [
    "unit_converter",
    "Unit converter",
    "/converters/length",
    "converter",
    "Fully functional",
  ],
  [
    "word_counter",
    "Word and character counter",
    "/text/word-counter",
    "text workspace",
    "Fully functional",
  ],
  [
    "json_formatter",
    "JSON formatter and validator",
    "/developer/json-formatter",
    "code editor",
    "Fully functional",
  ],
  [
    "qr_generator",
    "QR code generator",
    "/generators/qr-code",
    "generator",
    "Fully functional",
  ],
  [
    "sha256_checksum",
    "SHA-256 checksum generator",
    "/developer/sha256",
    "file/code",
    "Fully functional",
  ],
  [
    "uuid_generator",
    "UUID generator",
    "/generators/uuid",
    "generator",
    "Fully functional",
  ],
  [
    "base64_converter",
    "Base64 encoder and decoder",
    "/developer/base64",
    "code editor",
    "Fully functional",
  ],
  [
    "url_converter",
    "URL encoder and decoder",
    "/developer/url-encoder",
    "code editor",
    "Fully functional",
  ],
  [
    "csv_inspector",
    "CSV structure inspector",
    "/files/csv-inspector",
    "document/file",
    "Fully functional",
  ],
  [
    "text_diff",
    "Text difference analyzer",
    "/text/text-diff",
    "text workspace",
    "Fully functional",
  ],
  ...pdfToolRows,
  ...imageToolRows,
  ...calculatorToolRows,
  [
    "archive_zip_creator",
    "ZIP archive creator",
    "/files/zip-creator",
    "Phase 2 file",
    "Fully functional",
  ],
  [
    "archive_zip_inspector",
    "ZIP archive inspector",
    "/files/zip-inspector",
    "Phase 2 file",
    "Fully functional",
  ],
  [
    "csv_to_json",
    "CSV to JSON converter",
    "/files/csv-to-json",
    "Phase 2 data",
    "Fully functional",
  ],
  [
    "json_to_csv",
    "JSON to CSV converter",
    "/files/json-to-csv",
    "Phase 2 data",
    "Fully functional",
  ],
  [
    "text_encoding_converter",
    "Text encoding converter",
    "/text/encoding-converter",
    "Phase 2 text",
    "Fully functional",
  ],
  [
    "media_metadata_inspector",
    "Audio and video metadata inspector",
    "/video/media-metadata-inspector",
    "Phase 2 media",
    "Fully functional",
  ],
];
const phase2Templates = new Set([
  "Phase 2 PDF",
  "Phase 3 PDF",
  "Phase 4 image",
  "Phase 2 image",
  "Phase 2 file",
  "Phase 2 data",
  "Phase 2 text",
  "Phase 2 media",
]);
for (const [id, name, route, template, status] of tools) {
  web(`${name} (${id})`, route, "Tool pages", {
    parentNavigation: "Tools directory, category page, related tools, search",
    status,
    dataDependencies:
      "Canonical registry contract, shared runtime, local favorites/recents/collections (browser)",
    availableActions: phase2Templates.has(template)
      ? "Choose example/files with drag-drop or picker, local signature validation, run with real/indeterminate progress and cancel, preview results, download, save metadata, transfer to compatible tool; single-file tools expose local batch panel"
      : "Fill example, validate, run, cancel while busy, reset, copy, download, save result, share, favorite, save to collection",
    seoEligibility: "Indexable",
    testCoverage:
      route === "/calculators/percentage"
        ? "E2E run/favorite/save/download, JSON-LD structured data, axe (desktop + mobile), offline visited tool, responsive overflow, registry tests"
        : template === "Phase 4 image"
          ? "Phase 4 image engine/tool/workflow/CLI/tooling tests; Playwright image home, converter, compressor, crop, background, privacy, metadata, palette, compare, OCR, creative, bulk, image-to-PDF transfer, mobile axe/responsive; registry example execution; JSON-LD audit"
          : phase2Templates.has(template)
            ? "Phase 2 engine/workflow tests; Playwright run/preview/download/transfer/batch/axe/responsive; route sweep; registry example execution; JSON-LD audit"
            : "Registry execution tests; category/tool route sweep; JSON-LD metadata audit; specialized renderer manual review",
    knownLimitations:
      template === "Phase 3 PDF"
        ? `Template: Phase 3 PDF; local-first engine (PDF.js/pdf-lib/Canvas/Tesseract.js); 16 MB input cap and 500-page cap; OCR 50 pages/run with English model only; Canvas/OCR/Office tools are not remotely exposed; remote API execution requires an authorized key`
        : template === "Phase 4 image"
          ? `Template: Phase 4 image; local-first image-engine (Canvas/Skia + pure PNG/JPEG + lazy WASM AVIF/MozJPEG/OxiPNG + OCR); 16 MB/16 MP/12,000 px caps; classical background/inpaint/upscale with documented limits; 7 Worker-feasible tools exposed to remote API/MCP; HEIC conversion blocked; remote execution requires an authorized key`
          : template === "calculator"
            ? `Template: calculator; local-first pure computation in @utilora/calculator-engine; 10 s timeout; numeric results use IEEE-754 doubles and are rounded for display; educational results are not professional advice; remote execution requires an authorized key`
            : phase2Templates.has(template)
              ? `Template: ${template}; local-first processing; 16 MB file cap (legacy tools 1 MB); WebP encode browser-only; remote execution requires authorized key/R2 configuration`
              : `Template: ${template}; file inputs limited to 1 MB; remote execution requires operator-issued key`,
  });
}

/* Workspace */
const workspace = [
  [
    "Workspace overview",
    "/workspace",
    "Overview of local favorites, recents, saved results, collections, files, projects, workflows, downloads",
    "Local counts from localStorage/IndexedDB",
  ],
  [
    "Workspace favorites",
    "/workspace/favorites",
    "Search, filter, sort and unstar favorites",
    "Favorites (localStorage)",
  ],
  [
    "Workspace recent tools",
    "/workspace/recent",
    "Search, filter, remove individual entries, clear with confirmation; respects privacy toggle",
    "Recent tool IDs (localStorage), settings",
  ],
  [
    "Workspace saved calculations",
    "/workspace/saved",
    "Search, sort, view, copy, download, rename, delete with confirmation",
    "IndexedDB items store",
  ],
  [
    "Workspace collections",
    "/workspace/collections",
    "Create, rename, search, add/remove tools, delete with confirmation",
    "Collections (localStorage) + registry",
  ],
  [
    "Workspace saved files",
    "/workspace/files",
    "Add local file (max 1 MB/25 files), search, download, rename, delete with confirmation",
    "IndexedDB files store",
  ],
  [
    "Workspace projects",
    "/workspace/projects",
    "Create, edit, pin/unpin tools, search, delete with confirmation",
    "Projects (localStorage) + registry",
  ],
  [
    "Workspace workflows",
    "/workspace/workflows",
    "List built-in + saved workflows, open runner/history, delete saved workflow",
    "Local workflow definitions and run metadata",
  ],
  [
    "Workspace downloads",
    "/workspace/downloads",
    "Search export history, open source tool, clear history with confirmation",
    "Download metadata (localStorage)",
  ],
  [
    "Workspace settings",
    "/workspace/settings",
    "Embedded local settings panel",
    "localStorage + IndexedDB + Cache API",
  ],
  [
    "Favorites shortcut page",
    "/favorites",
    "Preserved legacy URL rendering favorites view",
    "Favorites (localStorage)",
  ],
  [
    "Recent shortcut page",
    "/recent",
    "Preserved legacy URL rendering recent view",
    "Recents (localStorage)",
  ],
];
for (const [name, route, actions, data] of workspace) {
  web(name, route, "Personal workspace", {
    parentNavigation: "Workspace tab row (also on /favorites and /recent)",
    auth: "Guest (local device only)",
    dataDependencies: data,
    availableActions: actions,
    seoEligibility: "Noindex, nofollow",
    testCoverage:
      route === "/workspace" ||
      route === "/workspace/downloads" ||
      route === "/workspace/saved"
        ? "E2E workspace saved/download flows, route sweep, responsive overflow"
        : route === "/workspace/collections" ||
            route === "/workspace/files" ||
            route === "/workspace/projects"
          ? "E2E collection/file/project CRUD, route sweep"
          : "Route sweep; rendered in browser QA",
    knownLimitations:
      "Data is browser-local; no account sync or export/import bundle yet",
  });
}

/* Workflows */
const workflows = [
  ["Workflows overview", "/workflows", "Fully functional", "Indexable"],
  [
    "Workflow templates",
    "/workflows/templates",
    "Fully functional",
    "Indexable",
  ],
  [
    "My workflows",
    "/workflows/my-workflows",
    "Fully functional",
    "Noindex, follow",
  ],
  ["New workflow", "/workflows/new", "Fully functional", "Noindex, nofollow"],
  [
    "Workflow detail / runner",
    "/workflows/[id]",
    "Fully functional",
    "Indexable for built-in json-checksum; saved IDs handled client-side",
  ],
  [
    "Workflow execution history",
    "/workflows/[id]/executions",
    "Fully functional",
    "Noindex, nofollow",
  ],
  [
    "Image workflow runner",
    "/workflows/run/[workflowId]",
    "Fully functional",
    "Indexable for 6 built-in image workflows",
  ],
];
for (const [name, route, , seo] of workflows) {
  web(name, route, "Workflows", {
    parentNavigation: "Workflow tabs / workspace",
    dataDependencies:
      "Shared workflow engine; image-engine; browser temp references; local workflow definitions and run metadata",
    availableActions:
      "Discover templates, create named local workflow, run format+checksum, run 6 image workflows with upload/progress/cancel/download, inspect/clear run metadata history",
    seoEligibility: seo,
    testCoverage:
      route === "/workflows/run/[workflowId]"
        ? "E2E desktop upload/run/download for website optimization and document preparation workflows; mobile axe/overflow; route sweep"
        : route === "/workflows/new" ||
            route === "/workflows/[id]" ||
            route.includes("executions")
          ? "E2E create/run/history/clear flow; route sweep"
          : "Route sweep; rendered in browser QA",
    knownLimitations:
      "Website runner executes the JSON template and 6 image workflows; PDF workflows remain engine/CLI-only, no visual editor, branching or triggers",
  });
}

/* Developer portal */
const dev = [
  [
    "Developer portal home",
    "/developers",
    "Fully functional",
    "Indexable",
    "No sign-in; links to docs/playground",
  ],
  [
    "Documentation home",
    "/developers/docs",
    "Fully functional",
    "Indexable",
    "Static Markdown-equivalent content",
  ],
  [
    "Quickstart",
    "/developers/quickstart",
    "Fully functional",
    "Indexable",
    "Requires a running API + operator key for live calls",
  ],
  [
    "Authentication",
    "/developers/authentication",
    "Fully functional",
    "Indexable",
    "OAuth/self-service login not implemented",
  ],
  [
    "Tool catalog",
    "/developers/tools",
    "Fully functional",
    "Indexable",
    "26 tool contracts",
  ],
  [
    "REST API overview",
    "/developers/api",
    "Fully functional",
    "Indexable",
    "No production origin configured",
  ],
  [
    "API reference",
    "/developers/api-reference",
    "Fully functional",
    "Indexable",
    "Generated from registry + real routes",
  ],
  [
    "API playground",
    "/developers/playground",
    "Requires external configuration",
    "Noindex, follow",
    "Needs running API + scoped key; E2E verified real failure state",
  ],
  [
    "MCP overview",
    "/developers/mcp",
    "Fully functional",
    "Indexable",
    "OAuth/PKCE not implemented",
  ],
  [
    "Local MCP",
    "/developers/mcp/local",
    "Fully functional",
    "Indexable",
    "External client UI compatibility unverified",
  ],
  [
    "Remote MCP",
    "/developers/mcp/remote",
    "Fully functional",
    "Indexable",
    "Production Worker deployment unverified",
  ],
  [
    "Integrations",
    "/developers/integrations",
    "Fully functional",
    "Indexable",
    "External AI clients unverified",
  ],
  [
    "SDK overview",
    "/developers/sdk",
    "Fully functional",
    "Indexable",
    "Packages not published",
  ],
  [
    "TypeScript SDK",
    "/developers/sdk/typescript",
    "Fully functional",
    "Indexable",
    "Workspace source only; not on npm",
  ],
  [
    "Python SDK",
    "/developers/sdk/python",
    "Fully functional",
    "Indexable",
    "Workspace source only; not on PyPI",
  ],
  [
    "CLI",
    "/developers/cli",
    "Fully functional",
    "Indexable",
    "Workspace source only; not published",
  ],
  [
    "Errors",
    "/developers/errors",
    "Fully functional",
    "Indexable",
    "Static reference aligned with API",
  ],
  [
    "Rate limits & quotas",
    "/developers/rate-limits",
    "Fully functional",
    "Indexable",
    "Production values not set",
  ],
  [
    "Changelog",
    "/developers/changelog",
    "Fully functional",
    "Indexable",
    "Repository timeline only",
  ],
  [
    "Developer dashboard",
    "/developers/dashboard",
    "Requires external configuration",
    "Noindex, follow",
    "No signed-in developer account; key-based usage console only",
  ],
  [
    "API keys",
    "/developers/api-keys",
    "Functional foundation",
    "Noindex, follow",
    "Operator-provisioned keys; self-service not configured",
  ],
  [
    "Usage lookup",
    "/developers/usage",
    "Requires external configuration",
    "Noindex, follow",
    "Requires scoped key + running API",
  ],
  [
    "Execution lookup",
    "/developers/executions",
    "Requires external configuration",
    "Noindex, follow",
    "Requires executions:read key + execution ID",
  ],
  [
    "Developer settings",
    "/developers/settings",
    "Functional foundation",
    "Noindex, follow",
    "Developer account settings not configured",
  ],
];
for (const [name, route, status, seo, limitation] of dev) {
  web(name, route, "Developer portal", {
    parentNavigation: "Developer portal sidebar",
    status,
    dataDependencies:
      route === "/developers/api-reference" || route === "/developers/tools"
        ? "Canonical registry + documented API routes"
        : [
              "/developers/usage",
              "/developers/executions",
              "/developers/dashboard",
              "/developers/playground",
            ].includes(route)
          ? "Configured API origin + user-supplied API key (memory only)"
          : "Static content from developer-content.ts / registry",
    availableActions:
      route === "/developers/playground"
        ? "Select tool, edit JSON, inspect schema, preview request, send real request, inspect status/duration/response, copy, view code examples"
        : route === "/developers/usage"
          ? "Enter scoped key and fetch real daily usage"
          : route === "/developers/executions"
            ? "Enter key + execution ID and fetch real execution metadata"
            : "Read docs/contracts, navigate sidebar/search/TOC, copy code examples",
    seoEligibility: seo,
    testCoverage: [
      "/developers",
      "/developers/docs",
      "/developers/api-reference",
      "/developers/playground",
      "/developers/tools/percentage_calculator",
    ].includes(route)
      ? "Route sweep, axe (docs), responsive overflow, E2E playground failure state + Agent/contract content"
      : "Route sweep; internal-link check",
    knownLimitations: limitation,
  });
}
for (const [id, name] of tools) {
  web(
    `${name} developer contract`,
    `/developers/tools/${id}`,
    "Developer portal",
    {
      parentNavigation: "Tool catalog / developer sidebar",
      dataDependencies: "Canonical tool registry metadata + Zod→JSON Schema",
      availableActions:
        "Inspect input/output schemas, examples, interfaces, runtime metadata, open human/agent pages",
      seoEligibility: "Indexable",
      testCoverage:
        id === "percentage_calculator"
          ? "Route sweep, axe, E2E content check, responsive overflow"
          : "Route sweep",
      knownLimitations:
        "API base URL shown is the build-time configured local/default origin",
    },
  );
}

/* Agent Hub */
const agent = [
  [
    "Agent Hub overview",
    "/agents",
    "Fully functional",
    "Indexable",
    "No specific third-party client certified",
  ],
  [
    "Agent tool directory",
    "/agents/tools",
    "Fully functional",
    "Indexable",
    "26 tools; search/filter by environment/category",
  ],
  [
    "Agent MCP overview",
    "/agents/mcp",
    "Fully functional",
    "Indexable",
    "OAuth not implemented",
  ],
  [
    "Agent integrations",
    "/agents/integrations",
    "Fully functional",
    "Indexable",
    "Third-party AI clients unverified",
  ],
  [
    "Agent workflows",
    "/agents/workflows",
    "Fully functional",
    "Indexable",
    "No remote workflow endpoint; agents compose calls",
  ],
  [
    "Agent local MCP",
    "/agents/local",
    "Fully functional",
    "Indexable",
    "Requires local Node process + repo path",
  ],
  [
    "Agent remote MCP",
    "/agents/remote",
    "Fully functional",
    "Indexable",
    "Requires configured remote MCP Worker and key",
  ],
  [
    "Agent quickstart",
    "/agents/get-started",
    "Fully functional",
    "Indexable",
    "Setup guide; actual client launch remains user-managed",
  ],
];
for (const [name, route, , seo, limitation] of agent) {
  web(name, route, "Agent Hub", {
    parentNavigation: "Agent Hub sidebar",
    auth: "Guest for static docs; keys required for remote execution",
    dataDependencies: "Static agent content, registry metadata",
    availableActions:
      "Read guide, navigate to local/remote setup, developer docs and tool contracts",
    seoEligibility: seo,
    testCoverage:
      route === "/agents" || route === "/agents/tools"
        ? "Route sweep, axe (overview), responsive overflow, E2E directory search/detail navigation"
        : "Route sweep; internal-link check",
    knownLimitations: limitation,
  });
}
for (const [id, name] of tools) {
  web(`${name} agent tool page`, `/agents/tools/${id}`, "Agent Hub", {
    parentNavigation: "Agent tool directory",
    auth: "Guest (reference); remote execution requires key",
    dataDependencies: "Canonical registry metadata and tool limitations",
    availableActions:
      "Inspect machine name, schemas, example request/response, environments, auth, permissions, cost and limits",
    seoEligibility: "Indexable",
    testCoverage:
      id === "json_formatter"
        ? "Route sweep, E2E directory → detail navigation/content"
        : "Route sweep",
    knownLimitations:
      "No live execution from this page; use playground or MCP client",
  });
}

/* Auth & account */
for (const [name, route, title] of [
  ["Sign in", "/login", "Sign in"],
  ["Register", "/register", "Create account"],
  ["Forgot password", "/forgot-password", "Forgot password"],
  ["Reset password", "/reset-password", "Reset password"],
  ["Verify email", "/verify-email", "Verify email"],
]) {
  web(name, route, "Authentication", {
    parentNavigation: "Account menu / account pages",
    auth: "Guest-only page; account service not configured",
    status: "Blocked",
    dataDependencies: "None (disabled preview form; no auth backend)",
    availableActions:
      "Read status, continue as guest, navigate to account/help",
    seoEligibility: "Noindex, follow",
    testCoverage: "Route sweep; E2E disabled form + guest link",
    knownLimitations: `${title} is intentionally disabled until a real authentication provider is configured`,
  });
}
web("Account overview", "/account", "Account", {
  parentNavigation: "Account sidebar",
  auth: "Guest (no account session)",
  status: "Functional foundation",
  dataDependencies: "Local guest state only",
  availableActions:
    "Review account boundaries, open workspace/settings/pricing",
  seoEligibility: "Noindex, nofollow",
  testCoverage: "Route sweep; responsive overflow for workspace/account shell",
  knownLimitations: "Profiles, sessions and cloud sync not configured",
});
const accountSections = [
  [
    "Profile",
    "/account/profile",
    "Requires external configuration",
    "No account backend",
    "No profile records exist",
  ],
  [
    "Security",
    "/account/security",
    "Functional foundation",
    "Static security boundary content",
    "No web session or password exists",
  ],
  [
    "Devices",
    "/account/devices",
    "Functional foundation",
    "Static boundary content",
    "No session tracking",
  ],
  [
    "Preferences",
    "/account/preferences",
    "Fully functional",
    "Functional local SettingsPanel",
    "Local only; no account-level preferences",
  ],
  [
    "Privacy",
    "/account/privacy",
    "Functional foundation",
    "Links to functional local settings/privacy draft",
    "No account data exists",
  ],
  [
    "Notifications",
    "/account/notifications",
    "Requires external configuration",
    "No notification provider",
    "No notification provider configured",
  ],
  [
    "Subscription",
    "/account/subscription",
    "Functional foundation",
    "Static free guest plan state",
    "No subscription/payment provider active",
  ],
  [
    "Delete account",
    "/account/delete",
    "Functional foundation",
    "Static guest boundary + link to local reset",
    "No account record exists to delete; local reset works in Settings",
  ],
];
for (const [name, route, status, data, limitation] of accountSections) {
  web(`Account ${name.toLowerCase()}`, route, "Account", {
    parentNavigation: "Account sidebar",
    auth: "Guest (no account session)",
    status,
    dataDependencies: data,
    availableActions:
      route === "/account/preferences"
        ? "Change real local theme, motion, privacy, storage and offline settings"
        : "Read boundary, navigate to local workspace/settings",
    seoEligibility: "Noindex, nofollow",
    testCoverage:
      route === "/account/preferences"
        ? "Settings persistence E2E via /settings; route sweep"
        : "Route sweep",
    knownLimitations: limitation,
  });
}

/* Settings, pricing, company, support, legal */
web("Settings", "/settings", "Settings", {
  parentNavigation: "Account menu, footer, workspace",
  dataDependencies: "localStorage, IndexedDB, Cache API, service worker",
  availableActions:
    "Theme, reduce motion, privacy switches, clear data, inspect counts, offline cache refresh/clear, boundary links",
  seoEligibility: "Noindex, nofollow",
  testCoverage:
    "E2E privacy/motion persistence (desktop + mobile), responsive overflow, route sweep",
  knownLimitations:
    "Notifications, language switching, account security and subscription controls intentionally not active",
});
web("Pricing foundations", "/pricing", "Monetization", {
  dataDependencies:
    "Static plan foundations aligned with product-infrastructure entitlement types",
  availableActions: "Compare Free vs planned plans, read FAQ, links",
  testCoverage: "Axe, responsive overflow, route sweep",
  knownLimitations:
    "No final prices, checkout, paid plans or active payment provider",
});
web("About", "/about", "Company", {
  dataDependencies: "Registry counts and verified product facts",
  availableActions:
    "Read product overview, principles, current/non-available state; navigate",
  testCoverage: "Route sweep, internal-link check",
});
web("Contact", "/contact", "Company", {
  dataDependencies: "Static channel guidance",
  availableActions: "Navigate to feedback/help/security",
  testCoverage: "Route sweep",
  knownLimitations: "No verified public email/phone/chat channel configured",
});
web("Help centre", "/help", "Support", {
  dataDependencies: "Static help articles",
  availableActions: "Browse guides by category, open articles, FAQ, feedback",
  testCoverage: "Route sweep, internal-link check",
});
for (const [slug, title] of [
  ["getting-started", "Getting started with Utilora"],
  ["search-and-shortcuts", "Using universal search and shortcuts"],
  ["favorites-and-recent", "Favorites and recent activity"],
  ["workspace-and-saved-work", "Workspace, saved results and local files"],
  ["offline-and-privacy", "Offline tools and privacy"],
  ["developer-api-and-mcp", "Using the API, MCP, SDKs and CLI"],
]) {
  web(`Help article — ${title}`, `/help/${slug}`, "Support", {
    dataDependencies: "Static help article content",
    availableActions: "Read article, previous/next navigation, sidebar",
    testCoverage: "Route sweep",
    knownLimitations:
      "Content reflects implementation; may need updates as features ship",
  });
}
web("Feedback", "/feedback", "Support", {
  status: "Requires external configuration",
  dataDependencies: "Configured API POST /api/v1/feedback",
  availableActions:
    "Submit message (max 2000 chars) and see real success/error status",
  seoEligibility: "Indexable",
  testCoverage: "Route sweep; API feedback tests in workspace suite",
  knownLimitations:
    "Needs API origin and D1 feedback table; no email/acknowledgement workflow",
});
web("FAQ", "/faq", "Support", {
  dataDependencies: "Static FAQ data",
  availableActions: "Browse grouped questions",
  testCoverage: "Route sweep",
});
for (const [name, route, limitation] of [
  [
    "Privacy policy draft",
    "/privacy",
    "Draft for legal review; not a finalized policy",
  ],
  [
    "Terms of service draft",
    "/terms",
    "Draft for legal review; commercial liability/termination terms pending",
  ],
  ["Cookie policy draft", "/cookies", "Draft for legal review"],
  [
    "Accessibility statement draft",
    "/accessibility",
    "Manual screen-reader/simulator assistive-technology audit pending",
  ],
  [
    "Security overview draft",
    "/security",
    "Not a certification or penetration-test report",
  ],
]) {
  web(name, route, "Legal", {
    status: "Functional foundation",
    dataDependencies: "Static draft aligned to current implementation",
    availableActions: "Read draft, navigate to related pages",
    testCoverage:
      "Route sweep, internal-link check, responsive overflow (privacy)",
    knownLimitations: limitation,
  });
}
web("Privacy choices", "/privacy-choices", "Legal", {
  status: "Fully functional",
  dataDependencies:
    "Local consent preferences (localStorage), runtime public monetization config, Google Consent Mode v2 signals",
  availableActions:
    "Accept all, reject non-essential, granular analytics/advertising/personalization toggles, save custom, withdraw consent; read CMP and privacy boundaries",
  seoEligibility: "Indexable",
  testCoverage:
    "Phase 13 Playwright consent accept/reject/withdraw, GPC, Consent Mode and privacy link checks; unit tests",
  knownLimitations:
    "Built-in consent UI is not a Google-certified CMP; EEA/UK/CH AdSense requires an operator-configured certified CMP adapter",
});
web("Service status", "/status", "Operations", {
  status: "Requires external configuration",
  parentNavigation: "Footer, settings",
  dataDependencies:
    "Server-side live fetch of configured API /health and /api/v1/status",
  availableActions:
    "View real point-in-time reachability, navigate to docs/security",
  seoEligibility: "Noindex, follow",
  testCoverage: "Route sweep, responsive overflow",
  knownLimitations:
    "No uptime history, alerting or aggregate MCP/DB probe; unreachable if API not configured",
});
web("Product changelog", "/changelog", "Company", {
  dataDependencies: "Static verified Phase 0/Phase 1 changes",
  availableActions: "Read timeline, open developer changelog",
  testCoverage: "Route sweep",
});
web("Blog index", "/blog", "Company", {
  dataDependencies: "Static blog posts",
  availableActions: "Browse posts",
  testCoverage: "Route sweep, internal-link check",
});
for (const [slug, title] of [
  [
    "phase-1-product-foundation",
    "Phase 1: one product, one clear path through it",
  ],
  ["privacy-by-default-not-by-slogan", "Privacy by default, not by slogan"],
  [
    "building-one-registry-for-humans-and-agents",
    "One registry for humans, developers and AI agents",
  ],
]) {
  web(`Blog post — ${title}`, `/blog/${slug}`, "Company", {
    dataDependencies: "Static article content",
    availableActions: "Read article, open related posts/tools",
    testCoverage: "Route sweep, internal-link check (privacy post path)",
  });
}
web("Roadmap", "/roadmap", "Company", {
  dataDependencies: "Static Now/Next/Later plan",
  availableActions: "Read status, open Explore",
  testCoverage: "Route sweep, internal-link check",
  knownLimitations: "No delivery dates or commitments",
});
web("Mobile app status", "/mobile", "Company", {
  dataDependencies: "Static feature/status content",
  availableActions:
    "Read features, honest store-pending status, open web tools/workspace",
  testCoverage: "Route sweep, responsive overflow",
  knownLimitations:
    "App Store/Google Play listings not published; no store links",
});

/* Mobile native */
const mobile = [];
const addMobile = (name, screen, division, extra = {}) => {
  mobile.push({
    name,
    route: screen,
    platform: "iOS + Android (Expo)",
    division,
    parentNavigation: "Bottom tabs",
    auth: "Guest (on-device SQLite)",
    status: "Fully functional",
    dataDependencies: "Bundled registry + runtime, local SQLite",
    availableActions: "View/navigate",
    seoEligibility: "Not indexed (native)",
    testCoverage: "Expo Hermes export for iOS + Android",
    knownLimitations: "Android physical-device interaction unverified",
    ...extra,
  });
};
addMobile("Mobile Home", "app/(tabs)/index", "Home", {
  dataDependencies:
    "SQLite favorites/recents/counts, registry, editorial lists",
  availableActions:
    "Search shortcut, quick actions, recents, favorites, picks, category/collection shortcuts, workspace/profile",
  testCoverage:
    "iOS simulator Maestro navigation/screenshot; native reference flow",
});
addMobile("Mobile Explore", "app/(tabs)/explore", "Explore", {
  dataDependencies:
    "Registry, local favorites, route params category/collection/filter",
  availableActions:
    "Search filter, discovery chips, collection filters, grouped category chips, subcategory chips, tool list with favorites",
  testCoverage: "iOS Maestro flow + screenshot",
});
addMobile("Mobile Search", "app/(tabs)/search", "Search", {
  dataDependencies:
    "Registry, local favorites, recent searches (SQLite preferences)",
  availableActions:
    "Immediate search, highlight, clear, recent/suggested searches, category filters, favorites",
  testCoverage:
    "iOS Maestro flow (input percent, result assertion) + screenshot",
});
addMobile("Mobile Workspace", "app/(tabs)/workspace", "Personal workspace", {
  dataDependencies:
    "SQLite local_tools, saved_results, collections, collection_tools",
  availableActions:
    "Favorites/recent/saved/collections tabs, search, remove, share, delete confirms, create/delete collections",
  testCoverage:
    "iOS Maestro reference flow (save + workspace) + screenshot; CRUD rendered in simulator",
  knownLimitations:
    "Projects/workflows/files/downloads remain web workspace features; no cloud sync",
});
addMobile("Mobile Profile & settings", "app/(tabs)/profile", "Profile", {
  dataDependencies: "SQLite preferences + local counts",
  availableActions:
    "Theme, privacy switches (real), clear favorites/recents/saved/collections/all, local counts, boundary info",
  testCoverage: "iOS Maestro flow + screenshot",
  knownLimitations:
    "Accounts, notifications, subscription and language switching not configured (stated)",
});
for (const [id, name] of tools) {
  if (!mobileToolIds.has(id)) continue;
  addMobile(`${name} screen`, `app/tool/${id}`, "Tool screen", {
    dataDependencies:
      "Shared runtime (native), SQLite favorites/recents/collections/saved results, Expo picker/share/haptics",
    availableActions:
      "Fill fields/chips, pick local file (file tools), validate, run, cancel, reset, copy via clipboard, save, share, favorite, add to collection, related tools",
    testCoverage:
      id === "percentage_calculator"
        ? "iOS Maestro fresh-install flow: run, favorite persistence across relaunch, copy, save; screenshots"
        : "Shared registry execution tests + Expo iOS/Android bundle; native UI rendered via shared template",
    knownLimitations:
      id === "image_inspector" || id === "sha256_checksum"
        ? "File input uses native picker limited to 1 MB; share uses generated file; file example is built-in GIF"
        : "No copy-to-clipboard verification for every tool; general template shared across all 12 tools",
  });
}

/* Admin */
const adminRows = [
  [
    "Operator login",
    "Admin shell when unauthenticated",
    "Platform",
    "Fully functional",
    "ADMIN_ACCESS_TOKEN environment",
    "Sign in / error message",
    "No production SSO/MFA",
  ],
  [
    "Admin overview",
    "/",
    "Platform",
    "Requires external configuration",
    "Registry + admin API (feature-flags, feedback)",
    "View real counts, navigate, fetch flags/feedback",
    "Charts/analytics intentionally absent",
  ],
  [
    "Categories",
    "/categories",
    "Platform",
    "Fully functional",
    "Registry",
    "Search, filter group/status, sort, paginate",
    "Read-only registry; publication is code-reviewed",
  ],
  [
    "Tools",
    "/tools",
    "Platform",
    "Fully functional",
    "Registry",
    "Search, filter category, sort, paginate, open detail",
    "Read-only registry",
  ],
  [
    "Tool detail",
    "/tools/[id]",
    "Platform",
    "Fully functional",
    "Registry metadata",
    "Inspect schemas, examples, platform/runtime metadata; open public pages",
    "26 possible IDs; no runtime edit",
  ],
  [
    "Tool versions",
    "/tool-versions",
    "Platform",
    "Functional foundation",
    "Static boundary + registry versions",
    "Read boundary notes",
    "Version history/rollout storage not implemented",
  ],
  [
    "Publication controls",
    "/publication",
    "Platform",
    "Fully functional",
    "Canonical registry (buildPublicationAudit)",
    "Review live publication readiness checks for every tool",
    "Publication is code-reviewed; no runtime publish mutation; runtime disable via feature flags",
  ],
  [
    "Processing engines",
    "/processing",
    "Platform",
    "Fully functional",
    "Registry engine hints + admin API /processing",
    "Inspect engine matrix, capabilities, live aggregate temp file/job counts when API configured",
    "No fabricated production stats; R2/job execution unconfigured by default; payload-free aggregates only",
  ],
  [
    "Feature flags",
    "/feature-flags",
    "Platform",
    "Fully functional",
    "Admin API GET/POST feature-flags",
    "List flags, create/update flag, save",
    "No delete flag action; single operator token",
  ],
  [
    "Users",
    "/users",
    "Users",
    "Blocked",
    "None",
    "Read boundary",
    "End-user accounts not configured",
  ],
  [
    "Roles",
    "/roles",
    "Users",
    "Blocked",
    "None",
    "Read boundary",
    "Single operator token; RBAC not implemented",
  ],
  [
    "Permissions",
    "/permissions",
    "Users",
    "Functional foundation",
    "Static scope documentation",
    "Read boundary",
    "Scopes exist for API keys; operator RBAC not configured",
  ],
  [
    "Sessions",
    "/sessions",
    "Users",
    "Blocked",
    "None",
    "Read boundary",
    "No session list endpoint",
  ],
  [
    "Feedback",
    "/feedback",
    "Users",
    "Requires external configuration",
    "Admin API GET feedback + POST review",
    "Search, filter open/reviewed, mark reviewed",
    "List limited to 100 by API; no reply workflow",
  ],
  [
    "Developer accounts",
    "/developers",
    "Developer & agents",
    "Blocked",
    "Static endpoint docs",
    "Read boundary",
    "Account creation exists via protected API; no list endpoint/UI",
  ],
  [
    "API key metadata",
    "/api-keys",
    "Developer & agents",
    "Requires external configuration",
    "Admin API GET api-keys + POST revoke",
    "Search, filter status, confirm revoke",
    "Rotation needs one-time secret reveal flow not implemented in UI",
  ],
  [
    "MCP tools",
    "/mcp-tools",
    "Developer & agents",
    "Fully functional",
    "Registry platform flags",
    "Inspect registered local/remote MCP tools",
    "Read-only",
  ],
  [
    "API usage",
    "/api-usage",
    "Developer & agents",
    "Blocked",
    "None (static docs)",
    "Read boundary / endpoint notes",
    "No aggregate operator usage endpoint",
  ],
  [
    "Execution history",
    "/executions",
    "Developer & agents",
    "Blocked",
    "None (static docs)",
    "Read boundary",
    "No operator-wide execution list endpoint",
  ],
  [
    "Quotas",
    "/quotas",
    "Developer & agents",
    "Blocked",
    "Static D1 model notes",
    "Read boundary",
    "No account list endpoint",
  ],
  [
    "Credits",
    "/credits",
    "Developer & agents",
    "Blocked",
    "Static credit model notes",
    "Read boundary",
    "No ledger/purchase UI",
  ],
  [
    "Monetization overview",
    "/monetization",
    "Monetization",
    "Requires external configuration",
    "Admin API overview, performance, revenue availability",
    "View activation blockers, provider revenue availability, first-party observed totals and navigation",
    "Needs operator API/D1 migration 0006; revenue unavailable until AdSense OAuth secrets configured; no fabricated numbers",
  ],
  [
    "Monetization providers & consent",
    "/monetization/providers",
    "Monetization",
    "Fully functional",
    "Admin API providers/settings",
    "Enable/disable master and provider, configure publisher/status, Auto Ads flags, CMP/analytics settings, inspect future channels",
    "Credentials remain server-side secrets; built-in consent UI is not a certified CMP",
  ],
  [
    "Monetization ad units",
    "/monetization/units",
    "Monetization",
    "Fully functional",
    "Admin API units",
    "Configure slot ID, layout key, provider, reserved heights, enabled/responsive; development placeholder only in development",
    "AdSense slot IDs must come from an approved account; missing slots never serve",
  ],
  [
    "Monetization placements",
    "/monetization/placements",
    "Monetization",
    "Fully functional",
    "Admin API placements + canonical registry",
    "Enable/disable placements, device availability, min viewport, content length, max per page",
    "Registry semantics and immutable exclusions still enforced by shared rule engine",
  ],
  [
    "Monetization page rules",
    "/monetization/pages",
    "Monetization",
    "Fully functional",
    "Admin API page rules + immutable exclusions",
    "List/add/delete custom path exclusions; inspect immutable sensitive exclusions",
    "Cannot override immutable auth/workspace/settings/developer playground exclusions",
  ],
  [
    "Monetization category rules",
    "/monetization/categories",
    "Monetization",
    "Fully functional",
    "Admin API category rules + canonical categories",
    "Per-category enable, max placements, allowed placement restrictions",
    "Applies to category and tool pages; immutable path exclusions still win",
  ],
  [
    "Monetization device rules",
    "/monetization/devices",
    "Monetization",
    "Fully functional",
    "Admin API device rules",
    "Desktop/tablet/mobile enable, anchor/sidebar switches and in-page density cap",
    "Sidebars desktop-only; anchor hidden in fullscreen/modals/processing and off by default",
  ],
  [
    "Monetization revenue reports",
    "/monetization/reports",
    "Monetization",
    "Requires external configuration",
    "Admin API /admin/monetization/revenue + Google AdSense Management API v2",
    "Load provider reports by date range and dimension; inspect estimated earnings, RPM, fill and rows",
    "Needs ADSENSE_PUBLISHER_ID and OAuth client/refresh secrets; unavailable state shown otherwise; estimates not final payout",
  ],
  [
    "Monetization forecasting",
    "/monetization/forecasting",
    "Monetization",
    "Fully functional",
    "Pure client-side calculator; no provider data",
    "Configure traffic, impressions/page, fill, page RPM or eCPM, growth, geography and costs; compare scenarios",
    "Hypothetical estimates only; page RPM and eCPM models mutually exclusive; no persistence",
  ],
  [
    "Monetization experiments",
    "/monetization/experiments",
    "Monetization",
    "Requires external configuration",
    "Admin API experiments + first-party performance metrics",
    "Create/edit/pause/run/complete experiments; inspect observed variant exposures and metrics",
    "Needs operator API; provider revenue attribution requires unit/reporting mapping and is not fabricated",
  ],
  [
    "Monetization consent stats",
    "/monetization/consent",
    "Monetization",
    "Requires external configuration",
    "Admin API overview/performance aggregate consent counts",
    "View anonymous choice counts by category and coarse region; inspect CMP/Consent Mode status",
    "Requires first-party analytics enabled and collected events; no individual consent records",
  ],
  [
    "Monetization performance",
    "/monetization/performance",
    "Monetization",
    "Requires external configuration",
    "Admin API performance aggregates + client lifecycle events",
    "View pageviews/sessions/unique/returning, tool usage, ad lifecycle observation, Web Vitals and trends",
    "First-party observed only; requires enabled collector and consent; not billed impressions or revenue",
  ],
  [
    "Monetization config history",
    "/monetization/history",
    "Monetization",
    "Fully functional",
    "Admin API history + audit_log",
    "Inspect audited monetization changes with actor, target, summary and timestamp",
    "Latest 100 entries; no secret values recorded",
  ],
  [
    "Monetization AdSense readiness",
    "/monetization/readiness",
    "Monetization",
    "Fully functional",
    "Registry audits + runtime config + manual checklist",
    "Inspect verified repository facts, manual policy/account tasks and official Google references",
    "Does not guarantee AdSense approval; legal/account/policy checks remain manual",
  ],
  [
    "Advertisements (legacy boundary)",
    "/advertisements",
    "Monetization",
    "Functional foundation",
    "Static guidance pointing to live Monetization pages",
    "Read guidance and open Monetization pages",
    "Legacy section; live controls are under /monetization",
  ],
  [
    "Subscriptions",
    "/subscriptions",
    "Monetization",
    "Blocked",
    "Static plan model notes",
    "Read boundary",
    "No payment provider or live subscriptions",
  ],
  [
    "Revenue reporting (legacy boundary)",
    "/revenue",
    "Monetization",
    "Functional foundation",
    "Static guidance pointing to /monetization/reports",
    "Read guidance and open live reports page",
    "Legacy section; live reports are under /monetization/reports",
  ],
  [
    "Homepage config",
    "/homepage",
    "Content",
    "Functional foundation",
    "Static content policy",
    "Read boundary",
    "Homepage is code-driven, no CMS",
  ],
  [
    "Collections",
    "/collections",
    "Content",
    "Fully functional",
    "Registry editorial collections",
    "Inspect collections and tool IDs",
    "Read-only",
  ],
  [
    "Discover",
    "/discover",
    "Content",
    "Partially functional",
    "D1 and reviewed catalog",
    "Moderation and publication review",
    "Rebuild required for publication",
  ],
  [
    "Open source",
    "/opensource",
    "Content",
    "Partially functional",
    "GitHub snapshot and protected operator API",
    "Inspect guides, queue public URL imports and review D1 publication status",
    "Requires migration and queue configuration. Static publication requires rebuild.",
  ],
  [
    "Template acquisition",
    "/template-acquisition",
    "Content",
    "Fully functional",
    "Generated collection manifest + protected admin template API/D1",
    "Review sources, discovery results, previews, license evidence, quality, duplicates, lifecycle actions, import queue, attribution edits and takedown",
    "Static public site publication requires registry rebuild; R2 and Queue bindings are optional until provisioned",
  ],
  [
    "Templates (legacy section note)",
    "/templates",
    "Content",
    "Fully functional",
    "Generated collection manifest link",
    "Read note pointing to Template acquisition and public template library",
    "Lifecycle edits occur on /template-acquisition and D1",
  ],
  [
    "Help articles",
    "/help-articles",
    "Content",
    "Blocked",
    "None",
    "Read boundary",
    "Help content is code-versioned, no CMS",
  ],
  [
    "Blog",
    "/blog",
    "Content",
    "Blocked",
    "None",
    "Read boundary",
    "Blog content is code-versioned, no CMS",
  ],
  [
    "Localization",
    "/localization",
    "Content",
    "Blocked",
    "Static status",
    "Read boundary",
    "English only; no translation pipeline",
  ],
  [
    "SEO",
    "/seo",
    "Content",
    "Fully functional",
    "Canonical registry + canonical category/subcategory/tool metadata (buildSeoAudit)",
    "Review indexable routes, unique titles/descriptions, length checks and suggestions",
    "Repository-controlled metadata only; no Search Console/rank tracking",
  ],
  [
    "System health",
    "/health",
    "Operations",
    "Requires external configuration",
    "Server-side probes of API /health and /api/v1/status",
    "View real reachability checks",
    "Point-in-time only; no uptime history/alerts",
  ],
  [
    "Errors",
    "/errors",
    "Operations",
    "Blocked",
    "None",
    "Read boundary",
    "No error tracking provider/feed",
  ],
  [
    "Audit logs",
    "/audit-logs",
    "Operations",
    "Blocked",
    "Static D1 audit notes",
    "Read boundary",
    "Audit rows written but no read endpoint",
  ],
  [
    "Security events",
    "/security-events",
    "Operations",
    "Blocked",
    "None",
    "Read boundary",
    "No SIEM/event feed",
  ],
  [
    "Abuse monitoring",
    "/abuse",
    "Operations",
    "Blocked",
    "Static rate-limit notes",
    "Read boundary",
    "Only optional edge rate limits + quotas",
  ],
  [
    "Infrastructure",
    "/infrastructure",
    "Operations",
    "Functional foundation",
    "Static architecture notes",
    "Read boundary",
    "No production resource inventory/deploy controls",
  ],
];
for (const [
  name,
  route,
  division,
  status,
  data,
  actions,
  limitation,
] of adminRows) {
  pages.push({
    name,
    route,
    platform: "Admin web",
    division: `Admin · ${division}`,
    parentNavigation: "Admin grouped sidebar",
    auth: "Operator token (httpOnly cookie)",
    status,
    dataDependencies: data,
    availableActions: actions,
    seoEligibility: "Internal only — noindex, nofollow",
    testCoverage:
      name === "Discover"
        ? "API moderation tests and admin build"
        : [
              "Admin overview",
              "Tools",
              "Categories",
              "API key metadata",
              "Feature flags",
              "Feedback",
              "System health",
              "MCP tools",
              "Collections",
            ].includes(name)
          ? "Playwright admin QA sweep (login, real local API/D1 where configured, screenshots); all routes HTTP 200"
          : "Playwright admin QA route sweep (HTTP 200, no mobile overflow)",
    knownLimitations: limitation,
  });
}

const inventory = {
  version: "1.0",
  generatedAt: "2026-12-24",
  summary: {
    total: pages.length + mobile.length,
    web: pages.filter((page) => page.platform === "Web").length,
    admin: pages.filter((page) => page.platform === "Admin web").length,
    mobile: mobile.length,
  },
  statusDefinitions: {
    "Fully functional": "Implemented and usable with existing infrastructure.",
    "Functional foundation":
      "Interface/layout exists or works partially; clearly labelled limits or future backend.",
    "Requires external configuration":
      "Code path exists but needs operator configuration, API origin/key or service to be useful.",
    Planned:
      "Public boundary/preview exists; underlying tools/features intentionally not implemented.",
    Blocked:
      "Depends on a capability/provider that is not configured; page explains the boundary without fake data.",
    "Internal only": "Operator-only surface, not public product content.",
  },
  pages: [...pages, ...mobile],
};

writeFileSync(
  "docs/page-inventory.json",
  JSON.stringify(inventory, null, 2) + "\n",
);

const escapeCell = (value) =>
  String(value).replaceAll("|", "\\|").replaceAll("\n", " ");
const statusOrder = [
  "Fully functional",
  "Functional foundation",
  "Requires external configuration",
  "Planned",
  "Blocked",
];

let markdown = `# Utilora Page Inventory

**Generated:** 2026-12-24  
**Machine-readable source:** [\`docs/page-inventory.json\`](page-inventory.json) (regenerate with \`node scripts/generate-page-inventory.mjs\`)  
**Total entries:** ${inventory.summary.total} (${inventory.summary.web} web pages, ${inventory.summary.mobile} native mobile screens, ${inventory.summary.admin} admin pages/states)

This inventory covers every required website, developer portal, Agent Hub, workspace, account, support/legal, native mobile and administrative page. Grouped patterns (tool pages, contracts, admin sections) are listed individually where their route or screen identifier differs.

## Status definitions

| Status | Meaning |
| --- | --- |
${statusOrder.map((key) => `| ${key} | ${inventory.statusDefinitions[key]} |`).join("\n")}

## Summary by platform and status

| Platform | ${statusOrder.join(" | ")} | Total |
| --- | ${statusOrder.map(() => "---").join(" | ")} | --- |
`;

const allPages = inventory.pages;
for (const platform of ["Web", "iOS + Android (Expo)", "Admin web"]) {
  const subset = allPages.filter((page) => page.platform === platform);
  markdown += `| ${platform} | ${statusOrder.map((status) => subset.filter((page) => page.status === status).length).join(" | ")} | ${subset.length} |\n`;
}

const webSections = [
  [
    "Discover",
    (page) => page.platform === "Web" && page.division === "Discover",
  ],
  ["Deals", (page) => page.platform === "Web" && page.division === "Deals"],
  ["Tech", (page) => page.platform === "Web" && page.division === "Tech"],
  [
    "Core product, discovery and collections",
    (page) =>
      page.platform === "Web" && ["Core", "Discovery"].includes(page.division),
  ],
  [
    "Templates",
    (page) => page.platform === "Web" && page.division === "Templates",
  ],
  [
    "Gradients",
    (page) => page.platform === "Web" && page.division === "Gradients",
  ],
  [
    "Folder icons",
    (page) => page.platform === "Web" && page.division === "Folder icons",
  ],
  [
    "Product categories",
    (page) => page.platform === "Web" && page.division === "Product categories",
  ],
  [
    "Tool pages",
    (page) => page.platform === "Web" && page.division === "Tool pages",
  ],
  [
    "Personal workspace",
    (page) => page.platform === "Web" && page.division === "Personal workspace",
  ],
  [
    "Workflows",
    (page) => page.platform === "Web" && page.division === "Workflows",
  ],
  [
    "Developer portal and tool contracts",
    (page) => page.platform === "Web" && page.division === "Developer portal",
  ],
  [
    "Agent Hub and agent tool pages",
    (page) => page.platform === "Web" && page.division === "Agent Hub",
  ],
  [
    "Authentication, account and settings",
    (page) =>
      page.platform === "Web" &&
      ["Authentication", "Account", "Settings", "Monetization"].includes(
        page.division,
      ),
  ],
  [
    "Company, support, legal and operational pages",
    (page) =>
      page.platform === "Web" &&
      ["Company", "Support", "Legal", "Operations"].includes(page.division),
  ],
];

const tableHead = `| Page | Route / screen | Division | Platforms | Parent nav | Auth | Status | Data dependencies | Available actions | SEO | Test coverage | Known limitations |\n| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |\n`;
const row = (page) =>
  `| ${escapeCell(page.name)} | \`${escapeCell(page.route)}\` | ${escapeCell(page.division)} | ${escapeCell(page.platform)} | ${escapeCell(page.parentNavigation)} | ${escapeCell(page.auth)} | ${escapeCell(page.status)} | ${escapeCell(page.dataDependencies)} | ${escapeCell(page.availableActions)} | ${escapeCell(page.seoEligibility)} | ${escapeCell(page.testCoverage)} | ${escapeCell(page.knownLimitations)} |\n`;

for (const [title, predicate] of webSections) {
  const rows = allPages.filter(predicate);
  markdown += `\n## ${title} (${rows.length})\n\n${tableHead}${rows.map(row).join("")}`;
}

markdown += `\n## Native mobile application (${mobile.length})\n\n${tableHead}${mobile.map(row).join("")}`;
markdown += `\n## Administrative dashboard (${adminRows.length})\n\n${tableHead}${allPages
  .filter((page) => page.platform === "Admin web")
  .map(row)
  .join("")}`;

markdown += `\n## Coverage notes and known gaps

- **Route coverage:** All required public, developer, agent, workspace, auth/account, support/legal, workflow and admin routes were swept for HTTP 200 after build. Required user journeys were exercised on desktop and mobile-width Chromium. Subcategory pages (\`/topics/[category]/[topic]\`, ${subcategoryRouteCount} populated routes) were added under the website-first strategy with canonical metadata, JSON-LD, sitemap, service-worker cache and navigation coverage.
- **Website-first strategy:** The public website, backend, shared engines, developer APIs, MCP, developer portal, Agent Hub and admin dashboard are the active priorities. Native iOS and Android development is deferred until explicitly authorized; the mobile entries below describe the preserved foundation, not an active release target. See \`docs/FUTURE_MOBILE_DEVELOPMENT.md\` and \`docs/ROADMAP.md\`.
- **Pages without published tools:** \`/pdf\`, \`/video\`, \`/audio\`, \`/studio\`, \`/games\`, \`/quizzes\`, \`/career\` and \`/wellness\` intentionally contain no tool cards and are \`noindex\`. \`/learn\` shows real published study tools plus planned structure.
- **Authentication:** No end-user auth provider exists, so auth/account pages are honest disabled/boundary pages rather than simulated flows. Developer/MCP auth uses operator-provisioned API keys.
- **Admin blocked pages:** Pages marked \`Blocked\` or \`Requires external configuration\` explain the missing backend/provider; no users, sessions, revenue charts, audit logs or error feeds are fabricated.
- **Native (deferred):** iOS simulator build and Maestro flows passed in Phase 1 on iPhone 17 Pro (iOS 26.5); Android Hermes export passed and physical-device verification remains outstanding. No native changes, AdMob or store submissions are part of current website-first phases.
- **Visual verification:** Organized screenshots are stored under \`docs/screenshots/web/light\`, \`docs/screenshots/web/dark\`, \`docs/screenshots/admin\` and \`docs/screenshots/mobile\`.
`;
writeFileSync("docs/PAGE_INVENTORY.md", markdown);
console.log(
  `Wrote ${inventory.summary.total} entries to docs/page-inventory.json and docs/PAGE_INVENTORY.md`,
);
