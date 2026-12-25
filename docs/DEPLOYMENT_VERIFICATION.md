# Deployment Verification — 2026-12-21

The public website and its companion API were deployed to Cloudflare Workers under the authorized account `Thufail Ahamed` (`618aed7ed60baab1e25de209c6bdc88d`) on `workers.dev` (the account has no `utilora.com` zone). No paid infrastructure, R2 bucket, ads, payments, admin Worker or remote MCP Worker was provisioned.

## Deployed resources

| Resource                                  | Environment | URL / resource                                                  | Notes                                                                                                                                                                                                                                                                 |
| ----------------------------------------- | ----------- | --------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Website Worker (`utilora-web-production`) | production  | **https://utilora-web-production.thufailahamed627.workers.dev** | OpenNext Cloudflare build (`opennextjs-cloudflare build/deploy --env production`); assets + server function; build-time and runtime env configured for live site/API URLs; CSP strict without `unsafe-eval`; service binding `API_SERVICE` → `utilora-api-production` |
| API Worker (`utilora-api-production`)     | production  | **https://utilora-api-production.thufailahamed627.workers.dev** | Hono Worker; bindings: D1 `utilora-production` (ID `645e29a8-a28e-4087-9f59-5c286ce5d41b`), public/feedback rate limits, `WEB_ORIGIN` = deployed website origin; migrations `0001`–`0005` applied remotely                                                            |
| D1 database (`utilora-production`)        | production  | region APAC                                                     | Created for the deployment; schema contains accounts/keys/quota/executions/feedback/flags/audit/processing files/jobs tables                                                                                                                                          |
| Website `API_SERVICE` binding             | production  | `utilora-api-production`                                        | Used by server-side `/status` checks; global Worker fetch to another `workers.dev` Worker on the same account returns Cloudflare error 1042, so the service binding is required                                                                                       |
| R2                                        | —           | not bound                                                       | API upload/job endpoints return honest `STORAGE_NOT_CONFIGURED` (503); reference tools stay local-first                                                                                                                                                               |
| Admin Worker / Remote MCP Worker          | —           | not deployed                                                    | Not part of the authorized website deployment; admin token/session secret and MCP API configuration remain unconfigured                                                                                                                                               |

The website production env in `apps/web/wrangler.json` carries `NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_API_URL`, `UTILORA_API_URL`, `workers_dev: true` and the `API_SERVICE` service binding. `apps/api/wrangler.toml` production section points at the real D1 database ID and deployed `WEB_ORIGIN`. Staging placeholders remain unchanged.

## Live verification (47/47 checks passed)

Command:

```sh
BASE_URL=https://utilora-web-production.thufailahamed627.workers.dev \
API_URL=https://utilora-api-production.thufailahamed627.workers.dev \
UTILORA_CHROME_PATH="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" \
node scripts/verify-live.mjs
```

Recorded results (2026-12-21 UTC):

- **HTTP / SEO / PWA:** homepage 200 with strict CSP (no `unsafe-eval`; `connect-src` includes API origin); canonical and generated sitemap/robots use the deployed `workers.dev` origin (no `localhost`); sitemap lists 182 URLs; manifest valid with all 3 icons reachable; `/sw.js` 200 JS; `/ads.txt` remains 404 (ads inactive); unknown route 404; `/pdf` published indexable; `/audio` stays noindex boundary.
- **Route sweep:** all **182 required public routes** (from the E2E requiredRoutes list) returned 200; slowest observed request ~2.36 s.
- **API:** `/health` 200 `{status:"ok"}`; `/api/v1/status` 200 available; `/api/v1/tools` returns **26** tools; OpenAPI has **26** paths; unauthenticated execute 401; CORS preflight allows the website origin; unauthenticated job/upload boundary 401; live feedback POST returned 201 with `Access-Control-Allow-Origin` website origin (test row removed via remote D1 command after verification).
- **Live browser (Chrome 159, real system Chrome via Playwright):**
  - Homepage loads with no console/page errors; service worker registers (`ready`).
  - Image resizer example runs, renders preview, downloads `resized-image.png`; no console errors.
  - PDF page extractor renders the PDF preview iframe; no console errors.
  - Word counter executes in a local Web Worker (`Processed in a local Web Worker`); no console errors.
  - CSV→JSON renders result; ZIP creator produces `archive.zip`; no console errors.
  - Tool-to-tool transfer: Image resizer result → Image compressor via local transfer banner/apply; no console errors.
  - `/status` shows **Operational** for API health (`status ok`) and API status (`available · version 1`) through the service binding; no console errors. Before adding the service binding, server-side fetch to the API `workers.dev` URL returned Cloudflare error 1042 (same-zone Worker fetch) — fixed by the `API_SERVICE` binding.
  - `/settings` shows temporary processing storage controls and browser capability detection; no console errors.

