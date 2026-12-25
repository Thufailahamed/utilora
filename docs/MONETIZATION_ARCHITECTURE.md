# Monetization Architecture

**Phase:** 13 · Website-first advertising and monetization
**Status:** Implemented; live advertisements remain off by default until an operator configures credentials, units, consent and explicit authorization.

## 1. Principles

- Basic website tools remain free and usable without registration. Ads never gate, delay or interrupt tool execution.
- REST API, remote/local MCP, SDK and CLI responses contain no advertisements or ad SDK calls.
- The website remains the only advertising surface in Phase 13. Native mobile advertising and AdMob are not implemented.
- No fabricated revenue, impressions, visitor metrics, provider status or approval guarantees.
- Google AdSense is the primary provider; the adapter contract is extensible for future networks or direct sponsorships.
- Cloudflare infrastructure is reused: Next.js/OpenNext web Worker, Hono API Worker, D1 for runtime configuration/audit/aggregates and optional Cloudflare Web Analytics.
- Design tokens, colors, typography, components and page routes are preserved. Advertising containers use existing CSS variables and neutral surfaces.

## 2. Package layout

| Layer                            | Location                                                                                                                                                             | Responsibility                                                                                                                                                                                                                                        |
| -------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Shared contracts and pure engine | `packages/product-infrastructure/monetization/*`                                                                                                                     | Placement registry, page-type mapping, configuration validation, environment builder, consent model, rule-based placement decision engine, provider adapters, experiments, analytics helpers, AdSense report parsing, forecasting, approval checklist |
| Persistence and protected API    | `apps/api/migrations/0006_monetization.sql`, `apps/api/monetization.ts`                                                                                              | D1 settings/providers/units/placements/page/category/device rules/experiments/history/analytics/report cache; public config and analytics collection; protected admin CRUD, performance, revenue and AdSense reporting proxy                          |
| Website runtime                  | `apps/web/lib/monetization/*`, `apps/web/components/ads/*`                                                                                                           | Runtime config fetch, consent storage and Consent Mode v2 signalling, single AdSense script loader, Cloudflare beacon loader, first-party analytics client, Web Vitals observer, reusable slots and consent UI                                        |
| Website integration              | `apps/web/app/layout.tsx`, page templates, `apps/web/app/api/monetization/config/route.ts`, `apps/web/app/ads.txt/route.ts`, `apps/web/app/privacy-choices/page.tsx` | Provider context, anchor, responsive placements on each template, runtime config route, authorized ads.txt, privacy choices page                                                                                                                      |
| Operator dashboard               | `apps/admin/app/monetization/*`, `apps/admin/app/actions.ts`, `apps/admin/lib/sections.ts`                                                                           | Fourteen dedicated monetization pages under the existing authenticated admin shell                                                                                                                                                                    |
| Verification                     | `tests/phase13-monetization.test.ts`, `apps/api/api.test.ts`, `e2e/phase13.spec.ts`, `scripts/monetization-benchmarks.mjs`                                           | Unit, integration, API and Playwright evidence                                                                                                                                                                                                        |

## 3. Public configuration flows

Two configuration modes are supported:

1. **Build-time environment configuration** (`apps/web/lib/monetization/server.ts`): validated `NEXT_PUBLIC_*` values are embedded into the initial provider configuration. This preserves the strict default CSP when advertising is not configured.
2. **Runtime D1 configuration** (admin dashboard): operator changes are stored in D1 and exposed through `GET /api/v1/monetization/config`. When `NEXT_PUBLIC_MONETIZATION_RUNTIME_CONFIG=true`, the web app fetches the public runtime config from the same-origin route `/api/monetization/config`, and `next.config.ts` permits the documented AdSense/CMP/analytics origins. This allows placements, units and rules to change without rebuilding every tool page.

Runtime configuration is sanitized on both sides with `sanitizePublicMonetizationConfig`: unknown keys are dropped, numbers are clamped, publisher IDs and slot IDs are validated, page-rule patterns are checked and prototype-pollution keys are ignored. If runtime configuration is absent or unavailable, the web app falls back to build-time configuration. Default builds remain inactive and retain the strict `'self'` CSP.

### Environment variables

### Advertising / providers

