# Production Deployment Runbook

**Phase:** 14 — Milestone G (production infrastructure and deployment readiness)  
**Evidence date:** 2026-12-24  
**Status:** Documentation and repository verification only. No production provisioning, deployment, secret configuration, package publication, ad activation or billing action was performed while writing this document.

Related documents: [DEPLOYMENT.md](DEPLOYMENT.md), [DEPLOYMENT_VERIFICATION.md](DEPLOYMENT_VERIFICATION.md), [DATABASE.md](DATABASE.md), [API_ARCHITECTURE.md](API_ARCHITECTURE.md), [REMOTE_PROCESSING.md](REMOTE_PROCESSING.md), [TEMPORARY_STORAGE.md](TEMPORARY_STORAGE.md), [ROLLBACK_AND_RECOVERY.md](ROLLBACK_AND_RECOVERY.md), [INFRASTRUCTURE_COST_REPORT.md](INFRASTRUCTURE_COST_REPORT.md).

---

## 1. Verified infrastructure inventory

### 1.1 What is actually recorded as deployed

The only recorded authorized production deployment is from **2026-12-21** (Phase 3 PDF toolkit redeploy), documented in `docs/DEPLOYMENT_VERIFICATION.md` and summarised in `docs/DEPLOYMENT.md`.

| Item                                                        | Last recorded deployment (2026-12-21)                                                                                                   | Current repository state (2026-12-24)                                                                                                                                                                                                                            |
| ----------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Cloudflare account                                          | `Thufail Ahamed`, account ID `618aed7ed60baab1e25de209c6bdc88d` (identifier from `docs/DEPLOYMENT_VERIFICATION.md`)                     | Same repository docs; account access and current plan were **not** queried in this task                                                                                                                                                                          |
| Website Worker                                              | `utilora-web-production`, version `6f2d9dc5-43af-4b75-86f0-51876fb79767`, `https://utilora-web-production.thufailahamed627.workers.dev` | More code added in Phases 4–13; no later deployment is recorded. `docs/PHASE_13_REPORT.md` records a 3,033-page web build and says production deployment was not performed                                                                                       |
| API Worker                                                  | `utilora-api-production`, version `b62e511d-1531-4681-9572-61a0ed89df7c`, `https://utilora-api-production.thufailahamed627.workers.dev` | More tools and routes added after Phase 3; local registry now exposes **832 API-platform tools** (see §1.2). No later API deployment is recorded                                                                                                                 |
| D1                                                          | `utilora-production` (ID `645e29a8-a28e-4087-9f59-5c286ce5d41b`), migrations **0001–0005 applied remotely** per `docs/DEPLOYMENT.md`    | `apps/api/migrations/0006_monetization.sql` exists and is exercised by local tests (`apps/api/api.test.ts` applies 0001–0006). **No record that 0006 was applied to production**                                                                                 |
| Website upload size                                         | 18,014.30 KiB raw / 3,901.37 KiB gzip + 279 static assets (18 MB incl. PDF.js 3.6 MB and OCR 8.4 MB at that time)                       | Current `apps/web/public` has **323 files / 118,647,842 bytes** (measured 2026-12-24; `ocr` ~33.2 MB, `image-models` ~53.4 MB, `home` ~19.9 MB, `pdfjs` ~4.3 MB, `image-wasm` ~3.9 MB). A current production web build/deploy size was not measured in this task |
| API upload size                                             | 7,266.03 KiB raw / 1,524.02 KiB gzip, startup 71 ms                                                                                     | Local production dry-run on 2026-12-24 with Wrangler 4.176.0: **19,770.42 KiB raw / 3,716.22 KiB gzip** (`wrangler deploy --dry-run --env production`, temp output directory; no deploy)                                                                         |
| R2 / KV / Queues / Durable Objects / Workflows / Containers | None provisioned                                                                                                                        | None configured in any `wrangler` file. `apps/api/index.ts` has an optional `FILES?: R2Bucket` binding only in code; without it upload/job routes return 503 `STORAGE_NOT_CONFIGURED`                                                                            |
| Admin Worker                                                | Not deployed                                                                                                                            | `apps/admin/wrangler.json` exists; production environment `utilora-admin-production` has only name/assets/observability. No vars, secrets or API service binding are committed                                                                                   |
| Remote MCP Worker                                           | Not deployed                                                                                                                            | `apps/mcp-server/wrangler.toml` production env points `API_URL` to `https://api.utilora.com` and `ALLOWED_ORIGIN` to `https://utilora.com` — neither domain exists in the account per `docs/DEPLOYMENT_VERIFICATION.md`                                          |
| Custom domain / TLS config                                  | None; `utilora.com` is not a zone in the account. Traffic is on `*.workers.dev` HTTPS                                                   | Same; no DNS zone, WAF, custom-domain or HSTS configuration in the repository                                                                                                                                                                                    |

> **Important:** Do not assume the recorded 2026-12-21 production state matches the current source tree. Tool/test counts, routes, migrations and bundle sizes changed in Phases 4–13. Run the preflight checks and deploy sequence below after explicit approval and record the resulting version IDs.

### 1.2 Bindings and platform configuration verified in the repository

Only configuration files and source code were inspected. No live Cloudflare bindings were queried.

