# ZappyKit Technical SEO Release & Handoff

Date: 2026-12-31  
Target Origin: `https://zappykit.com`  
Games Origin: `https://utilora-play-games.thufailahamed627.workers.dev`  
Branch: `feat/utilora-web`

## 1. Root Causes Discovered & Changes Implemented

1. **Product Snippets JSON-LD (`apps/web/lib/tech/seo.ts`, `apps/web/app/tech/products/[slug]/page.tsx`):**
   - **Root cause:** `ProductPage` unconditionally emitted `@type: "Product"` without `offers`, `review`, or `aggregateRating` (because `PricePanel` loads regional offers client-side and `p.scores` are spec/benchmark scores).
   - **Fix:** Added `techProductJsonLd()`, emitting `@type: "Product"` **only** when at least one valid qualifying property (`Offer`, `AggregateOffer`, `Review`, or `AggregateRating`) is present on the server; specs-only `/tech/products/*` pages emit `@type: "WebPage"` while preserving `BreadcrumbList`, canonicals, `index, follow`, and sitemaps.
2. **62 of 74 GSC 404s with duplicated path+label (`apps/web/components/site-footer.tsx`, `apps/web/components/developer/doc-page.tsx`):**
   - **Root cause:** `SiteFooter` (`<li key={link.href + link.label}>`) and `DeveloperDocView` (`<Link key={link.href + link.label}>`) used concatenated `href + label` as React keys, which Next.js serialized into `__next_f` RSC flight payloads as strings starting with `/` (e.g. `"/calculatorsCalculators"`, `"/contactContact"`, `"/pdfPDF"`, `"/developers/quickstartQuickstart"`). Googlebot's script/string URL extractor crawled those pseudo-paths as 404s. The remaining 12/74 404s (`/$`, `/api/v1/tools`, `/path/to/product`, etc.) are non-link code-example literals in docs.
   - **Fix:** Changed keys to `${group.title}:${index}:${link.label}` and `doc-link:${index}:${link.label}` (no leading `/`) and added a regression test in `tests/seo-audit.test.ts`.
3. **Shortened HTML `<title>`s (< 70 chars) (`apps/web/app/deals/[slug]/page.tsx`, `apps/web/app/design/[category]/[id]/page.tsx`):**
   - Avoids appending `at <merchant>` when over `58` chars (with word-boundary trimming) and strips leading `YYYY-MM-DD[-HH-MM-SS]` prefixes on long design titles.
4. **Large HTML & SSR Discoverability (`apps/web/components/developer/tool-endpoints.tsx`, `apps/web/components/developer/developer-tools-grid.tsx`):**
   - `/developers/api-reference`: Kept `.dev-access-body` **always rendered in SSR HTML** (all `847` contract `<a href="/developers/tools/...">` links + `/developers/playground` links remain crawlable without clicking) while deduplicating repeated Lucide `<svg>` icons via `<symbol id="dev-chevron">` and `<symbol id="dev-arrow">` sprites.
   - `/developers/tools`: Extracted `DeveloperToolsGrid` (`"use client"`, `prefetch={false}`) preserving all `935` contract links.

## 2. GSC 1,749-URL Audit Summary

- **Intentional `noindex, follow` exclusions (preserved):**
  - `390` `/home/materials/*` pages: `isHomeIndexable(item)` (`apps/web/app/home/[category]/[id]/page.tsx`) excludes non-curated PBR material cards to avoid thin/duplicate indexation.
  - `200` `/opensource/repo/*` pages: `apps/web/app/opensource/[[...parts]]/page.tsx` indexes only `guide(r)` curated setup guides (`index: !!g || page === "home"`).
  - `48` `/tech/compare/*` pages: `worthIndexing(list)` (`apps/web/app/tech/compare/[slug]/page.tsx`) excludes 3-way / low-value combinations while keeping approved 2-product comparisons indexable.
  - `283` `/opensource/explore?q=...`, `71` `/tech/embed*`, `/tech/saved`, `/tech/search`, `/deals/saved`, `/deals/alerts`, `/developers/playground`, `/workspace/*`: intentionally excluded.
- **134 Crawled — currently not indexed:**
  - `45` matched the Dec 31 sitemap (`10` `/tech/products/*`, `10` `/home/furniture/*`, `8` `/agents/tools/*`, etc.) — all return `200`, self-canonical, no `noindex`. Removing invalid `Product` JSON-LD addresses the Product snippet issue on the 10 tech products; furniture/agent pages have valid markup and await Google's quality/crawl-budget evaluation.
  - `32` HTTPS `/tech/products/*` outside sitemaps (`fujitsu-fi-8270`, `avision-ad3100wn`, `ricoh-p3810c`, etc.): intentionally omitted by `sitemapRows(rows, 60)` in `apps/web/lib/tech/links.ts` (requires photo, benchmark, or top-60 score) while staying `200` and `index, follow` via internal links.
