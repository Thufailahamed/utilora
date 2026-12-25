# Developer Ecosystem Verification — Phase 14, Milestone F

**Date:** 2026-12-24  
**Scope:** REST API, remote MCP Worker, local stdio MCP server, TypeScript SDK, Python SDK, CLI, developer portal documentation, and advertised platform exposure versus execution reality.  
**Evidence basis:** Static inspection of the current workspace, existing tests rerun directly with Vitest/unittest, real local Wrangler API + remote MCP runs, real SDK calls against the local API, and isolated local R2 emulation for job checks. No production deployment, package registry publication, or third-party hosted MCP client was tested. Security findings are detailed in `docs/SECURITY_AUDIT.md`; this document focuses on developer ecosystem correctness and verification.

## 1. Result summary

| Area                                     | Result                                                 | Notes                                                                                                                                                                                                               |
| ---------------------------------------- | ------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Existing developer/infra test suite      | **PASS**                                               | 9 files / 60 tests.                                                                                                                                                                                                 |
| Security-focused engine/API suites       | **PASS**                                               | 213 unique Vitest tests across 16 files total, plus 2 Python SDK tests.                                                                                                                                             |
| Workspace boundaries                     | **PASS**                                               | 26 workspace packages, no dependency leakage/cycles.                                                                                                                                                                |
| `verify-workers.mjs`                     | **PASS with environment shim**                         | Raw run failed because bare `pnpm` exits 126; with a `pnpm -> corepack pnpm` shim it verified local D1 API execution, idempotency 409, and remote MCP init/list 839/execute.                                        |
| REST API representative flows            | **PASS with gaps**                                     | Auth/scopes/quotas/files/R2 boundary/errors verified. Two job defects found (feature-flag bypass; failed-job credit not refunded).                                                                                  |
| Remote MCP                               | **PASS for tested path; gaps**                         | Real local Worker initialized, listed 839 entries, executed via API; no OAuth/PKCE, stateless; production unverified.                                                                                               |
| Local MCP                                | **PASS**                                               | Real child-process stdio server listed 927 entries and executed tools; no arbitrary filesystem/network shell capability except documented `developer_api` network capabilities.                                     |
| TypeScript SDK                           | **PARTIAL**                                            | 7 public methods work live; 2 mocked unit tests pass; 13 stale generated PDF platform/env entries; no files/jobs/idempotency support.                                                                               |
| Python SDK                               | **PARTIAL**                                            | 6 methods work live; 2 mocked unit tests pass; same 13 stale generated PDF entries; wheel build not verified in this environment.                                                                                   |
| CLI                                      | **PASS for tested commands; partial feature coverage** | 5 top-level groups / 21 leaf commands; local generic execution covers 920 tools; specialized commands cover PDF 6 + image 9. Generic remote `--remote` not separately re-run live (SDK path it calls was verified). |
| Developer portal docs                    | **FAIL / incomplete**                                  | Over-advertises REST/MCP for all 920 tools (actual 832 remote); lists 13–14 routes and 3 scopes (actual 23 non-admin routes + 34 admin routes, 7 scopes); multiple docs contradict implementation (SEC-11).         |
| Advertised exposure vs execution reality | **FAIL**                                               | `pdf_compress` remote rasterization fails in real Worker; 13 generated SDK PDF schemas mark local-only tools remote-capable; portal/agent pages claim remote API/MCP for all tools.                                 |

**Code changes made:** none. This milestone only wrote verification/audit documentation.

## 2. Concrete inventory counts (measured)

Counts were produced from `packages/tool-registry` (`registry`, `categories`, `productCategories`, `editorialCollections`) and from the running API/MCP/SDK/CLI entry points.

### 2.1 Canonical registry