| Component / environment    | Configuration file              | Bindings and settings found                                                                                                                                                                                                                                                                                                                                                                                     |
| -------------------------- | ------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Web production             | `apps/web/wrangler.json`        | Worker `utilora-web-production`; `main: .open-next/worker.js`; compatibility date `2025-12-01`; `nodejs_compat`; assets binding `ASSETS` from `.open-next/assets`; `observability.enabled: true`; `workers_dev: true`; vars `NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_API_URL`, `UTILORA_API_URL` (all production `workers.dev` origins); service binding `API_SERVICE` → `utilora-api-production`                   |
| Web staging                | `apps/web/wrangler.json`        | Worker `utilora-web-staging`, first deployed 2026-12-24, `noindex`, reads R2 buckets `utilora-home-library` and `utilora-design-library` and `utilora-page-cache`, no API binding, Workers cache on (off for production)                                                                                                                                                                                        |
| Admin production / staging | `apps/admin/wrangler.json`      | `utilora-admin-production` / `utilora-admin-staging`; same compatibility date, `nodejs_compat`, `ASSETS`, `observability.enabled: true`. **No vars, no secrets, no `API_SERVICE` service binding**                                                                                                                                                                                                              |
| API default (local dev)    | `apps/api/wrangler.toml`        | Worker `utilora-api`; `main: index.ts`; compatibility date `2025-12-01`; `nodejs_compat`; `WEB_ORIGIN = http://localhost:3000`; D1 binding `DB` → database name `utilora`, placeholder ID `00000000-0000-0000-0000-000000000000`, migrations dir `migrations`; cron `*/15 * * * *`; rate-limit bindings `PUBLIC_RATE_LIMIT` (120/60 s, namespace `31001`) and `FEEDBACK_RATE_LIMIT` (5/60 s, namespace `31002`) |
| API staging                | `apps/api/wrangler.toml`        | `utilora-api-staging`; `WEB_ORIGIN = https://staging.utilora.com`; D1 `utilora-staging` with **placeholder ID** `00000000-0000-0000-0000-000000000001`; cron `*/15 * * * *`; rate limits namespaces `31011` / `31012`                                                                                                                                                                                           |
| API production             | `apps/api/wrangler.toml`        | `utilora-api-production`; `WEB_ORIGIN = https://utilora-web-production.thufailahamed627.workers.dev`; D1 `utilora-production` ID `645e29a8-a28e-4087-9f59-5c286ce5d41b`; cron `*/15 * * * *`; rate limits namespaces `31021` / `31022`; **no `observability` block**; no `FILES`/R2 binding; no `[vars]` for `MONETIZATION_ENVIRONMENT` (code defaults to `production` when unset)                              |
| Remote MCP                 | `apps/mcp-server/wrangler.toml` | Worker `utilora-mcp`; `main: remote.ts`; `nodejs_compat`; default `API_URL = http://localhost:8787`; staging `API_URL=https://api-staging.utilora.com`, `ALLOWED_ORIGIN=https://staging.utilora.com`; production `API_URL=https://api.utilora.com`, `ALLOWED_ORIGIN=https://utilora.com`; **no service binding**, D1, R2, KV, Queue, DO, Workflow, assets, cron or observability                                |

Verified **absent** from all `wrangler` files: R2 buckets, KV namespaces, Queues, Durable Objects, Workflows, Containers, Hyperdrive, Vectorize, AI, Cache rules and custom routes/domains. `infrastructure/README.md` also states that R2, KV, queues, Durable Objects and Workflows are deferred and that no resources have been provisioned.

**Static asset/runtime limits (official Cloudflare docs retrieved 2026-12-24):**

- Worker bundle limit: **64 MiB uncompressed** on both Workers Free and Paid; the docs state there is **no compressed size limit** (`https://developers.cloudflare.com/workers/platform/limits/`). Repository docs still cite an older "3 MiB gzip" guideline (`docs/PHASE_3_REPORT.md`, `docs/PHASE_4_REPORT.md`, `docs/IMAGE_DEPLOYMENT.md`). Verify current limits in the Cloudflare dashboard before relying on either figure.
- Static assets: 20,000 files/version (Free) or 100,000 (Paid); 25 MiB per file. Requests to static assets are free and unlimited; dynamic Worker invocations are billed. Current `public` largest files include `image-models/ort/ort-wasm-simd-threaded.wasm` 14,848,852 B and MI-GAN parts 14,100,000 B / 13,979,181 B (all below 25 MiB).
- Workers Free: 100,000 requests/day, 10 ms CPU/invocation, 128 MB memory, 50 subrequests/request. Workers Paid: $5/month baseline, 10M requests + 30M CPU-ms included/month (see [INFRASTRUCTURE_COST_REPORT.md](INFRASTRUCTURE_COST_REPORT.md)).

### 1.3 Environment matrix

| Dimension          | Local development                                                                         | Staging                                                                                                                   | Production (recorded)                                                                                                                                                       |
| ------------------ | ----------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Website Worker     | `next dev` on port 3000                                                                   | `utilora-web-staging` (deployed 2026-12-24, no staging API)                                                               | `utilora-web-production` on `workers.dev`                                                                                                                                   |
| API Worker         | `wrangler dev` on port 8787 after `pnpm --filter @utilora/api migrate`                    | `utilora-api-staging` with placeholder D1 `00000000-0000-0000-0000-000000000001` and `https://staging.utilora.com` origin | `utilora-api-production` with D1 `utilora-production` and `workers.dev` website origin                                                                                      |
| Admin              | `next dev --port 3001`                                                                    | `utilora-admin-staging` (name only)                                                                                       | Not deployed; no vars/secrets/session cookie token configured in repo                                                                                                       |
| Remote MCP         | Local stdio via `node apps/mcp-server/index.ts`; `wrangler dev` via `pnpm verify:workers` | Not provisioned; staging vars point to non-live `api-staging.utilora.com` / `staging.utilora.com`                         | Not deployed; production vars point to non-live `api.utilora.com` / `utilora.com`                                                                                           |
| D1                 | Local persistence (`.wrangler/state`, gitignored)                                         | Placeholder ID; workflow fails fast if it sees the placeholder                                                            | Real ID (`645e29a8-a28e-4087-9f59-5c286ce5d41b`); migrations 0001–0005 recorded applied, 0006 unverified                                                                    |
| Website/API origin | `http://localhost:3000` / `http://localhost:8787`                                         | Non-live `utilora.com` subdomains                                                                                         | `https://utilora-web-production.thufailahamed627.workers.dev` / `https://utilora-api-production.thufailahamed627.workers.dev`                                               |
| Cloudflare plan    | n/a                                                                                       | Unknown/not provisioned                                                                                                   | **Not recorded**; check Workers Free vs Paid before deploy because CPU limits (10 ms vs 30 s default), D1 limits and Time Travel retention (7 vs 30 days) differ materially |

### 1.4 Variables and secret names (names only, no values)

No secret values exist in the repository. `.gitignore` excludes `.env*` (except `.env.example`) and `.dev.vars*`.

