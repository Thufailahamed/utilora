# Monetization Test Report

**Date:** 23 December 2026
**Phase:** 13 · Advertising and monetization
**Scope:** Website-first verification only. Native mobile/AdMob was not touched or tested.

## 1. Summary of verification

| Check                               | Result                                       | Evidence                                                                                                                                          |
| ----------------------------------- | -------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm typecheck`                    | **Passed** — 25/25 tasks                     | Includes new `@utilora/product-infrastructure`, API, web, admin and preserved mobile/CLI/MCP/SDK typechecks                                       |
| `pnpm lint`                         | **Passed**                                   | Zero errors/warnings                                                                                                                              |
| `pnpm format:check`                 | **Passed**                                   | All matched files Prettier-clean                                                                                                                  |
| `pnpm check:boundaries`             | **Passed**                                   | 26 workspace packages, no cycles or app leakage                                                                                                   |
| `pnpm test`                         | **1,475 passed** in 32 files                 | Includes 17 new Phase 13 unit tests and 5 new monetization API integration tests                                                                  |
| Web production build                | **Passed** — **3,033** static pages          | `next build --webpack`; adds `/privacy-choices` and runtime config route                                                                          |
| Admin production build              | **Passed** — 33 routes                       | Includes 14 `/monetization/*` routes                                                                                                              |
| `pnpm verify:workers`               | **Passed**                                   | API/D1 execution/idempotency and remote MCP smoke                                                                                                 |
| Phase 13 Playwright                 | **18 passed** (9 scenarios × desktop/mobile) | `e2e/phase13.spec.ts`                                                                                                                             |
| Website-first Playwright regression | **12 passed** (6 × desktop/mobile)           | Includes default no-ads/no-banner/no-AdSense/CSP-strict/ads.txt-404                                                                               |
| Responsive overflow regression      | **2 passed**                                 | Representative pages across viewport widths                                                                                                       |
| Existing `e2e/web.spec.ts`          | **10 passed, 1 skipped, 9 failed**           | Failures are pre-existing drift unrelated to Phase 13; see §5                                                                                     |
| Admin local smoke                   | **Passed** with real local API/D1 (see §6)   | Login, all 17 routes 200, provider/unit/master mutation reflected in public API, forecast scenario, experiment create, history, mobile overflow 0 |
| Performance benchmark               | **Measured** (see §4)                        | `scripts/monetization-benchmarks.mjs` → `docs/benchmarks/monetization-performance.json`                                                           |

## 2. Phase 13 unit/API coverage

`tests/phase13-monetization.test.ts` (17 tests):

- Canonical placement IDs and safe defaults: master/provider off, Auto Ads/vignette/anchor/side-rail off, mobile anchor off, in-feed/related off, CMP requirement true.
- Environment config validation: invalid publisher/flag/slot rejection, valid slot assignment, development-only placeholder, production placeholder ignored, Auto Ads defaults, HTTPS CMP URL, Cloudflare token.
- Runtime config sanitization: unknown/prototype-pollution keys dropped, invalid publisher/slot/pattern/experiments rejected, numbers clamped.
- Consent: accept/custom/reject/withdraw, personalization requires advertising, Consent Mode v2 mapping, GPC override, legacy migration helper, region classification, TCF mapping, certified CMP readiness.
- Placement engine: master/provider/consent/GPC/ad-free exclusions; immutable path exclusions/settings/workspace; custom page rules; category disable/restrict; device/viewport/sidebar/anchor rules; content thresholds; processing/fullscreen/modal; density priority/max caps; daily exclusions; unit slot checks; EEA certified CMP/TFC gate; development placeholder and production rejection; experiment control/disabled variants.
- Experiments: deterministic assignment, paused/traffic-zero null, validation errors.
- Analytics: RPM/fill/CTR formulas and zero guards; AdSense report URL query/date-range/metrics; AdSense report parser (rows/totals/currency/dates/fill/RPM); analytics payload sanitization (query stripping, private field removal, status/choice allowlists).
- Forecasting: page RPM vs impression eCPM exclusivity/no double counting, monthly override, growth/cost compounding, geographic weighting normalization, zero inputs finite, negative profit, scenario best-profit/break-even.
- Approval checklist: honest statuses, official URLs, manual CMP item, no guarantee flag, blockers when facts missing.

`apps/api/api.test.ts` additions (5 tests, total 13 in file):

- Default public config unconfigured, region detection from `CF-IPCountry`, `/api/v1/config` disabled, protected admin routes return 401.
- Admin configuration of privacy/CMP, AdSense provider/publisher, unit slot, master switch; runtime public config + adsEnabled + history/audit_log rows.
- Invalid mutations rejected (bad publisher, unimplemented provider, bad page pattern, mobile sidebar); placement/page-rule add/delete/category/device/experiment save/pause; public config reflects placement change.
- Analytics collection: pageview/session/tool view/tool complete/ad events/consent/Web Vitals; hashed unique/returning visitor across simulated prior day; performance aggregates, breakdowns, fill rate, LCP/CLS, experiment metrics.
- Revenue endpoint unavailable without credentials; mocked AdSense OAuth + report parsing, totals/RPM/fill, 10-minute cache hit without second provider call.

## 3. Playwright Phase 13 scenarios (`e2e/phase13.spec.ts`)

All 9 scenarios pass on both desktop and mobile projects (18/18):

1. **Unconfigured honesty:** `/privacy-choices` explains no optional provider, no ad slot/script/banner, `/ads.txt` 404.
2. **Reject non-essential:** banner visible before choice, no slots/script, Consent Mode default denied; after reject stored `rejected_all`, no requests, consent update denied.
3. **Accept + cross-template placements:** one AdSense script for two homepage slots; one script for two calculator slots; tool sidebar + below-result outside workbench; tool execution still returns 30; blog `article_incontent`/`article_end`; `/pdf` below-content; `/tools` category sidebar/below-content; analytics captured pageview/tool_view/tool_complete/ad_event and no tool input values.
4. **Withdraw:** privacy choices withdraw sets `withdrawn`, Consent Mode update denied, slots removed, subsequent home has no ads/scripts/banner.
5. **GPC:** GPC notice banner, no Accept button, no ads/script; stored acceptance cannot override GPC.
6. **Mobile anchor + page rule exclusion:** dismissible anchor appears at 390px, writes session dismissal, reload keeps dismissed; excluded `/calculators/*` has no ads/script and tool still calculates.
7. **Development placeholder:** explicit placeholder copy, no AdSense script/request, placeholder attributes.
8. **Provider failure:** blocked script produces reserved unavailable state/message, no `<ins>` fake ad, homepage remains usable.
9. **Accessibility:** full `/privacy-choices` page has zero axe WCAG A/AA violations; consent banner and ad slots on home/tool placeholder surfaces have zero axe violations. Existing home/footer contrast issues were excluded by scoping only new ad surfaces and are noted in §5.

## 4. Performance measurements

Script: `scripts/monetization-benchmarks.mjs`; local preview build; Playwright Chromium; 2.2s post-network-idle observation; LCP/CLS via buffered `PerformanceObserver`; no live AdSense requests (placeholder config without real impressions). Raw JSON: `docs/benchmarks/monetization-performance.json`.

| Page                               | Baseline LCP / CLS (no ads) | Placeholder ads 1366×900 LCP / CLS                               | Placeholder ads 1920×1080 LCP / CLS          |
| ---------------------------------- | --------------------------- | ---------------------------------------------------------------- | -------------------------------------------- |
| `/`                                | 208 ms / 0                  | 120 ms / 0 (2 slots)                                             | 132 ms / 0 (2 slots)                         |
| `/calculators/percentage`          | 92 ms / 0                   | 72 ms / 0.0264 (1 slot; tool sidebar only at ≥1880px fixed rail) | 60 ms / 0.0287 (2 slots incl. fixed sidebar) |
| `/pdf`                             | 68 ms / 0                   | 60 ms / 0 (1 slot)                                               | not measured                                 |
| `/tools`                           | 124 ms / 0.1269             | 92 ms / 0.1269 (2 slots)                                         | not measured                                 |
| `/blog/phase-1-product-foundation` | 48 ms / 0                   | 40 ms / 0.048 (2 slots)                                          | not measured                                 |

- **LCP target ≤ 2.5s:** all measured values under 0.5s locally.
- **CLS target ≤ 0.1:** all ad-enabled pages meet ≤ 0.1. `/tools` shows 0.1269 identically with and without ads across sequential-context navigation; it is an existing page hydration shift, not ad-induced. We report it honestly rather than hiding it.
- **INP target ≤ 200ms:** not directly measured in this lab script; long task counts were 0–1 per page. No INP value is claimed.
- **Tool sidebar layout stability:** tool desktop sidebar only renders as a fixed rail outside the 1200px content column at ≥ 1880px, so ads never squeeze the tool workspace or shift main content when runtime config/consent resolves.
- **Not measured:** live AdSense payload impact, production field data, physical devices, real CMP/Consent Mode network behavior. These require approved credentials and production/staging deployment.

## 5. Existing test-suite observations (not caused by Phase 13)

`e2e/web.spec.ts` returned 10 passed, 1 skipped, 9 failed. The failures are stale/pre-existing expectations from earlier phases and were not modified in Phase 13:

- Search locator `/percentage calculator/i` matches 6 links after later tool expansion (strict-mode ambiguity).
- Tools directory developer filter expects 4 tools; current registry has 13.
- `/audio` is now a published Phase 12 category and indexable; old test expected noindex.
- Homepage axe failures are existing color-contrast issues in `.plnty-home` / footer styles, not in new Phase 13 components; Phase 13 axe test verifies new surfaces separately.
- Command palette/mobile expectations also reflect later UI changes.

All Phase 13, website-first and responsive regression checks pass; percentage calculator run/favorite/save flows were exercised in the Phase 13 acceptance scenario. No existing tool code was removed or gated behind ads.

## 6. Admin smoke evidence

Local stack: API Worker (`wrangler dev` port 8789 with local D1 migrations 0006 applied, operator token), admin production build (`next start` port 3001), Playwright Chromium 1440×1000:

- Operator login succeeded; all 14 `/monetization/*` pages plus legacy `/advertisements`, `/revenue`, `/subscriptions` returned HTTP 200 with expected headings.
- Provider form saved AdSense publisher `ca-pub-1234567890123456`, enabled, status approved; unit form saved slot `1234567890`; master switch saved enabled.
- Public API `/api/v1/monetization/config` returned `configured: true`, `enabled: true`, publisher and slot values.
- Forecast saved a scenario (2 comparison rows); experiment create reached API and persisted; history showed audited entries; `/monetization` mobile viewport 390px had 0px horizontal overflow.
- After smoke, master switch was disabled again in local D1. No production credentials or deployment were created.
- One console warning about an HTML `pattern` attribute (`[a-z0-9_-]`) was observed and fixed by escaping the hyphen; admin build was rerun after the fix.

## 7. Not verified / outstanding

- Live AdSense script/impressions/revenue (no approved account/credentials; tests intercept provider requests).
- Real Google-certified CMP behavior and TCF/Consent Mode signals in production.
- AdSense Reporting API against a real account (covered with mocked HTTP response in API test; live unavailable state covered).
- Production Cloudflare deployment, Cloudflare Web Analytics live beacon, physical mobile devices, manual screen-reader audit, live-ad Core Web Vitals/INP field data.
