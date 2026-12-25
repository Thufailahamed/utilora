# Phase 1 Test and Verification Report

**Date:** 2026-12-21  
**Environment:** macOS (arm64), Node 24.16.0, pnpm 10.30.0, Next.js 16.5.3, Expo 58.1.4, iOS 26.5 simulator (iPhone 17 Pro), Google Chrome (system install).  
**Important environment note:** the user-level `pnpm` shim on this machine is broken (`/Users/thufailahamed/Library/pnpm/bin/pnpm` points to a missing global binary). Verification used the working pnpm 10.30.0 binary at `/tmp/utilora-tools/node_modules/.bin/pnpm` and prepended its directory to `PATH` for Turborepo subprocesses. Playwright’s headless shell was not installed, so `UTILORA_CHROME_PATH="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"` was used.

## 1. Summary

| Check                                         | Result            | Notes                                                                             |
| --------------------------------------------- | ----------------- | --------------------------------------------------------------------------------- |
| Workspace TypeScript typecheck                | **PASS**          | 12/12 package tasks                                                               |
| ESLint                                        | **PASS**          | 0 errors/warnings (`.wrangler` generated temp dirs ignored)                       |
| Prettier format check                         | **PASS**          | after `pnpm format`                                                               |
| Dependency boundary check                     | **PASS**          | 13 packages, no app leakage or cycles                                             |
| Vitest unit/integration suite                 | **PASS**          | 8 files, 52 tests (was 7 files / 43 tests in Phase 0)                             |
| Python SDK tests                              | **PASS**          | 2 tests                                                                           |
| Python accounting test                        | **PASS**          | 1 test                                                                            |
| Web production build (`next build --webpack`) | **PASS**          | 161 static pages generated; all required routes compiled                          |
| Admin production build                        | **PASS**          | 31 static pages generated                                                         |
| Mobile typecheck                              | **PASS**          | Expo Router typed routes compile                                                  |
| Mobile Expo export (`--platform all`)         | **PASS**          | iOS + Android Hermes bundles (3.7 MB each), 33 assets                             |
| Native iOS Release simulator build            | **PASS**          | `xcodebuild ... Release-iphonesimulator build` succeeded                          |
| Native iOS fresh-install Maestro flow         | **PASS**          | Tool run, favorite persistence across relaunch, copy, save, workspace, navigation |
| Native screenshot flow                        | **PASS**          | 7 screenshots captured                                                            |
| Playwright E2E (desktop + mobile Chromium)    | **PASS**          | 50/50 tests (25 per project), ~36s                                                |
| Admin Playwright QA                           | **PASS**          | Login + 35 routes HTTP 200 with real local API/D1 test data                       |
| Visual screenshot capture                     | **PASS**          | 37 light web, 6 dark web, 11 admin, 7 native mobile                               |
| Android physical-device interaction           | **UNVERIFIED**    | Hermes export passes; no Android device attached                                  |
| Safari/Firefox browser checks                 | **UNVERIFIED**    | No WebKit/Firefox browsers available in environment                               |
| Production deployment                         | **NOT PERFORMED** | No authorization/credentials used                                                 |

## 2. Commands and results

Working pnpm invocation used:

```bash
export PATH="/tmp/utilora-tools/node_modules/.bin:$PATH"
pnpm typecheck
pnpm lint
pnpm format:check
pnpm check:boundaries
pnpm test
PYTHONPATH=sdks/python python3 -m unittest discover -s sdks/python/tests
python3 -m unittest discover -s tests -p 'test_*.py'
pnpm --filter @utilora/web build
pnpm --filter @utilora/admin build
pnpm --filter @utilora/mobile build
UTILORA_CHROME_PATH="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" pnpm exec playwright test
```

### Unit tests (52)

- `tests/core.test.ts` — 12 registry validation/execution tests + percentage/counter/QR/Base64/URL/UUID/CSV/diff/image boundaries + cancellation + reference workflow.
- `tests/phase1-domain.test.ts` (new, 9 tests) — registry validation, 20 product categories across 6 public groups, internal-surface exclusion, published categories have tools, actionable collections reference real tools only, related-tool resolution, alias/multi-word/typo search, category search, live design token values.
- Existing API, MCP, CLI, TypeScript SDK, product infrastructure and remote MCP tests unchanged and passing.

### Web build

