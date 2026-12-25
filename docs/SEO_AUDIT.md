# SEO Audit Report — Phase 14

**Date:** 2026-12-24  
**Target:** Local production build served at `http://127.0.0.1:5490` (`UTILORA_NEXT_DIST_DIR=.next-p14`); canonical origin at build time was default `http://localhost:3000` (`NEXT_PUBLIC_SITE_URL` unset), so the audit compares canonical paths/cross-checks same-origin paths rather than the build-time host. Production must be built with the real `NEXT_PUBLIC_SITE_URL` before final deployment.  
**Method:** `scripts/phase14-seo-audit.mjs` parses `/sitemap.xml` and every child sitemap, crawls every URL, parses rendered HTML metadata/structured data/headings, follows internal links not already in sitemaps, and checks explicit noindex/404 boundary routes. Screenshots/Lighthouse are not part of this audit.

## Final crawl result

| Metric                                | Result                                 |
| ------------------------------------- | -------------------------------------- |
| Sitemap index                         | `/sitemap.xml` → **17 child sitemaps** |
| Indexable URLs discovered             | **3,477**                              |
| Pages crawled                         | **3,477**                              |
| HTTP status counts                    | **200: 3,477** (no errors)             |
| Crawl issues                          | **0** (`issueCounts: {}`)              |
| Duplicate titles / descriptions       | **0 / 0**                              |
| Missing titles / descriptions         | **0 / 0**                              |
| Canonical issues                      | **0**                                  |
| Broken internal links discovered      | **0**                                  |
| Heading `<h1>` count                  | Exactly 1 on every crawled page        |
| JSON-LD present                       | Every crawled page has JSON-LD         |
| Open Graph title/image & Twitter card | Present on every crawled page          |
| HTML `lang="en"`                      | Present on every crawled page          |

### Sitemap coverage (final build)