## Local verification after deployment config changes

- `pnpm --filter @utilora/web typecheck` passed.
- OpenNext production build (`pnpm --filter @utilora/web build:worker`) passed with live env values; deploy output: **9,459.34 KiB raw / 1,971.62 KiB gzip** Worker upload, assets uploaded.
- API deploy: **2,597.02 KiB raw / 531.25 KiB gzip**, startup 28 ms; version `6ee90812-9569-42c6-ad24-d603a0c0aa4d`.
- Website final version with service binding: `53afe8ed-e463-439b-8eac-1e9cfca06712` (debug route removed in final deploy).

## Known boundaries after deployment

- No custom domain: `utilora.com` is not a zone in this Cloudflare account; site runs on `*.workers.dev` HTTPS. Adding a custom domain/zone requires domain control/approval.
- API admin endpoints need `ADMIN_ACCESS_TOKEN` secret (not configured); end-user accounts/OAuth/API key self-service, playground execution with a key, R2 uploads/jobs, remote MCP Worker, admin dashboard Worker, live ads, payments and email/notification providers remain unconfigured/unverified by design.
- Only Chrome desktop was used for the live interactive verification; local full E2E coverage (Chrome desktop/mobile, Firefox, WebKit) passed before deployment. Live Edge/Android/iPhone Safari and manual screen-reader audits remain unverified.
- Re-deploy commands:
  ```sh
  cd apps/web
  NEXT_PUBLIC_SITE_URL=https://utilora-web-production.thufailahamed627.workers.dev \
  NEXT_PUBLIC_API_URL=https://utilora-api-production.thufailahamed627.workers.dev \
  UTILORA_API_URL=https://utilora-api-production.thufailahamed627.workers.dev \
    pnpm build:worker
  pnpm exec opennextjs-cloudflare deploy --env production
  ```

---

## Phase 3 PDF toolkit redeploy — 2026-12-21 (authorized)

Redeployed the existing production Workers with the Phase 3 code; no new Cloudflare resources, D1 migrations, R2 buckets, admin Worker or remote MCP Worker were added.

### Deployed versions

| Resource                                  | Version ID                             | Upload size                                                                             | Notes                                                                                                                                                                                                                                                  |
| ----------------------------------------- | -------------------------------------- | --------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| API Worker (`utilora-api-production`)     | `b62e511d-1531-4681-9572-61a0ed89df7c` | 7,266.03 KiB raw / 1,524.02 KiB gzip; startup 71 ms                                     | Redeployed after filtering `/api/v1/tools/:id` and `/api/v1/openapi.json` to API-platform tools only (56 tools / 34 PDF), so local-only PDF tools (`pdf_ocr`, `pdf_redact`, etc.) are not advertised remotely. D1 bindings/rate limits/cron unchanged. |
| Website Worker (`utilora-web-production`) | `6f2d9dc5-43af-4b75-86f0-51876fb79767` | 18,014.30 KiB raw / 3,901.37 KiB gzip + 279 static assets uploaded (41 already present) | OpenNext build with production `NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_API_URL`, `UTILORA_API_URL`; includes `/pdf` homepage and 47 PDF tool pages, PDF.js worker/CMaps/fonts, and lazy OCR worker/WASM/English model.                                    |

