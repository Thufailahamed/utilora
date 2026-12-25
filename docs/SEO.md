# SEO

**Updated:** 2026-12-21 (website-first update)

## Metadata and indexing

- Root metadata (`apps/web/app/layout.tsx`): title template `%s | Utilora`, description, Open Graph/Twitter defaults, `metadataBase` from `NEXT_PUBLIC_SITE_URL`, icons and `appleWebApp` metadata.
- Per-page metadata: canonical URLs on home, tools, live categories, populated subcategory pages, tools, collections, developer docs/contracts/reference, Agent Hub, help, blog, pricing, roadmap, mobile status and company/legal draft pages.
- **Indexable:** homepage, `/tools`, live category pages (7), populated subcategory pages (16), all 12 tools, collections (8), explore, developer docs/contracts/reference (public), Agent Hub, pricing, help/blog/changelog/roadmap/mobile, legal drafts (flagged for counsel).
- **Noindex:** unpublished categories (`noindex, follow`), `/search`, workspace, `/favorites`, `/recent`, auth/account, settings, developer account pages (playground/dashboard/api-keys/usage/executions/settings), status (`noindex, follow`), workflows private pages, `/workflows/[id]/executions`.
- `robots.ts` disallows private/auth/account/workspace/search/developer-account routes and points to the sitemap.
- `sitemap.ts` is generated from the canonical registry: published categories, populated subcategory routes (`/topics/[category]/[topic]`), published tools, editorial collections, developer nav (excluding non-public account/playground slugs), Agent Hub pages/tools, help articles, blog posts and verified static routes. Unpublished category previews and noindex pages are excluded. Verified in E2E.

## Subcategory SEO pages

- Route: `apps/web/app/topics/[category]/[topic]/page.tsx` with `dynamicParams = false` and static params from `getSubcategoryRoutes()` (16 populated routes across 7 live categories).
- Metadata comes from `subcategorySeo()` in the canonical registry: unique title `${subcategory.name} — ${category.name} tools`, unique description ≤158 chars including real published tool names, canonical URL, Open Graph URL and `index: true`.
- Unknown or unpublished topic routes return HTTP 404. Planned/empty subcategories are not generated and remain clearly labelled on category pages.
- Discovery: category task cards and the new subcategory link section route to `/topics/...`; tool pages show topic chips linking to their subcategory pages; subcategory pages link back to the category, sibling populated subcategories and related live categories.

## Structured data (JSON-LD)

Implemented with a sanitized server component (`apps/web/components/seo/json-ld.tsx`, escaping `<` to `\u003c` per Next.js docs) and builders in `apps/web/lib/seo.ts`:

| Page                         | JSON-LD types                                                                    |
| ---------------------------- | -------------------------------------------------------------------------------- |
| Homepage                     | `WebSite` with `SearchAction` targeting `/search?q={search_term_string}`         |
| Tool pages                   | `WebApplication`, `FAQPage` (matching visible FAQ `<details>`), `BreadcrumbList` |
| Live category pages          | `CollectionPage` + `ItemList` of real tools, `BreadcrumbList`                    |
| Subcategory pages            | `CollectionPage` + `ItemList`, `BreadcrumbList`                                  |
| Collection details           | `CollectionPage` + `ItemList`, `BreadcrumbList`                                  |
| Blog posts and help articles | `Article`, `BreadcrumbList`                                                      |

E2E (`e2e/website-first.spec.ts`) parses emitted JSON-LD and asserts expected types, canonical URLs and FAQ/tool list consistency. Structured data is generated from the registry; no rich-result, ranking or Search Console claims are fabricated.

## Admin SEO audit

`apps/admin/app/seo/page.tsx` + `apps/admin/lib/registry-audit.ts` compute an audit live from the registry for all indexable registry routes (12 tools + 7 categories + 16 subcategories + 8 collections = 43 at this revision). It reports duplicate/missing/over-long titles or descriptions as errors, short-title/short-description suggestions, and route-level status. Unit tests assert 0 errors and unique titles/descriptions. This does not replace a production crawl or Search Console.

## Still unconfigured

- Production domain, HTTPS verification, Google Search Console and Bing Webmaster Tools verification, sitemaps submission and crawl monitoring require an authorized deployment.
- No analytics/search-console API data or ranking metrics are invented.
- Legal/company pages remain drafts flagged for review until counsel approves them.
- Internal link crawl, route/status checks, axe accessibility scans and structured-data checks run in Playwright E2E.
