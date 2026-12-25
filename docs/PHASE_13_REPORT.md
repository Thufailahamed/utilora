# Phase 13 Report

**Project:** Utilora
**Phase:** 13, Advertising and Monetization
**Status:** Implemented and verified; live advertising intentionally inactive pending account approval, credentials and authorization
**Scope:** Website-first; native mobile advertising/AdMob not implemented

## Outcome

Phase 13 delivers a centralized, consent-aware and policy-conscious monetization platform across the shared pure package, Cloudflare API Worker + D1, Next.js website and authenticated admin dashboard. Google AdSense is integrated through the official asynchronous loader with consent-gated script initialization; the adapter architecture is extensible to future providers and monetization channels.

The existing neutral-ink + lime design system, fonts, routes, tool registry, local-first tool execution and API/MCP/SDK/CLI ad-free surfaces are preserved. All tools remain free and usable without registration. Advertising is off by default and no live publisher credentials, ad requests, impressions, revenue or approval were created.

## Implemented advertising infrastructure

- **Shared engine** (`packages/product-infrastructure/monetization/`): placement registry, page-type mapping, config defaults/env builder/sanitizer, provider adapters, consent model, rule-based placement engine, experiment assignment, analytics helpers, AdSense report parser, forecasting formulas and approval checklist.
- **Provider adapters**: Google AdSense (implemented primary), development placeholder (implemented, development-only, no requests), direct/future networks (explicit planned adapter, cannot serve). Adapter metadata documents environments, formats, publisher requirement, Auto Ads/Consent Mode support.
- **Placement registry**: `homepage_between_sections`, `category_infeed`, `category_desktop_sidebar`, `category_below_content`, `tool_desktop_sidebar`, `tool_below_result`, `tool_related_content`, `article_incontent`, `article_end`, `mobile_anchor`; legacy aliases normalized.
- **Central rule engine**: page type, path/page rules, category rules, placement/device rules, viewport/chrome space, content length, consent, GPC, certified CMP, entitlement (`adFree`), active processing, fullscreen/dialog, experiments, unit/slot validation and density budgets.
- **Reusable web components**: `MonetizationProvider`, `AdSlot`, `ConsentBanner`, `ConsentCenter`, `AdPreferences`, `ToolSignals`; one centralized AdSense loader and slot queue; reserved dimensions; visible Advertisement labels; unavailable/failure/placeholder states; repeatable anchor with session dismissal.
- **Template coverage**: homepage between sections; category directory in-feed/sidebar/below-content; tools directory sidebar/in-feed/below-content; tool pages sidebar (fixed rail ≥1880px outside content)/below-result/related-content; blog/help in-content + end; developer docs/tool contracts end; daily tools only low-intrusion related content (excluded by default); fullscreen/modal/processing suppression.
- **Feature/config controls**: build-time env configuration and D1 runtime configuration (`/api/v1/monetization/config` → web `/api/monetization/config`) enabling placement/unit/rule changes without rebuilding tool pages when `NEXT_PUBLIC_MONETIZATION_RUNTIME_CONFIG=true`; development/staging/production environment values; default strict CSP unchanged.
- **Duplicate script prevention**: one script per publisher promise/DOM element; per-slot single push; no auto-refresh/click/impression manipulation.
- **ads.txt**: dynamic Google DIRECT seller record only for an authorized enabled valid publisher; 404 otherwise.

## Supported advertisement formats

Responsive display, in-content/in-article, optional in-feed (with layout key), desktop sidebar, optional dismissible mobile anchor, development placeholder on web; Auto Ads compatibility with account-side format guardrail flags (anchor/side rail/vignette/multiplex/ad-intents all disabled by default). Rewarded/interstitial/native web ads and all native mobile formats are not implemented.

## Consent management status

- Built-in consent banner and `/privacy-choices` page with Accept all, Reject non-essential, granular analytics/advertising/personalization, Save custom and Withdraw; Settings → Advertising integration; local storage `utilora.consent.v2` with legacy migration.
- Google Consent Mode v2 defaults denied before script load; updates on choice/withdrawal; GPC honored as opt-out.
- External certified CMP adapter support (`google-funding-choices` or `external` HTTPS script with TCF v2 read + conservative purpose mapping). **Not a certified CMP:** the built-in UI is explicitly not claimed as certified; EEA/UK/CH AdSense traffic is blocked by the rule engine until a certified CMP adapter supplies TCF consent.
- First-party analytics and Cloudflare Web Analytics beacon are analytics-consent gated; no tool inputs/files/financial data/passwords/source code are sent; unique visitor hash only; no raw IP/identifier storage.