| Variable                                                                                                                  | Purpose                                                                                                            |
| ------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| `NEXT_PUBLIC_ADS_ENABLED`                                                                                                 | Master build flag; must be exactly `true` for build-time ads.                                                      |
| `NEXT_PUBLIC_ADSENSE_CLIENT`                                                                                              | AdSense publisher ID (`ca-pub-` or `pub-` + 16 digits).                                                            |
| `NEXT_PUBLIC_ADSENSE_SLOT_DISPLAY` / `..._HOMEPAGE`                                                                       | Homepage responsive placement slot.                                                                                |
| `NEXT_PUBLIC_ADSENSE_SLOT_CATEGORY`                                                                                       | Category in-feed slot.                                                                                             |
| `NEXT_PUBLIC_ADSENSE_SLOT_CATEGORY_SIDEBAR` / `..._SIDEBAR`                                                               | Category desktop sidebar slot.                                                                                     |
| `NEXT_PUBLIC_ADSENSE_SLOT_CATEGORY_BELOW`                                                                                 | Category below-content slot.                                                                                       |
| `NEXT_PUBLIC_ADSENSE_SLOT_SIDEBAR`                                                                                        | Tool desktop sidebar slot.                                                                                         |
| `NEXT_PUBLIC_ADSENSE_SLOT_IN_CONTENT`                                                                                     | Tool below-result slot.                                                                                            |
| `NEXT_PUBLIC_ADSENSE_SLOT_RELATED`                                                                                        | Tool related-content slot.                                                                                         |
| `NEXT_PUBLIC_ADSENSE_SLOT_ARTICLE`                                                                                        | Article in-content slot.                                                                                           |
| `NEXT_PUBLIC_ADSENSE_SLOT_ARTICLE_END`                                                                                    | Article end slot.                                                                                                  |
| `NEXT_PUBLIC_ADSENSE_SLOT_ANCHOR`                                                                                         | Optional mobile anchor slot.                                                                                       |
| `NEXT_PUBLIC_ADSENSE_AUTO_ADS`                                                                                            | Explicit Auto Ads enable flag (default off).                                                                       |
| `NEXT_PUBLIC_ADSENSE_AUTO_ANCHOR` / `..._VIGNETTE` / `..._SIDE_RAIL` / `..._IN_PAGE` / `..._MULTIPLEX` / `..._AD_INTENTS` | Auto Ads format guardrails; all default `false`.                                                                   |
| `NEXT_PUBLIC_ADSENSE_AUTO_FREQUENCY_HINT`                                                                                 | Optional integer hint (30–3600 seconds).                                                                           |
| `NEXT_PUBLIC_ADS_DEV_PLACEHOLDER`                                                                                         | Development-only reserved-dimension placeholders with no provider script or requests. Never allowed in production. |
| `NEXT_PUBLIC_MONETIZATION_RUNTIME_CONFIG`                                                                                 | Set `true` to fetch D1 runtime configuration and allow provider origins in CSP.                                    |
| `NEXT_PUBLIC_MONETIZATION_ENV` / `NEXT_PUBLIC_APP_ENV`                                                                    | `development`, `staging` or `production` (defaults from `NODE_ENV` then production).                               |

### Consent and analytics

| Variable                             | Purpose                                                                                                               |
| ------------------------------------ | --------------------------------------------------------------------------------------------------------------------- |
| `NEXT_PUBLIC_CMP_PROVIDER`           | `utilora` (built-in, not certified), `google-funding-choices` or `external` (TCF v2 API).                             |
| `NEXT_PUBLIC_CMP_SCRIPT_URL`         | HTTPS script URL for the external certified CMP adapter.                                                              |
| `NEXT_PUBLIC_CMP_REQUIRE_CERTIFIED`  | Defaults `true`; EEA/UK/CH AdSense traffic is rejected unless a certified CMP is configured and supplies TCF consent. |
| `NEXT_PUBLIC_CF_WEB_ANALYTICS_TOKEN` | Optional Cloudflare Web Analytics site token; loaded only after analytics consent.                                    |
| `NEXT_PUBLIC_FIRST_PARTY_ANALYTICS`  | Enables the first-party aggregate collector when `true`.                                                              |
| `UTILORA_PRIVACY_REGION`             | Optional server override for region testing; production derives region from Cloudflare `CF-IPCountry`.                |

### API Worker secrets

| Variable                      | Purpose                                                            |
| ----------------------------- | ------------------------------------------------------------------ |
| `ADSENSE_PUBLISHER_ID`        | AdSense publisher for Reporting API (`pub-` + 16 digits).          |
| `ADSENSE_OAUTH_CLIENT_ID`     | Google OAuth client ID with AdSense reporting scope authorization. |
| `ADSENSE_OAUTH_CLIENT_SECRET` | Google OAuth client secret.                                        |
| `ADSENSE_REFRESH_TOKEN`       | Offline refresh token for the AdSense reporting account.           |

Credential values are read from Worker env/secrets only. They are never stored in D1, logged, sent to the browser or returned by the API; only missing variable names are reported.

## 4. Placement decision engine

`decideAdSlot()` in `packages/product-infrastructure/monetization/eligibility.ts` is a pure function used identically by the website and tests. It evaluates, in order:

1. Master switch and provider enablement; placeholder forbidden outside development.
2. Immutable and operator page-path exclusions.
3. Hard-excluded page types and placement page-type allowlists.
4. Category-level enabled/allowed-placement rules.
5. Placement enabled flag, per-device placement flags and device rules.
6. Anchor/sidebar-specific device rules and minimum viewport width.
7. Minimum content length.
8. Fullscreen, open modal and active-processing suppression.
9. Global Privacy Control opt-out and advertising consent.
10. EEA/UK/CH certified CMP requirement and TCF source validation.
11. Ad-free entitlement (`Entitlements.adFree`).
12. Experiment variant overrides (disable, unit override, max instances).
13. Unit enablement, provider match and valid numeric slot ID.
14. Deterministic page density selection by placement priority, per-placement `maxPerPage` and per-device/category max placements.

