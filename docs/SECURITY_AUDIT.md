# Security and Privacy Audit — Phase 14, Milestone F

**Date:** 2026-12-24  
**Scope:** Utilora website/API/MCP/SDK/CLI developer surfaces, admin boundary, local processing engines, dependency and secret posture.  
**Mode:** Read-only review plus isolated local tests; no production deployment, external penetration test, fuzzing campaign or manual screen-reader review was performed. This is **not** a claim that the platform is vulnerability-free. Counts and line references are a snapshot taken during this audit; concurrent Phase 14 edits to shared web/registry files may shift line numbers.

## 1. Result summary

> **Phase 14 remediation addendum (2026-12-24, after this audit was written):** The findings below were re-reviewed and fixed where practical. Current statuses are tracked in [`launch-findings.json`](launch-findings.json) and displayed in Admin → Launch readiness. Summary of changes:
>
> - **SEC-01 fixed:** `developer_debugging.regex_test` now uses `validateSafeRegex` (rejects nested quantifiers, repeated alternations, lookarounds, backreferences and large counts), caps pattern (200 chars), input (25,000 chars), matches (1,000) and output (1 MB). Shared lookaround detection was corrected to allow named capture groups while rejecting `(?=`, `(?!`, `(?<=`, `(?<!`. Regression tests in `tests/phase14-security.test.ts`.
> - **SEC-02 fixed:** `pdf_compress` is now declared local-only (`web, local-mcp, cli, sdk` / `browser, node`), matching its `localOnly: true` / `workerCompatible: false` metadata. API/MCP counts updated to 832 API-capable tools and 839 remote MCP entries (832 + 7 discovery helpers after the template/gradient tool additions). Generated TypeScript/Python PDF SDK manifests regenerated from the live registry and covered by a parity test.
> - **SEC-03 fixed:** `xlsx` removed from `packages/pdf-engine` and replaced by an internal stored-ZIP OOXML workbook writer (`packages/pdf-engine/office.ts`), validated with Python `zipfile`, `xlsx_to_csv` roundtrip and tool tests. `pptxgenjs>image-size` overridden to `2.4.0`. `corepack pnpm audit --prod --json` now reports 0 high/critical/moderate/low vulnerabilities (1,093 production dependencies).
> - **SEC-04 fixed:** HTTP/WebSocket URL validation now parses IPv4/IPv6, rejects mapped/loopback/link-local/ULA/multicast/NAT64/6to4/Teredo, private IPv4 ranges, numeric IP forms, single-label hostnames and embedded credentials; regression tests cover mapped IPv6 and WebSocket URLs.
> - **SEC-05 fixed:** `POST /api/v1/jobs` and `processJob` enforce the `tool_<id>` feature flag; job input is schema-validated before reserving credit. Regression test added in `apps/api/api.test.ts`.
> - **SEC-06 fixed:** `gunzipBytes` throws from the streaming callback immediately when output exceeds the cap, stopping inflation early. Forged-ISIZE regression test added.
> - **SEC-07 fixed:** SDK manifests regenerated; developer catalog/API reference/playground filtered to the 832 API-capable tools; local-only tools show honest local-only interfaces on tool contracts, Agent Hub pages and tool pages. Admin counts/docs updated.
> - **SEC-08 fixed:** job reservations are marked `succeeded` only when the job completed, otherwise `failed` (refund trigger fires). Regression test covers failed job followed by a successful sync call with one credit.
> - **SEC-09 partially fixed:** admin app now has CSP/security headers, best-effort login rate limiting and gated `/health` probes. Residual: single shared operator token stored in cookie, no RBAC/MFA/per-operator session revocation — operator/edge hardening remains before production.
> - **SEC-10 mitigated:** web adds HSTS (production), COOP, CORP and X-DNS-Prefetch-Control; `'unsafe-inline'` remains for the current Next inline bootstrap until nonce/hash CSP migration.
> - **SEC-11 fixed:** `docs/SECURITY.md`, `PROCESSING_SECURITY.md`, `DEVELOPER_API.md`, `IMAGE_API.md` and developer portal scope/endpoint docs updated (7 scopes, raw binary upload, job cancellation and honest storage boundaries).
>
> **Post-remediation verification:** `tests/phase14-security.test.ts` 7/7 passed; `apps/api/api.test.ts` 14/14 passed; `apps/mcp-server/remote.test.ts` passed; `corepack pnpm audit --prod` 0 vulnerabilities; `node scripts/verify-workers.mjs` and full final suite results are recorded in `PHASE_14_REPORT.md` / `COMPREHENSIVE_TEST_REPORT.md`.

- **No critical vulnerability** (remote code execution, authentication bypass across accounts, direct cross-tenant file read, SQL injection or secret exposure) was confirmed in the inspected code or tests.
- **No code changes were made.** Three high-severity release blockers, several medium findings and lower-priority hardening items remain open below.
- **Automated tests:** 213 Vitest tests across 16 files passed, plus 2 Python SDK tests. This includes all tests requested for Milestone F.
- **Boundary checks:** `node scripts/check-boundaries.mjs` passed (26 workspace packages).
- **Worker verification:** `node scripts/verify-workers.mjs` passed after supplying a working `pnpm` shim (`pnpm` on `PATH` exits 126 in this environment). It verified local D1 API execution, idempotency `409`, and remote MCP initialize/list (836 entries)/execute through a real local API+Worker.
- **Dependency audit:** `corepack pnpm audit --prod` exits `1` with **4 high** advisories (`xlsx`, `image-size`); zero critical/moderate/low. `docs/SECURITY.md` still says dependency audit returned zero vulnerabilities and is stale.

## 2. Method and environment