| Metric                                                        |                                                                 Count |
| ------------------------------------------------------------- | --------------------------------------------------------------------: |
| Published registry tools                                      |                                                               **920** |
| Canonical `categories` entries / published product categories | 25 total definitions / **12 published** (20 product categories total) |
| Editorial collections                                         |                                                                     8 |
| Tools with platform `web` / `local-mcp` / `cli` / `sdk`       |                                                 920 / 920 / 920 / 920 |
| Tools with platform `api`                                     |                                                               **832** |
| Tools with platform `remote-mcp`                              |                                                               **832** |
| Tools with platform `ios` / `android`                         |                                                             708 / 708 |
| Environments: `browser` / `node` / `native` / `worker`        |                                                 920 / 920 / 708 / 832 |
| Non-API (local-only) tools                                    |            **87** = 73 image + 13 PDF + 1 developer (`developer_api`) |
| Non-API tool platform/environment signature                   |                    All 87 are `web+local-mcp+cli+sdk`; `browser+node` |

Tool counts by category: calculators 399, finance 100, daily 99, converters 17, developer 13, generators 10, text 71, image 80, audio 25, video 19, files 40, PDF 47.

Remote-exposed tools by category: calculators 399, finance 100, daily 99, converters 17, developer 12, generators 10, text 71, image 7, audio 25, video 19, files 40, PDF 34 (= 832). Local-only by category: image 73, PDF 13, developer 1 (= 87).

### 2.2 REST API

| Metric                                                            |                                                                                                                                                                                                                                                                               Count |
| ----------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------: |
| `GET /api/v1/tools` listed tools                                  |                                                                                                                                                                                                                                                                             **832** |
| OpenAPI 3.1 execution paths in `/api/v1/openapi.json`             |                                                                                                                                                                                                                                                                             **832** |
| Distinct `METHOD + path` routes (excluding Hono `ALL` middleware) |                                                                                                                                                                                                                                                    **57** = 34 admin + 23 non-admin |
| Public unauthenticated non-admin routes                           | **12**: `GET /health`, `/api/v1/status`, `/api/v1/categories`, `/api/v1/tools`, `/api/v1/tools/:id`, `/api/v1/openapi.json`, `/api/v1/config`, `/api/v1/monetization/config`, `/api/v1/feature-flags`; `POST /api/v1/tools/search`, `/api/v1/feedback`, `/api/v1/analytics/collect` |
| Authenticated non-admin routes                                    |          **11**: `GET /api/v1/auth/status`, `/api/v1/usage`, `/api/v1/executions/:id`, `/api/v1/files/:id`, `/api/v1/jobs/:id`, `/api/v1/jobs/:id/result`; `POST /api/v1/tools/:id/execute`, `/api/v1/files`, `/api/v1/jobs`, `/api/v1/jobs/:id/cancel`; `DELETE /api/v1/files/:id` |
| Admin routes                                                      |                                                                                                                                      **34** (accounts, API keys lifecycle, feedback, feature flags, processing summary, 20+ monetization settings/CRUD/performance/revenue/history) |
| API key scopes                                                    |                                                                                                                                                                     **7**: `tools:execute`, `usage:read`, `executions:read`, `files:write`, `files:read`, `jobs:write`, `jobs:read` |

### 2.3 MCP

| Surface                                         |                                                                                                                                                       Registered entries | Notes                                                                                                                                                                                                                      |
| ----------------------------------------------- | -----------------------------------------------------------------------------------------------------------------------------------------------------------------------: | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Local stdio MCP (`apps/mcp-server/index.ts`)    | **927** = 920 tools + 7 discovery (`search_gradients`, `get_gradient`, `search_templates`, `get_template_schema`, `search_tools`, `list_categories`, `get_tool_details`) | Asserted by `apps/mcp-server/mcp.test.ts`; real child-process test lists and executes.                                                                                                                                     |
| Remote MCP Worker (`apps/mcp-server/remote.ts`) |                                                                                                                             **839** = 832 remote-mcp tools + 7 discovery | Asserted by `remote.test.ts` and `verify-workers.mjs`; stateless Streamable HTTP `POST /mcp`, bearer required, origin check if `Origin` present, 4 MB request body cap, per-request auth check and tool forwarding to API. |
| Discovery tools                                 |                                                                                                                                                             3 per server | Shared `apps/mcp-server/discovery.ts`; platform-filtered search/detail.                                                                                                                                                    |