- `next build --webpack`: compile 2.4s, TypeScript clean, 161 static pages generated.
- Verified routes include homepage, tools, search, explore, collections, 19 category templates, 12 tool pages, workspace sections, workflows, developer portal/tool contracts, Agent Hub/tool pages, auth/account, pricing, company/support/legal/help/blog/status, metadata routes.
- Unknown one-segment routes now return HTTP 404: category pages no longer read server `searchParams` (dynamic rendering was causing a 200 status with not-found UI); filters such as `?topic=` load client-side after hydration.

### Playwright E2E — 50 passed

Projects: `desktop` (Desktop Chrome) and `mobile` (iPhone 13 viewport with Chromium), each 25 tests.

`e2e/web.spec.ts`

- Core tool flow: catalog search → percentage calculator run (30) → favorite toggle → save result → theme toggle + reload persistence → saved workspace view/delete with confirmation.
- Homepage axe scan (0 violations).
- Offline visited public tool reopens and executes with service worker + network disabled.
- Tools directory URL state: category filter, list view, search, reload persistence, clear.
- Command palette: Ctrl+K opens, combobox focused, query + Enter navigates, Escape closes.
- Mobile web drawer: open, expand category group, navigate to Calculators, drawer closes.
- Search page: highlighted result, counts, no-results empty state, clear, suggested searches.
- Empty `/pdf`: 200, `noindex`, 0 published tools, no tool cards.
- Workflow: create named local workflow, run format+checksum, execution history row, clear history.

`e2e/phase1.spec.ts`

- Required route sweep: 138 required paths → all 200 (failures array asserted empty).
- Unknown route 404; unpublished categories `noindex`.
- Workspace collections end-to-end: save-to-collection dialog, create, rename, add JSON formatter, delete with confirmation.
- Workspace local files: upload local file bytes, rename, delete confirm.
- Workspace projects + downloads: create project/pin tool/delete; percentage download filename logged to download history and cleared.
- Settings: privacy switch persists across reload; reduce-motion persists via `data-reduce-motion="true"`.
- Developer portal/agent content: developer home link, tool contract schema, API reference, playground disabled until key, real failure state (route aborted) instead of fake success, Agent tool directory filter + detail navigation.
- Auth boundary: login callout, disabled fields/button, Continue as guest navigates home.
- Internal link crawl across home/tools/explore/developers/agents/pricing/help/privacy: no broken internal links.
- Axe scans (desktop + mobile) on `/tools`, `/calculators/percentage`, `/developers/docs`, `/agents`, `/pricing`, `/pdf`: 0 violations.

`e2e/responsive.spec.ts`

- 9 widths (320, 375, 390, 430, 768, 1024, 1280, 1440, 1920) × 9 representative pages = 81 checks per project; no horizontal overflow.

### Admin Playwright QA

Done with browser automation against production admin server (`ADMIN_ACCESS_TOKEN=test-admin-token`, `UTILORA_API_URL=http://127.0.0.1:8788`) and a local API Worker with D1 migrations applied, test account, API key, feature flag and feedback row:

- Login form → real server action → operator session header and overview.
- 35 navigation destinations returned 200 with expected first `<h1>`.
- Real local API data displayed: feature flag count/state, feedback item, API key metadata (name/account/scopes/status).
- Overview, categories, tools, feature-flags, feedback, API keys, MCP tools, collections, health screenshots captured.
- Overview at 390×844: no horizontal overflow.
- Console showed one 404 resource (favicon before icon was added; `app/icon.png` added and admin rebuilt after).
- Not covered by automated suite: revoke submit, flag mutation submit, feedback review submit (rendered and form actions typechecked; API endpoints covered by existing API tests). Documented as residual.

### Native iOS verification

Commands:

```bash
cd apps/mobile/ios
pod install --deployment
xcodebuild -workspace Utilora.xcworkspace -scheme Utilora -configuration Release \
  -sdk iphonesimulator -destination 'platform=iOS Simulator,name=iPhone 17 Pro' \
  -derivedDataPath build build
xcrun simctl uninstall booted com.utilora.app
xcrun simctl install booted build/Build/Products/Release-iphonesimulator/Utilora.app
maestro test apps/mobile/.maestro/reference-tool.yaml
maestro test apps/mobile/.maestro/phase1-flow.yaml
```

