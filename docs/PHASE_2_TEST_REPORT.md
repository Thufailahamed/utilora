# Phase 2 Test Report

**Date:** 2026-12-21  
**Environment:** macOS 25.5.0 arm64 (Apple M5, 10 logical cores, 16 GB RAM), Node v24.16.0, pnpm 10.30.0, TypeScript 5.9.3, Next.js 16.5.3, Playwright 1.66.1, Google Chrome 159.0.8154.108 (system executable), Playwright bundled Firefox, Playwright WebKit 27.2, Python 3.15.2. The host was running other workloads during the final verification pass; the full default E2E suite was run with 3 workers and a 60s per-test timeout after a 5-worker run under host load hit infrastructure timeouts (see Notes).

## Verification results

| Check                          | Command                                                                           | Result                                                                                                                                                       |
| ------------------------------ | --------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| TypeScript strict typecheck    | `pnpm typecheck`                                                                  | **PASS** — 25/25 tasks                                                                                                                                       |
| ESLint                         | `pnpm lint`                                                                       | **PASS**                                                                                                                                                     |
| Prettier                       | `pnpm format:check`                                                               | **PASS** — all matched files formatted                                                                                                                       |
| Workspace boundaries/cycles    | `pnpm check:boundaries`                                                           | **PASS** — 26 packages, no app imports in packages, no cycles                                                                                                |
| Unit/integration (Vitest)      | `pnpm test`                                                                       | **PASS** — 12 files, **116 tests** (was 60 before Phase 2; 44 core + 30 foundation + 7 workflow + 3 tooling + existing domain/API/MCP/CLI/SDK/product tests) |
| Python SDK tests               | `PYTHONPATH=sdks/python python3 -m unittest discover -s sdks/python/tests`        | **PASS** — 2 tests                                                                                                                                           |
| Python accounting/SQLite tests | `python3 -m unittest discover -s tests -p 'test_*.py'`                            | **PASS** — 1 test                                                                                                                                            |
| Registry validation            | Node strip-types `validateRegistry()`                                             | **PASS** — 26 tools, 9 live categories, 30 populated subcategory routes, 8 collections; all 26 examples execute in Node                                      |
| Web production build           | `pnpm --filter @utilora/web build`                                                | **PASS** — compiled; **233 static pages** generated                                                                                                          |
| Admin production build         | `pnpm --filter @utilora/admin build`                                              | **PASS** — compiled; **32 pages** generated                                                                                                                  |
| API Worker bundle              | `pnpm --filter @utilora/api build` (wrangler dry-run)                             | **PASS** — 2,597.02 KiB raw / 531.25 KiB gzip; no deploy                                                                                                     |
| Mobile compatibility           | `pnpm --filter @utilora/mobile typecheck` + `pnpm --filter @utilora/mobile build` | **PASS** — Expo export iOS+Android Hermes bundles 4.8 MB each; preserved 12 iOS-declared tools via `mobileRegistry`; no new native features                  |
| Page inventory                 | `node scripts/generate-page-inventory.mjs`                                        | **PASS** — 263 entries written to `docs/page-inventory.json` / `docs/PAGE_INVENTORY.md`                                                                      |
| Browser E2E default            | `UTILORA_CHROME_PATH=... pnpm test:e2e`                                           | **PASS** — **86/86** across Chromium desktop + mobile emulation (43 each)                                                                                    |
| Browser E2E compatibility      | `pnpm test:e2e:compat`                                                            | **PASS** — **20/20** across Playwright Firefox (10) + WebKit (10) running Phase 2 suite                                                                      |
| Node benchmarks                | `node --experimental-strip-types scripts/benchmarks.ts`                           | **PASS** — 24 measurements written to `docs/benchmarks/processing-benchmarks.json`                                                                           |
| Browser benchmarks             | `node scripts/browser-benchmarks.mjs` against production `next start`             | **PASS** — bundles/navigation/interactions written to `docs/benchmarks/browser-benchmarks.json`                                                              |
| CLI new engine execution       | `tests/phase2-tooling.test.ts`                                                    | **PASS** — `csv_to_json` via CLI Node strip-types                                                                                                            |
| Local MCP new engine           | `apps/mcp-server/mcp.test.ts`                                                     | **PASS** — lists 29 tools (26 tools + 3 discovery), executes percentage + csv_to_json                                                                        |
| Remote MCP protocol            | `apps/mcp-server/remote.test.ts`                                                  | **PASS** — lists 29 tools, delegates execution to mocked authorized API                                                                                      |
| API remote processing          | `apps/api/api.test.ts`                                                            | **PASS** — 8 tests incl. fake R2 uploads/downloads/ownership/scopes/signature mismatch/jobs/idempotency/cross-account failure/admin summary                  |