### 2.4 SDKs

| SDK                                             |                                                                     Public methods | Generated PDF metadata                         | Notes                                                                                                 |
| ----------------------------------------------- | ---------------------------------------------------------------------------------: | ---------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| TypeScript (`packages/sdk-typescript/index.ts`) | **7**: `tools`, `search`, `describe`, `execute`, `executeTyped`, `status`, `usage` | 47 IDs + 47 schemas (`pdf-tools.generated.ts`) | Private workspace package; no files/jobs methods, no idempotency parameter, no automatic write retry. |
| Python (`sdks/python/utilora/__init__.py`)      |                 **6**: `tools`, `search`, `describe`, `execute`, `status`, `usage` | 47 IDs + 47 schemas (`pdf_tools_generated.py`) | Private/unpublished `utilora-sdk`; stdlib `urllib`; same stale 13 schema entries.                     |

### 2.5 CLI

| Metric                         |                                                                                                                         Count |
| ------------------------------ | ----------------------------------------------------------------------------------------------------------------------------: |
| Top-level commands             |                                                                                **5**: `tools`, `pdf`, `image`, `usage`, `mcp` |
| Leaf commands                  |                                                                                                                        **21** |
| `tools` leaf commands          |                                                            4: `list`, `search`, `describe`, `execute` (`--input`, `--remote`) |
| `pdf` leaf commands            |                                                             6: `merge`, `split`, `rotate`, `compress`, `info`, `extract-text` |
| `image` leaf commands          |                    9: `resize`, `compress`, `convert`, `crop`, `rotate`, `flip`, `remove-metadata`, `palette`, `batch-resize` |
| `usage` leaf commands          |                                                                                                                             1 |
| `mcp start`                    |                                                                    1 (spawns `apps/mcp-server/index.ts` with inherited stdio) |
| Generic local execution reach  | 920 tools (`tools execute <id>`); `tools list` returned 920 entries; `tools search` filters `platforms.includes("cli")` = 920 |
| Generic remote execution reach |                                              832 API tools via `tools execute --remote` + `UTILORA_API_URL`/`UTILORA_API_KEY` |

## 3. Verification details

### 3.1 Tests actually run

```text
./node_modules/.bin/vitest run apps/api/api.test.ts apps/mcp-server/mcp.test.ts apps/mcp-server/remote.test.ts tests/phase2-foundation.test.ts tests/phase2-tooling.test.ts tests/phase2-workflows.test.ts tests/phase3-cli.test.ts packages/sdk-typescript/client.test.ts packages/cli/cli.test.ts
→ 9 files passed, 60 tests passed (12.09 s)

./node_modules/.bin/vitest run tests/phase5-text-engine.test.ts tests/phase5-text-tools.test.ts tests/phase5-file-tools.test.ts tests/phase13-monetization.test.ts
→ 4 files passed, 89 tests passed

./node_modules/.bin/vitest run tests/phase4-image-tools.test.ts tests/phase4-image-engine.test.ts
→ 2 files passed, 62 tests passed

./node_modules/.bin/vitest run tests/phase4-cli.test.ts
→ 1 file passed, 2 tests passed

PYTHONPATH=sdks/python python3 -m unittest discover -s sdks/python/tests -v
→ 2 tests passed (test_execute, test_http_error)

node scripts/check-boundaries.mjs
→ Validated 26 workspace packages: no application dependency leakage or workspace cycles.

PATH="<tmp-shim>:$PATH" node scripts/verify-workers.mjs
→ Local D1-protected API execution and idempotency verified.
→ Remote MCP Worker initialized, listed tools and executed through local API.
```

The requested security-focused runs repeated four files already in the first suite (`phase2-foundation`, `api`, `mcp`, `remote`); unique totals are 213 Vitest tests across 16 files (including `phase4-cli`) plus the 2 Python tests.

**What the tests actually exercise:**