## Analytics and revenue reporting availability

- **First-party observed analytics:** real D1 aggregate collector and admin pages for pageviews, sessions, unique/returning visitors, traffic sources, coarse country, device, page type, tool views/completions, consent choices, ad lifecycle observation and sampled LCP/INP-proxy/CLS. Requires operator enablement and consent; unavailable metrics show honest empty states.
- **Google AdSense Reporting API v2:** server-side OAuth refresh-token integration and report parser for estimated earnings, pageviews, impressions, ad requests, matched requests, coverage/fill, clicks/CTR, page/impression RPM, date/country/device/ad-unit/format dimensions, 10-minute cache. Requires Worker secrets; without them reports show explicit unavailable state. Provider values labelled estimated, not final payout.
- **Forecasting:** internal client-side dashboard with page RPM vs impression eCPM mutually exclusive models, traffic/cost growth, geographic multiplier weighting, 12-month projection, annual summary and scenario comparison. All outputs labelled hypothetical; no persistence.
- **Experiments:** D1/API/admin CRUD + immediate pause/run/complete; deterministic session-hash variant assignment with overrides (enable/disable, max instances, unit); first-party observed metrics by variant; provider revenue attribution not fabricated.
- **Cloudflare Web Analytics:** optional existing-infrastructure token loaded after consent; no extra paid infrastructure.

## Administrative dashboard

Fourteen dedicated pages under Admin → Monetization plus updates to legacy boundaries, reusing existing operator auth cookie, protected API bearer auth, audit_log and config history:

Revenue overview · Providers & consent · Advertisement units · Placement management · Page-level rules · Category-level rules · Device-specific configurations · Revenue reports · Revenue forecasting · Advertising experiments · Consent statistics · Advertisement performance · Configuration history · AdSense approval readiness. Existing `/subscriptions` remains an honest no-payments boundary. Future monetization channels (ad-free premium, advanced tools, API credits, MCP plans, sponsored collections/content, affiliate, direct ads, enterprise) are represented as inactive foundations with entitlement hooks and disclosure requirements.

## Performance benchmarks

`scripts/monetization-benchmarks.mjs` → `docs/benchmarks/monetization-performance.json` (local preview Chromium, placeholder ads, no live third-party payload):

- LCP: 40–208 ms across tested pages (well under 2.5s local target).
- CLS: 0–0.048 on ad-enabled pages except pre-existing `/tools` 0.1269 identical with/without ads (not ad-induced); tool sidebar is a fixed rail outside content at ≥1880px with CLS 0.0287 at 1920px including sidebar+below-result.
- INP not directly measured; long tasks 0–1/page; no INP claim made.
- Live AdSense latency/INP/CWV remains unmeasured until approved credentials/deployment.

## Security and privacy verification

- Ads inactive by default; no live provider network in automated tests (all intercepted); CSP strict by default; `ads.txt` 404 default.
- No credentials stored in D1 or exposed to browser; API returns only missing variable names/safe error codes.
- No tool input/file/password/financial/workspace content in analytics or ad events; payload sanitization tested.
- Protected admin permissions tested (401 unauthorized); every mutation writes history + audit; smoke confirmed UI→API→D1→public config.
- Existing tool execution remains independent of ads; failure/blocker/placeholder/consent rejection flows tested.

## Test and build results

| Check                    | Result                                                                                                                       |
| ------------------------ | ---------------------------------------------------------------------------------------------------------------------------- |
| `pnpm typecheck`         | 25/25 tasks passed                                                                                                           |
| `pnpm lint`              | Passed                                                                                                                       |
| `pnpm format:check`      | Passed                                                                                                                       |
| `pnpm check:boundaries`  | Passed (26 packages)                                                                                                         |
| `pnpm test`              | **1,475 passed** in 32 files                                                                                                 |
| Web build                | **3,033 static pages**                                                                                                       |
| Admin build              | 33 routes                                                                                                                    |
| `pnpm verify:workers`    | Passed                                                                                                                       |
| Phase 13 Playwright      | **18/18** (9 scenarios × desktop/mobile) incl. axe on new surfaces                                                           |
| Website-first regression | **12/12**                                                                                                                    |
| Responsive overflow      | **2/2**                                                                                                                      |
| Admin local smoke        | All 17 routes 200; real provider/unit/master save reflected in public config; forecast/experiment/history; 0 mobile overflow |
| `e2e/web.spec.ts`        | Pre-existing stale failures documented in `MONETIZATION_TEST_REPORT.md` §5; not Phase 13 regressions                         |