- `pod install --deployment` completed (114 pod dependencies) using existing CocoaPods cache; no new dependencies added to `package.json`.
- **reference-tool.yaml (fresh install):** open app → open tool → Add favorite → assert Favorited → Run percentage calculator → assert 30 → scroll/copy result → assert clipboard message → Save result → assert Saved in Workspace → back → Workspace tab → Saved tab → assert tool → Home → stop/relaunch → reopen tool → assert Favorited persisted. **PASSED**.
- **phase1-flow.yaml:** Explore, Search input “percent” with keyboard handling, Workspace, Profile, Home, tool screen input/result; screenshots taken. **PASSED**.
- Screenshots saved in `docs/screenshots/mobile/` (home, explore, search, workspace, profile, tool-input, tool-result).
- Post-formatting final verification repeated: web/admin builds, mobile Expo export, Playwright 50/50, incremental iOS Release build, reinstall and reference-tool Maestro flow all passed.
- Native result header overflow discovered during screenshot review (“Processed on device” badge clipped) and fixed by shortening to “On device”; rebuilt and re-verified.
- Android: `expo export --platform all` passed; physical-device interaction unverified.

### Screenshots

- `docs/screenshots/web/light/` — 37 full-page screenshots (home, tools, category live/empty, collection, tools, search, explore, workspace sections, settings, workflows, developer portal/docs/contract/playground/MCP, agents, pricing, status, login, privacy, help, blog, roadmap, mobile-web).
- `docs/screenshots/web/dark/` — 6 full-page dark screenshots (home, tools, category, tool, developers, agents).
- `docs/screenshots/admin/` — 11 screenshots (login, overview, categories, tools, feature flags, feedback, API keys, MCP tools, collections, health, overview-mobile).
- `docs/screenshots/mobile/` — 7 native iPhone 17 Pro simulator screenshots.
- Capture script: `scripts/capture-screenshots.mjs` (web light/dark + admin when `ADMIN_TOKEN` supplied).

## 3. Local performance measurements

Production `next start` against local build, fresh browser context per route, system Chrome, 1440×1000, `networkidle`, single run (not Lighthouse, no network latency throttling):

| Route                     | TTFB | DOMContentLoaded | Load   | FCP    | Resources | Transfer | JS transfer |
| ------------------------- | ---- | ---------------- | ------ | ------ | --------- | -------- | ----------- |
| `/`                       | 7 ms | 43 ms            | 174 ms | 188 ms | 48        | 419.5 KB | 239.1 KB    |
| `/tools`                  | 8 ms | 33 ms            | 62 ms  | 48 ms  | 56        | 372.3 KB | 224.7 KB    |
| `/calculators/percentage` | 3 ms | 15 ms            | 66 ms  | 52 ms  | 36        | 317.2 KB | 234.5 KB    |
| `/developers`             | 5 ms | 14 ms            | 56 ms  | 40 ms  | 42        | 320.8 KB | 218.4 KB    |
| `/agents`                 | 3 ms | 24 ms            | 52 ms  | 32 ms  | 45        | 319.1 KB | 218.4 KB    |
| `/workspace`              | 2 ms | 12 ms            | 52 ms  | 40 ms  | 58        | 329.4 KB | 224.9 KB    |

**Baseline comparison:** no equivalent Phase 0 timings were captured in a compatible format, so before/after deltas cannot be stated truthfully. These numbers are the Phase 1 baseline.

**Observation:** client JS transfer is ~218–239 KB across routes because the canonical registry imports QR, CSV and diff dependencies into client bundles. Phase 1 reduced no business logic and kept pages statically generated; splitting heavy tool-specific dependencies behind dynamic imports is the main Phase 2 performance opportunity.

## 4. Functional defects found and resolved during QA

1. **One-segment unknown routes returned HTTP 200** with not-found content because category page awaited `searchParams`, forcing streaming/dynamic output. Removed server search-param read, kept category pages static with client hydration for `?topic=`, restored HTTP 404 and passed route tests.
2. **Mobile web tools filters inaccessible:** collapsed filter panel + hidden Filters toggle + hidden category group on mobile. Toggle now visible ≤760px and all filter groups render.
3. **Narrow overflow on homepage, `/developers`, `/agents`:** heading/action did not wrap; code blocks inside support grid forced 640px+ min-content width. Fixed with wrap rule, `min-width: 0` grid children and constrained code blocks; all 81×2 overflow checks pass.
4. **Accessibility (axe):** Search trigger label-in-name mismatch, tool favorite button label/visible-text mismatch, low-contrast phone QR tile, low-contrast agent stat labels on the light hero, and non-focusable scrollable table regions. Fixed; axe scans pass on 7 page types × desktop/mobile.
5. **Playground test assumption:** an unrelated stale API process on port 8787 made fetch hang; test now aborts the request route to assert the honest failure state deterministically. Playground production behavior with a real API remains a configured-environment check.
6. **Native result header badge clipped** on iPhone width; shortened to “On device”.
7. **Admin generated test artifacts:** local Wrangler dev created `.wrangler/tmp` bundles that ESLint scanned; added ignore for `**/.wrangler/**` (build artifacts, not source).
8. **Duplicate IDs/buttons:** fixed heading semantics in saved results (item name now `h3`), mobile favorite accessibility label, admin API key count grammar, admin app icon.