### Live verification — 72/72 checks passed

Command:

```sh
BASE_URL=https://utilora-web-production.thufailahamed627.workers.dev \
API_URL=https://utilora-api-production.thufailahamed627.workers.dev \
UTILORA_CHROME_PATH="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" \
node scripts/verify-live.mjs
```

Recorded results:

- **Routing/SEO/assets:** 225-route sweep passed (all 47 published PDF tool routes from the sitemap + existing required routes), max response 1,166 ms; sitemap lists **314 URLs** including all 47 PDF tool routes; legacy routes `/pdf/pdf-inspector`, `/pdf/pdf-page-extractor`, `/pdf/pdf-page-rotator` return 308 to `/pdf/info`, `/pdf/extract-pages`, `/pdf/rotate`; PDF.js worker/CMap and OCR worker/WASM/English model assets served 200 from the deployed origin; strict CSP with `'wasm-unsafe-eval'` and no `'unsafe-eval'`; ads.txt still 404.
- **API:** `/health` ok; `/api/v1/tools` returns **56 tools (34 PDF)** including `pdf_merge`, `pdf_compress`, `pdf_protect`, `pdf_fill_forms`; local-only `pdf_ocr`/`pdf_redact`/`pdf_to_jpg`/`pdf_compare`/`pdf_compress_to_size` excluded from discovery; `/api/v1/tools/pdf_ocr` describes 404; OpenAPI lists **56 paths**; unauthenticated execution returns 401; CORS preflight and job/upload auth boundary pass.
- **Live browser (Chrome 159 against production):**
  - Existing journeys still pass: homepage/service worker, image resizer preview/download, word counter local Web Worker, CSV→JSON, ZIP creator, image transfer flow, `/status` API reachable through `API_SERVICE` binding, `/settings` temp storage/capabilities.
  - PDF extractor: `/pdf/extract-pages` produces preview iframe and downloads `extracted-pages.pdf`.
  - PDF merge: `/pdf/merge` organizer shows both files/pages, merges and previews `merged.pdf`.
  - Visual page organizer: `/pdf/organize` thumbnails render, rotate + export produces `organized.pdf`.
  - Compression: `/pdf/compress` completes with honest result summary.
  - OCR: `/pdf/ocr` runs in-browser Tesseract using self-hosted `/ocr/` assets and produces `ocr-searchable.pdf` with confidence metrics.
  - Compare: `/pdf/compare` renders side-by-side previews and produces `pdf-comparison-report.zip`.
  - Zero console/page errors on all checked pages.

### Post-deploy change and verification

- Fix found live: OpenAPI and `/api/v1/tools/:id` initially listed/described all 69 registry tools even though execution only allows 56 API-platform tools. Updated `apps/api/index.ts` to use `apiTools` for discovery, describe and OpenAPI; added API test assertions; redeployed API; live verification confirmed 56 tools/paths and 404 for local-only tool description.
- Local post-change checks: `pnpm --filter @utilora/api typecheck`, `pnpm exec vitest run apps/api/api.test.ts` (8/8 passed), `pnpm format:check`, `pnpm lint` passed.

### Remaining boundaries after Phase 3 deploy

- No R2 bucket/Queues/isolated compute provisioned; API upload/job routes still return `STORAGE_NOT_CONFIGURED`; 13 Canvas/OCR/Office PDF tools remain local-only by design (browser/CLI/local MCP).
- No custom domain (`utilora.com` not in account), no admin Worker, no remote MCP Worker, no live ads/payments/auth providers.
- Production remote execution of API-listed PDF tools beyond the unauth boundary/live discovery checks was not exercised with an API key in this deploy; live browser PDF tools ran fully local-first.
- Worker bundle sizes (web 3.9 MB gzip, API 1.52 MB gzip) are recorded technical debt; monitor Cloudflare upload limits before adding dependencies.