| Surface                                                         | Names (publicly documented configuration)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | Secret names (Wrangler secrets / optional)                                                                                               | Notes                                                                                                                                                                                                                                                                                                                   |
| --------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| API Worker (`apps/api/index.ts`, `monetization.ts`, `admin.ts`) | Vars: `WEB_ORIGIN`, optional `MONETIZATION_ENVIRONMENT`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | `ADMIN_ACCESS_TOKEN`; optional `ADSENSE_PUBLISHER_ID`, `ADSENSE_OAUTH_CLIENT_ID`, `ADSENSE_OAUTH_CLIENT_SECRET`, `ADSENSE_REFRESH_TOKEN` | `ADMIN_ACCESS_TOKEN` is not configured in production per `docs/DEPLOYMENT_VERIFICATION.md`; without it all `/api/v1/admin/*` routes return 401. AdSense credentials are not configured. Never store values in D1 or source                                                                                              |
| Web build/runtime (`apps/web`)                                  | Runtime vars: `UTILORA_API_URL`, `NEXT_PUBLIC_API_URL`, `NEXT_PUBLIC_SITE_URL`; build-time optional: `NEXT_PUBLIC_MONETIZATION_RUNTIME_CONFIG`, `NEXT_PUBLIC_MONETIZATION_ENV`, `NEXT_PUBLIC_APP_ENV`, `NEXT_PUBLIC_ADS_ENABLED`, `NEXT_PUBLIC_ADSENSE_CLIENT`, `NEXT_PUBLIC_ADSENSE_SLOT_*`, `NEXT_PUBLIC_ADSENSE_AUTO_*`, `NEXT_PUBLIC_ADS_DEV_PLACEHOLDER` (development only), `NEXT_PUBLIC_CMP_PROVIDER`, `NEXT_PUBLIC_CMP_SCRIPT_URL`, `NEXT_PUBLIC_CMP_REQUIRE_CERTIFIED`, `NEXT_PUBLIC_CF_WEB_ANALYTICS_TOKEN`, `NEXT_PUBLIC_FIRST_PARTY_ANALYTICS`, `UTILORA_PRIVACY_REGION` (server override) | None in Wrangler; ad/analytics values are public by nature (`NEXT_PUBLIC_*`)                                                             | `NEXT_PUBLIC_*` values are inlined at build time and also affect CSP in `apps/web/next.config.ts`; changing them requires a rebuild. Production `wrangler.json` currently sets only the three origin vars. Runtime monetization config is **disabled** unless built with `NEXT_PUBLIC_MONETIZATION_RUNTIME_CONFIG=true` |
| Admin (`apps/admin/app/actions.ts`, pages)                      | Runtime: `UTILORA_API_URL`, `NEXT_PUBLIC_WEB_URL` (links to web); `NEXT_PUBLIC_API_URL` fallback in health page                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | `ADMIN_ACCESS_TOKEN` (compared to login token and forwarded as Bearer to API admin)                                                      | `apps/admin/wrangler.json` currently defines none of these. `.env.example` documents local values                                                                                                                                                                                                                       |
| Remote MCP (`apps/mcp-server/remote.ts`)                        | Vars: `API_URL`, `ALLOWED_ORIGIN`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | None of its own; forwards the caller's `Bearer ut_...` API key to the API                                                                | Origin check applies when an `Origin` header is present; request bodies capped at 4,000,000 bytes                                                                                                                                                                                                                       |
| CLI/SDK (`packages/cli`, `packages/sdk-typescript`)             | `UTILORA_API_URL`, `UTILORA_API_KEY`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | Same API key                                                                                                                             | Not published; workspace source only                                                                                                                                                                                                                                                                                    |
| CI / deployment                                                 | `BASE_URL`, `API_URL`, `UTILORA_CHROME_PATH` for verification scripts                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | GitHub Actions environment secrets `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID` (`.github/workflows/staging.yml`)                     | No production deployment workflow exists. Never commit tokens or operator tokens                                                                                                                                                                                                                                        |

Local operator credentials pattern from `.env.example`: put local-only `ADMIN_ACCESS_TOKEN` in `apps/api/.dev.vars` (ignored) and generate a strong random value. For remote environments use `wrangler secret put` (see §4).

### 1.5 Health checks and real endpoint behavior

| Check                      | Endpoint / page                                                  | Actual behavior verified in source                                                                                                                                                                                                                              |
| -------------------------- | ---------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| API liveness               | `GET /health`                                                    | `apps/api/index.ts` returns `200 {"status":"ok"}` unconditionally. Does **not** touch D1/R2. No `/api/v1/health` route exists                                                                                                                                   |
| API status                 | `GET /api/v1/status`                                             | Returns `200 {"version":"1","status":"available"}` unconditionally                                                                                                                                                                                              |
| API discovery              | `GET /api/v1/tools`, `/api/v1/tools/:id`, `/api/v1/openapi.json` | Derived from registry tools whose `platforms` include `api`. Current local count: **832** API tools (OpenAPI 832 paths). Last recorded production count was 56 (Phase 3), so verification scripts asserting 56/58 no longer match current code                  |
| API auth/status            | `GET /api/v1/auth/status`                                        | Bearer API key lookup in D1; checks `tools:execute` scope                                                                                                                                                                                                       |
| Public monetization config | `GET /api/v1/monetization/config`                                | Reads D1 monetization tables and derives region from `CF-IPCountry`/`X-Utilora-Country`; used by web runtime config and `ads.txt`                                                                                                                               |
| API config/flags           | `GET /api/v1/config`, `/api/v1/feature-flags`                    | Reads D1; config returns honest `adsEnabled:false` when unset                                                                                                                                                                                                   |
| Website status page        | `GET /status`                                                    | Next dynamic page; probes API `/health` and `/api/v1/status` server-side using the `API_SERVICE` binding when running in Cloudflare (falls back to fetch), 2.5 s timeout each. Explicitly says D1, remote MCP, error tracking and uptime history are not probed |
| Website runtime config     | `GET /api/monetization/config`                                   | `force-dynamic`, `private, no-store`; always fetched client-side by `MonetizationProvider` on mount. Returns env config when runtime flag is off; when on, calls API `/api/v1/monetization/config` with `fetch(..., {cache:"no-store"})`                        |
| Website ads.txt            | `GET /ads.txt`                                                   | `force-dynamic`; returns 404 unless a valid enabled publisher is configured. Current production: 404                                                                                                                                                            |
| Website PWA/SEO            | `/sw.js`, `/robots.txt`, `/sitemap.xml`, `/manifest.webmanifest` | Verified in `docs/DEPLOYMENT_VERIFICATION.md` (sitemap last recorded 314 URLs; current web build has 3,033 static pages)                                                                                                                                        |
| Admin health page          | `GET /health` (HTML, `/health` route in `apps/admin/app/health`) | Server component probes `UTILORA_API_URL ?? NEXT_PUBLIC_API_URL ?? http://localhost:8787` `/health` and `/api/v1/status` with 2.5 s timeout; rendered inside `AdminShell`, so sign-in token is needed to see output. Does not probe D1, MCP, uptime or alerts   |
| Rate limiting              | `PUBLIC_RATE_LIMIT` 120/60 s; `FEEDBACK_RATE_LIMIT` 5/60 s       | `apps/api/index.ts` applies these to `/api/*` keyed by SHA-256 of `CF-Connecting-IP` (or `"local"`), returns 429 `{code:"RATE_LIMITED"}`. Approximate and per Cloudflare location, not a strict global quota. Not dashboard-visible per Cloudflare docs         |
| Body limits                | All API routes                                                   | 4,000,000 bytes default; `/api/v1/files*` 16,500,000 bytes. `MAX_TEMP_FILE_BYTES` is 16 MiB (16,777,216), so the request body guard triggers first at 16.5 MB                                                                                                   |

**Not available:** dedicated web `/health` JSON route, `/api/v1/health` on API, D1 readiness/version probe in `/health`, R2 probe, MCP health endpoint, alert/incident integrations.