## 5. Deferred / unverified items

- Real API success path from browser playground/usage/execution pages with a deployed origin and key (UI + failure handling tested; API routes tested separately).
- Admin mutation submits (flag save/review/revoke) were exercised through API endpoints and rendered forms, not end-to-end browser clicks.
- OAuth/PKCE, self-service auth/keys, account sync, notifications, payments, ads, CSV/XLSX/video/PDF/image editors, visual workflow editor, templates, games, quizzes, localization and Android physical device testing.
- Safari/Firefox/WebKit, real assistive technology audits, 400% zoom, high-contrast mode.
- Full offline tool coverage after new routes – service worker list updated; E2E verifies percentage tool offline only.
- Code splitting of registry dependencies (see performance).

## 6. Website-first strategy update verification (2026-12-21)

This section records verification after the website-first update described in `PHASE_1_REPORT.md` §18. The historical Phase 1 records above remain valid for that revision; items still unverified are listed at the end.

### 6.1 Summary

| Check                                             | Result            | Notes                                                                                                |
| ------------------------------------------------- | ----------------- | ---------------------------------------------------------------------------------------------------- |
| Workspace TypeScript typecheck                    | **PASS**          | 12/12 tasks                                                                                          |
| ESLint                                            | **PASS**          | 0 errors/warnings                                                                                    |
| Prettier format check                             | **PASS**          | after `pnpm format`                                                                                  |
| Dependency boundary check                         | **PASS**          | 13 packages, no app leakage or cycles                                                                |
| Vitest unit/integration suite                     | **PASS**          | **9 files, 60 tests** (was 8 files/52 tests)                                                         |
| Web production build (`next build --webpack`)     | **PASS**          | **177 static pages** generated (was 161; +16 subcategory pages)                                      |
| Admin production build (`next build --webpack`)   | **PASS**          | **32 pages** generated, including dedicated `/publication` and `/seo` routes                         |
| API Worker dry-run bundle                         | **PASS**          | `wrangler deploy --dry-run --outdir dist` after registry lazy imports; 1306.61 KiB / 231.18 KiB gzip |
| Mobile typecheck                                  | **PASS**          | Shared registry dynamic imports compile under Expo Router typed routes                               |
| Mobile Expo export (`--platform all`)             | **PASS**          | iOS + Android Hermes bundles 3.7 MB each, 33 assets (compatibility check only; native work deferred) |
| Playwright E2E (desktop + mobile Chromium)        | **PASS**          | **66/66 tests** (33 per project; was 50/50)                                                          |
| Responsive overflow matrix                        | **PASS**          | 11 paths × 9 widths × 2 projects = 198 checks, 0 failures                                            |
| Axe accessibility scans                           | **PASS**          | 9 page types × 2 projects, 0 violations (added subcategory + roadmap)                                |
| Admin browser QA (`/publication`, `/seo`)         | **PASS**          | Real operator login, expected headings/content, no console errors, no 390px overflow                 |
| Bundle measurement                                | **PASS**          | Deterministic initial JS −44.4 to −44.5 KB raw / −16.3 to −16.4 KB gzip on all 10 measured routes    |
| Native device re-testing                          | **NOT PERFORMED** | Native development deferred; existing tests preserved, not expanded                                  |
| Production deployment / live ads / Search Console | **NOT PERFORMED** | No authorization; ads remain inactive by default                                                     |

### 6.2 Commands run

