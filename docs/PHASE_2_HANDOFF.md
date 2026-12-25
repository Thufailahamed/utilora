# Phase 2 Handoff (Website-First)

**From:** Phase 1 product UI/UX + website-first strategy update  
**Date:** 2026-12-21  
**Read first:** [Phase 1 report](PHASE_1_REPORT.md) · [Phase 1 test report](PHASE_1_TEST_REPORT.md) · [Roadmap](ROADMAP.md) · [Future mobile development](FUTURE_MOBILE_DEVELOPMENT.md) · [Design system](DESIGN_SYSTEM.md) · [Component library](COMPONENT_LIBRARY.md) · [Page inventory](PAGE_INVENTORY.md)

## 1. Strategy and what is production-ready as a foundation

Utilora follows a **website-first** strategy: public website, backend API, canonical registry, shared engines, MCP servers, developer portal, Agent Hub, SDKs/CLI, admin dashboard, advertising infrastructure and SEO are active priorities. Native iOS/Android development is **deferred** until explicitly authorized; `apps/mobile` is preserved and must not be deleted or redesigned during current phases.

- Canonical registry in `packages/tool-registry`: 12 validated tools, 20 product categories (7 live), 16 populated subcategory routes, 8 editorial collections, aliases/typo search, canonical category/subcategory SEO helpers.
- Cohesive neutral-ink + lime visual identity in live CSS variables + `@utilora/design-tokens` (web/admin; mobile preserved).
- Website architecture: URL-synced discovery (`/tools`, `/search`), 20 category templates, 16 static `/topics/[category]/[topic]` subcategory pages, specialized tool workbenches, local workspace (localStorage/IndexedDB), workflows, developer portal, Agent Hub, honest auth/account/support/legal/pricing/status pages.
- SEO: unique metadata, canonicals, sitemap/robots, JSON-LD (WebSite/SearchAction, WebApplication, FAQPage, CollectionPage/ItemList, Article, BreadcrumbList) and real admin SEO audit.
- PWA/offline: installable manifest with icons/shortcuts; service worker cache `utilora-public-v3` includes subcategory routes.
- Performance: QR/CSV/diff tool dependencies lazy-load only on execution; shared JS bundle reduced (see test report).
- Advertising: consent-aware, configuration-gated AdSense infrastructure; inactive by default; CSP origins only added when configured; `/ads.txt` 404 unless configured; Settings → Advertising + consent banner prepared.
- Themed admin dashboard with real registry explorers, feature flags, feedback, API key metadata, health probes, MCP matrix, collections, publication readiness audit and SEO metadata audit; explicit honest boundaries elsewhere.
- Preserved mobile foundation (not active): Expo app with 5 tabs, SQLite schema v3, local execution of 12 tools, prior Phase 1 iOS simulator/Maestro record.

## 2. Where to start

### Website

- Routes: `apps/web/app/**`; new subcategory template `app/topics/[category]/[topic]/page.tsx` + `components/subcategory-page.tsx`.
- Shared UI: `components/ui/*`; SEO: `components/seo/json-ld.tsx` + `lib/seo.ts`; ads: `components/ads/*` + `lib/ads.ts`.
- Feature components: `components/tool`, `workspace`, `developer`, `agents`, `workflows`, `settings`, `auth`, `content`, `home`.
- Client state helpers: `lib/local-store.ts`, `workspace-db.ts`, `filters.ts`, `catalog.ts`, `tool-ui.ts`, `developer-content.ts`, `agent-content.ts`, `site-content.ts`.
- Menu/footer config: `lib/navigation.ts`; CSS: `app/globals.css` + `motion.css`.
- PWA: `app/manifest.ts`, `app/sw.js/route.ts`, `app/components/offline.tsx`, `public/icon*.png`.

### Admin