### 1.6 Cron, retention and cleanup behavior

- `apps/api/wrangler.toml` configures `crons = ["*/15 * * * *"]` for default, staging and production API Workers (2,880 scheduled invocations/month).
- `apps/api/index.ts` `scheduled()` (runs via `ctx.waitUntil`):
  1. Marks `reservations` rows still `reserved` and older than 15 minutes as `failed` (the trigger refunds one credit).
  2. If `FILES` is bound: deletes up to **100** expired `temporary_files` R2 objects and up to **100** expired `processing_jobs` result R2 objects (`SELECT ... WHERE expires_at<=? LIMIT 100`).
  3. Deletes **all** expired rows from `temporary_files` and `processing_jobs` unconditionally.
- **Operational gap if R2 is later enabled:** step 2 caps R2 deletions at 100 per object type per 15 minutes, while step 3 removes all expired D1 rows in that run. More than 100 expired objects in a 15-minute window would orphan R2 objects with no D1 reference. Add R2 lifecycle rules or a batched deletion job before relying on remote storage at scale.
- TTLs: temporary files 30 minutes; job results 60 minutes (`apps/api/index.ts` constants); browser workbench memory store 30 minutes (`docs/TEMPORARY_STORAGE.md`); Node temp store cleanup via TTL/`dispose()`.
- No R2/KV/Queues/Durable Objects/Workflows cleanup exists because those resources are not bound.

### 1.7 Monitoring, error handling and performance evidence

- **Worker observability:** `apps/web/wrangler.json` and `apps/admin/wrangler.json` set `observability.enabled: true`. `apps/api/wrangler.toml` and `apps/mcp-server/wrangler.toml` have **no observability block**.
- **No error tracker / alerting / log drain:** no Sentry/OTel/Datadog configuration; admin `/health` states "Not configured. There is no alerting integration or error feed in this dashboard." `verify-live.mjs` is a manual functional verifier, not a scheduled uptime monitor. `docs/ADMIN_DASHBOARD.md` says no uptime/error monitoring.
- **API error handler:** `app.onError` returns generic 500 `INTERNAL_ERROR` without logging payloads. No PII/payload logging was found in request paths; keep it that way.
- **Load testing:** no k6/autocannon/artillery/wrk scripts or load-test evidence exist in the repository. `verify-live.mjs` sweeps routes in batches of 5 concurrent requests; the Phase 3 record reported 225 routes with max ~1,166 ms (an earlier record cited 182 routes, max ~2.36 s). These are functional smoke timings, **not** throughput, soak or concurrency benchmarks.
- **Measured local performance (not production):** Node benchmark medians in `docs/PROCESSING_BENCHMARKS.md` and `docs/PDF_BENCHMARKS.md` (PDF inspect 0.49 ms local, image PNG encode 34 ms, OCR ~212 ms, local U²-Netp ~975 ms, MI-GAN ~885 ms, Swin2SR ~3,403 ms on Apple M5). Browser bundle/interaction data in `docs/benchmarks/browser-benchmarks.json` (Chrome 159, 2026-12-22): tool pages 971,027 B raw / 282,238 B gzip initial JS; `/` 812,441 B / 231,370 B gzip. Monetization benchmark `docs/benchmarks/monetization-performance.json` (local preview Chrome, 2026-12-23): baseline LCP 48–208 ms across 5 routes, CLS 0–0.1269 (`/tools` pre-existing 0.1269), no live ad payload. See [INFRASTRUCTURE_COST_REPORT.md](INFRASTRUCTURE_COST_REPORT.md) for the measured/assumed separation.

### 1.8 Phase 13 advertising/monetization infrastructure status

- Defaults remain inert: no AdSense publisher ID, unit IDs, OAuth reporting credentials or certified CMP configured (`docs/PHASE_13_REPORT.md`, `docs/ADSENSE_APPROVAL_CHECKLIST.md`). `/ads.txt` is 404 by default.
- `apps/api/migrations/0006_monetization.sql` creates `monetization_settings`, `ad_providers`, `ad_units`, `ad_placements`, `ad_page_rules`, `ad_category_rules`, `ad_device_rules`, `ad_experiments`, `monetization_config_history`, `analytics_daily`, `analytics_visitors`, `monetization_revenue_cache`. It must be applied to production before deploying current API code or calling monetization endpoints.
- Production web build env does not set `NEXT_PUBLIC_MONETIZATION_RUNTIME_CONFIG=true`; runtime D1-managed configuration and D1 analytics first-party collection therefore remain off in the recorded production build.
- **Worker-to-Worker fetch caveat:** web `/status` uses the `API_SERVICE` service binding because a plain fetch to another `workers.dev` Worker on the same account returns Cloudflare error 1042 (`docs/DEPLOYMENT_VERIFICATION.md`). However:
  - `apps/web/lib/monetization/server.ts` (`fetchRuntimeConfig`) still uses a plain `fetch(`${UTILORA_API_URL}/api/v1/monetization/config`)` with no service binding. Enabling runtime config on workers.dev would catch the 1042 failure and silently fall back to env config.
  - `apps/admin` and `apps/mcp-server` also use plain `fetch()` to the API origin and have no service binding.
  - Resolve with a custom domain for API (Workers accepts Worker-to-Worker calls to a Custom Domain) or add service-binding-based fetch, before enabling those features.
- Legal pages remain drafts; live ads/payments/package publication require explicit approval after `docs/ADSENSE_APPROVAL_CHECKLIST.md` is completed manually. No production credentials may be committed.

---

## 2. Prerequisites and authorization gate

Do not start a production deployment until each applicable item is confirmed by the operator.