- **`apps/api/api.test.ts`** sends real Hono `app.request(...)` requests through the API router with an in-memory `node:sqlite` D1 shim and a fake R2 bucket. It covers: health/discovery counts (832), unauthenticated execution/admin `401`, invalid input `400`, account-scoped execution records, quota `429`, key revocation/rotation, scoped key `403`, rate-limit binding `429`, missing-R2 `503`, upload signature mismatch `400` / unsupported format `415`, owner-scoped download/delete (`404` cross-account), structured `fileId` execution, job scopes, idempotent job duplicate `409`, job result retrieval and cross-account failure, finished-job cancel `409`, admin processing aggregate, and monetization API auth/config/validation/analytics/revenue. It uses real HTTP-layer requests through the app, but D1/R2 are shims, not production bindings.
- **`apps/mcp-server/mcp.test.ts`** spawns the real stdio MCP server as a child process, initializes an MCP client, asserts 927 tools, executes `percentage_calculator` (output value 30) and `csv_to_json` (rowCount 1).
- **`apps/mcp-server/remote.test.ts`** calls the remote Worker `fetch` handler with real `Request` objects and the MCP SDK client against a stubbed `fetch` gateway: rejects missing bearer (401) and bad Origin (403); asserts 839 tools; verifies tool execution forwards JSON arguments to `/api/v1/tools/percentage_calculator/execute` with bearer header. It does **not** hit a real API.
- **`packages/sdk-typescript/client.test.ts`** stubs `fetch`: checks bearer header, JSON body, typed output and structured `UtiloraError` on 429. Only `execute` and `usage` error paths are covered.
- **`sdks/python/tests/test_client.py`** mocks `urlopen`: checks auth header, JSON body, result parsing and `UtiloraError` on HTTP 429. Only 2 tests.
- **`packages/cli/cli.test.ts`** runs shared calculation from stdin. **`tests/phase3-cli.test.ts`** exercises real PDF CLI commands (merge, inspect, rotate, compress, split, extract text) with overwrite protection; **`tests/phase4-cli.test.ts`** exercises real image CLI resize/compress/convert/crop/rotate/flip/metadata/batch commands and empty-directory errors.
- **`tests/phase2-tooling.test.ts`** includes CLI and MCP compatibility through shared runtime with a newly scaffolded tool.
- No dedicated Phase 8 `tests/phase8-developer*.test.ts` file exists in this workspace; developer engine/tool examples are exercised by `tests/core.test.ts`, but there is no focused developer-capability security suite. This is a coverage gap (and relates to SEC-01/SEC-04).

### 3.2 Real local Worker and developer-flow evidence

1. **`verify-workers.mjs` (passes with pnpm shim):** starts local API on 5488 with local D1, creates an account + API key, executes `percentage_calculator` (200, output `{value:30}`), repeats with same `Idempotency-Key` → 409, then starts remote MCP Worker on 5489 pointed at that API, initializes Streamable HTTP, lists **839** tools, calls `percentage_calculator` (isError false, output value 30) and `basic_calculator` (`12 + 8 * 3` = 36) through the real API + D1.
2. **Local API + SDKs against Wrangler (port 5500, local D1, no R2):**
   - Account create 201, API key create, `/api/v1/auth/status` 200.
   - TypeScript `UtiloraClient`: `tools()` → 832; `executeTyped("percentage_calculator", {mode:"of",a:20,b:150})` → completed `{value:30}`; `status(id).state` completed; `usage()` → 1 row; `search("percentage")` → 32 hits; `describe(...)` returns `percentage_calculator`; `PDF_TOOL_IDS` 47. `execute("pdf_ocr", {})` → `UtiloraError 404:NOT_FOUND`.
   - Python `Client`: identical 832/30/completed/1-row/32-hit/describe/47 results; `execute("pdf_ocr", {})` → `UtiloraError 404:NOT_FOUND`.
