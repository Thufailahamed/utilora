# Phase 2 Implementation Checklist

Persistent working checklist for the Phase 2 processing foundation. Status is updated as milestones complete. Final status: all listed items completed with the documented limitations in `PHASE_2_REPORT.md`; verified evidence in `PHASE_2_TEST_REPORT.md`.

## Milestone A — Audit & contracts

- [x] Inspect registry, runtime, adapters, workflow, web UI, API, MCP, admin, tests and docs
- [x] Write `docs/PHASE_2_ARCHITECTURE_AUDIT.md`
- [x] Establish package boundaries and dependency licenses
- [x] Add processing metadata to registry and runtime types

## Milestone B — Execution infrastructure

- [x] Upgrade `@utilora/tool-runtime` lifecycle, errors, progress, cancellation, timeout, retries, history, metrics
- [x] Implement `@utilora/processing-router` capability detection and local-first routing
- [x] Implement `@utilora/worker-runtime` pool/protocol/transferables/cancellation/crash recovery
- [x] Implement `@utilora/wasm-runtime` lazy module registry/versioning/cache/capabilities
- [x] Web worker script + workbench integration

## Milestone C — File infrastructure

- [x] `@utilora/file-core` universal file reference, format detection, validation policies, safe names, capability matrix
- [x] Temporary storage adapters (memory, browser IndexedDB, Node temp dir) with quotas/TTL/cleanup
- [x] Download/export manager (single, multi, ZIP, safe names, object URL revocation)
- [x] File selection UI (drag/drop, click, multiple, paste, validation, reorder, remove)
- [x] File preview infrastructure (image/PDF/text/JSON/CSV/audio/video, sanitization, lazy load)
- [x] Result components + download/export UI
- [x] `@utilora/batch-engine` + batch UI

## Milestone D — Shared engines

- [x] PDF engine (`pdf-lib`) + reference operations/tests
- [x] Image engine (pure raster, browser Canvas, pure PNG/JPEG codecs) + tests
- [x] Text engine (encoding, line endings, Unicode, safe parsers, regex safety) + tests
- [x] Data engine (tabular/structured parse/validate/filter/sort/dedupe/aggregate/convert) + tests
- [x] Archive engine (ZIP create/inspect/safe extract, GZIP, checksum, bomb/path protection) + tests
- [x] Calculator engine (restricted parser, decimal, stats, result contract) + tests
- [x] Media engine (metadata inspection, WAV trim, capabilities) + tests

## Milestone E — Connected execution

- [x] Tool-to-tool transfer store + compatible tool discovery + web integration
- [x] Workflow engine v2 + 3 reference workflows (JSON/checksum, image resize/compress, PDF extract/rotate)
- [x] Remote processing jobs/file uploads in API (D1 migration, R2 optional, ownership, expiry) + tests
- [x] MCP/API/SDK/CLI integration + structured file references where supported
- [x] Registry extension: 14 new reference tools with schemas, environments, processing metadata
- [x] Web tool UI configs/result renderers for new tools

## Milestone F — Developer productivity

- [x] Reusable processing UI components in existing design system
- [x] Tool templates (`templates/tools/...`)
- [x] Tool scaffolding CLI (`pnpm utilora:create-tool`)
- [x] Reference tools implemented and tested (PDF info/preview/extract/rotate; image resize/compress/convert/crop; ZIP create/inspect; checksum reuse; CSV↔JSON; text encoding; media metadata; image inspect reuse)

## Milestone G — Quality assurance

- [x] Security review + tests (malicious files, archives, SVG/XML, regex, prototype pollution, path traversal, ownership)
- [x] Browser compatibility testing (Chrome desktop + mobile emulation; others documented honestly)
- [x] Performance benchmarks script + recorded results
- [x] Admin processing monitoring page (real registry/API data only)
- [x] Documentation set (all Phase 2 docs) + update AGENTS.md, ADDING_A_TOOL.md, inventory
- [x] Phase 2 test report + Phase 2 report + Phase 3 handoff
- [x] Full verification: typecheck, lint, format, boundaries, tests, builds, mobile typecheck/export, Playwright, browser E2E