- `apps/admin/app/components/*`, `actions.ts`, `lib/sections.ts`, `lib/registry-audit.ts`, `app/**/page.tsx`, `globals.css`.
- `/publication` and `/seo` are dedicated real-data pages; `[section]` remains for boundary/registry sections. Actions proxy only whitelisted admin API paths and re-check `ADMIN_ACCESS_TOKEN` via `authorized()`.

### Shared engines and contracts

- Registry: `packages/tool-registry/index.ts` (heavy libs loaded via dynamic `import()` inside execution), `categories.ts`, `collections.ts`, `examples.ts`.
- Runtime/adapters: `packages/tool-runtime`, `packages/platform-adapters`, `packages/workflow-engine`, `packages/product-infrastructure` (web + mobile placement contracts), `packages/design-tokens`.
- Development tools: `packages/sdk-typescript`, `sdks/python`, `packages/cli` (workspace sources; not published).

### Mobile (deferred, preserve)

- `apps/mobile/*` — do not delete or redesign during website-first phases. See [FUTURE_MOBILE_DEVELOPMENT.md](FUTURE_MOBILE_DEVELOPMENT.md) for future work.

### Registry contracts (do not break)

- `id`, `slug`, `category`, URLs, Zod input/output schemas and execute logic are preserved from Phase 0.
- Adding a tool requires: registry definition + topics, UI config/result renderer, mobile option labels/validation only when native track resumes, tests, route sweep entry, then docs inventory regeneration (`node scripts/generate-page-inventory.mjs`).
- Adding a subcategory page requires only a published tool with a valid topic; `getSubcategoryRoutes()` automatically drives static params, sitemap, service worker, admin audits and tests.

## 3. Important engineering conventions

1. **Theme:** never introduce a new palette/font/logo; use tokens/classes/components from `DESIGN_SYSTEM.md`.
2. **No fabricated data:** if a backend/provider isn't configured, create a boundary page/callout with real next steps. No fake tools, users, revenue, uptime, popularity, ad requests or success states.
3. **Accessibility:** preserve focus management, aria labels/pressed/current, `aria-describedby` errors, focusable table regions, skip link, reduced motion. Run axe E2E after UI changes.
4. **Local-first/privacy:** destructive local actions require confirmation; file persistence requires explicit consent; never log tool payloads/credentials; ad consent defaults to unset and no ad script loads without explicit allow.
5. **Routing:** category pages are static (`dynamicParams=false`, no server `searchParams`); subcategory pages are static (`dynamicParams=false`) from `getSubcategoryRoutes()`; unknown routes return real 404.
6. **SEO:** update metadata/canonical, sitemap/robots rules, JSON-LD where appropriate, internal links and `docs/PAGE_INVENTORY.md` for new public pages.
7. **Performance:** dynamically import heavy tool libraries inside execution; do not globally load PDF/image/video/creative editor bundles; avoid adding registry dependencies that leak into shared metadata routes.
8. **Docs truth:** MCP commands, API endpoints, scopes, ad config and SDK distribution status must match actual code; keep “unverified” explicit.
9. **Tooling:** use working pnpm at `/tmp/utilora-tools/node_modules/.bin/pnpm`; set `UTILORA_CHROME_PATH` for Playwright unless browser binaries are installed.
10. **Screenshots/inventory:** rerun `scripts/capture-screenshots.mjs` after UI changes when appropriate and `scripts/generate-page-inventory.mjs` after route changes.

## 4. Prioritized Phase 2 backlog (website-first)

### P0 — Website reliability, security and launch prerequisites

- Configure real identity (accounts, secure sessions, email verification/password reset provider), account deletion/export, session/device listing; enable auth pages only when configured.
- OAuth 2.1/PKCE and resource-bound authorization for remote MCP; verify with real external MCP clients and document only tested ones.
- Add operator endpoints + UI for API key create/rotate one-time secret, account list/detail, quotas/credits ledger, usage aggregates, execution list, audit log read; browser-test admin mutations.
- Production D1 IDs, secrets, domains, CSP review, edge rate-limit tuning, staging deployment with approval. No production deployment was performed.
- Legal counsel review of privacy/terms/cookies/accessibility/security drafts; verify support/security contacts; finalize Search Console/Bing/analytics only with approved configuration.

