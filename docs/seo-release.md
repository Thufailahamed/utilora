# ZappyKit Technical SEO Release & Handoff

Date: 2026-12-29  
Target Origin: `https://zappykit.com`  
Games Origin: `https://utilora-play-games.thufailahamed627.workers.dev`  
Branch: `feat/utilora-web`

## 1. Summary of Implemented Changes

- **Production build & origin configuration** (`apps/web/wrangler.json`, `apps/web/lib/seo.ts`, `apps/web/app/layout.tsx`, `apps/web/app/robots.ts`, `apps/web/lib/sitemap-data.ts`):
  - Added `"NEXT_PUBLIC_GAMES_ORIGIN": "https://utilora-play-games.thufailahamed627.workers.dev"` to `apps/web/wrangler.json` (`env.production.vars`), preserving all existing bindings (`API_SERVICE`, `DESIGN_LIBRARY`, `HOME_LIBRARY`, `NEXT_INC_CACHE_R2_BUCKET`, `NEXT_INC_CACHE_R2_PREFIX`, `AI_ASSISTANT_RATE_LIMIT`, `AI_SEARCH_RATE_LIMIT`, `WATCH_DB`, `NEXT_PUBLIC_API_URL`, `UTILORA_API_URL`, `NEXT_PUBLIC_CF_WEB_ANALYTICS_TOKEN`, `NEXT_PUBLIC_ADSENSE_CLIENT`).
  - Centralized `siteOrigin()` so `NODE_ENV === "production"` defaults to `https://zappykit.com` when `NEXT_PUBLIC_SITE_URL` is unset (preserving `http://localhost:3000` in dev/test).
- **Sitemaps & `<lastmod>`** (`apps/web/lib/sitemap-data.ts`, `scripts/seo-inventory-check.mjs`):
  - Added `lastModified` / `<lastmod>` output in `renderUrlset()` and `renderSitemapIndex()`.
  - Added offline validator `scripts/seo-inventory-check.mjs` checking XML, 50,000-URL / 50 MB limits, uniqueness, and optional `--gsc <csv>` comparison.
- **`/developers/tools` HTML payload reduction & metadata** (`apps/web/components/developer/developer-tools-grid.tsx`, `apps/web/components/developer/custom-pages.tsx`, `apps/web/lib/developer-content.ts`):
  - Extracted `DeveloperToolsGrid` (`"use client"`, `prefetch={false}`) receiving minimal card fields, cutting decoded HTML from `3,002,701` bytes (`948` `__next_f` chunks) to `1,524,285` bytes (`14` `__next_f` chunks, **-49.2%**) while keeping all `935` `<a href="/developers/tools/...">` links and identical UI.
  - Replaced stale `"Twelve validated tool contracts..."` metadata lead in `apps/web/lib/developer-content.ts`.
- **Structured data** (`apps/web/lib/seo.ts`):
  - Added `inLanguage: "en"` and `offers: { "@type": "Offer", price: "0", priceCurrency: "USD" }` to `WebApplication` in `toolJsonLd()` (only emitted for free web tool pages, not paid API/developer contract pages) and `inLanguage: "en"` to `collectionPageJsonLd()`.
- **IndexNow `/<key>.txt` & release workflow** (`apps/web/lib/edge-cache.ts`, `scripts/indexnow-submit.mjs`):
  - Added `indexNowKeyResponse()` in `apps/web/lib/edge-cache.ts`: serves HTTP `200` `text/plain; charset=utf-8` with exact `key` at `/<key>.txt` when `env.INDEXNOW_KEY` is configured (`[a-zA-Z0-9-]{8,128}`), while unknown keys fall through to `404`.
  - Updated `scripts/indexnow-submit.mjs`: manual CLI only (not scheduled or wired into middleware/builds), `INDEXNOW_ENABLED=false` default gate, `SITE_URL=https://zappykit.com`, `diffManifest()` (baseline creation on first run + `>30%` shrink guard unless `--force`), `isEligiblePublicUrl()`, and `submitBatch()` (500-URL batches, 10s timeout, backoff on 429/5xx, `--failed-out` retention).