## Unit/integration coverage added (116 total)

- **Runtime:** lifecycle order (`validating → preparing → queued → processing → finalizing → completed`), progress/observer payload-free history/metrics, invalid input failure, cancellation; existing runtime tests preserved.
- **Router:** local-first decisions, worker/WASM/native targets, missing capabilities never auto-upload, consent/offline/entitlement/privacy blockers, capability detection, concurrency/memory budgets.
- **Workers:** bounded concurrency peak, queue, progress, cancellation of running/queued tasks, worker crash recovery, inline fallback, unavailable-worker error, worker-side task protocol success/error/cancel.
- **WASM:** lazy load + cache hit (single load), version registration, missing export error, unavailable WASM, threads unavailable, worker bridge delegation.
- **File core:** signature detection vs misleading names/MIME, validation policies, SVG/XML safety, safe filenames/capabilities, memory ownership/quotas/expiry, Node temp store + allowed-directory traversal rejection, download manager single/ZIP/object URL revocation.
- **Text/data:** encoding conversions incl. BOM/UTF-16/Windows-1252, line endings, Unicode counts/transforms, safe CSV/JSON/XML parsing, prototype keys, CSV formula neutralization, regex safety, CSV/JSON conversion, filter/sort/dedupe/map/aggregate/summary/schema validation, flattening.
- **Archive:** ZIP create/inspect/extract, duplicate entry naming, path traversal rejection (raw malicious ZIP), compression-ratio bomb rejection, GZIP round-trip and hard output limit.
- **Calculator:** expressions/precedence/scientific notation/degrees/variables, domain errors, injection rejections (`alert(1)`, `globalThis`), overlong input, Decimal precision/rounding modes, statistics, unit conversion errors.
- **Image:** PNG round-trip, inspect, crop/rotate/flip, bilinear resize progress, JPEG encode/decode path, convert/transform pipeline.
- **PDF:** create 3-page PDF, inspect metadata/pages, extract range, rotate, reorder, invalid range, encrypted marker rejection, invalid PDF rejection.
- **Media:** WAV metadata/duration/bitrate, WAV trim and trimmed metadata, invalid range/media rejection.
- **Batch:** concurrency peak, partial success, item progress, retryable error, retry failed merging, cancellation preserving completed items.
- **Transfers/workflows:** owner-scoped expiring transfer store, compatible target discovery, prepare input (`fileId`/legacy bytes/text), validation errors (cycles, unknown tools, bad outputs, budgets, permissions, undefined inputs), reference workflow execution for JSON checksum, image resize/compress (real file store + intermediate cleanup), PDF extract/rotate (real PDF output inspection), condition skip, credit budget exceeded, cancellation, structured file tools (ZIP creator with mixed bytes/fileId, image resize; invalid media).
- **Tooling/API/MCP/CLI:** generator creates files in temp output root, dry-run, overwrite refusal, validation failures, existing id rejection, no live registry mutation, all 14 templates available; CLI csv_to_json; local MCP csv_to_json; API uploads/downloads/jobs with fake R2.

## Browser E2E evidence

### Default Chromium desktop + mobile emulation (`pnpm test:e2e`)

- **86/86 tests passed** in 2.9 minutes (`timeout 60s`, 3 workers) on the final build.
- Coverage includes: all route sweep routes (incl. 14 new tool routes and 10 new subcategory routes), unknown 404s, unpublished category noindex (`/audio`,`/games`,`/career`,`/wellness`), published `/pdf`/`/video` indexable with tools, JSON-LD, PWA/offline subcategory, offline visited tool with worker fallback (falls back inline when worker script unavailable), tools directory URL filters (24 cards per page of 26 total tools; Developer filter 4; JSON search within Developer), search, command palette, mobile drawer, workspace collections/local files/projects/downloads, workflows, settings, developer portal/playground/Agent Hub, auth boundaries, ads-inactive boundary, broken internal links, responsive overflow 15 paths × 9 widths × 2 projects, axe scans (8 existing routes + Phase 2 axe/responsive test across 4 Phase 2 paths + rendered result, both projects).
- Phase 2 suite (10 tests per project): image resize preview/zoom/download/real size; PDF extract preview iframe/download; invalid PDF validation error; ZIP create/download/inspect; CSV→JSON download and text encoding conversion; media metadata + audio preview; tool-to-tool transfer with explicit confirmation then compress; batch 2 PNG files with progress/results and ZIP export; non-file tool executes in a local Web Worker (result meta asserts Worker); axe + 390×844 overflow on Phase 2 pages + result.

### Firefox + WebKit compatibility (`pnpm test:e2e:compat`)