```bash
export PATH="/tmp/utilora-tools/node_modules/.bin:$PATH"
pnpm typecheck
pnpm lint
pnpm format:check
pnpm check:boundaries
pnpm test
pnpm --filter @utilora/web build
pnpm --filter @utilora/admin build
pnpm --filter @utilora/api build
pnpm --filter @utilora/mobile typecheck
pnpm --filter @utilora/mobile build
UTILORA_CHROME_PATH="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" pnpm exec playwright test
```

New unit tests in `tests/website-first.test.ts` (8 tests):

- Subcategory route derivation: 16 routes, only published categories, every tool topic covered, canonical lookups, 404/undefined for unknown/unpublished/empty topics, unique bounded SEO metadata.
- Consent-aware AdSense: disabled default, invalid publisher/flag rejection, slot resolution requiring explicit `allowed` consent, invalid slot rejection, consent parsing and ads.txt record formatting.
- Admin audits: 12/12 publication-ready tools, 7 live/13 planned categories, zero tools in unpublished categories, 43 indexable SEO entries across 4 kinds with 0 errors and unique titles/descriptions.

`packages/product-infrastructure/product.test.ts` extended to cover new web placements (`web-sidebar`, `web-in-content`, `web-category`, `web-anchor`) and mobile rewarded-ad opt-in behavior.

### 6.3 Playwright coverage added (`e2e/website-first.spec.ts`, 6 tests × 2 projects)

1. **Subcategory route integrity:** all 16 paths return 200, canonical link matches, unknown/planned topics return 404, sitemap contains subcategory URLs, page links real tool and breadcrumb.
2. **Navigation flow:** category task/subcategory cards → `/topics/...`; `/converters` subcategory links; tool topic chip → subcategory.
3. **JSON-LD:** parses emitted scripts for home (`WebSite` + `SearchAction`), tool (`WebApplication`, `FAQPage`, `BreadcrumbList`, FAQ question matches visible `<details>`), category/subcategory/collection (`CollectionPage`, `ItemList` includes real tool URL), blog (`Article`, `BreadcrumbList`).
4. **PWA/offline:** `/manifest.webmanifest` 200 with standalone/start_url/icons 192/512/1024 and shortcuts; `/icon-192.png` 200; `/sw.js` contains `utilora-public-v3` and subcategory paths; visited `/topics/calculators/everyday` reloads and shows tools offline.
5. **Ads inactive by default:** CSP has no AdSense origin, `/ads.txt` 404, no `.ad-slot`, no AdSense script, no consent banner on home/tool; Settings shows honest “No advertising provider is configured in this build.” boundary and no active Allow ads button.
6. **Strategy pages:** `/roadmap` has Website-first heading and “Native mobile development is deferred” panel; `/mobile` explains responsive website/PWA first and deferred native development.

Updated existing E2E: `phase1.spec.ts` route sweep now includes 16 subcategory paths; link crawl includes `/calculators`, `/topics/calculators/everyday`, `/collections`; axe loop adds `/topics/calculators/everyday` and `/roadmap`. `responsive.spec.ts` adds `/topics/calculators/everyday` and `/roadmap` (11 pages × 9 widths per project).

### 6.4 Admin browser QA (website-first pages)

Launched production admin build (`next start`, port 3005) with `ADMIN_ACCESS_TOKEN=test-admin-token` and unreachable `UTILORA_API_URL` to exercise the protected shell without backend data. Using system Chrome + Playwright:

- Login form submitted through the real server action → “Utilora administration” overview rendered.
- `/publication`: title “Publication controls | Utilora Administration”, h1 “Publication controls”, shows **12/12 tools ready**, 12 published tools, 7 live categories, 13 planned divisions and 0 tools in unpublished categories; 390×844 viewport has no horizontal overflow.
- `/seo`: title “SEO audit | Utilora Administration”, h1 “SEO metadata audit”, shows **43 indexable routes audited** (12 tools · 7 categories · 16 subcategories · 8 collections), **0 metadata errors**, **12 optimization suggestions** (short descriptions); 390×844 viewport has no horizontal overflow.
- No page errors captured; operator authentication boundary still gates both routes.

### 6.5 Performance results (website-first update)

Deterministic measurement: production `.next` output, SSR HTML initial `/_next/static/chunks/*.js` scripts only, read built files, raw + Node `zlib.gzipSync` sizes; pre-change baseline build reconstructed temporarily by reverting the lazy imports, then restored. Full table in `docs/PERFORMANCE.md`.