Every rejection returns a reason (`master_disabled`, `page_excluded`, `consent_missing`, `processing_active`, `density_cap`, `certified_cmp_required`, `ad_free`, etc.) for tests and diagnostics. Anchor placements are budgeted separately (max 1 per page).

## 5. Website runtime

- `MonetizationProvider` (`apps/web/components/ads/monetization-provider.tsx`) owns runtime config, consent state, effective GPC consent, viewport/device, fullscreen/modal/processing signals, experiment assignments, entitlements (default guest from `@utilora/product-infrastructure`), analytics tracking and slot decisions.
- `AdSlot` (`apps/web/components/ads/ad-slot.tsx`) renders nothing when ineligible. Eligible AdSense units show a visible **Advertisement** label, reserved height, and a single `<ins class="adsbygoogle">`; placeholder units show an explicit development-only preview; unavailable units keep the reserved box with an honest fallback message; anchor units can be dismissed per session and disappear in fullscreen/modals.
- `Dialog` emits modal open/close signals so anchor and slots are suppressed while a dialog is open.
- `ToolWorkbench` emits active-processing and tool-completion signals; active processing suppresses `tool_below_result`, `tool_related_content` and `mobile_anchor` while sidebars remain available. Tool pages emit payload-free view signals for first-party tool usage.
- `loadAdSenseScript` deduplicates script initialization per publisher with a module-level promise and DOM check. It is the only place that injects `adsbygoogle.js`. `pushAdSenseSlot` centralizes slot queue pushes.
- `getPublicMonetizationConfigForRequest` reads the runtime API when opted in and falls back to validated environment configuration. `ads.txt` emits the Google DIRECT seller record only for an enabled, valid publisher; otherwise it returns 404.
- Fullscreen preview/dialog experiences hide slots; existing image/PDF/media workspaces continue to function independently of ads.

## 6. Admin and audit model

- The existing admin shell (`ADMIN_ACCESS_TOKEN` httpOnly sameSite=strict cookie) protects all `/monetization/*` pages. The API admin routes reuse the existing bearer-token middleware.
- Every mutation records both an `audit_log` row (`monetization.<action>`) and a `monetization_config_history` row with summary metadata. Credentials are never accepted into D1.
- Admin surfaces: revenue overview, providers & consent, ad units, placements, page rules, category rules, device rules, revenue reports, forecasting, experiments, consent statistics, ad performance, configuration history and AdSense readiness. Legacy `/advertisements`, `/revenue` and `/subscriptions` entries remain as honest boundaries/guidance.
- Future monetization channels (premium ad-free, advanced tools, API credits, MCP plans, sponsored collections/content, affiliate, direct ads, enterprise) are represented as explicit foundations with `activated: false`; no payments, sponsored placements or affiliate links are active.

## 7. Privacy boundaries

- Consent choices live in `localStorage` under `utilora.consent.v2`; legacy `utilora.ads-consent` is migrated and kept in sync.
- Google Consent Mode v2 default signals are set to denied before AdSense loads and updated from consent decisions.
- Analytics events contain only allowlisted coarse fields: event type, route path without query, page type, category/tool IDs, placement/status, experiment variant, device class, referrer host and sampled Web Vitals. Tool inputs, files, OCR text, passwords, financial values, code and workspace content are never sent.
- Unique/returning visitor metrics hash a random local identifier with SHA-256 on the API before storage; raw identifiers and IP addresses are not stored or logged. Country is a coarse aggregate from Cloudflare `CF-IPCountry`; no precise geolocation is used.
- GPC is honored as an opt-out. Consent withdrawal updates Consent Mode, stops collection and unmounts ad slots; reload clears scripts already requested in the current page view.

## 8. Related documents

- [ADSENSE_INTEGRATION.md](ADSENSE_INTEGRATION.md)
- [ADVERTISEMENT_PLACEMENT_MATRIX.md](ADVERTISEMENT_PLACEMENT_MATRIX.md)
- [ADVERTISING_POLICIES.md](ADVERTISING_POLICIES.md)
- [CONSENT_MANAGEMENT.md](CONSENT_MANAGEMENT.md)
- [REVENUE_ANALYTICS.md](REVENUE_ANALYTICS.md)
- [REVENUE_FORECASTING.md](REVENUE_FORECASTING.md)
- [ADVERTISING_EXPERIMENTS.md](ADVERTISING_EXPERIMENTS.md)
- [ADSENSE_APPROVAL_CHECKLIST.md](ADSENSE_APPROVAL_CHECKLIST.md)
- [MONETIZATION_TEST_REPORT.md](MONETIZATION_TEST_REPORT.md)
- [PHASE_13_REPORT.md](PHASE_13_REPORT.md)
- [PHASE_14_HANDOFF.md](PHASE_14_HANDOFF.md)
