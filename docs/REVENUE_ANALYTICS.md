# Revenue and Monetization Analytics

The system keeps four data classes strictly separate:

| Class                                        | Meaning                                                                                                                              | Source                                                         | UI label                                       |
| -------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------- | ---------------------------------------------- |
| Actual provider-reported (estimated) revenue | Google AdSense estimated earnings, RPM, impressions, requests, fill/coverage and clicks for a date range                             | AdSense Management API v2 (`ESTIMATED_EARNINGS` etc.)          | Provider-reported estimated · not final payout |
| First-party observed analytics               | Aggregate pageviews, sessions, unique/returning visitors, tools, consent events, client-observed ad lifecycle and sampled Web Vitals | D1 `analytics_daily` / `analytics_visitors`                    | First-party observed                           |
| Historical snapshots/cache                   | Cached AdSense report payloads (10-minute cache) and append-only configuration history; not a full long-term revenue warehouse       | D1 `monetization_revenue_cache`, `monetization_config_history` | Cached / history                               |
| Hypothetical forecast                        | Internal traffic × density × fill × rate × growth/cost scenario calculator                                                           | Pure client-side formula, no provider data                     | Hypothetical estimate                          |

Unavailable metrics show **Unavailable**, **—**, or **No events collected yet**, never fabricated zeros or charts.

## 1. First-party analytics collector

Implemented in `apps/api/monetization.ts` (`POST /api/v1/analytics/collect`) and `apps/web/components/ads/monetization-provider.tsx`.

### Collected payload

Only allowlisted fields from `sanitizeAnalyticsPayload` are accepted (max 25 events/request):

- Event types: `pageview`, `tool_view`, `session_start`, `tool_complete`, `ad_event`, `consent_event`, `experiment_exposure`, `web_vital`.
- Fields: route path without query, page type, category ID, tool ID, placement ID, ad status (`requested|filled|unfilled|failed|blocked`), consent choice (`accepted_all|rejected_all|custom|withdrawn|unset|gpc_opt_out`), experiment ID/variant, Web Vital metric (`lcp|inp|cls`) and bounded value, device class, referrer host, active experiment pairs.
- A random local visitor ID (not IP) may be supplied only when analytics consent is active; server hashes it with SHA-256 (`utilora-analytics:<id>`) before storing in `analytics_visitors`. Raw IDs and IPs are never stored/logged.
- Country is derived from `CF-IPCountry` (falling back to `ZZ`) and stored only as an aggregate dimension.

### Never collected

Tool inputs, file bytes/names, OCR/extracted text, passwords, signatures, financial values, source code, search queries, workspace contents, precise location, user agent fingerprint, raw IP, API keys. No payload is logged.

### Aggregate storage

`analytics_daily(day, metric, dimension, dimension_value, value, samples, updated_at)` stores counters and sums only:

- `pageview` by total/page_type/category/device/country/source and experiment variant.
- `session` by total/device/country/source/experiment.
- `unique_visitor` / `returning_visitor` by total/experiment (returning detected via prior-day hash).
- `tool_view` and `tool_complete` by tool/category/device/experiment.
- `ad_event` by placement_status/placement/status/experiment (client-observed lifecycle, not billed impressions).
- `consent_event` by choice and choice_region.
- `experiment_exposure` by experiment_variant.
- `web_vital_lcp_ms`, `web_vital_inp_ms`, `web_vital_cls_milli` (sum + samples; admin divides).

### Collection gates

- First-party collection requires runtime/env `firstPartyEnabled`, analytics consent and no GPC opt-out; consent choice events are anonymous and sent without visitor ID.
- Ad lifecycle events use advertising consent; placeholder previews never report requested/filled.
- Ad lifecycle observation: requested is reported when an eligible unit begins script/loading; filled/unfilled when AdSense sets `data-ad-status`; failed on script error/push failure; timeout falls back visually without inventing an impression. Fill rate is `filled / requested` when requested > 0.

## 2. Cloudflare Web Analytics

Optional reuse of existing Cloudflare infrastructure: `NEXT_PUBLIC_CF_WEB_ANALYTICS_TOKEN` loads `https://static.cloudflareinsights.com/beacon.min.js` only after analytics consent, with CSP origins added only when configured. Cloudflare Web Analytics supplies its own dashboard metrics (pageviews, sessions, referrers, countries, devices) when enabled; this repository does not fetch or fabricate those dashboard values. No paid provider is provisioned.

- The site token is public: it is part of every page that uses it. Production keeps it in `apps/web/wrangler.json`, and the build needs the same value because the CSP is fixed at build time.
- In the Cloudflare dashboard the `zappykit.com` site must be set to **Enable with JS Snippet installation**. The automatic setup adds the script to every page before anybody has chosen, which would break the consent promise as soon as the CSP allows the script, and it would count visits twice.
- Only visitors who allow analytics are counted, so the numbers are lower than the real number of visitors.

