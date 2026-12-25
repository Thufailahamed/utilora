# Web Page Architecture

## 1. Rendering model

- Next.js 16 App Router with the **webpack** production build (`next build --webpack`); React 19; strict TypeScript.
- Root layout (`apps/web/app/layout.tsx`) owns metadata defaults, Geist font, theme boot script, `ToastProvider`, `SiteHeader`, `<main id="main-content">` and `SiteFooter`.
- Server components handle static content, metadata, registry data and route validation. Client components handle search/filter state, dialogs, local storage/IndexedDB, forms, execution and service worker registration.
- No server-side user session exists. All user workspace state is browser-local.

## 2. Route map

| Area                          | Files                                                                                                                                                                                                         | Notes                                                                                                                                                              |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Home                          | `app/page.tsx`                                                                                                                                                                                                | Static; renders the `components/home/*` sections                                                                                                                   |
| Tools directory               | `app/tools/page.tsx`                                                                                                                                                                                          | Reads `searchParams` via client-synced initial state; custom page                                                                                                  |
| Search                        | `app/search/page.tsx`                                                                                                                                                                                         | URL-synced query/category/platform/sort                                                                                                                            |
| Explore                       | `app/explore/page.tsx`                                                                                                                                                                                        | Explicit route for discovery hub                                                                                                                                   |
| Collections                   | `app/collections/page.tsx`, `app/collections/[slug]/page.tsx`                                                                                                                                                 | Static params from registry; unknown slugs 404                                                                                                                     |
| Categories                    | `app/[category]/page.tsx`                                                                                                                                                                                     | `generateStaticParams` for 19 product categories (explore excluded), `dynamicParams=false`; 404 unknown; unpublished noindex; no server `searchParams` read        |
| Subcategories                 | `app/topics/[category]/[topic]/page.tsx`                                                                                                                                                                      | Static params from `getSubcategoryRoutes()` (16 populated topics), `dynamicParams=false`; 404 unknown/planned; canonical metadata, JSON-LD, sitemap, offline cache |
| Tools                         | `app/[category]/[slug]/page.tsx`                                                                                                                                                                              | 12 static tool pages; `dynamicParams=false`; rich supporting sections + developer disclosure + JSON-LD                                                             |
| Workspace                     | `app/workspace/layout.tsx`, `page.tsx`, `[section]/page.tsx`                                                                                                                                                  | Tab row and colour banner; 9 static sections; all noindex                                                                                                          |
| Legacy shortcuts              | `app/favorites/page.tsx`, `app/recent/page.tsx`                                                                                                                                                               | Standalone views preserving URLs                                                                                                                                   |
| Workflows                     | `app/workflows/*`                                                                                                                                                                                             | Discover/templates/my/new + dynamic `[id]` and `[id]/executions`                                                                                                   |
| Developer portal              | `app/developers/page.tsx`, `app/developers/[...slug]/page.tsx`                                                                                                                                                | `generateStaticParams` over 35 slugs/tool contracts; unknown 404                                                                                                   |
| Agent Hub                     | `app/agents/page.tsx`, `app/agents/[...slug]/page.tsx`                                                                                                                                                        | Overview + docs + 12 tool pages; unknown 404                                                                                                                       |
| Auth                          | `app/login`, `register`, `forgot-password`, `reset-password`, `verify-email`                                                                                                                                  | Static disabled previews; noindex follow                                                                                                                           |
| Account                       | `app/account/layout.tsx`, `page.tsx`, `[section]/page.tsx`                                                                                                                                                    | 8 sections; preferences embeds functional local settings                                                                                                           |
| Settings                      | `app/settings/page.tsx`                                                                                                                                                                                       | Functional local settings + explicit boundaries                                                                                                                    |
| Pricing/company/support/legal | `app/pricing`, `about`, `contact`, `help`, `help/[article]`, `feedback`, `faq`, `privacy`, `terms`, `cookies`, `accessibility`, `security`, `status`, `changelog`, `blog`, `blog/[slug]`, `roadmap`, `mobile` | Static content except `status` (live probes, `force-dynamic`) and `feedback` (client POST)                                                                         |
| Metadata routes               | `app/sitemap.ts`, `app/robots.ts`, `app/manifest.ts`, `app/sw.js/route.ts`                                                                                                                                    | Generated from registry/content; private/noindex pages excluded                                                                                                    |

## 3. Data and state layers

```
UI (server/client components)
  ├─ @utilora/tool-registry  → categories, tools, contracts, collections, search
  ├─ @utilora/tool-runtime   → shared validation/execution lifecycle
  ├─ @utilora/workflow-engine → JSON format + checksum sequence
  ├─ lib/local-store.ts      → localStorage (favorites, recents, searches, collections, projects, downloads, workflow defs/runs, settings)
  ├─ lib/workspace-db.ts     → IndexedDB utilora.workspace v2 (items, files)
  ├─ lib/ads.ts              → build-time AdSense config + local consent choice (inactive by default)
  ├─ Cache Storage + SW      → visited public pages/static assets (utilora-public-v3)
  └─ Browser fetch           → configured API (playground, usage, execution lookup, feedback)
```

- Custom event `utilora:store` plus `storage` events keep cards, headers and views synchronized.
- `useLocalValue` and `useHydrated` avoid hydration mismatches by using safe fallbacks until mount.
- Size limits: 50 saved items, 25 local files, 1 MB/file, 100 download records, 200 workflow runs, 50 workflows/collections/projects, 8 recent searches, 50 recents.