### P1 — Website tool depth & performance

- Expand tools through template families in priority order: shared execution/file-processing engines → PDF tools → image tools → text/file tools → calculators → converters → developer utilities → generators → financial → daily → video/audio. Each tool must pass registry validation, UI config, tests, route sweep and docs.
- Add more PDF/image/text/file engines with explicit local-first boundaries and lazy-loaded dependencies; never ship a category page with fake cards.
- Further performance work: measure Lighthouse budgets, consider static generated search index, optimize remaining shared registry client weight, keep LCP/INP/CLS targets documented with real measurements.
- Improve tool input UX (drag/drop polish, async progress, export formats) and add more tests around result renderers.

### P1 — Website, SEO & developer ecosystem

- Expand useful content (tool guides, help, blog, changelog) without thin/duplicated SEO pages; update admin SEO audit descriptions where suggestions exist.
- Production developer portal verification against a deployed API; real MCP client guides; self-service API key lifecycle after auth.
- Add search console/Bing verification only after authorized deployment; review structured data with Rich Results Test then record results.

### P2 — Advertising and monetization (only with approval)

- If ads are approved: provision AdSense publisher/unit IDs via build env, complete legal/consent review (GDPR/EEA/UK), test ad fill/layout in staging, validate CSP and `ads.txt`, then activate. Keep default builds inert. No native AdMob until mobile track is authorized.
- Subscriptions/payments remain not configured; do not add purchase UI before provider, entitlements enforcement and legal readiness.

### P2 — Quality automation

- Add Safari/WebKit + Firefox Playwright projects where browsers are available; 400% zoom/reflow and assistive-tech manual checklists; Lighthouse budgets and automated broken-link/registry checks in CI.
- Admin browser mutation E2E (flag save/review/revoke) and authenticated route sweep for `/publication`, `/seo`.

### Deferred — Native mobile (future track)

- Do not start unless explicitly authorized. When authorized, follow [FUTURE_MOBILE_DEVELOPMENT.md](FUTURE_MOBILE_DEVELOPMENT.md) phases M0–M5 (re-baseline, parity, adapters/engines, auth/sync, AdMob/subscriptions with consent, store release). Preserve the existing `apps/mobile` code unchanged until then.

## 5. Known gotchas

- `apps/mobile/app/tool/[id].tsx` uses React Native’s deprecated `Clipboard` export; replace with `@react-native-clipboard/clipboard` only when native work resumes and adding dependencies is acceptable.
- Mobile `usePreferences`/SQLite hooks are straightforward but PreferencesProvider loads asynchronously; initial frames use defaults until rows load.
- Native app version is still `0.0.1` in `app.json`; no store badges/links exist intentionally.
- Admin `AdminConfirmSubmit` calls `form.requestSubmit()`; use it only inside a form with a server action.
- Dev API on port 8787 may conflict with unrelated local processes; admin/playground URLs come from env vars (`UTILORA_API_URL`, `NEXT_PUBLIC_API_URL`). Client `NEXT_PUBLIC_API_URL` and all `NEXT_PUBLIC_ADS*` values are baked at build time.
- Web build is webpack (`next build --webpack`). Service worker cache version is `utilora-public-v3`; bump it when changing precached public route lists materially.
- Ads: `parseAdsConfig` needs flag + valid publisher; each placement needs its own slot ID; consent defaults to unset; `/ads.txt` is dynamic and 404 unless `NEXT_PUBLIC_ADSENSE_CLIENT` is valid. CSP in `next.config.ts` only adds Google origins when enabled + valid publisher.
- `docs/page-inventory.json` includes web, preserved mobile and admin entries; regenerate after route changes (`node scripts/generate-page-inventory.mjs`). At this revision: 206 entries (153 web, 17 preserved mobile, 36 admin).