## 3. Google AdSense Reporting API integration

Implemented in `apps/api/monetization.ts` (`GET /api/v1/admin/monetization/revenue`):

- Credentials: `ADSENSE_PUBLISHER_ID` + OAuth `ADSENSE_OAUTH_CLIENT_ID`, `ADSENSE_OAUTH_CLIENT_SECRET`, `ADSENSE_REFRESH_TOKEN` stored as Worker secrets only.
- OAuth token endpoint: `https://oauth2.googleapis.com/token` (`grant_type=refresh_token`).
- Report endpoint: `GET https://adsense.googleapis.com/v2/accounts/pub-<16 digits>/reports:generate` with repeated `dimensions` and `metrics` query parameters, `dateRange` (`LAST_7_DAYS`, `LAST_30_DAYS`, `MONTH_TO_DATE`, `YEAR_TO_DATE`, `YESTERDAY`, `TODAY`), optional `orderBy` and `languageCode`.
- Requested metrics: `ESTIMATED_EARNINGS`, `IMPRESSIONS`, `PAGE_VIEWS`, `AD_REQUESTS`, `MATCHED_AD_REQUESTS`, `AD_REQUESTS_COVERAGE`, `CLICKS`, `AD_REQUESTS_CTR`, `PAGE_VIEWS_RPM`, `AD_REQUESTS_RPM`, `IMPRESSIONS_RPM`.
- Dimensions supported by admin UI: `DATE`, `COUNTRY_NAME`, `PLATFORM_TYPE_NAME`, `AD_UNIT_NAME`, `AD_FORMAT_NAME`, overview (none).
- Response parser normalizes headers, rows, totals, averages, currency, start/end dates and warnings. Fill rate is computed as matched requests / ad requests; page RPM and impression RPM use provider totals when provided, otherwise computed from estimated earnings and pageviews/impressions.
- Results cache in D1 for 10 minutes (`refresh=1` bypasses).
- Classification is always **provider-reported estimated**. `ESTIMATED_EARNINGS` may change due to invalid traffic adjustments or exchange rates and is not a final payout. AdSense may omit days without activity; the UI says so.
- When credentials are missing/fail, the response is `configured:false` / `ok:false` with missing variable names or safe error code and no revenue values. No tokens or secrets are logged or returned.

Official docs reviewed:

- `accounts.reports.generate`: https://developers.google.com/adsense/management/reference/rest/v2/accounts.reports/generate
- Dimensions/metrics: https://developers.google.com/adsense/management/reporting/dimensions_metrics
- Handling results: https://developers.google.com/adsense/management/reporting/handling_results
- Date ranges: https://developers.google.com/adsense/management/reporting/date_ranges

## 4. Admin reporting surfaces

- **Revenue overview** `/monetization`: master/provider/unit readiness, activation blockers, 30d provider revenue (or unavailable), 30d first-party observed summary, consent config state.
- **Revenue reports** `/monetization/reports`: date-range/dimension selector; summary cards; provider rows table; refresh; explicit unavailable/error states.
- **Ad performance** `/monetization/performance?days=7|30|90`: totals, breakdowns by category/device/country/source/page type, tool views/completions, ad placement-status observation, Web Vitals averages and daily trends.
- **Consent statistics** `/monetization/consent`: aggregate choices and coarse regions, CMP status and limitations.
- **Configuration history** `/monetization/history`: audited operator changes.

## 5. Metrics availability summary

| Metric                                                            | Availability                                                                                                                                                                          |
| ----------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Pageviews, sessions, unique/returning visitors                    | First-party aggregate when collector enabled + analytics consent                                                                                                                      |
| Traffic sources (referrer host)                                   | First-party aggregate                                                                                                                                                                 |
| Geographic distribution (country code)                            | First-party aggregate from edge header                                                                                                                                                |
| Device distribution                                               | First-party aggregate (viewport class)                                                                                                                                                |
| Tool views/completions                                            | First-party aggregate (views for all tools; completions instrumented on primary ToolWorkbench flows; document if custom workspace not instrumented)                                   |
| Ad impressions, fill rate, revenue, page RPM, impression RPM, CTR | Provider-reported via AdSense Reporting API when credentials configured                                                                                                               |
| Revenue by category/country/device                                | Provider report can break down country/device/ad unit; category mapping requires ad-unit/category mapping and is not fabricated; first-party category traffic is available separately |
| Revenue trends                                                    | Provider date-dimension report when configured; cached history only 10 minutes                                                                                                        |
| Forecast revenue                                                  | Hypothetical client calculator only                                                                                                                                                   |
| Cloudflare Web Analytics dashboard metrics                        | Available in Cloudflare dashboard if token configured; not ingested here                                                                                                              |