| Sitemap                           | URLs | Contents                                                                                                                                                                                                                                            |
| --------------------------------- | ---: | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/sitemaps/core.xml`              |  230 | Homepage, tools/explore/collections/workflows hubs, core legal/company/help-index links, 12 category hubs, 112 populated subcategories, 8 collections, workflow runners, 8 converter pairs, 9 landing pages, template library and other core routes |
| `/sitemaps/gradients.xml`         |  450 | Indexable gradient library detail pages (rich gradient pages only)                                                                                                                                                                                  |
| `/sitemaps/tools-pdf.xml`         |   47 | Every PDF tool                                                                                                                                                                                                                                      |
| `/sitemaps/tools-image.xml`       |   80 | Every image tool                                                                                                                                                                                                                                    |
| `/sitemaps/tools-video.xml`       |   19 | Every video tool                                                                                                                                                                                                                                    |
| `/sitemaps/tools-audio.xml`       |   25 | Every audio tool                                                                                                                                                                                                                                    |
| `/sitemaps/tools-text.xml`        |   71 | Every text tool                                                                                                                                                                                                                                     |
| `/sitemaps/tools-files.xml`       |   40 | Every file tool                                                                                                                                                                                                                                     |
| `/sitemaps/tools-calculators.xml` |  399 | Every calculator tool                                                                                                                                                                                                                               |
| `/sitemaps/tools-converters.xml`  |   17 | Every converter tool                                                                                                                                                                                                                                |
| `/sitemaps/tools-developer.xml`   |   13 | Every developer tool                                                                                                                                                                                                                                |
| `/sitemaps/tools-generators.xml`  |   10 | Every generator tool                                                                                                                                                                                                                                |
| `/sitemaps/tools-finance.xml`     |  100 | Every finance calculator                                                                                                                                                                                                                            |
| `/sitemaps/tools-daily.xml`       |   99 | Every daily utility                                                                                                                                                                                                                                 |
| `/sitemaps/blog.xml`              |   11 | `/blog`, 3 posts, `/help`, 6 help articles                                                                                                                                                                                                          |
| `/sitemaps/agents.xml`            |  928 | `/agents`, `/agents/tools`, agent docs and per-tool agent pages                                                                                                                                                                                     |
| `/sitemaps/developers.xml`        |  938 | `/developers`, public docs excluding private noindex pages, per-tool contracts                                                                                                                                                                      |

`/workflows/json-checksum` was removed from the sitemap because the page is intentionally `noindex` and lacks a canonical. `/workflows/templates` is included via the workflow templates route. Planned/unpublished categories (`studio`, `games`, `quizzes`, `learn`, `career`, `wellness`) are excluded from sitemaps and their boundary pages are `noindex`.

## Issues found during Phase 14 crawl and fixes

1. **Missing Open Graph images (160 pages initially):** dedicated category hubs (`pdf`, `image`, `audio`, `video`), `hubMetadata` pages (`text`, `files`, `developer`, `generators`), topics (112), collections (8), blog posts (3), help articles (6) and workflow runner pages (23) overrode `openGraph` without an image. Added `OG_IMAGE` (1200×630 `/og-default.png`, generated with Chrome) and Twitter `summary_large_image` across these metadata functions.
2. **Duplicate meta descriptions (920 `/agents/tools/:id` pages colliding with canonical tool pages):** agent tool metadata used `tool.agentDescription` which matched the tool page description. Changed agent tool metadata to a unique “Agent/MCP reference for {tool.name}: …” description. Final crawl reports 0 duplicates.
3. **`/workflows/json-checksum` in sitemap but noindex/no canonical:** removed from `coreEntries`; final boundary checks pass.
4. **Gradient duplicates (7 pairs) after the concurrent gradient library was added:** title generation now appends “Aura”/“Classic” for duplicate gradient names; final crawl reports 0 duplicate titles.
5. **Template library assumption:** initial audit assumed planned `/templates` routes were unpublished; current template library routes return 200 with canonical metadata and are now included as live pages. The audit's unpublished-route check only flags truly planned categories.
6. **Landing page overflow (UI, not SEO crawl):** fixed separately; see UI_UX_AUDIT.
7. **Initial metadata audit (Admin `/seo` via registry):** 1,052 registry-derived routes (920 tools + 12 categories + 112 subcategories + 8 collections) with 0 errors, 0 duplicate titles/descriptions (unchanged from earlier phases; expanded admin page now includes local crawl and sitemap panels).

## Indexation boundary checks

| Path                         | Expectation                  | Observed                    |
| ---------------------------- | ---------------------------- | --------------------------- |
| `/search`                    | `noindex`                    | 200 + noindex               |
| `/studio`                    | `noindex` (planned category) | 200 + noindex, 0 tool cards |
| `/workspace`                 | noindex or auth              | 200 + noindex               |
| `/nonexistent-phase14-check` | 404                          | 404 + noindex               |

`robots.txt` returns 200, references `/sitemap.xml`, and disallows workspace, favorites, recent, search, settings, account/auth, developer private pages and private workflow routes.

## Structured data verification

- Homepage: `WebSite` with `SearchAction`; global `Organization` on all pages.
- Tool pages and landing pages: `WebApplication` + `FAQPage` + `BreadcrumbList`.
- Category/subcategory/collection: `CollectionPage` + `ItemList` + `BreadcrumbList`.
- Blog/help: `Article` + `BreadcrumbList`.
- No fake ratings/reviews/rich-result claims. `e2e/website-first.spec.ts` verifies JSON-LD parsing for home, tool and category pages; `e2e/phase14.spec.ts` verifies landing page FAQ/WebApplication JSON-LD.

## Search-engine integrations status (no fabricated metrics)

| Integration                        | State                   | Notes                                                                                           |
| ---------------------------------- | ----------------------- | ----------------------------------------------------------------------------------------------- |
| Google Search Console verification | **Not configured**      | Hook: `NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION`; impressions/clicks/queries/indexation unavailable |
| Bing Webmaster verification        | **Not configured**      | Hook: `NEXT_PUBLIC_BING_SITE_VERIFICATION` (`msvalidate.01`)                                    |
| Google Analytics                   | **Not configured**      | No GA script/ID configured                                                                      |
| Cloudflare Web Analytics           | **Not configured**      | Consent-gated token loader exists; token unset                                                  |
| IndexNow                           | **Dry-run tested only** | `scripts/indexnow-submit.mjs`; no submission or key file deployed                               |
| Sitemap submission                 | **Not performed**       | Submit `https://<production-domain>/sitemap.xml` after authorized deploy                        |

## Residual / manual items

- Build and deploy with the real `NEXT_PUBLIC_SITE_URL` (canonical host currently defaults to localhost in this local build), then rerun the crawl against the production staging origin so absolute sitemap/canonical URLs are verified with the real host.
- Register/verify Google Search Console and Bing Webmaster Tools, submit the sitemap index, watch for indexation/crawler issues; connect analytics only with authorization/consent compliance.
- External-link validation and third-party destination health were not checked (only internal links discovered during crawl were requested).
- Search Console/Bing/analytics metrics remain explicitly unavailable in admin/admin SEO rather than estimated.
- Rich-result eligibility depends on search engines; no guaranteed ranking, review stars, FAQ rich result or traffic is claimed.