## 2. Verification Matrix

| Check                                                                                      | Status                                       | Observed Evidence                                                                                                                                                                                                                                      |
| ------------------------------------------------------------------------------------------ | -------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Live vs local static sitemap reconciliation (`ZappyKit-Live-Sitemaps-2026-12-29.json`)     | **PASS**                                     | `9,405` local = `9,405` live across all 26 static sitemaps (`0` diffs; `core.xml` `563` = `563` with all `230` `/play/*` URLs restored)                                                                                                                |
| `next build --webpack` (`NEXT_PUBLIC_SITE_URL` + `NEXT_PUBLIC_GAMES_ORIGIN`)               | **PASS**                                     | `12,727` static pages generated cleanly                                                                                                                                                                                                                |
| Offline sitemap inventory (`scripts/seo-inventory-check.mjs`)                              | **PASS**                                     | `26` static maps, `9,405` unique `https://zappykit.com` URLs, `0` dupes, `0` errors, `<lastmod>` present                                                                                                                                               |
| `/play/2048` & `/play/snake` game iframes                                                  | **PASS**                                     | `https://utilora-play-games.thufailahamed627.workers.dev/2048/index.html` and `.../wavde/snake/index.html`                                                                                                                                             |
| `/developers/tools` payload, links & layout                                                | **PASS**                                     | `1,524,285` bytes (-49.2%), `935` links, `0` console/hydration errors, `0` overflow at `390`, `768`, `1440` px                                                                                                                                         |
| `/calculators/proportion`                                                                  | **PASS**                                     | Canonical `https://zappykit.com/calculators/proportion`, `3/4 = 15/x` solves `20`                                                                                                                                                                      |
| `/pdf/merge` & `e2e/phase3.spec.ts`                                                        | **PASS**                                     | HTTP `200`, canonical `https://zappykit.com/pdf/merge`; `23/23` active PDF E2E tests passed                                                                                                                                                            |
| `/templates` reachability & dialog                                                         | **PASS**                                     | `0` raw/rendered `/templates/` links on page 1 (first 48 are `communityTemplates` modal previews without `/templates/[id]` routes; `90` `designs` follow pagination); dialog opens & closes on `Escape`; all `90` direct URLs valid in `templates.xml` |
| `/sitemaps/deals.xml` (against local fixture `deals-api`)                                  | **PASS**                                     | HTTP `200`, valid XML containing fixture deal URL                                                                                                                                                                                                      |
| `/sitemaps/tech/pages.xml`, `cpus.xml` & `404`                                             | **PASS**                                     | HTTP `200` on tech sitemaps; `404` on `/this-route-does-not-exist-404`                                                                                                                                                                                 |
| IndexNow `/<key>.txt` & unit tests (`tests/seo-audit.test.ts`, `tests/edge-cache.test.ts`) | **PASS**                                     | `11/11` passed: dummy key `200 text/plain; charset=utf-8`, unknown key `404`, mocked `202`, diff guards                                                                                                                                                |
| Typecheck, ESLint & Prettier                                                               | **PASS**                                     | `pnpm --filter @utilora/web typecheck`, `eslint`, and `prettier --check` passed                                                                                                                                                                        |
| `pnpm --filter @utilora/web build:worker` (`opennextjs-cloudflare build`)                  | **PASS**                                     | Completed with Windows Developer Mode: `.open-next/worker.js`, `.open-next/assets`, and `.open-next/cache` generated (`12,727` static pages)                                                                                                           |
| Local `wrangler dev --local` Worker preview                                                | **NOT TESTED (Windows OpenNext limitation)** | `workerd` booted but OpenNext `handler.mjs` hit Windows path bug `Dynamic require of "/.next/server/middleware-manifest.json" is not supported`; `next start` + `edge-cache.ts` unit tests passed                                                      |
| `/deals` & `/sitemaps/deals.xml` (complete `Home` fixture)                                 | **PASS**                                     | Both returned HTTP `200` against local fixture `deals-api`; `deals.xml` included fixture deal URL                                                                                                                                                      |