Full evidence: [MONETIZATION_TEST_REPORT.md](MONETIZATION_TEST_REPORT.md).

## Required account credentials and manual actions

- AdSense account and site approval; actual publisher ID; approved ad unit slot IDs.
- Optional AdSense Reporting API OAuth client ID/secret + refresh token stored as API Worker secrets (`ADSENSE_PUBLISHER_ID`, `ADSENSE_OAUTH_CLIENT_ID`, `ADSENSE_OAUTH_CLIENT_SECRET`, `ADSENSE_REFRESH_TOKEN`).
- Google-certified CMP (Google Privacy & messaging/Funding Choices or certified partner) for EEA/UK/CH with HTTPS script URL and verified TCF/Consent Mode signals.
- Optional Cloudflare Web Analytics site token.
- Legal review/finalization of privacy, cookie, terms, accessibility and security pages; verified contact/legal entity details.
- Production link crawl, ownership verification, content/licensing review, mobile/device/manual accessibility QA and live-ad Core Web Vitals check.
- Explicit operator authorization before enabling the master switch or committing real publisher/unit IDs.

## Remaining blockers and deferred work

- No approved AdSense account, publisher ID, unit IDs or live revenue; live ad requests/impressions intentionally not generated.
- No live certified CMP configured/verified; EEA/UK/CH ads remain blocked until provided.
- Legal policies remain drafts; production deployment/secrets/ownership verification not performed.
- AdSense Reporting live API call not exercised against a real account (mocked in tests).
- Tool completion instrumentation covers primary ToolWorkbench flows; custom converter/generator/developer/media/daily workspaces emit tool views but not completion events (documented; future enhancement).
- Cloudflare Web Analytics dashboard metrics are not ingested into admin (only first-party collector + beacon loader).
- Pre-existing `e2e/web.spec.ts` stale failures and homepage contrast issues remain outside Phase 13 scope.
- Native mobile advertising/AdMob remains explicitly deferred.

Next steps: [PHASE_14_HANDOFF.md](PHASE_14_HANDOFF.md).

## Homepage tour films (2026-12-23)

The five CSS scenes in the homepage tour were replaced by five films in `apps/web/public/home/tour/`. Their source is in `scripts/tour/`, and 1080p60 masters are in `marketing/tour/`.

- Passed: web type check, ESLint, workspace boundaries, web production build and unit tests. One PDF test first failed because it writes to a hard-coded temp folder that no longer existed; it passed once the folder was created.
- Passed in Chrome: autoplay at 1440 and 390 px, still poster with reduced motion at 1024 px, and no overflow or axe violations inside the tour at any of the three. Auto-advance, pause and sound were checked at 1440 px.
- `e2e/home.spec.ts`: 12 passed, 1 skipped, 5 failed. Four failures are `label-content-name-mismatch` on the hero poster card and one is the zero-size `.hm-cursor` box. Both are in the hero, not the tour.
- Not checked: Safari, Firefox, physical phones, the admin build, and the sound by ear.

### Recut with real photographs (2026-12-24)

All five films were rebuilt from twelve Unsplash photographs, listed with their photographers in `scripts/tour/photos/CREDITS.md`. No 3D renders are used. Tool names, code and results on screen come from the registry and from running the tools: `lake.jpg` compresses from 643.8 KB to 308.4 KB at quality 60, and the corgi cutout starts from the background remover's own output, with its edge then cleaned up in `plates.py`. The garden proposal and its prices are sample content.

- Passed: web type check, ESLint and Prettier on the changed files, workspace boundaries, and 1,475 unit tests.
- Passed in Chrome against the dev server: autoplay at 1440 and 390 px, still poster with reduced motion at 1024 px, all five films on click, advance from the first film to the second, no overflow, and no axe violations inside the tour.
- Not run after the recut: production build, `e2e/home.spec.ts`, Safari, Firefox, physical phones, and the sound by ear.
