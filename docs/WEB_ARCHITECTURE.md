# Web Architecture

See [WEB_PAGE_ARCHITECTURE.md](WEB_PAGE_ARCHITECTURE.md) for the complete route, state, SEO and performance architecture and [NAVIGATION_ARCHITECTURE.md](NAVIGATION_ARCHITECTURE.md) for navigation behaviour.

Summary: Utilora follows a website-first strategy; the Next.js 16 App Router site (webpack production build) is the primary product surface and the current mobile web/PWA experience. It renders a registry-driven website with static homepage/category/subcategory/tool/collection/developer/agent/help/blog/legal pages and client-synced tools directory/search. Root layout owns metadata, Geist font, theme boot script, toast provider, header, footer, service-worker registration, consent-gated ad boundary and anchor slot.

- **Registry-driven routes:** `/` home, `/tools` directory, `/search`, `/explore`, 20 category templates (7 live, 13 noindex in development), `/topics/[category]/[topic]` populated subcategory pages (16 static routes from `getSubcategoryRoutes()`), 12 tool pages, 8 collection pages.
- **Local storage:** `lib/local-store.ts` (localStorage: favorites, recents, searches, collections, projects, downloads, workflow definitions, settings) and `lib/workspace-db.ts` (IndexedDB saved results and local files). No server session or cloud sync.
- **Execution:** local tool execution through `@utilora/tool-runtime`; heavy QR/CSV/diff libraries are dynamically imported inside tool execution so metadata/search routes do not bundle them. Developer playground/account lookups call a configured API with in-memory keys.
- **SEO:** canonical metadata, generated sitemap/robots, and JSON-LD structured data (`components/seo/json-ld.tsx`, `lib/seo.ts`) for WebSite/SearchAction, WebApplication, FAQPage, CollectionPage/ItemList, Article and BreadcrumbList.
- **PWA/offline:** installable manifest with 192/512/1024 icons and shortcuts; production service worker (`/sw.js`, cache `utilora-public-v3`) caches visited public pages, including subcategory routes, and static assets.
- **Advertising:** consent-aware AdSense infrastructure (`components/ads/*`, `lib/ads.ts`) stays inactive unless configured, consented and approved; default builds render nothing and keep the strict CSP.
- **Admin companion:** `apps/admin` is a separate protected Next.js app with real registry views, API-backed operations and registry-derived publication/SEO audits.

Native mobile development (`apps/mobile`) is deferred and preserved; see [FUTURE_MOBILE_DEVELOPMENT.md](FUTURE_MOBILE_DEVELOPMENT.md). Phase 1 + website-first E2E covers discovery, subcategories, structured data, PWA/offline, ads-off boundaries, tools, workspace, workflows, developer/Agent pages, auth boundaries, accessibility, responsive overflow and route sweeps.