1. **Explicit written authorization** for the target environment and scope (API, web, admin/MCP if newly deploying, R2 provisioning if requested, custom domain if available). No deploy, secret write, R2/KV/Queue/DO/Workflow provisioning or package publication happened in Phase 14 documentation work.
2. **Cloudflare credentials** for the target account: either `wrangler login` (local) or a scoped `CLOUDFLARE_API_TOKEN` with Workers Scripts edit, D1 edit, Workers KV/R2/etc. only as needed, plus `CLOUDFLARE_ACCOUNT_ID`. Never paste tokens into docs, chat or source files.
3. **Confirm the account plan** (Workers Free vs Paid) and verify current limits/pricing in the dashboard. Free's 10 ms CPU per invocation is likely insufficient for remote PDF/image/OCR/analytics work; production also benefits from Paid D1 limits and 30-day Time Travel retention.
4. **Toolchain (verified locally):** Node `v24.16.0`, pnpm `10.30.0` via `corepack pnpm` (the PATH `pnpm` shim may be unusable; use `corepack pnpm` or `./node_modules/.bin/*`), Wrangler `4.176.0` (within `packages` catalog `^4.176.0`), `@opennextjs/cloudflare` `1.21.2`, Next.js `16.5.3`. The environment has **no git repository**; create an out-of-repo source snapshot/archive before deploying so a code rebuild rollback path exists (Cloudflare version rollback otherwise depends on 30-day/100-version retention).
5. **Production preflight green:** `corepack pnpm typecheck`, `lint`, `format:check`, `check:boundaries`, `test`, registry validation/example tests, web/admin builds, API build, `verify:workers`, and the Playwright suites relevant to changed UI. `verify:workers` was run locally on 2026-12-24 and passed (local Miniflare API/MCP; not production).
6. **Backups:** capture a D1 Time Travel bookmark and SQL export before schema changes ([ROLLBACK_AND_RECOVERY.md](ROLLBACK_AND_RECOVERY.md)). Store exports outside the repository in encrypted/access-controlled storage.
7. **Secrets prepared out-of-band:** generate a strong random `ADMIN_ACCESS_TOKEN` if operator administration is needed; optional AdSense/CMP/analytics secrets only after approval. Never write secrets into `wrangler.json`/`wrangler.toml`.
8. **Custom domain prerequisite (optional):** a Cloudflare zone for the domain must exist in the account and be active before attaching Worker custom domains. Per `docs/DEPLOYMENT_VERIFICATION.md` no `utilora.com` zone exists today; the site runs on `workers.dev`.
9. **Operational prerequisites still missing:** staging resources, alerting/monitoring integration, load/soak testing, legal review, backup automation. Document these as known blockers (§6), not as completed.

---

## 3. Environment strategy

- **Isolation rule:** never share a D1 database, R2 bucket, namespace IDs, Worker names or secrets across environments (`infrastructure/README.md`). Staging currently has placeholders only and has never been provisioned.
- **Local dev:**
  ```sh
  corepack pnpm install --frozen-lockfile
  corepack pnpm --filter @utilora/api migrate          # local D1, migrations 0001–0006
  corepack pnpm --filter @utilora/api dev              # API :8787
  corepack pnpm --filter @utilora/web dev              # web :3000
  corepack pnpm --filter @utilora/admin dev            # admin :3001
  ```
  Local `.dev.vars` (ignored) supplies `ADMIN_ACCESS_TOKEN` to the API; `.env.example` lists the origin/key variables.
- **Staging:** `.github/workflows/staging.yml` is a manual `workflow_dispatch` gate (`deploy` input default false, `environment: staging`) using `CLOUDFLARE_API_TOKEN`/`CLOUDFLARE_ACCOUNT_ID`. It checks that the placeholder D1 ID is not present, applies migrations to `utilora-staging`, deploys API, remote MCP, web and admin. **Gaps:** it does not set build/runtime env vars for web (so `NEXT_PUBLIC_*`/`UTILORA_API_URL` would be missing or default to localhost), has no admin vars/secrets/service binding, MCP staging hostnames are non-live, and no staging D1/R2/resources or zone have been provisioned. Treat it as a template, not a working pipeline until these are configured and tested.
- **Production:** no GitHub Actions deployment workflow exists. Deployments are manual, authorized operator commands against explicit `--env production` configurations. Build-time web env must be supplied on the build command line; runtime vars live in `wrangler.json`/`wrangler.toml`. Keep `workers.dev` URLs stable as a fallback until a custom domain is approved and verified.

---

## 4. Build and deploy sequence (production)

Commands run from the repository root unless noted. Use `corepack pnpm` if the PATH `pnpm` shim fails. All remote commands require Cloudflare authentication and explicit approval. **None of the deploy/migration/secret commands below were executed while writing this document.**

### 4.1 Preflight (read-only/local)

```sh
corepack pnpm typecheck
corepack pnpm lint
corepack pnpm format:check
corepack pnpm check:boundaries
corepack pnpm test
corepack pnpm --filter @utilora/web build
corepack pnpm --filter @utilora/admin build
corepack pnpm --filter @utilora/api build          # wrangler deploy --dry-run, writes apps/api/dist
corepack pnpm verify:workers                       # local Miniflare API + remote MCP simulation
```

Record the output sizes and current registry counts. Keep a source snapshot outside the repo (no git history exists here). Also confirm the `verify-live.mjs` expectations match current counts before using it as a gate (see §5.2).

### 4.2 D1 backup and migrations (production)

Run from `apps/api` (or prefix with `corepack pnpm --filter @utilora/api exec`). Production database name: `utilora-production`; env: `production`.

```sh
# Inspect applied/unapplied migrations (remote)
corepack pnpm --filter @utilora/api exec wrangler d1 migrations list utilora-production --env production --remote

# Record a Time Travel bookmark for rollback (remote; 30 days on Paid, 7 days Free)
corepack pnpm --filter @utilora/api exec wrangler d1 time-travel info utilora-production --env production

# Optional SQL export before migration (contains full DB contents; store securely)
node scripts/backup-d1.mjs --env production --out /secure/path/utilora-d1-backups

# Apply pending migrations, including 0006_monetization.sql if not yet applied
corepack pnpm --filter @utilora/api exec wrangler d1 migrations apply utilora-production --env production --remote

# Verify migration table and new tables
corepack pnpm --filter @utilora/api exec wrangler d1 execute utilora-production --env production --remote \
  --command "SELECT name FROM d1_migrations ORDER BY name"
corepack pnpm --filter @utilora/api exec wrangler d1 execute utilora-production --env production --remote \
  --command "SELECT name FROM sqlite_schema WHERE type='table' ORDER BY name"
```

- `0006_monetization.sql` is additive (`CREATE TABLE`/indexes only) and is safe to apply while the older API version is still serving.
- Wrangler `migrations apply` help states it captures a backup after applying; still record the explicit Time Travel bookmark first for recovery.
- `node scripts/backup-d1.mjs` is a new helper that resolves the database name from `apps/api/wrangler.toml`, refuses placeholder IDs, calls the local Wrangler binary with `d1 export <db> --output <file> --env <env> --remote --skip-confirmation`, chmods the output `0600`, and prints no credentials. Tested with `node --check` and `--dry-run` (no credentials needed); it has not been exercised against production here.

### 4.3 API Worker deployment

Confirm prod vars in `apps/api/wrangler.toml` (`WEB_ORIGIN` = website origin), then:

```sh
# From repository root
corepack pnpm --filter @utilora/api exec wrangler secret list --env production   # verify names, not values
# Only if operator administration is being enabled (prompts for value; never put in shell history/scripts):
# corepack pnpm --filter @utilora/api exec wrangler secret put ADMIN_ACCESS_TOKEN --env production

corepack pnpm --filter @utilora/api build       # dry-run sanity check; writes apps/api/dist
corepack pnpm --filter @utilora/api exec wrangler deploy --env production
```