3. **R2 honesty (live local API without R2):** `POST /api/v1/files?name=a.png` with a PNG signature body → `503 {"error":{"code":"STORAGE_NOT_CONFIGURED",...}}`.
4. **Local-only tool via remote API:** `POST /api/v1/tools/pdf_ocr/execute` → `404 {"error":{"code":"NOT_FOUND"}}`.
5. **R2 emulation (temporary Wrangler config outside repo, local bucket):**
   - `POST /api/v1/jobs` with `percentage_calculator` → `202`, job `completed`, `resultAvailable:true`.
   - After disabling `tool_percentage_calculator` feature flag: sync execute `503 UNAVAILABLE`; job endpoint still `202 completed`.
   - Account with 1 credit: failed job (`INVALID_INPUT`) consumed the credit; next valid sync call `429 QUOTA_EXCEEDED`.
6. **`pdf_compress` live Worker check:** default example input → 200 completed; `rasterize:"yes", dpi:72` → 422 `EXECUTION_FAILED` (`No "GlobalWorkerOptions.workerSrc" specified.`).
7. **CLI local checks:** `tools list` returns 920 entries; `printf '{"mode":"of","a":20,"b":150}' | node --experimental-strip-types packages/cli/index.ts tools execute percentage_calculator` → `completed {"value":30}`; `mcp --help` shows `start`; Phase 3/4 CLI tests passed.
8. **Python wheel build:** not verified. A copy-and-build attempt in a temp directory failed with `BackendUnavailable: Cannot import 'setuptools.build_meta'` because setuptools is absent in this offline environment. Source import and unit tests pass with `PYTHONPATH=sdks/python`.

## 4. Advertised capability vs actual environment

### 4.1 Verified discrepancies

| Surface                                   | Claim observed                                                                                                                | Actual verified behavior                                                                                                                                      | Ref    |
| ----------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ |
| Registry / API / remote MCP               | `pdf_compress` listed in API `832`, remote MCP `835`, and schema accepts `rasterize:"yes"`                                    | `rasterize:"yes"` fails with 422 in real local Worker; its own `processing.workerCompatible:false`, `localOnly:true`; jobs route rejects it `UNSUPPORTED_JOB` | SEC-02 |
| Generated TS/Python SDK metadata          | `PDF_TOOL_SCHEMAS` marks 13 local-only PDF tools as `api,remote-mcp,worker` capable                                           | Live registry marks them local-only; live SDK calls to `pdf_ocr` return `404 NOT_FOUND`                                                                       | SEC-07 |
| Developer portal / Agent Hub pages        | All 920 tools shown with REST API execution / remote MCP registration; “One execute endpoint exists for every published tool” | Only 832 tools have API/remote MCP; 87 return `404` (verified `pdf_ocr`)                                                                                      | SEC-07 |
| API playground selector                   | Lists all 920 registry tools                                                                                                  | Same 88 local-only selections are sent to API and fail 404                                                                                                    | SEC-07 |
| Remote API regex testing                  | `developer_debugging`/`regex_test` exposed in API and remote MCP                                                              | Executes user regex synchronously in Worker; catastrophic patterns allowed; 24-char probe 263 ms, n=28 1,246 ms                                               | SEC-01 |
| `developer_api` private-destination guard | Docs claim private/loopback literals blocked                                                                                  | IPv4-mapped IPv6 bypass reaches local server; WebSocket checks weaker                                                                                         | SEC-04 |
| Docs `PDF_CAPABILITY_MATRIX`              | Matrix says 34 remote PDF tools (matches live registry count); `pdf_compress` row lists remote exposure                       | Matches count, but does not disclose rasterize mode fails remotely                                                                                            | SEC-02 |
| Local MCP/CLI                             | All 920 tools called locally; local-only tools excluded from remote                                                           | Confirmed by counts, SDK/API 404, direct CLI checks                                                                                                           | —      |

### 4.2 Platform exposure by environment (verified)

