# Phase 14 Handoff

Phase 13 (Advertising and Monetization) is implemented and verified as far as the environment permits. This document records what exists, what is intentionally inactive and where the next phase should start.

## What exists now

- Shared pure monetization engine in `packages/product-infrastructure/monetization/`:
  placement registry, page-type mapping, environment/runtime config validation, consent model + Consent Mode v2 mapping + TCF/CMP checks, rule-based placement engine, provider adapters, experiments, analytics helpers, AdSense report parser, forecasting and AdSense approval checklist.
- API Worker + D1 migration `apps/api/migrations/0006_monetization.sql` and `apps/api/monetization.ts`:
  runtime public config, first-party aggregate analytics collector with hashed visitor stats, protected admin CRUD for settings/providers/units/placements/page/category/device rules/experiments, audited config history, performance aggregates, and AdSense Reporting API proxy with D1 10-minute cache.
- Website runtime in `apps/web`:
  `MonetizationProvider`, `AdSlot`, consent banner/`/privacy-choices` center, Settings integration, single AdSense loader, Cloudflare Web Analytics beacon loader, runtime config route, dynamic `ads.txt`, fixed desktop tool sidebar at ≥1880px, template placements on home/category/tool/blog/help/developer docs, mobile anchor, page/category/device rules, fullscreen/modal/processing suppression, GPC and withdrawal.
- Admin dashboard under `apps/admin/app/monetization/*`:
  14 monetization pages plus legacy boundaries, with existing operator auth/audit.
- Documentation set: `MONETIZATION_ARCHITECTURE.md`, `ADSENSE_INTEGRATION.md`, `ADVERTISEMENT_PLACEMENT_MATRIX.md`, `ADVERTISING_POLICIES.md`, `CONSENT_MANAGEMENT.md`, `REVENUE_ANALYTICS.md`, `REVENUE_FORECASTING.md`, `ADVERTISING_EXPERIMENTS.md`, `ADSENSE_APPROVAL_CHECKLIST.md`, `MONETIZATION_TEST_REPORT.md`, `PHASE_13_REPORT.md`.
- Verification assets: `tests/phase13-monetization.test.ts`, monetization tests in `apps/api/api.test.ts`, `e2e/phase13.spec.ts`, `scripts/monetization-benchmarks.mjs`, `docs/benchmarks/monetization-performance.json`.

## What is intentionally inactive / blocked

1. **Live advertising.** No approved AdSense publisher ID, unit IDs, live ad requests, impressions or revenue exist. Default builds keep strict CSP, no ad slots, no consent banner, `/ads.txt` 404.
2. **Live AdSense Reporting.** Requires Worker secrets `ADSENSE_PUBLISHER_ID`, `ADSENSE_OAUTH_CLIENT_ID`, `ADSENSE_OAUTH_CLIENT_SECRET`, `ADSENSE_REFRESH_TOKEN`; unconfigured state is honest and unused variables are named without values.
3. **EEA/UK/CH certified CMP.** Built-in consent UI is not certified. A Google-certified CMP (Google Privacy & messaging/Funding Choices or TCF-certified partner) must be configured with HTTPS script URL and verified; ads remain blocked in those regions until then.
4. **Payments/subscriptions/affiliate/sponsorships.** All future monetization channels are inactive foundations; no checkout, paid plan, sponsored placement or affiliate link exists.
5. **Legal review and production launch.** Privacy/terms/cookies remain drafts; production deployment, ownership verification, live CMP/Consent Mode QA, full link crawl, physical-device/manual a11y review and live-ad CWV/INP measurement remain manual.

## Recommended next steps

1. **Approval & credentials (business/operator):** finalize legal drafts/contact details, apply to AdSense, complete site ownership verification, configure certified CMP for EEA/UK/CH, add approved publisher/unit IDs and OAuth reporting secrets via Worker secrets (never D1), run the manual checklist in `ADSENSE_APPROVAL_CHECKLIST.md`.
2. **Runtime activation dry run:** set `NEXT_PUBLIC_MONETIZATION_RUNTIME_CONFIG=true` plus `UTILORA_API_URL` in a staging deployment, configure provider/units in admin, verify `/api/monetization/config`, CSP, `/ads.txt`, consent Mode/TCF signals and blocked/unfilled handling before enabling the master switch.
3. **Production performance:** measure real LCP/INP/CLS with live ads on key templates; re-check mobile anchor and sidebar UX; consider `Real User Monitoring` or Cloudflare data ingestion if authorized.
4. **Tool completion coverage:** instrument ConverterWorkspace, GeneratorWorkspace, DeveloperWorkspace, MediaWorkspace and DailyWorkspace completion signals if per-variant completion rates for those tools are needed; keep payload-free events.
5. **Revenue by category:** if required, map AdSense ad units to category/placement units or use custom channels and extend the reporting adapter; do not infer category revenue from pageviews.
6. **Stale regression tests:** repair pre-existing `e2e/web.spec.ts` drift (search locator ambiguity, developer count expectations, Phase 12 `/audio` publication, homepage/footer contrast) in a maintenance phase so the full legacy suite is green again.
7. **Optional:** add saved forecast scenarios (in-memory today), richer analytics trend charts, or sponsorship disclosure fields when those commercial programs are actually approved.

## Environment notes for the next agent

- Not a git repository; changes exist only on disk.
- Use `PATH="/tmp/utilora-tools/node_modules/.bin:$PATH"` for pnpm; Playwright uses `UTILORA_CHROME_PATH="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"`.
- Web build: `pnpm --filter @utilora/web build`; admin build: `pnpm --filter @utilora/admin build`; local API: `./node_modules/.bin/wrangler dev --port 8789 --var ADMIN_ACCESS_TOKEN:<token>` from `apps/api` after `pnpm --filter @utilora/api migrate`; admin start needs `next start` directly (no `start` script) with `ADMIN_ACCESS_TOKEN` and `UTILORA_API_URL`.
- Admin API path allowlist lives in `apps/admin/app/actions.ts` — new admin API paths must be added to the regex.
- Runtime config changes use `POST /api/v1/admin/monetization/*`; public config route is `/api/monetization/config`; update this route and `next.config.ts` CSP together if adding new providers/CMP script origins.
- Performance benchmark: start the web preview on port 5487 then run `UTILORA_CHROME_PATH=... MONETIZATION_BASE_URL=http://127.0.0.1:5487 node scripts/monetization-benchmarks.mjs`.
- Count assertions to keep in sync if registry/routes change remain those documented in previous handoffs; Phase 13 did not change tool registry counts (920 tools).