- Node `v24.16.0`, no git repository, no `.env`/`.dev.vars` files present (only `.env.example`).
- Vitest invoked directly via `./node_modules/.bin/vitest`; workspace checks via `node scripts/...`.
- Local Worker flows used Wrangler with local D1 migrations and, where stated, an isolated temporary Wrangler config with an emulated local R2 bucket. No paid services or external deployments were used.
- SDK live checks imported the workspace TypeScript and Python clients against the local Wrangler API.
- Static inspection covered `apps/api`, `apps/mcp-server`, `apps/admin`, `apps/web/next.config.ts`, `apps/web` developer pages/components, `packages/tool-registry`, `packages/tool-runtime`, `packages/file-core`, `packages/archive-engine`, `packages/text-engine`, `packages/cli`, `packages/sdk-typescript`, `sdks/python`, D1 migrations and Wrangler configuration.
- **Not verified:** production Cloudflare deployment/DNS/TLS, live AdSense/analytics/consent region behavior, real staging R2/D1, third-party MCP clients, manual penetration test, physical devices or a production rebuild of the admin app. The admin security-header finding is from configuration/source inspection because no production build existed in `apps/admin/.next`.

## 3. Verified controls

| Area                            | Verified control and evidence                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | Result                                                 |
| ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------ |
| API authentication              | Bearer keys must match `ut_[A-Za-z0-9_-]{40,128}`; lookup compares a SHA-256 hex digest in D1; revoked/expired keys fail; raw keys returned once on create/rotate; admin listing omits digest/token. `apps/api/index.ts:149-172`, `apps/api/admin.ts:68-160`, `apps/api/api.test.ts` (scoped access, rotation, revocation).                                                                                                                                                                                                                                                                                                    | Verified by tests and live flow                        |
| API authorization / scopes      | Seven scopes enforced (`tools:execute`, `usage:read`, `executions:read`, `files:write`, `files:read`, `jobs:write`, `jobs:read`); cross-account executions and files return `404`; download is owner-scoped. Live `/api/v1/auth/status` returned 200 for a valid key; unauthenticated admin routes returned 401.                                                                                                                                                                                                                                                                                                               | Verified by tests and live flow                        |
| Admin API / server actions      | Admin API requires `ADMIN_ACCESS_TOKEN`; digest comparison is constant-time over equal-length SHA-256 values. Admin server actions check `authorized()` and the export allowlist regex in `apps/admin/app/actions.ts:44-59` restricts paths to processing, flags, feedback, API keys, accounts and monetization routes. Cookie is `httpOnly`, `secure` in production, `sameSite=strict`, 1 h max-age (`actions.ts:29-35`).                                                                                                                                                                                                     | Verified by source review                              |
| Quotas, credits, idempotency    | D1 triggers atomically enforce daily/monthly/minute limits and deduct a credit before reservation; failed sync reservations refund via trigger (`apps/api/migrations/0002_accounting.sql:7-17`). Idempotency returns `409` with existing execution/job. Sync routes verified by tests and `verify-workers`. Job-path exceptions are findings SEC-05/SEC-08.                                                                                                                                                                                                                                                                    | Partially verified (see findings)                      |
| Upload validation / R2 boundary | Raw upload limit 16 MB, non-empty, magic-byte detection via `@utilora/file-core`, allowlist of formats, declared MIME mismatch rejected `400`, unsupported format `415`, owner-scoped D1+R2 keys, 30 min TTL, `Content-Disposition: attachment`, `nosniff`, `no-store`. Without R2, upload and job routes return honest `503 STORAGE_NOT_CONFIGURED`. Live Worker upload check returned `503 STORAGE_NOT_CONFIGURED`; unit tests cover signature mismatch, scope, cross-account access and fake-R2 flow.                                                                                                                       | Verified by tests and live flow                        |
| File path / filename safety     | `sanitizeFilename` strips separators, control chars, reserved Windows names and trailing dots/spaces; `readAllowedFile` canonicalizes with `realpath`, rejects paths outside root, opens with `O_NOFOLLOW`, requires a regular file and enforces a byte limit (`packages/file-core/index.ts:1130-1160`, `packages/file-core/node.ts:30-68`). ZIP/TAR entries reject absolute paths, drive letters, `..`, NUL and long names. `tests/phase2-foundation.test.ts`, `tests/phase5-file-tools.test.ts` pass.                                                                                                                        | Verified by tests/source                               |
| Archive limits                  | ZIP inspects central directory before extraction (entry count, per-entry/total sizes, ratio, encryption, nested archive policy); GZIP enforces a hard output ceiling and declared-ISIZE preflight. Traversal and bomb tests passed. GZIP CPU behavior is SEC-06.                                                                                                                                                                                                                                                                                                                                                               | Verified with exception noted                          |
| XML / HTML / Markdown safety    | `parseXmlSafe` rejects `DOCTYPE`/`ENTITY`, caps bytes/depth/nodes, checks closing tags; Markdown renderer escapes raw HTML before formatting, allowlists `http`, `https`, `mailto`, `tel` schemes, blocks `javascript:`/`data:` links and images, and is tested for raw `<script>` and unsafe URLs.                                                                                                                                                                                                                                                                                                                            | Verified by tests `phase2-foundation`, `phase5-text-*` |
| `dangerouslySetInnerHTML` audit | All 3 repository usages reviewed: (1) `apps/web/app/layout.tsx:87` static theme bootstrap constant with no user input; (2) `apps/web/components/seo/json-ld.tsx:14` server-derived JSON-LD with `JSON.stringify(...).replace(/</g, "\\u003c")`; (3) `apps/web/components/tool/result-renderers.tsx:2183` Markdown preview output from the escaping-first renderer. No unsafe user-controlled usage found.                                                                                                                                                                                                                      | Verified by source + tests                             |
| Prototype pollution             | Developer JSON parse rejects/sanitizes `__proto__`, `constructor`, `prototype` (`packages/text-engine/developer/core.ts:102-124`); data engine prefixes/removes dangerous keys (`packages/data-engine/index.ts:12-57`); `parseJsonSafe` reviver rejects them; monetization tests cover untrusted config/analytics sanitization.                                                                                                                                                                                                                                                                                                | Verified by tests/source                               |
| CORS and API headers            | CORS allows only configured `WEB_ORIGIN` (default `http://localhost:3000`), headers `Content-Type, Authorization, Idempotency-Key`, methods `GET, POST, OPTIONS`. Preflight from `https://evil.example` returned `204` with **no** `Access-Control-Allow-Origin`. Hono `secureHeaders()` on `/health` returned `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, `X-Frame-Options: SAMEORIGIN`, `Strict-Transport-Security: max-age=15552000; includeSubDomains`, COOP/CORP, etc.                                                                                                                             | Verified by live in-process request                    |
| Edge rate limits                | Wrangler config binds `PUBLIC_RATE_LIMIT` (120/60 s) on all `/api/*` keyed by SHA-256 of `CF-Connecting-IP`, and `FEEDBACK_RATE_LIMIT` (5/60 s). Unit test covers `429`. Corepack/Wrangler config includes staging and production bindings.                                                                                                                                                                                                                                                                                                                                                                                    | Verified by config + test                              |
| SQL injection                   | Reviewed D1 calls in `apps/api/index.ts`, `admin.ts`, `monetization.ts`: SQL text is static; user values use `.bind(...)` or Zod-validated allowlisted identifiers. No interpolated SQL found.                                                                                                                                                                                                                                                                                                                                                                                                                                 | Verified by source review                              |
| Secrets / PII logging           | No `.env`, `.dev.vars` or private key files outside public demo/test fixtures; `.env.example` has empty values. API/MCP/CLI only log CLI JSON results/errors; no `console.*` in API, MCP, runtime or admin server code found. Execution records store tool ID, account, interface, state, duration, timestamp only; analytics payload sanitizer strips paths/query/inputs and visitor IDs are local random values hashed before storage; first-party analytics is off by default and consent-gated. Built web chunk kept `process.env.UTILORA_API_KEY` as a literal string inside a code example, not an inlined server value. | Verified by source/search; no leak found               |
| Network tools local-only        | Registry audit: all 87 non-API tools are `web+local-mcp+cli+sdk` with `browser+node` only (`developer_api` 1, image 73, PDF 13); no network capability appears in API/remote-MCP/worker. Direct API call to local-only `pdf_ocr` returned `404 NOT_FOUND` in live Worker.                                                                                                                                                                                                                                                                                                                                                      | Verified, with SSRF filter finding SEC-04              |
| Web CSP (static)                | `apps/web/next.config.ts:183-197` sets `default-src 'self'`, `object-src 'none'`, `base-uri 'self'`, `frame-ancestors 'none'`, `form-action 'self'`, `worker-src 'self'`, `frame-src 'self' blob:` (plus ad origins only when configured), `nosniff`, `Referrer-Policy`, `X-Frame-Options: DENY`, `Permissions-Policy` camera/mic/geolocation off. `'unsafe-inline'` for scripts/styles remains; no production header capture was run because web was not rebuilt in this scope.                                                                                                                                               | Verified by config inspection                          |

## 4. Findings

Severity is an audit judgement based on current evidence, not a CVSS score. “Open” means not fixed in this task.

| ID     | Severity   | Finding                                                                                                                                                      | Status               |
| ------ | ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------- |
| SEC-01 | **High**   | Catastrophic-backtracking regex runs on the remote API/remote MCP (`developer_debugging` → `regex_test`)                                                     | Fixed post-audit     |
| SEC-02 | **High**   | `pdf_compress` is advertised on API/remote MCP, but its `rasterize=yes` mode fails in a real Worker; processing metadata says local-only/worker-incompatible | Fixed post-audit     |
| SEC-03 | **High**   | Production dependency audit reports 4 high advisories (`xlsx` 0.18.5 ×2, `image-size` 1.2.1 ×2)                                                              | Fixed post-audit     |
| SEC-04 | **Medium** | Local network tools' private-destination filter bypassed with IPv4-mapped IPv6; WebSocket check is weaker                                                    | Fixed post-audit     |
| SEC-05 | **Medium** | `POST /api/v1/jobs` bypasses the admin feature-flag kill switch                                                                                              | Fixed post-audit     |
| SEC-06 | **Medium** | GZIP limit only discards output chunks; inflater keeps consuming CPU for forged streams                                                                      | Fixed post-audit     |
| SEC-07 | **Medium** | SDK/website/agent docs over-advertise remote capability: 13 stale generated PDF schemas, 87 local-only tools shown as REST/MCP                               | Fixed post-audit     |
| SEC-08 | **Low**    | Failed remote jobs keep the reserved credit                                                                                                                  | Fixed post-audit     |
| SEC-09 | **Medium** | Admin app has no security headers/CSP; single long-lived operator token is stored directly in cookie, login has no rate limit, pre-auth pages run probes     | Partially fixed      |
| SEC-10 | **Low**    | Web CSP uses `'unsafe-inline'`; app config lacks HSTS/COOP/CORP (Cloudflare may add HSTS)                                                                    | Mitigated / residual |
| SEC-11 | **Low**    | Security/developer documentation drift contradicts code                                                                                                      | Fixed post-audit     |

### SEC-01 — High — ReDoS/CPU exhaustion via `developer_debugging` on remote API and remote MCP

**Locations:** `packages/text-engine/developer/debugging.ts:5-20, 23-55`; `packages/tool-registry/developer-tools/shared.ts:197-212`; `packages/tool-registry/index.ts:217-218`; `packages/text-engine/developer/catalog.ts:1507`; `apps/api/index.ts:179-330`.

**What is exposed:** `developer_debugging` is a non-network developer group, so it inherits the registry default `api`, `remote-mcp`, `worker` exposure. Its `regex_test` capability accepts a user pattern (up to 500 chars), flags and up to 100,000 chars of input. Its local `validateRegex` only rejects nested-quantifier shapes such as `(a+)+` and `(.*)*`; it does not use the shared `validateSafeRegex` and accepts ambiguous alternation repetition such as `^(a|a)*$`. Lookarounds and backreferences are also accepted.

**Evidence (verified):**

- Direct calls to `regexTest({ pattern: "^(a|a)*$", flags: "", input: "a".repeat(n) + "!" })`:
  - n=20 → 80 ms; n=24 → 85 ms; n=26 → 310 ms; n=28 → 1,246 ms (exponential doubling with each 2 input characters).
- A real local Wrangler API call to `POST /api/v1/tools/developer_debugging/execute` with `capability:"regex_test"`, pattern `^(a|a)*$`, and 24 `a` chars returned **200 completed in 263 ms**. With the documented 100,000-character input, the same regex shapes run for an unbounded practical time.
- `execute()` timeout is a `setTimeout`/`Promise.race`; synchronous regex evaluation blocks the isolate, so timeout cannot preempt it. On Cloudflare Workers this becomes CPU-limit exhaustion/`1102`-style failures and a Denial-of-Wallet vector for any key with `tools:execute` + credits.

**Fix:** Do not expose arbitrary regex testing on API/remote MCP until it is isolated. Either (a) reuse `validateSafeRegex`/`runSafeRegex`/`replaceSafeRegex`, reject ambiguous repetition/alternation and lower input caps, **and** run user regex in a separate Worker with a hard timeout; or (b) remove `regex_test` from the remote capability set / split debugging regex into a tool marked `web+local-mcp+cli+sdk` with `browser+node` only. Add regression tests for `^(a|a)*$`, `(a|aa)+$`, lookarounds/backreferences and long inputs. Update `docs/PROCESSING_SECURITY.md`, which currently says no registry tool executes user regex.

### SEC-02 — High — `pdf_compress` remote-capability contradiction and Worker failure

**Locations:** `packages/tool-registry/pdf-tools.ts:276-302, 3105-3110, 3197-3210`; `packages/sdk-typescript/pdf-tools.generated.ts`; `apps/api/index.ts:185-194` vs `761-788`; `docs/PDF_CAPABILITY_MATRIX.md:68`.

**Evidence (verified in real local Wrangler Worker):**

- `pdf_compress` inherits `base.platforms` (`web,api,remote-mcp,local-mcp,cli,sdk`) and `base.environments` (`browser,node,worker`), while its own `processing` declares `workerCompatible: false`, `localOnly: true`, `complexity: "heavy"`. Its schema accepts `rasterize: "yes"`.
- Default example (`rasterize:"no"`): live API returned **200 completed** in ~26 ms.
- Same example with `rasterize:"yes", dpi:72`: live API returned **422 failed**, error code `EXECUTION_FAILED`, message `No "GlobalWorkerOptions.workerSrc" specified.` — PDF.js cannot render pages in this Worker path.
- `POST /api/v1/jobs` rejects `pdf_compress` with `422 UNSUPPORTED_JOB` (when R2 is configured; without R2 it returns `503` first), while direct `POST /api/v1/tools/pdf_compress/execute` accepts it. The remote MCP registers it and forwards to that direct endpoint.
- `tests/phase3-tooling.test.ts` only checks that the 13 other local-only PDF tools are excluded; it does not catch this self-contradictory `pdf_compress` entry.

**Fix:** Decide one truthful contract. Recommended: mark `pdf_compress` local-only (`platforms: localPlatforms`, `environments: localEnvironments`) because of Canvas rasterization and heavy complexity, matching the other raster-capable PDF tools; then update API/MCP counts, PDF docs, generated SDK manifests, developer portal and `verify-workers`/tests. Alternative: keep a non-raster-only remote schema by removing/forbidding `rasterize=yes` remotely and aligning `processing` hints; do not claim full remote capability until the Worker path handles it.

### SEC-03 — High — Vulnerable production dependencies (audit result)

**Evidence:** `corepack pnpm audit --prod --json` exited `1`; metadata: `{"info":0,"low":0,"moderate":0,"high":4,"critical":0}`. Advisories:

| Package / version                          | Advisory                                                             | Patched range reported            |
| ------------------------------------------ | -------------------------------------------------------------------- | --------------------------------- |
| `xlsx@0.18.5` (via `packages/pdf-engine`)  | Prototype Pollution in sheetJS — `GHSA-4r6h-8v6p-xvw6`               | `<0.0.0` (no patched npm version) |
| `xlsx@0.18.5`                              | SheetJS Regular Expression Denial of Service — `GHSA-5pgg-2g8v-p4x9` | `<0.0.0` (no patched npm version) |
| `image-size@1.2.1` (via `pptxgenjs@4.0.1`) | JXL/HEIF parser infinite loops — `GHSA-5p2g-fcmc-qvqq`               | `>=2.0.3`                         |
| `image-size@1.2.1`                         | ICNS parser infinite loop — `GHSA-w3rx-r6r6-pgpr`                    | `>=2.0.3`                         |

**Current reachability assessment:** `xlsx` is imported only in `packages/pdf-engine/office.ts:332-370`, using `XLSX.utils.aoa_to_sheet` and `XLSX.write` (no `XLSX.read`/parsing call was found in repository code). `pptxgenjs` is imported in `packages/pdf-engine/office.ts:401`; the repository path builds text-only slides and does not pass image buffers to it. Both tools (`pdf_to_excel`, `pdf_to_powerpoint`) are local-only and not API/remote-MCP exposed. This limits current known reachability but does not remove the dependency/audit risk, and future callers could hit vulnerable paths. **Do not rely on this as a mitigation.**

**Fix:** Override `pptxgenjs>image-size` to `>=2.0.3` (verify pptxgenjs compatibility) or upgrade pptxgenjs when supported. Replace `xlsx@0.18.5` with a maintained writer or verify a patched SheetJS distribution with license review; re-run `corepack pnpm audit --prod`, web/admin builds and PDF tests. Update stale `docs/SECURITY.md`.

### SEC-04 — Medium — Private-destination/SSRF filter bypass in local network tools

**Locations:** `packages/text-engine/developer/api.ts:11-54, 74-100, 797-812`; registry confirms `developer_api` is `web,local-mcp,cli,sdk` / `browser,node` only (`packages/tool-registry/developer-tools/shared.ts:179, 197-212`).

**Evidence (verified):**

- `validateHttpUrl` allows IPv4-mapped IPv6 literals because it only rejects `::1`, `::`, and hosts starting with `fc`/`fd`/`fe80`. Allowed values included:
  - `http://[::ffff:127.0.0.1]/` → normalized host `[::ffff:7f00:1]`
  - `http://[::ffff:169.254.169.254]/` → `[::ffff:a9fe:a9fe]`
- A local HTTP server bound to `127.0.0.1:5499` was reached through `fetch(validateHttpUrl("http://[::ffff:127.0.0.1]:5499/"))`; Node returned `200` with the local response body. Other checked forms (`localhost`, `::1`, `169.254.169.254`, decimal/hex IPv4, `fd00::1`, `fe80::1`) were blocked.
- `websocketTest` uses a separate, weaker host check that only blocks `localhost`, `.local`, and three IPv4 private ranges; it does not block `[::1]`, `169.254.*`, `0.0.0.0`, or IPv4-mapped IPv6, and does not strip URL brackets.

**Impact:** Local MCP/CLI agents and users invoking the `developer_api` tool can be steered to loopback/link-local/private endpoints via mapped IPv6, and WebSocket checks miss several private ranges. The hosted browser page is additionally constrained by CSP `connect-src`, and the tool is not exposed through the remote API/MCP Worker. Residual DNS-rebinding risk also remains because hostnames are not resolved and pinned before connecting.

**Fix:** Parse host as IP (including mapped/6to4/NAT64 forms), reject all non-global-unicast addresses, unify HTTP and WebSocket validation, and resolve DNS then connect to a validated address (or use an egress proxy). Add tests for mapped IPv4, IPv6 loopback/ULA/link-local, `0.0.0.0`, and `ws://` variants. Update `docs/API_TESTING_SECURITY.md` / `docs/DEVELOPER_SECURITY.md`.

### SEC-05 — Medium — Remote jobs bypass the agent feature-flag kill switch

**Locations:** `apps/api/index.ts:188-194` (sync execute checks `feature_flags.id = "tool_<id>"`), `apps/api/index.ts:761-788` and `processJob` at `apps/api/index.ts:676-760` (jobs path does not).

**Evidence (verified with local Wrangler + emulated R2):**

1. Created account/key; `POST /api/v1/admin/feature-flags/tool_percentage_calculator` with `{"enabled":false}` returned 200.
2. Direct `POST /api/v1/tools/percentage_calculator/execute` returned **503 `UNAVAILABLE`**.
3. `POST /api/v1/jobs` with the same tool/input returned **202** with `job.state: "completed"` and `resultAvailable: true`.

**Impact:** Operators disabling a tool cannot stop execution through `jobs:write` + `tools:execute` API keys. Any future incident response relying on feature flags would leave the job path open.

**Fix:** Apply the same feature-flag lookup in `POST /api/v1/jobs` (and/or `processJob`) before reserving a credit; add tests covering disabled flags on both sync and job paths.

### SEC-06 — Medium — GZIP decompression limit discards chunks but continues CPU work

**Locations:** `packages/archive-engine/index.ts:421-456`; API-exposed tools `gzip_decompressor` (`packages/tool-registry/file-tools/archive.ts:183-209`) and `targz_extractor` (`archive.ts:425`); `packages/archive-engine/tar.ts:391-405`.

**Problem:** The trailing GZIP ISIZE field is untrusted and can be forged smaller than actual output. When `produced > maxBytes`, the callback sets `exceeded = true` and returns without storing more chunks, but keeps pushing the entire compressed stream through `Gunzip`, so CPU work scales with the forged expansion rather than the 16 MB/64 MB cap.

**Evidence (verified directly):**

- 50 MB zeros (51,196-byte GZIP, forged ISIZE) → limit error after **143 ms**.
- 200 MB zeros (204,682-byte GZIP, forged ISIZE) → limit error after **306 ms**, still returned only after full inflation.
- `gzip_decompressor` is exposed on API/worker with 30 s timeout and 16 MB `maxBytes`; the API's 4 MB JSON limit still permits a multi-megabyte compressed stream if sent as a byte array (or via R2 `fileId` where formats permit). DoS is CPU-bound (chunks after the cap are not retained), not unbounded memory growth.

**Fix:** Stop/terminate inflation as soon as the limit is exceeded (throw from the callback or use an abortable streaming inflater), cap compressed input size for API calls, and retain tests with forged ISIZE. Avoid claiming “hard ceiling” in docs until abort is immediate.

### SEC-07 — Medium — Advertised platform exposure mismatches (SDK metadata, developer portal, agent pages)

**Locations:** `packages/sdk-typescript/pdf-tools.generated.ts` (`PDF_TOOL_SCHEMAS`, 47 entries); `sdks/python/utilora/pdf_tools_generated.py`; generator `scripts/generate-pdf-sdk-types.ts:31-43`; `apps/web/components/developer/custom-pages.tsx:67-69, 198-255, 494-515`; `apps/web/components/agents/agent-views.tsx:102-123`; `apps/web/app/[category]/[slug]/page.tsx:591-665`; `apps/web/app/developers/page.tsx` card description; `apps/web/components/developer/api-playground.tsx:229`.

**Verified counts:** live registry has **920** tools; **833** have `api`/`remote-mcp`; **87** are local-only (`web,local-mcp,cli,sdk`; `browser,node`): 73 image, 13 PDF, and `developer_api`.

**Concrete mismatches:**

1. **Generated SDK manifests are stale for 13 local-only PDF tools.** `PDF_TOOL_SCHEMAS` in both TypeScript and Python lists `platforms: [web, api, remote-mcp, local-mcp, cli, sdk]` and `environments: [browser, node, worker]` for: `pdf_webp_to_pdf`, `pdf_images_to_pdf`, `pdf_to_jpg`, `pdf_to_png`, `pdf_to_webp`, `pdf_to_word`, `pdf_to_excel`, `pdf_to_powerpoint`, `pdf_extract_images`, `pdf_redact`, `pdf_compress_to_size`, `pdf_ocr`, `pdf_compare`. The live registry marks all 13 local-only. Running the generator from current registry would correct them, but generated files are out of sync.
2. **Both real SDK clients calling stale metadata tool `pdf_ocr` against the live local API returned `404:NOT_FOUND`** (TypeScript and Python verified).
3. **Developer portal and agent docs present all 920 tools as REST/MCP-remote.** `/developers/api-reference` renders `POST /api/v1/tools/{tool.id}/execute` for every registry tool (`registry.map` at `custom-pages.tsx:502`) and says “One execute endpoint exists for every published tool”; `ToolContractView` unconditionally lists REST API and remote MCP; `/agents/tools/:id` (`agent-views.tsx:102-123`) unconditionally shows REST operation and “on local and remote servers”; the generic non-PDF tool page dev-access block (`apps/web/app/[category]/[slug]/page.tsx:591-665`) unconditionally prints REST API, MCP tool call and SDK examples, while only the PDF-specific snippet and platform badge gate on `API`. `/developers/api-reference` therefore advertises 87 endpoints that return `404`.
4. **Playground selector lists all 920 tools**; selecting any of the 87 local-only tools sends an execute request that returns `404 NOT_FOUND` (honest error, misleading setup).
5. `/api/v1/tools/pdf_compress` is listed despite its own `workerCompatible:false` processing metadata (see SEC-02).

**Fix:** Regenerate both SDK manifests with `node --experimental-strip-types scripts/generate-pdf-sdk-types.ts` and add a test asserting generated `platforms`/`environments` equal live registry values. Filter API/MCP/remote SDK presentation by `platforms.includes("api")` (or `remote-mcp`) in developer catalog, tool contracts, agent views, tool pages and playground; show an explicit local-only boundary for the other 87. Update developer-portal copy to say 833 remotely executable tools of 920.

### SEC-08 — Low — Failed remote jobs keep the reserved credit

**Locations:** `apps/api/index.ts:879-884`, trigger `apps/api/migrations/0002_accounting.sql:16-17`.

**Evidence (verified with local Wrangler + emulated R2):** account with `credits: 1`; `POST /api/v1/jobs` with `percentage_calculator` and invalid input returned a job with `state:"failed"`, `error.code:"INVALID_INPUT"`. Immediately afterward, a valid sync `POST /api/v1/tools/percentage_calculator/execute` returned **429 `QUOTA_EXCEEDED`**. The reservation insert deducted the only credit; `POST /jobs` unconditionally sets reservation state `succeeded` after `processJob`, irrespective of the finished job state, so the refund trigger never fires. Sync execution failures set reservation state `failed` and refund.

**Impact:** Credit/usage accounting is inconsistent; users are charged for failed jobs. No paid credit purchase flow exists yet, limiting current financial impact. Job cancellation of synchronous jobs is also mostly documentary: `POST /api/v1/jobs/:id/cancel` only affects queued/processing rows; reference jobs run synchronously, so completed jobs return `409 JOB_FINISHED`.

**Fix:** Derive reservation state from the finished job (`completed` → `succeeded`; `failed`/`cancelled` → `failed`), and only mark `succeeded` when appropriate. Add credit/usage assertions for successful, failed and cancelled jobs. Clarify cancellation semantics in `docs/DEVELOPER_API.md` (which currently says no cancellation is exposed).

### SEC-09 — Medium — Admin app lacks security headers/CSP and uses raw operator token as session cookie

**Locations:** `apps/admin/next.config.ts` (no `headers()` or CSP, unlike `apps/web/next.config.ts`); `apps/admin/app/actions.ts:6-37`; `apps/admin/app/health/page.tsx:31-64`; `apps/admin/app/seo/page.tsx`, `publication/page.tsx`, `tools/page.tsx`.

**Verified by source/config inspection (no admin production build was present for live header capture):**

- Admin responses have no CSP, `X-Frame-Options`/`frame-ancestors`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy` or HSTS configured. Framing of the login UI and reduced XSS containment are therefore possible; Next.js `poweredByHeader:false` is set.
- The `utilora_admin` cookie contains the raw `ADMIN_ACCESS_TOKEN` (httpOnly, secure in prod, sameSite=strict, 1 h). Logout deletes the cookie but does not revoke the underlying token; anyone with the token/cookie retains access until the operator rotates the shared secret. Single shared operator token provides no roles, audit identity, MFA or server-side session revocation.
- `login` has no explicit rate limiter; protection relies on token entropy and deployment/edge controls (API's `PUBLIC_RATE_LIMIT` applies to the API Worker, not the admin Worker's login server action).
- Some unauthenticated admin pages compute data or perform server-side probes before `AdminShell` hides content; e.g. `/health` calls API health/status with 2.5 s timeouts before rendering the login shell. No protected data was observed in the shell's unauthenticated branch (`AdminShell` returns `<AdminLogin/>` without children), but unauthenticated requests can trigger work and outbound probes.

**Fix:** Add admin security headers (strict CSP, `frame-ancestors 'none'`, nosniff, Referrer-Policy, HSTS at the edge, Permissions-Policy); gate probes/work behind `authorized()`; add login rate limiting/backoff; derive a random session ID stored server-side (or signed short-lived cookie) instead of storing the raw admin secret; document secret rotation. Rebuild admin and capture live headers before launch.

### SEC-10 — Low — Web CSP inline allowances and missing header hardening

**Locations:** `apps/web/next.config.ts:183-197`.

- `script-src` and `style-src` include `'unsafe-inline'`; `next.config.ts` acknowledges inline bootstrap scripts are required by the current static Next.js design. Nonce-based CSP remains pending (also acknowledged in `docs/SECURITY.md`).
- Web app headers omit `Strict-Transport-Security`, `Cross-Origin-Opener-Policy`, `Cross-Origin-Resource-Policy` and `X-DNS-Prefetch-Control`; Cloudflare may add HSTS at the edge, but application config does not. Frame/base/object/form restrictions are otherwise strong. No live production header capture was performed in this milestone.

**Fix:** Plan nonce/hash-based CSP migration for inline scripts/styles; add the missing defense-in-depth headers after verifying ad/CMP/analytics compatibility. Do not allow live ads/CMP origins unless both the explicit config flags and publisher/token validation are satisfied (already implemented in `next.config.ts:136-181`).

### SEC-11 — Low — Documentation drift

Verified contradictions with code:

- `docs/SECURITY.md`: claims dependency audit returned zero known vulnerabilities — current audit returns 4 high.
- `docs/PROCESSING_SECURITY.md`: says “no user regex execution in any registry tool currently” and “ratio (>100:1)” — regex testing exists; archive ratio limit is 1000:1 (documented elsewhere).
- `docs/DEVELOPER_API.md`: says “No remote job cancellation is exposed” — `POST /api/v1/jobs/:id/cancel` exists.
- `docs/IMAGE_API.md:27`: says `POST /api/v1/files` is multipart — implementation accepts raw binary body with `Content-Type` and `?name=`/`x-file-name`.
- Developer portal auth table lists 3 scopes and omits `files:write/read`, `jobs:write/read`; endpoint table omits files/jobs/analytics/feature-flags/monetization config. (Code supports 7 scopes.)

**Fix:** Update the above docs alongside the code/registry fixes; include docs consistency checks in CI where cheap.

## 5. Residual risks and manual launch items

- **No live production/staging test:** Cloudflare D1/R2/rate-limit bindings, real CORS/DNS/TLS, custom domains and admin deployment headers were not validated. `apps/api/wrangler.toml` production `WEB_ORIGIN` is a `workers.dev` origin while `apps/mcp-server/wrangler.toml` production uses `api.utilora.com`/`utilora.com`; verify actual domains before deployment.
- **No penetration test or fuzzing:** PDF/image/archive decoders (`pdf-lib`, fflate, pdfjs-dist, Canvas/WASM codecs, xlsx writer) only have unit/fixture coverage; malformed-input fuzzing and memory-limit testing are not done. Browser PDF preview relies on browser viewer security.
- **Local-only trust boundary:** Local MCP/CLI tools intentionally have network access for the `developer_api` group; SEC-04 must be fixed or explicitly accepted for agent use. DNS rebinding remains even after literal-IP filtering unless resolved and pinned.
- **Admin model:** Single shared operator token; no RBAC, MFA, per-operator audit identity, or server-side session revocation. Restrict admin deployment access at the edge and rotate the token if exposed.
- **Rate limiting is coarse:** Edge limit is 120/min per IP hash for all `/api/*` (including authenticated calls); there is no per-key edge limiter independent of D1 minute quota, and `/api/v1/analytics/collect` is public (120/min/IP, up to 25 events/request) with sanitizer bounded at 25 events × dimensions. Monitor D1 write cost after launch.
- **Privacy:** First-party analytics is off by default and consent-gated; when enabled, a persistent random browser `utilora.visitor-id` is stored in localStorage and sent as a SHA-256 hash for daily visitor counts. Confirm privacy policy disclosures and that settings clear both consent and visitor ID. Feedback messages are stored unencrypted in D1 and should not contain secrets.
- **Job model:** Jobs execute in the Worker request path; cancel/queue semantics and heavy-workload isolation are not implemented. The `UNSUPPORTED_JOB` path is documented; allowlisting eligible tools is still enforced at runtime (except flag check in SEC-05).
- **Third-party assets:** AdSense/TCF/CMP integration is inert by default and was not live-tested; when activated, re-review CSP/origin allowlists and consent gating.

## 6. Commands and evidence appendix

All commands were run from `/Users/thufailahamed/Downloads/utilora` on 2026-12-24 unless noted. `pnpm` on `PATH` is broken in this environment; `corepack pnpm` and a temporary shim (`pnpm -> corepack pnpm`) were used where required. No repository files were changed by these checks except creation of these Phase 14 audit docs.

### Automated tests

```text
./node_modules/.bin/vitest run apps/api/api.test.ts apps/mcp-server/mcp.test.ts apps/mcp-server/remote.test.ts tests/phase2-foundation.test.ts tests/phase2-tooling.test.ts tests/phase2-workflows.test.ts tests/phase3-cli.test.ts packages/sdk-typescript/client.test.ts packages/cli/cli.test.ts
→ 9 files passed, 60 tests passed (12.09s)

./node_modules/.bin/vitest run tests/phase5-text-engine.test.ts tests/phase5-text-tools.test.ts tests/phase5-file-tools.test.ts tests/phase13-monetization.test.ts
→ 4 files passed, 89 tests passed

./node_modules/.bin/vitest run tests/phase4-image-tools.test.ts tests/phase4-image-engine.test.ts
→ 2 files passed, 62 tests passed

./node_modules/.bin/vitest run tests/phase2-foundation.test.ts apps/api/api.test.ts apps/mcp-server/mcp.test.ts apps/mcp-server/remote.test.ts
→ 4 files passed, 46 tests passed (repeat of files in first run)

./node_modules/.bin/vitest run tests/phase4-cli.test.ts
→ 1 file passed, 2 tests passed

PYTHONPATH=sdks/python python3 -m unittest discover -s sdks/python/tests -v
→ 2 tests passed
```

Security-relevant test coverage includes: API auth/quota/scope/rotation/revocation, rate limiter, upload signature/scope/ownership, R2 boundary, jobs/idempotency/cross-account, CSP-adjacent Markdown/XSS and SVG rejection, path traversal/compression bomb/GZIP limits, regex safety helpers, prototype pollution, monetization config/analytics sanitization, remote MCP origin/auth and local MCP child-process tool calls.

### Workspace checks

```text
node scripts/check-boundaries.mjs
→ Validated 26 workspace packages: no application dependency leakage or workspace cycles. (exit 0)

PATH="<tmp-shim>:$PATH" node scripts/verify-workers.mjs
→ Local D1-protected API execution and idempotency verified.
→ Remote MCP Worker initialized, listed tools and executed through local API. (exit 0; 836 remote MCP entries)
# Without the shim, script fails at local D1 migration with exit 126 because bare `pnpm` is not executable on PATH.

corepack pnpm audit --prod --json
→ exit 1; metadata {"info":0,"low":0,"moderate":0,"high":4,"critical":0}
```

### Live local Worker flows (real Wrangler, local D1; isolated temporary R2 where noted)

- **API basics (no R2):** `/health` 200; `GET /api/v1/tools` 833; `/api/v1/openapi.json` 833 paths; admin account 201; API key create; `/api/v1/auth/status` 200; `percentage_calculator` execute 200 `{value:30}`; `POST /api/v1/files?name=a.png` → `503 STORAGE_NOT_CONFIGURED`; `POST /api/v1/tools/pdf_ocr/execute` → `404 NOT_FOUND`; admin routes unauthenticated → 401; feedback POST 201 (one probe).
- **Remote MCP (via `verify-workers`):** initialize 200 `serverInfo.name="utilora"`, `tools/list` 836 entries, calls `percentage_calculator` and `basic_calculator` through local API succeeded.
- **SDKs against live local API (port 5500):**
  - TypeScript: `tools()` 833, `executeTyped("percentage_calculator", {mode:"of",a:20,b:150})` completed `{value:30}`, `status()` completed, `usage()` 1 row, `search("percentage")` 32 hits, `describe` returns id, `PDF_TOOL_IDS` 47; `execute("pdf_ocr", {})` → `UtiloraError 404:NOT_FOUND`.
  - Python: same 833/30/status/usage/search/describe/47 results; `pdf_ocr` → `UtiloraError 404:NOT_FOUND`.
- **Feature flag / job / credit (R2 emulated via temporary Wrangler config):** flag disable 200; sync execute after disable `503 UNAVAILABLE`; `POST /api/v1/jobs` after disable `202 completed`. Credits=1: failed job (`INVALID_INPUT`) then valid sync execute → `429 QUOTA_EXCEEDED`.
- **`pdf_compress` in Wrangler:** example input (4,026 bytes JSON, `rasterize:"no"`) → 200 completed (25 ms); same with `rasterize:"yes", dpi:72` → 422 `EXECUTION_FAILED` / `No "GlobalWorkerOptions.workerSrc" specified.`
- **`regex_test` via live API:** 24-character `^(a|a)*$` input → 200 completed in 263 ms (n=28 direct engine call 1,246 ms).

### Direct probes

```text
regexTest timing: n=20 80ms; n=24 85ms; n=26 310ms; n=28 1246ms
SSRF URL validation: allowed http://[::ffff:127.0.0.1]/ and http://[::ffff:169.254.169.254]/;
  fetch to local server via mapped IPv6 returned HTTP 200 body "SECRET_LOCAL_DATA";
  localhost, ::1, 169.254.169.254, decimal/hex IPv4, fd00::1, fe80::1 blocked.
GZIP forged ISIZE: 50MB zeros (51,196 B gzip) 143ms; 200MB zeros (204,682 B gzip) 306ms;
  both ended in "GZIP output exceeds the decompression limit." after full inflation.
```

### Not run / unverified

- Full repository `pnpm test`, typecheck/lint/build (other agents were editing shared areas in parallel; only scoped suites were run here).
- Production admin build and live header capture (`next start` failed: no `.next` production build present).
- Python wheel/sdist build could not be verified in this environment (`pip wheel --no-build-isolation` failed: `Cannot import 'setuptools.build_meta'` because setuptools is not installed); source tests pass with `PYTHONPATH=sdks/python`.
- No live external network scan, dependency-compromise investigation, fuzzing, load test, or production deployment test.
