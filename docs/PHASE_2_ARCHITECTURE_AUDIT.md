# Phase 2 Architecture Audit

**Date:** 2026-12-21  
**Scope:** Existing Utilora infrastructure inspected before Phase 2 changes. This audit is the baseline for the Phase 2 processing foundation and is updated with follow-up findings at the end.

## 1. What existed before Phase 2

| Area               | Existing implementation                                                                                                                                                                                                                                                   | Assessment                                                                                                                                                                                                          |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Canonical registry | `packages/tool-registry/index.ts` defines 12 tools in one file with Zod input/output schemas, examples, field descriptors, topics, aliases, limits, environments and platforms. `categories.ts` owns 20 categories (7 published) and `collections.ts` owns 8 collections. | Strong contract foundation. Single large file makes scaffolding harder. No engine/provider metadata or processing complexity hints. `bytes` is the only file input shape (JSON number arrays, 1 MB cap).            |
| Tool runtime       | `packages/tool-runtime/index.ts` validates environment, JSON byte limits, input/output Zod schemas, cancellation and wall-clock timeout. State callback events are `validating → preparing → processing → completed` or terminal failure.                                 | Good simple gateway. Missing queued/finalizing/interrupted states, structured error metadata, progress events, safe retry, batch execution, execution history/metrics, file resolvers and resource-limit overrides. |
| Platform adapters  | `packages/platform-adapters` has a small `FileReference` line-oriented shape (`bytes`, `localUri`, `remoteKey`) and browser/node file readers limited to 1 MB.                                                                                                            | No format detection, validation, safe names, temp storage, expiration, ownership or object URL lifecycle.                                                                                                           |
| Workflow engine    | `packages/workflow-engine` hard-codes one sequential workflow: JSON format → SHA-256.                                                                                                                                                                                     | No typed graph, dependency validation, cycle detection, parallel execution, conditions, budgets, permissions or file cleanup.                                                                                       |
| Browser execution  | Tool workbench executes every tool on the main thread with `@utilora/tool-runtime`.                                                                                                                                                                                       | No Web Worker framework, no OffscreenCanvas/WASM loading infrastructure, no capability detection or execution router. Heavy future tools would block the UI.                                                        |
| File UI            | Generic per-field file input in `tool/workbench.tsx`, 1 MB `File.arrayBuffer()` → number[] and dropzone.                                                                                                                                                                  | No reusable file selection/validation status/cards/thumbnails, no file list, no batch or preview infrastructure. Existing down-stream file tools would duplicate UI.                                                |
| Results/export     | Tool-specific `result-renderers.tsx` plus `getResultExport` and blob downloads inside the workbench.                                                                                                                                                                      | Limited to 12 reference tools. No reusable result contract, preview modal, before/after, ZIP export, download manager or transfer to another tool.                                                                  |
| API                | `apps/api` Hono Worker with D1 migrations for keys, accounts, quota reservation, executions, feedback, flags. Registry tools execute on the Worker for authenticated callers.                                                                                             | No structured remote file uploads/jobs, no R2 storage adapter, no processing engine matrix or job cancellation/expiry. Inline byte inputs are limited by the 4 MB request cap.                                      |
| MCP                | `apps/mcp-server` official SDK stdio server and Streamable HTTP Worker delegating to REST.                                                                                                                                                                                | Tools auto-register from registry; remote MCP correctly delegates authorization. No file reference resolution or processing engine tool metadata.                                                                   |
| SDK/CLI            | TypeScript/Python REST clients and CLI execute registry tools.                                                                                                                                                                                                            | Registry-driven, no specific file-ref helpers.                                                                                                                                                                      |
| Admin              | Next.js admin with registry explorers, publication audit and SEO audit derived from registry; API proxies for flags/feedback/keys.                                                                                                                                        | No processing engine/capability page, job/storage visibility or engine availability reporting.                                                                                                                      |
| Cloudflare         | API Worker + D1, OpenNext web/admin Workers, remote MCP Worker, wrangler configs, disposable local verification scripts.                                                                                                                                                  | No R2 bucket binding, queue/workflow binding or remote job contract. D1 is the only stateful backend.                                                                                                               |
| Security/privacy   | CSP strict, script-src self, worker-src 'self', ads gated off. API scopes/quota/idempotency. Local storage consent boundaries.                                                                                                                                            | Good baseline. No file signature validation, archive bomb protection, SVG sanitization, regex safety or transfer ownership model.                                                                                   |
| Tests              | Vitest 60 tests (core/runtime/registry, API with SQLite D1 shim, MCP, admin audit, product rules, SDK/CLI), Playwright desktop+mobile specs, Python SDK tests.                                                                                                            | Strong baseline. No engine-level fixtures, format detection, worker/WASM/router, batch, archive safety, transfer/workflow graph or processing UI E2E.                                                               |

## 2. Architectural weaknesses found

