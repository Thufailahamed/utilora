# Phase 3 Handoff

**From:** Phase 2 processing infrastructure  
**Date:** 2026-12-21  
**Read first:** [Phase 2 report](PHASE_2_REPORT.md) · [Phase 2 test report](PHASE_2_TEST_REPORT.md) · [Phase 2 architecture audit](PHASE_2_ARCHITECTURE_AUDIT.md) · [Roadmap](ROADMAP.md) · [Implementation checklist](PHASE_2_IMPLEMENTATION_CHECKLIST.md) · [ADDING_A_TOOL](ADDING_A_TOOL.md) · [TOOL_IMPLEMENTATION_TEMPLATES](TOOL_IMPLEMENTATION_TEMPLATES.md).

## 1. What is ready for Phase 3

- **Registry/contracts:** 26 published tools (12 foundation + 14 Phase 2 processing references) across 9 live categories and 30 populated subcategory routes; additive `processing` hints; structured file input (`fileId` or inline `bytes`) and file output metadata refs; dynamic heavy engine imports; all examples validated/executed; processing metadata drives admin matrix and UI.
- **Execution layer:** `@utilora/tool-runtime` lifecycle/progress/cancellation/timeout/retry/validation/file hooks/payload-free metrics; `@utilora/processing-router` capabilities + local-first routing; `@utilora/worker-runtime` pool/protocol/transferables/cancel/crash recovery/inline fallback; `@utilora/wasm-runtime` lazy registry/cache/capabilities/worker bridge. Web workbench routes non-file tools through a local Worker with inline fallback; file tools run locally with structured temp file refs.
- **File layer:** `@utilora/file-core` universal file model, signature/format detection, policies, safe names, memory/OPFS+IndexedDB/Node temp stores, download manager/object URL revocation, browser client readers; `@utilora/batch-engine` and `@utilora/tool-transfer`; website components (`components/processing/*`) for file selection/validation, previews, progress, result summaries, batch + ZIP download, transfers and temp/capability settings, all on the existing design system.
- **Engines:** pdf-lib structural PDF engine; image engine (Canvas browser + pure PNG/JPEG Node/Worker codecs); text/data engines (encoding, Unicode, safe JSON/XML/CSV, tabular operations); archive engine (safe ZIP/GZIP); calculator engine (restricted parser/Decimal/stats/units); media engine (metadata + WAV trim). Each has unit tests and documented capabilities/limitations.
- **Workflow:** validated DAG runner with typed bindings, cycles/unknown tools/mapping checks, conditions, credit/step/time/parallel budgets, permissions, partial results, cancellation, intermediate temp cleanup; 3 working reference workflows (JSON checksum, image resize/compress, PDF extract/rotate).
- **Remote/API:** migration `0005_processing.sql`; scoped R2-backed uploads/downloads/delete and reference jobs with idempotency, credits, owner isolation, TTL cleanup, honest `STORAGE_NOT_CONFIGURED`; direct execute structured file refs/output refs; admin `/processing` monitoring. Reference jobs intentionally only run Worker-feasible tools synchronously; heavy workloads are rejected pending isolated compute design.
- **MCP/SDK/CLI:** registry tools auto-register in local/remote MCP (29 incl. 3 discovery); CLI/SDK generic execution works with new engines; structured file refs documented for REST/jobs with small inline fallback.
- **Developer productivity:** 14 templates, `pnpm utilora:create-tool` unpublished scaffold generator with overwrite/duplication protection, updated `ADDING_A_TOOL.md`, docs for every engine/system.
- **Admin:** `/processing` derives engine matrix from registry and reads real aggregate file/job counts via `/api/v1/admin/processing`; no fabricated stats/payloads.

## 2. How to add a Phase 3 tool quickly

1. Pick contract metadata (id/slug/category/topics) from `packages/tool-registry/categories.ts`.
2. Scaffold: `pnpm utilora:create-tool --name "..." --category pdf --template pdf` (or image/text/data/calculator/etc.); draft files are not published/registered automatically.
3. Implement engine logic in the matching `packages/*-engine` (add tests there) instead of inside the registry; reuse `@utilora/file-core` for validation/temp/export and `@utilora/tool-runtime` context.
4. Add registry definition in `packages/tool-registry/index.ts` with Zod schemas, example/exampleOutput (`examples.ts` + `fixtures.ts` if needed), fields, topics, platforms/environments and `processing` hints (dynamic import heavy libs inside `execute`; accept `fileId`/`bytes` via `withFileSource` pattern; use `emitToolFile` helper or equivalent).
5. Add `tool-ui.ts` config + result renderer/export case using existing processing components; add transfer mappings in `packages/tool-transfer` only for real targets; allow batch panel when single-file; ensure 16 MB/policy limits and error messages.
6. Add unit tests (valid/invalid/malicious/cancel/limits/files) and E2E if UI changed. Run full verification (see below), regenerate `docs/PAGE_INVENTORY.md`, update current docs/benchmarks and phase report/checklist. Never publish placeholders/fake stats/unauthorized services.