## 3. Environment Variables Separation

- **Next.js Build Environment:** `NEXT_PUBLIC_SITE_URL="https://zappykit.com"`, `NEXT_PUBLIC_GAMES_ORIGIN="https://utilora-play-games.thufailahamed627.workers.dev"`, `NEXT_PUBLIC_BUILD_DATE` (optional).
- **Cloudflare Worker Runtime (`apps/web/wrangler.json` / Secrets):** `NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_GAMES_ORIGIN`, `NEXT_PUBLIC_API_URL`, `UTILORA_API_URL`, `NEXT_PUBLIC_CF_WEB_ANALYTICS_TOKEN`, `NEXT_PUBLIC_ADSENSE_CLIENT`, `NEXT_INC_CACHE_R2_PREFIX`, `UTILORA_NOINDEX` (`"true"` on staging only), `INDEXNOW_KEY` (Worker secret, optional).
- **IndexNow CLI / CI Release Job:** `INDEXNOW_KEY`, `INDEXNOW_ENABLED` (`"false"` by default), `SITE_URL="https://zappykit.com"`; baseline stored via `--prev-manifest <path>` (e.g. `.data/indexnow-manifest.json` or CI artifact).

## 4. Owner Deployment, Verification & Rollback Commands (PowerShell)

**1. Build & deploy Worker (populates R2 incremental cache `utilora-page-cache`):**

```powershell
$env:npm_config_manage_package_manager_versions="false"
$env:NEXT_PUBLIC_SITE_URL="https://zappykit.com"
$env:NEXT_PUBLIC_GAMES_ORIGIN="https://utilora-play-games.thufailahamed627.workers.dev"
$env:NEXT_PUBLIC_API_URL="https://utilora-api-production.thufailahamed627.workers.dev"
$env:UTILORA_API_URL="https://utilora-api-production.thufailahamed627.workers.dev"
$env:NEXT_PUBLIC_CF_WEB_ANALYTICS_TOKEN="25690797ce2c4b36835a1c953d6c3e17"
$env:NEXT_PUBLIC_ADSENSE_CLIENT="ca-pub-6701356322329716"
$env:INDEXNOW_ENABLED="false"
pnpm --filter @utilora/web build:worker
pnpm --filter @utilora/web exec opennextjs-cloudflare deploy --env production
```

_(Note: `apps/web/workers/page-cache.ts` uses read-only R2 incremental cache `utilora-page-cache` keyed by build ID. Do NOT skip `opennextjs-cloudflare deploy` with `OPEN_NEXT_DEPLOY="true"` + `wrangler deploy` on a fresh build, because `wrangler deploy` alone does not upload `.open-next/cache` to R2.)_

**2. Post-deployment production verification:**

```powershell
curl.exe -sI https://zappykit.com/sitemap.xml
curl.exe -sI https://zappykit.com/sitemaps/core.xml
curl.exe -sI https://zappykit.com/sitemaps/deals.xml
curl.exe -sI https://zappykit.com/deals
curl.exe -sI https://zappykit.com/play/2048
curl.exe -sI https://zappykit.com/calculators/proportion
```

**3. IndexNow baseline, dry run & single-URL submission (only after deploy + owner approval):**

```powershell
$env:INDEXNOW_KEY="<your-8-to-128-char-key>"
$env:INDEXNOW_ENABLED="false"
$env:SITE_URL="https://zappykit.com"
node scripts/indexnow-submit.mjs --url /calculators/proportion --dry-run
# After setting INDEXNOW_KEY as a Worker secret and verifying https://zappykit.com/<key>.txt returns 200:
$env:INDEXNOW_ENABLED="true"
node scripts/indexnow-submit.mjs --url /calculators/proportion --submit
```

**4. Rollback:**

```powershell
git revert <release-commit>
```

Then re-run step 1 (`build:worker` + `wrangler deploy --env production`).