- **API (832)** and **remote MCP (832)**: all declare `worker` environment; direct API execution tests examples for many tool families. `pdf_compress` is the one API-listed tool whose own processing metadata says `workerCompatible:false`/heavy/localOnly, and its rasterize option fails.
- **Remote MCP** forwards every listed tool to `POST /api/v1/tools/:id/execute`; it adds no independent capability check beyond registry filtering and API auth. Therefore any API exposure mismatch propagates to remote MCP.
- **Local MCP / CLI / SDK (920)**: all declare `node` (and `browser`) environments; 87 non-API tools are local-only by registry. No network tools leak into API/remote MCP (the only network group, `developer_api`, is local-only).
- **Worker jobs**: `POST /api/v1/jobs` requires `api` + `worker`, and rejects `complexity:"heavy"` or `workerCompatible:false`; this correctly excluded `pdf_compress` in our emulated-R2 run but is inconsistent with direct execute.

## 5. Developer ecosystem gaps and fixes needed

Prioritized for the parent agent:

1. **Fix remote regex DoS before launch (SEC-01).** Remove/limit `regex_test` or isolate it; optionally split regex capability into a local-only tool so group H tools remain remotely safe. Add tests.
2. **Resolve `pdf_compress` remote contract (SEC-02).** Recommended: local-only exposure; regenerate PDF SDK metadata and update counts (`832 → 832` API, remote MCP `835 → 835`; tests/docs). If remote non-raster mode is desired, forbid `rasterize:"yes"` remotely and align `processing` metadata rather than claiming full remote capability.
3. **Fix job endpoints (SEC-05/SEC-08).** Enforce feature flags on jobs; settle reservation as `failed` when job fails/cancels so credit refunds; test disabled flags and failed-job credits.
4. **Regenerate and verify SDK metadata (SEC-07).** Run `node --experimental-strip-types scripts/generate-pdf-sdk-types.ts` after registry changes; add a test comparing generated `PDF_TOOL_SCHEMAS[id].platforms/environments` against live registry for all 47 PDF IDs. Update both `packages/sdk-typescript/pdf-tools.generated.ts` and `sdks/python/utilora/pdf_tools_generated.py`.
5. **Correct developer portal / website exposure copy (SEC-07).** Restrict REST/MCP/remote SDK blocks and playground options by `platforms.includes("api")`/`remote-mcp`; label local-only tools clearly; update `/developers` card copy (“one generated execution endpoint per API-listed tool”).
6. **Developer portal route/scope coverage.** Add files (upload/download/delete), jobs (create/status/result/cancel), `/api/v1/feature-flags`, `/api/v1/monetization/config`, `/api/v1/analytics/collect`, and the 7 scopes to the API reference/auth docs; state that `/api/v1/files` takes raw binary body (`?name=` or `x-file-name`), not multipart. Fix stale `docs/DEVELOPER_API.md` (“No remote job cancellation is exposed”), `docs/IMAGE_API.md` (multipart claim), `docs/SECURITY.md` (zero vulnerabilities), `docs/PROCESSING_SECURITY.md` (no regex tool; ratio mismatch).
7. **CORS functional gap.** API CORS `allowMethods` is `GET, POST, OPTIONS` while `DELETE /api/v1/files/:id` exists; browser preflight for DELETE returned 204 with `GET,POST,OPTIONS` and no DELETE, so browser-based clients cannot delete remote temp files cross-origin. Add `DELETE` to `allowMethods` if browser deletion is intended.
8. **SDK gaps.** Both SDKs expose only discovery/execute/status/usage. They cannot upload/list/delete files, create/poll/cancel jobs, or pass `Idempotency-Key`. Python follows redirects via `urlopen` default; verify whether `Authorization` is stripped cross-host on redirects or disable redirects. Developer portal claims “Unit tests cover discovery, execution, status, usage and error mapping” for SDKs, but tests cover only execution/error (TS also verifies auth header). Add real tests or correct the claim.
9. **Documentation/count maintenance.** Update `verify-workers.mjs` expected remote MCP count and `remote.test.ts`, `api.test.ts`, `mcp.test.ts`, docs and playbook counts if registry changes. `docs/PHASE_14_HANDOFF.md` says 920 tools, consistent with current registry.
10. **Admin/edge verification.** Admin production build was absent; build it and verify headers/auth flows before launch (SEC-09). Verify production `WEB_ORIGIN`/`ALLOWED_ORIGIN`/`API_URL` domain alignment between `apps/api/wrangler.toml` (production web origin is a workers.dev URL) and `apps/mcp-server/wrangler.toml` (`https://api.utilora.com`, `https://utilora.com`).
11. **Remote MCP limitations (documented, not bugs):** no OAuth/PKCE/dynamic client registration, no sessions (stateless), bearer key per request, 4 MB body cap, no idempotency header forwarding, returns raw API JSON text. Production Worker/third-party client compatibility unverified.
12. **Local R2 not configured in repo:** `apps/api/wrangler.toml` has D1 only; default local API honestly returns `503 STORAGE_NOT_CONFIGURED` for files/jobs. R2 job/file behavior was verified only via fake/emulated bucket; real R2 remains unverified.