## 3. Known gotchas / engineering notes

- **Strict CSP + Zod:** registry calls `z.config({ jitless: true })`; keep this to avoid Zod JIT `new Function`/eval CSP errors (Firefox caught this). Do not add `'unsafe-eval'`. CSP now includes `frame-src 'self' blob:` and `media-src 'self' blob:` for local previews; worker uses `worker-src 'self'`; COOP/COEP intentionally not enabled.
- **Worker limits:** website Worker executes pure non-file tools; file tools keep structured temporary refs on the main thread. If moving file tools to workers, pass bytes via transferables or shared temp store carefully and preserve output metadata/preferReferences. Worker script failure/offline falls back inline (tested offline).
- **PDF:** pdf-lib does not encrypt/decrypt/compress/extract text/render; password-protected PDFs are rejected. Previews use browser-native iframe viewer; thumbnails/rendering need PDF.js or similar evaluated behind lazy worker with bundle/perf budget.
- **Image:** browser path supports WebP encode and extra input decoders via Canvas; Node/Worker pure path supports PNG (non-interlaced; bits 1/2/4/8/16; palette/tRNS) and JPEG via jpeg-js; WebP encode only browser; animated images first frame only; EXIF metadata not preserved after re-encode.
- **Archive:** ZIP classic (not ZIP64), encrypted entries rejected, nested archives skipped by default, GZIP streaming limit; keep `inspectZip` preflight before any decompression.
- **Remote API:** requires configuring `FILES` R2 binding plus D1 migration `0005_processing.sql`; tests use in-memory fake R2. Reference jobs execute synchronously in Worker request path and reject heavy tools; production needs approved queue/isolated compute design for real heavy workloads. Never bypass scopes/ownership/TTL or return public bucket URLs.
- **File refs in API:** `fileId` resolution checks D1 ownership + expiry; structured refs require `FILES`; no R2 = small inline bytes only (<=4 MB request body overall). Job inputs are not stored in D1; results in R2 expire (60 min).
- **Large bundle:** tool pages initial JS is ~1.03 MB raw / ~322 KB gzip-9; don't add eager heavy imports to registry/tool-ui/processing components. Dynamic import engines inside execute. Consider splitting tool-ui configs/result renderers per tool or worker/engine chunk auditing in Phase 3.
- **Playwright under load:** host contention can cause timeouts; config uses 3 workers/60s test timeout, responsive test 300s. Run `pnpm test:e2e` with `UTILORA_CHROME_PATH` and `pnpm test:e2e:compat` for Firefox/WebKit Phase 2 suite. Service workers/offline tests are timing-sensitive.
- **Mobile:** `apps/mobile` was minimally filtered to `mobileRegistry` (iOS platform tools = 12) so registry growth doesn't misrepresent offline capability; native work remains deferred. Run mobile typecheck/export when shared registry/runtime changes.
- **Scaffolding:** generator rejects existing live registry ids and refuses overwrite without `--force`; generated drafts are not in the live registry. `--output-root` is for tests.

## 4. Remaining limitations/blocked items carried into Phase 3

- No production/staging deployment, real R2/D1 production config, paid compute, live ads/payments/auth accounts/OAuth MCP/self-service API keys, package publication/app-store submission; legal/privacy review pending.
- Deferred engines: PDF compression/rendering/thumbnails/OCR/encryption/forms/annotations/signatures/office conversion/repair/text extraction; image AI/background removal/upscaling/filters/object removal/layers/advanced color; media transcode/FFmpeg.wasm/WebM parse; office doc parsing/generation; full catalogs (50 PDF, 80 image, hundreds calculators etc.).
- Workflow UI only runs JSON checksum; image/PDF workflows are engine-tested and ready for future runner UI.
- Unverified: Edge, physical Android/iPhone Safari, manual screen-reader/zoom audits, production MCP/R2, real external MCP clients, OpenNext Worker rebuilds in Phase 2, OPFS browser temp store E2E, detailed memory profiling.
- Security hardening ideas: worker-based timeout isolation for user regexes, fuzzing parsers/archives, per-key quotas/operator identities, production CSP/consent/legal review, queue isolation/cost controls for remote processing.

## 5. Phase 3 suggested order

1. **PDF catalog expansion** using `@utilora/pdf-engine` + templates + UI (page reorder/delete/merge/create/rotate/extract/info already foundations; add page numbers, metadata editing, image/text embedding tools, document generation boundaries; evaluate PDF.js/OCR/compression only with real benchmark/licensing checks).
2. **Image/text/data/calculator tool expansion** reusing image/text/data/calculator engines and processing UI; add batch/result refinements.
3. **Platform hardening:** configure/verify real R2 + production D1/secrets with approval, design heavy remote compute queue/isolated service, real auth/OAuth MCP/self-service keys, bundle performance optimization, full browser/device/accessibility testing.
4. **Workflow/transfer UI:** expose image/PDF workflows in the web runner/templates and workflow result previews/downloads using existing transfer/temp store.
5. **Continue quality gates** from AGENTS.md every increment; record real evidence and honest unverified items.