- **Every one of 10 measured routes:** initial JS **−44.4 to −44.5 KB raw** and **−16.3 to −16.4 KB gzip** after change. Example `/`: 824.9→780.4 KB raw, 261.3→244.9 KB gzip (−6.3%). `/calculators/percentage`: 866.8→822.4 KB raw, 273.4→257.0 KB gzip. (Final build measurement; `/tools`, `/workspace`, `/explore`, `/collections` and `/text/word-counter` vary by 0.1 KB due to chunk layout.)
- Dynamic chunks now loaded only when a tool executes: Papaparse ~18.8 KB, QRCode ~23.5 KB, diff ~3.5 KB raw (≈45.8 KB combined); they do not appear in initial JS resources for `/`, `/tools`, `/developers` or `/calculators/percentage`.
- Single-run Playwright browser transfer (same method as Phase 1, local system Chrome): JS transfer `/` 225.8→210.6 KB; `/tools` 224.7→212.7 KB; `/calculators/percentage` 234.5→231.7 KB; `/developers` 218.4→213.9 KB; `/agents` 218.4→213.9 KB; `/workspace` 224.9→220.4 KB. Route/prefetch variance is visible in browser samples; deterministic HTML numbers above are the primary comparison. After single-run TTFB 5–196 ms / FCP 96–472 ms on a warm local server (not Lighthouse/field data).
- No Lighthouse audit, WebPageTest, or production Core Web Vitals measurement was performed; LCP/INP/CLS and Lighthouse targets remain release validation goals.

### 6.6 Website-first defects/behavior checks

- **No defects found in new E2E flows** on first full run: 66/66 passed. During implementation, unit tests caught an overly strict AdSense publisher regex that rejected `pub-…` input; fixed to normalize `pub-`/`ca-pub-` to canonical `ca-pub-…` before final verification.
- **Ads intentionally inert:** Default build emits zero ad elements/scripts, consent region absent, CSP unchanged, `/ads.txt` 404, Settings boundary visible — asserted by E2E and unit tests. No live ad configuration was added.
- **JSON-LD:** Scripts escape `<` as `\u003c`; FAQPage content matches visible FAQ markup; WebApplication/CollectionPage/ItemList URLs resolve to real pages.
- **Offline:** Service-worker cache bumped to `utilora-public-v3`; old `utilora-public-*` caches are deleted on activation; subcategory route verified offline.

### 6.7 Still unverified / deferred after website-first update

- Safari/WebKit and Firefox rendering/E2E; real screen-reader (VoiceOver/NVDA/TalkBack), 400% zoom, high-contrast mode.
- Real AdSense fill, consent-management platform (GDPR/EEA/UK) and policy approval with live publisher/unit IDs; do not activate without legal/operator approval.
- Search Console/Bing verification, production crawl, Rich Results Test, Lighthouse budgets and production Core Web Vitals.
- Real deployed API success path from browser playground/usage/execution pages and remote MCP production deployment/third-party clients; admin aggregate usage/execution/audit endpoints and browser-tested admin mutation flows.
- Native mobile: Android physical device, tablet layouts, native device tests were not rerun (deferred by strategy); `/mobile` page and mobile docs now label native work deferred. Preserved mobile code still typechecks and exports both platforms.
- Legal counsel review of privacy/terms/cookies/accessibility/security drafts, including the updated consent-gated AdSense language.

## Web tool layout review

The final production build generated 365 static pages. The registry-driven Playwright test in `e2e/tool-layout.spec.ts` opened all 69 published tool pages and checked titles, primary actions and horizontal clipping at 320, 390, 940 and 1366 CSS pixels. Both projects passed. The Chrome suite finished with 99 passes and seven intentionally skipped desktop-only interactions on mobile. Representative axe, download, batch, transfer, visual PDF and workspace flows passed. The initial mobile collection-label regression was fixed by restricting header styles to direct controls.

The web, admin and API dry-run builds, workspace type checks, lint and package boundary checks passed. The inventory and Node processing, PDF and browser benchmark files were regenerated. Other checks were active during timing measurements, so use them only as local observations.

[Desktop calculator](screenshots/web/tool-percentage-1366.png) · [Mobile calculator](screenshots/web/tool-percentage-390.png) · [Dark JSON formatter](screenshots/web/tool-json-formatter-1366.png) · [PDF editor](screenshots/web/tool-edit-1366.png) · [Mobile image resizer](screenshots/web/tool-image-resizer-390.png) · [QR result](screenshots/web/tool-qr-code-390.png)