## 6. Developer ecosystem commands (reproducible)

```bash
# Requested developer/infrastructure suite
./node_modules/.bin/vitest run apps/api/api.test.ts apps/mcp-server/mcp.test.ts \
  apps/mcp-server/remote.test.ts tests/phase2-foundation.test.ts \
  tests/phase2-tooling.test.ts tests/phase2-workflows.test.ts tests/phase3-cli.test.ts \
  packages/sdk-typescript/client.test.ts packages/cli/cli.test.ts
# → 9 files, 60 tests passed

./node_modules/.bin/vitest run tests/phase4-cli.test.ts       # → 1 file, 2 tests passed
PYTHONPATH=sdks/python python3 -m unittest discover -s sdks/python/tests -v  # → 2 tests passed
node scripts/check-boundaries.mjs                              # → 26 packages OK

# verify-workers needs a working pnpm; environment shim:
mkdir -p <tmp>/bin && printf '#!/bin/sh\nexec corepack pnpm "$@"\n' > <tmp>/bin/pnpm && chmod +x <tmp>/bin/pnpm
PATH="<tmp>/bin:$PATH" node scripts/verify-workers.mjs         # → API + remote MCP verified

# Inventory (examples)
node --experimental-strip-types --input-type=module -e '...registry counts...'
node --experimental-strip-types packages/cli/index.ts tools list   # → 920 entries
node --experimental-strip-types packages/cli/index.ts pdf --help   # → 6 commands
node --experimental-strip-types packages/cli/index.ts image --help # → 9 commands
```

Live Wrangler/SDK probes were run in temporary state directories and cleaned up; they did not modify repository files. The temporary R2 Wrangler config and local D1/R2 state existed only outside the workspace.

## 7. Honest conclusion

The developer ecosystem is **substantially implemented and testable**: API auth/scopes/quotas/idempotency/file ownership, local and remote MCP initialization and execution, both thin SDK clients, CLI local PDF/image commands, and R2-missing honesty all work in executed local flows. **It is not yet internally consistent enough to call verified complete**: three high-severity issues (remote regex DoS, `pdf_compress` remote rasterize failure, dependency audit) plus job kill-switch/credit defects and widespread over-advertising of remote tool reach must be corrected before a production launch claiming secure, honest developer infrastructure.

## Post-audit update (Phase 14 remediation)

`pdf_compress` was reclassified as local-only after remediation (its Canvas/PDF.js rasterization mode cannot execute in Workers), reducing the remote API surface from 833 to **832** tools and remote MCP from 836 to **839** entries (832 tools + 7 discovery helpers). Local MCP is **927** entries (920 tools + 7 discovery). Generated TypeScript/Python PDF SDK metadata was regenerated and now matches the live registry; local-only tools are 88 (73 image + 14 PDF including `pdf_compress` + `developer_api`). Developer portal/agent/tool pages and playground now filter by `platforms.includes("api")` and show honest local-only boundaries. Security fixes are tracked in `docs/launch-findings.json`.