- **20/20 tests passed** (10 Firefox + 10 WebKit, Phase 2 suite) in 18.4s first run and 29.4s final run under host load.
- Validates image/PDF/ZIP/data/media/encoding/transfer/batch/Worker/preview/download/axe/responsive behavior outside Chromium. Firefox initially exposed a CSP console error from Zod JIT `new Function`; fixed by `z.config({ jitless: true })` in the registry (strict CSP without `'unsafe-eval'`), after which Firefox passes cleanly.

### Unverified browsers/configurations

- Microsoft Edge, physical Android Chrome, physical iPhone/iOS Safari, Safari macOS app manual run, 400% zoom/manual screen-reader (VoiceOver/TalkBack/NVDA) audits, pixel-level PDF viewer rendering fidelity across browsers, production CDN/edge latency. Playwright WebKit is an engine proxy, not an iOS device/Safari app test. See `docs/BROWSER_COMPATIBILITY.md`.

## Performance evidence

Final Node engine measurements (`docs/benchmarks/processing-benchmarks.json`, Apple M5, Node 24.16.0, 5 iterations):

- PDF inspect/extract/rotate 10-page doc: median **~0.5–0.8 ms**.
- Image 1024×768: PNG decode **~32 ms**, resize **~4 ms**, PNG encode **~56 ms**, JPEG encode **~34 ms**.
- Archive: create/extract 20-file ZIP **~2–4 ms**; inspect **<0.1 ms**; GZIP compress 1 MB random **~32 ms**, decompress **~0.9 ms**.
- Data: parse 5,000-row CSV **~6 ms**; sort+summarize **~12 ms**.
- Text: count 200 KB Unicode **~66 ms**; UTF-8→UTF-16LE **~2 ms**.
- Calculator: 1,000 expressions **~5 ms**; stats 10,000 values **~6 ms**.
- Media: inspect/trim 10 s WAV **~0.02 ms**.
- Batch: 12 image resizes concurrency 2 **~101 ms** median.

Final browser benchmarks (`docs/benchmarks/browser-benchmarks.json`, Chrome 159, production build):

- Initial same-origin JS in HTML: `/` 846,571 raw / 263,543 gzip-9; `/tools` 844,659 / 262,059; tool pages incl. new image/PDF pages 1,033,023 raw / 321,585 gzip-9 (19 script tags). Exact table in `docs/PROCESSING_BENCHMARKS.md`.
- Observed click→result (Playwright overhead included): Word counter via Worker ~180–190 ms (runtime 2 ms), CSV→JSON via Worker ~130 ms (runtime 6–8 ms), image resizer ~130 ms (runtime ~32 ms), PDF extractor ~115 ms (runtime ~45–56 ms).
- Worker execution verified by result meta "Processed in a local Web Worker".
- No remote latency/cost measured (no R2/production deployment). Memory profiling not instrumented.

## Notes and limitations

- The host machine had high unrelated load during one 5-worker E2E run, causing browser/server timeouts (75/86). The Playwright config now uses 3 workers and a 60s per-test timeout; the final run passed **86/86**. Under heavy load, increasing timeouts/reducing workers may be needed.
- Browser bundle sizes are large (~1.03 MB raw / ~322 KB gzip js on tool pages) and should be optimized in a future performance pass (route-specific config splitting, worker/engine chunk auditing, dependency size review). This was measured, not hidden.
- R2 jobs/uploads are tested against an in-memory fake bucket only; production deployment/R2 binding, Queues/isolated compute, real external MCP clients and OAuth MCP remain unverified/unconfigured.
- Mobile native simulator/device testing was not rerun (native track deferred); mobile typecheck/export passed and preserved UI counts are filtered to iOS-declared tools.
- OpenNext Worker builds (`build:worker`) were not rerun in Phase 2; standard production web/admin builds and API Wrangler dry-run passed. Phase 1 OpenNext build results remain historical.
- Browser OPFS/IndexedDB temporary store adapter (`createBrowserTempStore`) is unit-design covered through shared code paths but not E2E exercised; web workbench uses the in-memory store with verified cleanup/TTL/Settings clearing. Node temp store is unit-tested.
- Workflow reference workflows (image/PDF) are exercised through engine tests; the website workflow UI still runs the JSON checksum workflow. General visual workflow editor/runner UI is deferred.
- PDF thumbnails/rasterization, OCR, compression, encryption, forms, signatures, Office parsing, audio/video transcoding, background removal/AI upscaling, and heavy remote compute are intentionally deferred and documented in `PHASE_3_HANDOFF.md`.

## Web tool layout review

The registry-driven browser test covers processing controls and checks for clipped buttons on narrow and wide screens. See the [verification record](PHASE_1_TEST_REPORT.md#web-tool-layout-review) for checks and remaining coverage.