Coverage is limited to browser automation and selected screenshot review. The layout sweep checks each initial page, while execution tests cover representative browser workflows. Physical devices, manual screen-reader testing and production deployment remain unverified.

The isolated unit run passed all 187 tests, including registry validation and example execution, after concurrent runs hit timing limits. All 20 Firefox and WebKit processing checks passed on the final build, including the previously failing Firefox image result check.

## Shared website header · 2026-12-22

After the visual simplification, five applicable local Chrome checks passed in 26.6 seconds on retry. Initial runs timed out under concurrent build load. The desktop and mobile profiles passed homepage axe scans and drawer navigation. Desktop menu tests checked hover, click, reduced motion, containment and Escape focus return at 1041, 1181 and 1470 pixels wide, keyboard opening and axe on the open Calculators menu. The mobile profile skips desktop menus.

[Dark desktop](screenshots/web/header-1470.png) · [Light desktop](screenshots/web/header-1181.png) · [Dark mobile](screenshots/web/header-390.png) · [Light mobile](screenshots/web/header-320.png)

Package boundaries and scoped ESLint passed. The repository suite passed 1,190 tests and failed 23, including a registry count mismatch (678 expected, 778 present), generated catalog differences and timeouts. The scoped formatting check flagged a concurrent finance rule in globals.css. Full typechecking and the web build were stopped under memory pressure. The admin build, full lint and formatting checks, other browsers and production verification remain outstanding for this revision.

## Website icon motion · 2026-12-22

Local Chrome previews of the first build show the [desktop illustration](screenshots/web/shortcuts-1340.png) and [mobile shortcuts](screenshots/web/shortcuts-390.png). The subsequent revision added shared card icon effects and disabled speculative prefetching for the six category links.

Workspace type checking, ESLint, package boundaries and the admin build passed. The new component, styles and Playwright spec passed scoped formatting. Repository formatting flagged 33 files, including a separate finance rule in globals.css. Registry validation found missing generated example outputs for 100 finance entries. Vitest reported 1,200 passes and 34 failures, including 16 timeouts under concurrent load and count assertions expecting 678 tools when 778 were present. No registry or engine changes were made.

The final web build generated 2,569 pages with chunk cycle and AVIF dependency warnings. Five of six Chrome checks passed. Desktop and mobile profiles passed homepage axe and category shortcut checks. The desktop test verified keyboard pause and resume. Both verified reduced motion and keyboard navigation to Image. The homepage fit all nine widths from 320 to 1,920 px in both profiles. The mobile responsive suite passed. The desktop sweep reported one separate search issue at 320 px where `/search?q=percent` measured 370 px. Other browsers and production deployment were not tested.

## Homepage gallery verification

The homepage uses registry-backed shortcuts, a moving tool ribbon and six local WebP images. The animation pause control stops the continuous motion. Text stays at full contrast during section entry. Search results now wrap highlighted title fragments together at narrow widths.

- Type checking passed across 25 tasks. Lint, formatting, workspace boundaries and the admin build passed. The first test run passed 1,232 of 1,236 tests. All 824 tests in the three suites with timeouts passed when rerun with one worker, including registry examples.
- Concurrent builds disrupted Next.js output and static generation timed out under load. An isolated webpack production build using two workers and a 240-second generation timeout generated all 2,576 pages. These resource settings were temporary.
- Chrome desktop and emulated phone Playwright checks passed 13 tests. One desktop menu test skipped on mobile. Coverage included axe, keyboard navigation, reduced motion, pause, gallery images, hero actions, menus and overflow across 320–1,920px. Manually inspected desktop, phone and dark tablet layouts.
- The browser benchmark on the isolated build measured 274,079 gzip bytes of initial homepage JavaScript. Images and lazy chunks are separate. Firefox, WebKit and physical phones were not tested in this pass. No deployment.

## Phase 15 follow-up

The dedicated template directory replaces the original empty gallery. See [Phase 15 verification](TEMPLATE_TEST_REPORT.md) and [remaining work](PHASE_16_HANDOFF.md) for current evidence and limits.

## Open source discovery, December 2026

The Developers menu links to `/opensource`. Public project routes use a constrained GitHub catalog. The workspace links to local repository favorites and follows. See the [implementation and verification report](OPEN_SOURCE_REPORT.md) and [architecture](OPEN_SOURCE_PLATFORM.md) for coverage and outstanding work.