## 4. Tool execution

1. `ToolWorkbench` keeps field values, file info and example state.
2. Local validation checks numeric/enum/text/file constraints and tool-specific preconditions (JSON syntax, Base64, URL percent-encoding, unit families, absolute zero, SHA single-source, QR/UUID bounds, percentage zero base).
3. `execute(id, payload, {environment:"browser", randomUUID, signal, onState})` validates again and executes through the shared runtime. Heavy tool libraries (QR, CSV, diff) are dynamically imported inside tool execution and are not part of the shared page bundle.
4. UI maps states (`validating`, `preparing`, `processing`) and errors to human messages; cancellation uses `AbortController`.
5. Result renderers present typed output; export text/extension/file name come from `getResultExport`; downloads append local metadata history; save writes IDB.

## 5. SEO and error semantics

- Root metadata uses title template `%s | Utilora`, default Open Graph/Twitter and metadataBase from `NEXT_PUBLIC_SITE_URL`.
- Live tools, live categories, populated subcategories, collections, docs, agent pages, help, blog, legal drafts, pricing/company pages: indexable with canonical URLs.
- Empty/planned categories, workspace, search, auth, account, settings, developer account pages and status: `noindex` (most `follow: true`; workspace/account `noindex, nofollow`); excluded from sitemap and most also disallowed in robots.
- JSON-LD structured data is emitted server-side via `components/seo/json-ld.tsx` and `lib/seo.ts` for WebSite/SearchAction (home), WebApplication + FAQPage + BreadcrumbList (tools), CollectionPage/ItemList + BreadcrumbList (categories, subcategories, collections), Article + BreadcrumbList (blog, help). Unpublished/noindex boundaries are excluded from structured data claims.
- Unknown tool/category/subcategory/route paths return HTTP 404 via `notFound()` / constrained static params, tested. `/topics/[category]/[topic]` is constrained with `dynamicParams=false`.
- `error.tsx` and `not-found.tsx` are styled with recovery links. The skeleton `components/page-loading.tsx` is re-exported as `loading.tsx` by dynamic routes whose address always exists. There is no root `loading.tsx`: it would send status 200 before a page can answer 404.

## 6. Performance choices

- Static generation for home, categories, subcategories, tools, collections, docs, agent pages, help, blog, legal and workspace sections; dynamic rendering only where needed (`/tools`, `/search`, `/status`, local-ID workflow pages, `/ads.txt`).
- Tool-specific result renderers are bundled in the tool client workbench; **QR encoding, CSV parsing and diffing are dynamically imported only when those tools execute** so they are not shipped in the shared registry chunk on every route. Heavy PDF/image/video/audio libraries are not loaded globally (none are published yet).
- The homepage gives every section of the site a chapter of its own (`components/home`): the section index, a hand of games, live tools, the gradient wall, a phone comparison, the tool wheel, a room to redecorate, templates and websites, and offers. Counts and values come from the catalogues through `sections-data.ts` and `worlds-data.ts`; offers load in the browser and fall back to links when the deals API does not answer.
- Icons are imported individually from `lucide-react`; font is a single bundled variable WOFF2 with `display: swap`; the homepage uses locally served WebP renders and short muted MP4 loops from `public/home` (about 1.4 MB in total, with offscreen images loaded lazily). Loops play only while visible, and reduced-motion settings leave the still image. PWA icons are static 192/512/1024 PNGs generated from the existing icon.
- Service worker only caches public paths (including populated subcategory pages) and `/_next/static/`; navigations are network-first with cache fallback. Cache name `utilora-public-v3` retires older caches on activation.
- Advertising code is a lazy, consent-gated client boundary: default builds render no ad markup, load no Google script and keep CSP without AdSense origins; when configured, CSS reserves slot height to limit layout shift.
- Local production measurements before/after lazy tool imports are recorded in `docs/PHASE_1_TEST_REPORT.md` and `docs/PERFORMANCE.md`.

## 7. Existing docs

- `docs/WEB_ARCHITECTURE.md` gives the short engineering summary.
- `docs/NAVIGATION_ARCHITECTURE.md`, `docs/DESIGN_SYSTEM.md`, `docs/COMPONENT_LIBRARY.md` and `docs/TOOL_PAGE_TEMPLATES.md` cover UI contracts.

## Phase 15 template routes

The dedicated /templates directory and statically constrained /templates/[id] detail pages use the template registry subpath, independent of tool counts. The editor opens in a lazy modal with no private URLs. Public pages are in the core sitemap. Unknown IDs return 404.

## Open source discovery, December 2026

The Developers menu links to `/opensource`. Public project routes use a constrained GitHub catalog. The workspace links to local repository favorites and follows. See the [implementation and verification report](OPEN_SOURCE_REPORT.md) and [architecture](OPEN_SOURCE_PLATFORM.md) for coverage and outstanding work.

## Discover · December 2026

The website header, universal search and workspace link to /discover. The reviewed resource registry drives static profiles, local filters, curated collections and REST and MCP discovery. See [Discover](DISCOVER.md) for the source registry, publication instructions and outstanding work.

## Deals · December 2026

The website header, the footer and the sitemap link to `/deals`. Offers, stores, categories, collections and countries are read from the Deals API, not from the tool registry. Filtered lists, search and personal pages are not indexed. Staff work at `/deals/desk` and in the admin application under Deals. See [Deals architecture](deals/ARCHITECTURE.md) and [progress](deals/PROGRESS.md).