- Optional AdSense Reporting secrets (`ADSENSE_PUBLISHER_ID`, `ADSENSE_OAUTH_CLIENT_ID`, `ADSENSE_OAUTH_CLIENT_SECRET`, `ADSENSE_REFRESH_TOKEN`) should be added only after approval and only via `wrangler secret put --env production`.
- R2 (`FILES`) is **not** configured. Adding it requires a new bucket, binding in `wrangler.toml`, and approval; until then upload/job endpoints return 503 `STORAGE_NOT_CONFIGURED` honestly.
- Cron trigger and rate-limit bindings deploy with the Worker. Confirm output shows D1 `utilora-production`, both rate-limit bindings, `WEB_ORIGIN`, and the cron trigger in the dashboard.
- Do not deploy a dry-run bundle as a shortcut; run the full command and record the version ID from Wrangler output.

### 4.4 Website Worker deployment

The web Worker build uses env vars at **build time**; changing origins/ads/monetization config requires rebuilding. Use the production values currently recorded in `apps/web/wrangler.json` (or new custom-domain values if cutover is approved):

```sh
cd apps/web
NEXT_PUBLIC_SITE_URL=https://utilora-web-production.thufailahamed627.workers.dev \
NEXT_PUBLIC_API_URL=https://utilora-api-production.thufailahamed627.workers.dev \
UTILORA_API_URL=https://utilora-api-production.thufailahamed627.workers.dev \
  corepack pnpm build:worker
corepack pnpm exec opennextjs-cloudflare deploy --env production
```

- `apps/web/wrangler.json` production also supplies those three vars at runtime for server components and registers the `API_SERVICE` → `utilora-api-production` service binding. Keep the service binding or `/status` will regress to Cloudflare error 1042 on `workers.dev`.
- Wrangler runs `workers/shrink.mjs` before the upload to lower memory use. If an OpenNext update changes its output, the step fails and nothing is uploaded: adapt the step, do not remove it. See "Lower memory use of the website Worker" in `docs/DESIGN_TEST_REPORT.md`.
- Prebuilt pages are answered from the private R2 bucket `utilora-page-cache` (`workers/page-cache.ts`). Always deploy with `opennextjs-cloudflare deploy`, which uploads them first: about 12,500 files and 2.7 GB per deploy. At list prices each stored build costs about $0.04 a month, and one upload uses 12,500 of the 1 million free R2 writes a month. After a plain `wrangler deploy` of a new build the site still works, but renders every page on request and can run out of memory.
- `opennextjs-cloudflare deploy` calls `pnpm`. If that command is broken, it stops with "wrangler login failed" although the login is fine.
- Staging runs without `/deals` and `/tech` since 2026-12-25, because both launches are on hold. `.github/workflows/staging.yml` and a deploy from the plain project would publish them.
- Staging and production share this bucket as an exception to the isolation rule in §3. Each has its own folder (`NEXT_INC_CACHE_R2_PREFIX`), it holds only public pages, and the site never writes to it.
- Old builds stay in the bucket. When a new build is live and no rollback is planned, let the previous one expire: `wrangler r2 bucket lifecycle add utilora-page-cache <rule name> <staging or production>/<old build id>/ --expire-days 7`. Never expire the folder of the live build. Its id is the folder name in `.open-next/cache`.
- `NEXT_PUBLIC_MONETIZATION_RUNTIME_CONFIG=true` must be set at build time (and CSP updated via `apps/web/next.config.ts` logic) before deploying runtime config; also resolve the plain-fetch caveat in §1.8 first.
- Expect large asset uploads (`public` is ~113 MiB across 323 files; check output stays under 25 MiB/file and 20,000/100,000 file limits). Static asset requests are free; dynamic invocations will include `/api/monetization/config`, `/api/monetization/config`-triggered API fetch when runtime config is on, `/ads.txt`, `/status`, and any non-prerendered routes.

### 4.5 Admin Worker deployment (NOT currently deployed)

`apps/admin/wrangler.json` is incomplete for production by itself. Before first deploy:

1. Configure runtime server vars/secrets for the admin Worker: `UTILORA_API_URL` = API origin, `NEXT_PUBLIC_WEB_URL` = web origin (build-time/runtime used for links), `ADMIN_ACCESS_TOKEN` via `wrangler secret put` (must match API's token for operator actions).
2. Solve server-side API access: on `workers.dev`, admin's server-side `fetch()` to another same-account Worker returns 1042. Add an `API_SERVICE` service binding to `utilora-api-production` and route admin API calls through it, or deploy the API behind a custom domain. Neither is implemented in `apps/admin/app/actions.ts` today.
3. Protect access beyond the single shared token if possible (Cloudflare Access/Zero Trust policy, IP allowlist). The admin app uses an httpOnly `utilora_admin` cookie containing the raw shared token, sameSite=strict, secure in production, 1-hour maxAge; there is no RBAC/MFA/session store (`apps/admin/app/actions.ts`, `apps/admin/app/components/admin-shell.tsx`).
4. Build and deploy once config exists:

```sh
cd apps/admin
UTILORA_API_URL=https://utilora-api-production.thufailahamed627.workers.dev \
NEXT_PUBLIC_WEB_URL=https://utilora-web-production.thufailahamed627.workers.dev \
  corepack pnpm build:worker
corepack pnpm exec opennextjs-cloudflare deploy --env production
```

5. Verify `/health` after login; re-check CSP is not applicable (admin has no custom CSP header block in `apps/admin/next.config.ts`; add one only if approved and verified).

### 4.6 Remote MCP Worker deployment (NOT currently deployed)

Do not deploy as-is: production vars point to non-live `api.utilora.com` / `utilora.com`, and the Worker's global `fetch` to the API on `workers.dev` would hit error 1042. Before deploying:

- Set `API_URL` to the reachable API origin (custom domain preferred, since Worker-to-Worker calls require a Custom Domain or service binding) and `ALLOWED_ORIGIN` to the real website origin; add a service binding and use it if staying on `workers.dev`.
- Re-verify option names `API_URL`, `ALLOWED_ORIGIN` and tool count in `apps/mcp-server/remote.ts`/tests (remote MCP exposes `registry` tools with `remote-mcp` platform, currently 832 + 7 discovery tools = 839 in `tools/list`; `apps/mcp-server/remote.test.ts` asserts 839).
- Deploy (pattern from `.github/workflows/staging.yml`, with corrected config/vars):

```sh
corepack pnpm --filter @utilora/api exec wrangler deploy --config ../mcp-server/wrangler.toml --env production
```

- It requires caller `Bearer ut_...` keys and forwards to API; `/mcp` only; bodies capped at 4 MB. Never expose payloads in logs.

### 4.7 Local MCP, CLI, SDK and packages

Not deployment services and **not published**. Run locally from workspace source:

```sh
node packages/cli/index.ts tools list
node packages/cli/index.ts tools execute percentage_calculator --input input.json
node apps/mcp-server/index.ts
```

`packages/sdk-typescript`, `sdks/python`, `packages/cli` and npm/PyPI publication require separate explicit authorization (none granted).

### 4.8 Custom domain, DNS, TLS and Cloudflare configuration guidance

No `utilora.com` zone or custom domain exists today (`docs/DEPLOYMENT_VERIFICATION.md`); these steps require approval and domain access.

1. Add the domain as a zone in the Cloudflare account and complete nameserver delegation; wait for zone status **Active**. Do not invent DNS records: Cloudflare-assigned nameservers and Worker Custom Domain DNS records are created in the dashboard/Wrangler.
2. Enable Workers custom domains (preferred over raw routes): e.g., `utilora.com`/`www` for web, `api.utilora.com` for API, optionally `admin.utilora.com` and `mcp.utilora.com`. With a Custom Domain, Worker-to-Worker fetch works and TLS certificates are issued automatically by Cloudflare; allow certificate time to provision before verification.
3. TLS/hardening (after verifying the domain serves correctly): enforce **Always Use HTTPS**, set minimum TLS 1.2+ (verify client compatibility), consider HSTS at the zone level only after confirming HTTPS-only and no mixed-content dependencies; keep app CSP/security headers in `apps/web/next.config.ts` and `apps/api/index.ts` (`secureHeaders()`, CORS to `WEB_ORIGIN`).
4. Update origins consistently (all must match the chosen URLs; requires rebuild/redeploy):
   - `apps/web/wrangler.json` prod vars `NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_API_URL`, `UTILORA_API_URL` (and build-time env in §4.4); web build output canonical/sitemap/robots/PWA/CSP `connect-src` depend on these.
   - `apps/api/wrangler.toml` `[env.production.vars] WEB_ORIGIN`.
   - `apps/mcp-server/wrangler.toml` `[env.production.vars] API_URL`, `ALLOWED_ORIGIN`.
   - Admin `UTILORA_API_URL` and `NEXT_PUBLIC_WEB_URL` (runtime vars when deployed).
   - Service binding `API_SERVICE` still points to Worker name `utilora-api-production`; no origin change needed.
5. Keep `workers.dev` endpoints alive (web has `workers_dev: true`; verify API's `workers.dev` remains reachable) until the custom domain passes `verify-live.mjs`; then decide whether to redirect/disable `workers.dev` (would break existing links; only after a verified domain and approved rollout).
6. Optional but recommended before public launch: Cloudflare WAF managed rules/rate limiting at the edge, Bot Management only if authorized, logpush/alerting, and a Network Error Logging/Web Analytics plan. Advertising/CMP origins must not be added to CSP unless configured and approved (`apps/web/next.config.ts`).

---

## 5. Post-deploy verification

### 5.1 Manual checks (production, no writes)

```sh
BASE=https://utilora-web-production.thufailahamed627.workers.dev
API=https://utilora-api-production.thufailahamed627.workers.dev

curl -sS -i "$API/health"                       # expect 200 {"status":"ok"}
curl -sS -i "$API/api/v1/status"                # expect 200 available/version 1
curl -sS "$API/api/v1/tools" | node -e "let s='';process.stdin.on('data',d=>s+=d).on('end',()=>console.log(JSON.parse(s).length))"
curl -sS "$API/api/v1/openapi.json" | node -e "let s='';process.stdin.on('data',d=>s+=d).on('end',()=>console.log(Object.keys(JSON.parse(s).paths).length))"
curl -sS -i -X POST "$API/api/v1/tools/percentage_calculator/execute" -H 'Content-Type: application/json' -d '{"mode":"of","a":20,"b":150}'   # expect 401
curl -sS -i -X OPTIONS "$API/api/v1/tools" -H "Origin: $BASE" -H 'Access-Control-Request-Method: GET'   # expect 204 allow-origin $BASE
curl -sS -I "$BASE/"                           # 200, CSP contains API origin and no 'unsafe-eval' (default build)
curl -sS "$BASE/sitemap.xml" | grep -c "workers.dev"   # expect deployed origin, no localhost
curl -sS -o /dev/null -w "%{http_code}\n" "$BASE/ads.txt"    # 404 unless approved publisher configured
curl -sS "$BASE/status" | grep -i "operational\|unreachable" | head
```

- Confirm two numbers match: `/api/v1/tools` count equals `/api/v1/openapi.json` path count (currently 832 in local tests; local-only tools such as `pdf_compress`, `pdf_ocr`, `image_ocr`, `developer_api` are excluded). Confirm local-only tools (e.g. `pdf_ocr`, `image_ocr`, `developer_api`) are absent from API discovery.
- Check D1 migration list includes 0006; check `wrangler deployments status --env production` for API/web; record version IDs. Check `wrangler secret list --env production` only for the API Worker and ensure expected names are present/absent (no values).
- Check browser smoke via Playwright on representative pages (homepage, `/image/resize`, `/pdf/extract-pages`, `/text/word-counter`, `/status`, `/settings`) with console errors captured; do not claim Firefox/WebKit/physical device coverage unless actually run.

### 5.2 Repository verification scripts (current caveats)

```sh
# Local Miniflare check (no production credentials; starts wrangler dev on 127.0.0.1:5488/5489, temp D1)
corepack pnpm verify:workers
# If corepack shim required by the script's pnpm spawn: put a pnpm wrapper that execs `corepack pnpm` first in PATH.
# Verified 2026-12-24: passed; local API execution/idempotency + remote MCP 839-tool list + calls.

# Live functional verification (requires Chrome installed; uses real browser)
BASE_URL=$BASE API_URL=$API \
UTILORA_CHROME_PATH="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" \
node scripts/verify-live.mjs
```

**Stale assertions warning:** `scripts/verify-live.mjs` currently asserts that `/api/v1/tools` returns exactly **58 tools** (34 PDF, 7 image) and OpenAPI has **58 paths** (lines 304–357). Current repository code/tests expose **832 API-platform tools**, so this script will fail those checks against current code until updated. It also reads required routes from `e2e/phase1.spec.ts` and asserts sitemap contains ≥47 PDF and ≥80 image tool routes (those still hold at 920 total tools). Do not modify it in this task; update expectations in a coordinated change and re-baseline before using as a launch gate. Historical records in `docs/DEPLOYMENT_VERIFICATION.md` (26 tools, 56 tools, 72/72 checks) refer to older deployments.

---

## 6. Known blockers and unverified items before public launch

| Area                        | Status / gap                                                                                                                                                                                                                                | Evidence                                                                                                                                         |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| Production drift            | Last recorded deploy is 2026-12-21; Phases 4–13 code and migration `0006` are not recorded as deployed. Current API dry-run is 19,770.42 KiB raw / 3,716.22 KiB gzip vs recorded 7,266.03 / 1,524.02. Re-deploy and re-verify before launch | `docs/DEPLOYMENT.md`, `docs/DEPLOYMENT_VERIFICATION.md`, `apps/api/migrations/0006_monetization.sql`, local dry-run 2026-12-24                   |
| Custom domain / TLS policy  | No `utilora.com` zone in account; only `workers.dev` origins; no WAF/HSTS/Always-HTTPS configuration                                                                                                                                        | `docs/DEPLOYMENT_VERIFICATION.md`; `apps/web/wrangler.json`                                                                                      |
| Staging environment         | Not provisioned; placeholder D1 ID; staging domains non-live; staging workflow lacks web/admin env & service binding; MCP staging vars invalid                                                                                              | `apps/api/wrangler.toml`, `apps/web/wrangler.json`, `apps/admin/wrangler.json`, `apps/mcp-server/wrangler.toml`, `.github/workflows/staging.yml` |
| R2-dependent API features   | No R2 bucket/binding; `/api/v1/files*`, `/api/v1/jobs*` return 503 `STORAGE_NOT_CONFIGURED`; no Queue/DO/Workflow/isolated compute                                                                                                          | `docs/REMOTE_PROCESSING.md`, `apps/api/wrangler.toml`                                                                                            |
| Admin Worker                | Not deployed; missing vars/secrets/API access; single shared operator token in cookie; no RBAC/MFA/Cloudflare Access config                                                                                                                 | `apps/admin/wrangler.json`, `apps/admin/app/actions.ts`, `apps/admin/app/health/page.tsx`                                                        |
| Remote MCP Worker           | Not deployed; production URLs non-live; no service binding for same-account `workers.dev` fetch (error 1042)                                                                                                                                | `apps/mcp-server/wrangler.toml`, `docs/DEPLOYMENT_VERIFICATION.md`                                                                               |
| Monetization runtime config | `NEXT_PUBLIC_MONETIZATION_RUNTIME_CONFIG` not set; web server fetch in `apps/web/lib/monetization/server.ts` uses plain fetch to API origin and would fail with 1042 on `workers.dev`; AdSense/CMP secrets and legal approvals absent       | `apps/web/wrangler.json`, `apps/web/lib/monetization/server.ts`, `docs/MONETIZATION_ARCHITECTURE.md`                                             |
| Secrets                     | `ADMIN_ACCESS_TOKEN` and AdSense secrets not configured in production; verify names with `wrangler secret list`, never log values                                                                                                           | `docs/DEPLOYMENT_VERIFICATION.md`, `apps/api/admin.ts`                                                                                           |
| Monitoring / alerting       | No error tracking, alerting, uptime monitoring or log drain; API/MCP Workers lack observability block; no production plan/billing access                                                                                                    | `apps/api/wrangler.toml`, `apps/mcp-server/wrangler.toml`, `apps/admin/app/health/page.tsx`                                                      |
| Backups                     | No scheduled D1 export automation; recovery depends on D1 Time Travel (7/30-day retention depending on plan) and manual export; no git history for source rebuild rollback                                                                  | [ROLLBACK_AND_RECOVERY.md](ROLLBACK_AND_RECOVERY.md)                                                                                             |
| R2 cleanup gap              | Cron caps R2 deletes at 100 objects/type per 15 min while deleting all expired D1 rows; would orphan objects if R2 is enabled at scale                                                                                                      | `apps/api/index.ts` `scheduled`                                                                                                                  |
| Verification script drift   | `scripts/verify-live.mjs` expects 58 API tools/OpenAPI paths; current code has 832. Update before using as gate                                                                                                                             | `scripts/verify-live.mjs`, `apps/api/api.test.ts`                                                                                                |
| Load / capacity             | No load, soak, concurrency or memory-profile evidence; no production Web Vitals field data; only local benchmarks and functional route sweeps                                                                                               | repository search; `docs/PERFORMANCE.md`, `docs/benchmarks/*`                                                                                    |
| Bundle growth               | API dry-run grew to ~19.8 MB raw / ~3.7 MB gzip; current official limit is 64 MiB uncompressed (no compressed limit per docs, verify), but startup time/bundle debt should be monitored                                                     | `apps/web/public` sizes; local dry-run; official limits page retrieved 2026-12-24                                                                |
| Account plan                | Whether account is Workers Free or Paid is not recorded; Free plan limits (10 ms CPU/invocation, D1 daily rows, 7-day Time Travel) likely block remote processing                                                                           | official docs retrieved 2026-12-24                                                                                                               |
| Legal / business            | Privacy/terms/cookies drafts; AdSense approval, CMP certification, payments/subscriptions inactive                                                                                                                                          | `docs/ADSENSE_APPROVAL_CHECKLIST.md`, `docs/PHASE_13_REPORT.md`                                                                                  |
| Browser/device coverage     | Live checks recorded only Chrome desktop; Firefox/WebKit subset tested locally; Edge, physical devices, manual screen-reader audit unverified                                                                                               | `docs/DEPLOYMENT_VERIFICATION.md`, `docs/IMAGE_BROWSER_COMPATIBILITY.md`                                                                         |

### Milestone G checklist status (evidence-based)

- [x] Verify Phase 13 ad defaults stay inert and consent-gated without credentials — verified by code/default config inspection (`ads.txt` 404 logic, default config disabled in `packages/product-infrastructure/monetization/config.ts`, `apps/web/wrangler.json` has no ad env) and Phase 13 report/tests; live ad behavior not tested (intentionally inactive).
- [x] Verify Workers/D1/R2/KV/Queues/DO bindings, migrations, health checks and deployment/rollback docs — inventory in §1 and [ROLLBACK_AND_RECOVERY.md](ROLLBACK_AND_RECOVERY.md); R2/KV/Queues/DO are verified **absent** (not silently claimed).
- [x] Cost estimate with explicit assumptions from measured usage — [INFRASTRUCTURE_COST_REPORT.md](INFRASTRUCTURE_COST_REPORT.md).
- [x] `docs/PRODUCTION_DEPLOYMENT.md`, `docs/ROLLBACK_AND_RECOVERY.md`, `docs/INFRASTRUCTURE_COST_REPORT.md` written.
- [ ] Authorized production redeploy of current code, staging provisioning, backup automation, monitoring/alerting, custom domain cutover — **blocked pending explicit authorization and manual operator actions**, not performed in Phase 14.