### Open Source Batch 1 · 24 December 2026

The local snapshot now has 2,060 repositories and 100 guides. The [verification ledger](opensource-guide-evidence.json) distinguishes 113 project examples from 186 release-derived pip commands. All guides remain documentation-only. The [Batch 1 report](OPEN_SOURCE_REPORT.md#verification) records the local checks, limitations and remaining work. No deployment or paid integration was enabled.

Batch 1 reruns passed all 26 workspace type checks, 1,642 tests across 45 files, lint, formatting, 27 package boundary checks, web and admin builds, API dry run, mobile compatibility exports and six targeted Chrome journeys. The production audit verified sitemap decisions for 2,060 projects and 113 direct source anchors on 100 guide pages.

## Discover verification · 24 December 2026

The [Discover implementation report](DISCOVER.md) records the 74 published listings, 15 held candidates and eight original guides. The full suite passed 1,721 tests in 52 files with two workers and a 30-second test timeout. Earlier runs exposed stale MCP count assertions and a runtime timeout under concurrent builds. The rerun passed with the corrected counts. Workspace type checking, lint, registry validation, package boundaries, the admin build, API dry run and mobile compatibility export passed.

The production web build generated 9,543 pages. All four final Playwright tests passed against that build. The Chrome desktop and emulated phone journeys exercised natural-language search, saved sites, profile navigation, comparison, filters, layout changes and axe. The dark mobile sweep returned HTTP 200 for all 15 section routes and The Aviator, with a 360px document at a 360px viewport. The unknown profile returned HTTP 404 on retry. The generated sitemap contains six landing pages and eight guides.

The repository-wide formatting check reported existing documentation and generated inventory differences, plus a temporary file removed during the run. The changed application, test, script and catalog files passed targeted formatting checks. Live D1, operational monitoring, remote ranking, Firefox, WebKit and physical devices remain unverified. No deployment occurred.

## Discover gallery refresh

All 1,721 tests across 52 files passed. Workspace type checking, lint, boundaries, the web and admin builds, the API dry run and mobile export passed. The repository formatting check flagged six existing documentation files. Changed source and test files passed targeted formatting.

An initial production run exposed a race between URL initialization and the first category selection. The controls now wait for URL synchronization. The rebuilt production preview passed all six Chrome desktop and phone checks, including category and award intersections, preview image loading, sorting, local workspace and axe. The three credited previews are documented in [Discover](DISCOVER.md). The remaining 71 listings need cleared screenshots. No deployment occurred.

## Discover gallery redesign

All 1,722 unit tests, workspace type checking (26 tasks), lint, package boundaries, the web and admin production builds and the API dry run passed. `playwright.discover.config.ts` passed all eight Chrome desktop and phone checks on the production build: search, local workspace, filter menus, keyboard dismissal, thumbnail loading, category tiles, horizontal overflow and axe. Firefox, WebKit, physical devices and a mobile export were not run for this change. No deployment occurred.

## Discover premium redesign

All 1,722 unit tests, workspace type checking, lint, package boundaries, the web and admin builds and the API dry run passed. All 12 Chrome desktop and phone checks passed on the production build, including new axe and overflow checks of four pages in both themes. The new checks exposed a mismatch between the visible and accessible names of the profile visit button, now fixed. Firefox, WebKit, physical devices and a mobile export were not run. No deployment occurred.

## Discover website profiles

All 1,723 unit tests, package boundaries, the web and admin builds, the API dry run and all 14 Chrome desktop and phone Discover checks passed. The checks cover the design theme, image loading, axe in both themes and overflow. Workspace lint passed with `apps/play` excluded. Type checking passed for every other package and for the web application outside `app/play`. The Play feature was being built separately in the same checkout and had its own lint and type errors. After a final spacing change, the browser checks were repeated on the development server only. Firefox, WebKit, physical devices and a mobile export were not run. No deployment occurred.

## Discover expansion

All 1,727 unit tests, package boundaries, type checking, the web and admin builds and the API dry run passed. In a repeat run after the final listing corrections, one Play registry test failed while that feature was being changed separately in the same checkout; the other 1,726 passed. Lint passed for the shared packages, tests, Discover scripts and Discover pages. All 14 Chrome desktop and phone Discover checks passed on the production build, including axe in both themes. Every new screenshot was reviewed, and unusable views were excluded. Firefox, WebKit, physical devices and a mobile export were not run. No deployment occurred.