- **Remaining issues / editorial backlog:**
  - `/design/icons` (`1,205,481` bytes, `463` inline SVG data-URI `<img>` tags): left visually unchanged; reducing below `1` MB requires an optional prebuilt SVG sprite sheet in R2.
  - `35` `/deals-api/img/*` blocked by `robots.txt` (`/deals-api/` disallow): if Google requires crawlable deal thumbnails for `Offer` rich results, serve public deal images from a non-disallowed path in a future change.

## 3. Before / After Measurements & Test Results

| Metric / Check                                                | Before                                 | After                                                                                                            | Status                           |
| ------------------------------------------------------------- | -------------------------------------- | ---------------------------------------------------------------------------------------------------------------- | -------------------------------- |
| `/` `__next_f` duplicated `href+label` paths                  | Present (`62` 404s in GSC)             | `0` found (`dupPathsFound: []`)                                                                                  | **PASS**                         |
| `/developers/api-reference` decoded HTML                      | `1,226,263` bytes (`1,714` SVGs)       | `1,084,658` bytes (`847` SSR contract links, `848` `<details>`)                                                  | **PASS**                         |
| `/developers/tools` decoded HTML                              | `3,002,701` bytes (`948` `__next_f`)   | `1,524,285` bytes (`935` links, `14` `__next_f`)                                                                 | **PASS**                         |
| 8 + 6 `/tech/products/*` JSON-LD                              | `@type: "Product"` (no offers/ratings) | `@type: "WebPage"` (`200`, no `noindex`)                                                                         | **PASS**                         |
| 4 shortened `<title>`s (< 70 chars)                           | `> 70` chars                           | `45`, `69`, `55`, `45` chars                                                                                     | **PASS**                         |
| Sitemap inventory (`seo-inventory-check.mjs`)                 | —                                      | `26` static maps, `9,405` unique URLs (`230` `/play/*`), `0` errors                                              | **PASS**                         |
| Vitest (`seo-audit`, `edge-cache`, `ai-crawlers`, `tool-seo`) | —                                      | `32/32` passed                                                                                                   | **PASS**                         |
| `pnpm --filter @utilora/web typecheck` & `eslint`             | —                                      | Passed                                                                                                           | **PASS**                         |
| `pnpm --filter @utilora/web build:worker`                     | —                                      | `next build --webpack` (`12,727` pages) passed; OpenNext `writeStandaloneDirectory` hit sandbox `EPERM: symlink` | **NOT TESTED (sandbox symlink)** |

## 4. Deployment Readiness & Developer Deploy Instructions

**Recommendation:** **GO** after running `build:worker` in a symlink-enabled environment (Linux CI, WSL2, or Administrator PowerShell) and verifying the uploaded preview before promoting to production.

**Deploy from GitHub (Linux / WSL2 / Admin PowerShell):**

```powershell
git clone https://github.com/Thufailahamed/utilora.git
cd utilora
git checkout feat/utilora-web
pnpm install --frozen-lockfile

$env:npm_config_manage_package_manager_versions="false"
$env:NEXT_PUBLIC_SITE_URL="https://zappykit.com"
$env:NEXT_PUBLIC_GAMES_ORIGIN="https://utilora-play-games.thufailahamed627.workers.dev"
$env:NEXT_PUBLIC_API_URL="https://utilora-api-production.thufailahamed627.workers.dev"
$env:UTILORA_API_URL="https://utilora-api-production.thufailahamed627.workers.dev"
$env:NEXT_PUBLIC_CF_WEB_ANALYTICS_TOKEN="25690797ce2c4b36835a1c953d6c3e17"
$env:NEXT_PUBLIC_ADSENSE_CLIENT="ca-pub-6701356322329716"
$env:INDEXNOW_ENABLED="false"

# 1. Build Worker + R2 cache bundle
pnpm --filter @utilora/web build:worker

# 2. Upload preview / staging version first (populates R2 cache) and verify before promoting
pnpm --filter @utilora/web exec opennextjs-cloudflare deploy --env staging

# 3. Promote / deploy to production once preview is verified
pnpm --filter @utilora/web exec opennextjs-cloudflare deploy --env production
```

**Rollback:** `git revert <release-commit>` then re-run `build:worker` + `opennextjs-cloudflare deploy --env production` (or roll back the Worker version in Cloudflare Dashboard).