1. **No shared processing layer between registry and tools.** Any new PDF/image/text/file tool would either put binary processing into the registry file or duplicate adapters in web/API/MCP.
2. **File model is too thin.** `FileReference` has no detected format, safe filename, storage location, owner, temporary/expiry marker, source or checksum; `bytes` arrays are trusted without signature checks.
3. **Execution is main-thread-only and single-state.** No Worker/WASM path, no granular progress or indeterminate progress flag, no queued/finalizing/interrupted lifecycle, no retries or batch orchestration.
4. **No capability detection or routing policy.** Future tools cannot choose main thread / worker / WASM / browser-native / Node / remote based on capabilities, size, privacy and authorization.
5. **No temporary storage or cleanup system.** Object URLs, in-memory byte arrays and workspace IndexedDB files have no shared TTL, quota, ownership or cancellation cleanup.
6. **No reusable result, preview, download or transfer system.** Each new tool would build its own result UI and download logic. Tool-to-tool handoff is not possible without re-selecting files.
7. **Workflow engine is a hard-coded function.** Cannot express dependencies, typed mapping, partial failure, budgets or permissions.
8. **Remote processing is synchronous only.** No remote job contract, structured upload authorization, expiring refs, cleanup or R2 integration seam; no safe path to move future heavy workloads off Workers.
9. **Dependencies are static in the registry file.** QR/CSV/diff were lazily imported inside execute in Phase 1, but there is no engine-level lazy/WASM loading infrastructure or version registry.
10. **Testing and docs lag the required processing architecture.** No benchmarks, browser compatibility matrix, tool scaffolding or engine documentation.

## 3. Architectural decisions for Phase 2

- Keep `@utilora/tool-registry` as the single contract source. Extend it additively with processing metadata and 14 new reference tools (4 PDF, 4 image, 2 archive, 2 CSV/JSON conversion, 1 text encoding, 1 media inspector). Reuse existing `sha256_checksum` and `image_inspector` instead of duplicating them.
- Create focused shared packages with no upward app dependencies (checked by `pnpm check:boundaries`):
  - `@utilora/tool-runtime` (upgraded lifecycle, errors, retries, history/metrics, structured file resolver hook)
  - `@utilora/processing-router` (capability detection + local-first execution routing)
  - `@utilora/worker-runtime` (typed Web Worker protocol, pool, cancellation, crash recovery, inline fallback)
  - `@utilora/wasm-runtime` (lazy WASM module registry, versioning, caching, worker execution)
  - `@utilora/file-core` (universal file reference, format detection, validation, safe names, temp storage, downloads, previews contract)
  - `@utilora/archive-engine` (safe ZIP/GZIP/checksum)
  - `@utilora/text-engine` (encoding, line endings, Unicode text, safe CSV/JSON/XML parsing, regex safety)
  - `@utilora/data-engine` (tabular/structured data conversion and operations)
  - `@utilora/calculator-engine` (restricted expression parser, decimal arithmetic, stats, calculation result contract)
  - `@utilora/pdf-engine` (pdf-lib based structural PDF operations)
  - `@utilora/image-engine` (pure raster operations + browser Canvas and Node/Worker PNG/JPEG codecs)
  - `@utilora/media-engine` (container metadata, WAV trim, media capability detection)
  - `@utilora/batch-engine` (bounded concurrency, partial success, retries, progress, cancellation)
  - `@utilora/tool-transfer` (owned expiring transfer store + compatibility mapping)
  - `@utilora/workflow-engine` (upgraded typed DAG execution)
- Add web UI infrastructure under `apps/web/components/processing`, `apps/web/lib` and `apps/web/app/...` using the existing neutral-ink + lime design system and existing CSS classes/patterns. No new palette or font.
- Add API migration `0005_processing.sql` for remote job records and authorized temporary files, with optional R2 binding and honest `STORAGE_NOT_CONFIGURED` responses when R2 is absent.
- Third-party additions (all verified locally): `pdf-lib` (MIT), `fflate` (MIT), `jpeg-js` (BSD-3-Clause). Everything else is built on platform APIs (`CompressionStream`, Canvas/OffscreenCanvas, WebAssembly, Web Workers, IndexedDB, `node:fs`).
- Privacy: all reference tools run locally in the browser (byte arrays stay in memory), no reference tool requires remote upload, transfer store is local and ownership-scoped, no analytics payloads.
- Worker/WASM headers: strict CSP `worker-src 'self'` already exists and is compatible; no COOP/COEP global headers are added because SharedArrayBuffer threading is optional and cross-origin isolation would affect ads/auth; single-thread fallback is the default.

## 4. Resolved Phase 0/Phase 1 dependencies

- Registry/tool contracts remain stable; existing URLs, slugs and tool IDs are preserved.
- Existing ads-off CSP and consent boundaries are preserved.
- The preserved mobile app is not modified; new tools declare platforms without `ios`/`android` because native processing is deferred. Mobile typecheck/export is run only to ensure registry compatibility.
- Existing documentation references to “12 tools” are updated where they describe current live state; historical phase reports remain historical records.

## 5. Dependencies introduced and licenses

| Package   | Version | License      | Use                                                                                |
| --------- | ------- | ------------ | ---------------------------------------------------------------------------------- |
| `pdf-lib` | 1.17.1  | MIT          | PDF load/inspect/create/extract/rotate/reorder/serialize                           |
| `fflate`  | 0.8.4   | MIT          | Pure JS deflate/inflate for ZIP, GZIP, PNG compression (works browser/Worker/Node) |
| `jpeg-js` | 0.4.4   | BSD-3-Clause | Pure JS JPEG decode/encode in Node/Worker execution path                           |

No FFmpeg.wasm, OCR, AI or heavy media bundles are installed or loaded.

## 6. Follow-up findings after implementation

(Updated in `docs/PHASE_2_REPORT.md` with what was completed, measured, deferred or unverified.)
