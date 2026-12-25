# Phase 4 Handoff

**From:** Phase 3 — PDF toolkit, document processing and agent capabilities  
**Date:** 2026-12-21  
**Read first:** [Phase 3 report](PHASE_3_REPORT.md) · [PDF capability matrix](PDF_CAPABILITY_MATRIX.md) · [PDF architecture](PDF_ARCHITECTURE.md) · [PDF test report](PDF_TEST_REPORT.md) · [PDF engine](PDF_ENGINE.md) · [PDF library licenses](PDF_LIBRARY_LICENSES.md) · [Roadmap](ROADMAP.md) · [AGENTS.md](../AGENTS.md).

## 1. What is ready

- **47 published PDF tools** (46/50 target + `pdf_page_previewer`) in the canonical registry, all with website pages, examples, automated tests, SEO copy/FAQs and docs. 4 target tools are intentionally unpublished: HEIC→PDF, Word/Excel/PowerPoint→PDF.
- **Shared engine:** `@utilora/pdf-engine` 17 modules (validation, page ops/plans, creation, images-to-PDF, PDF.js text/render/images, overlays, editor/annotations/signatures/forms/flatten, AES encryption/unlock, compression/target-size, secure raster redaction, OCR, editable Office export, inspection, repair, comparison) with capabilities manifest and documented limits.
- **Website UX:** dedicated `/pdf` homepage (search, real counts, groups, recent/favorites, workflows, deferred boundaries, FAQ/JSON-LD, inert ad slots); visual page organizer shared across 9 tools; editor/annotate/sign/redact/forms/compare/watermark image upload workspaces; generic + specialized PDF result renderers; legacy redirects `/pdf/pdf-inspector → /pdf/info`, `/pdf/pdf-page-extractor → /pdf/extract-pages`, `/pdf/pdf-page-rotator → /pdf/rotate`.
- **Developer/agent surfaces:** local MCP 72 tools (69+3 discovery), remote MCP 59 (56 API-listed+3), REST API filters 13 non-Worker-feasible PDF tools out of remote exposure, generated TS/Python PDF schema manifests (`scripts/generate-pdf-sdk-types.ts`), CLI `utilora pdf merge|split|rotate|compress|info|extract-text` with overwrite protection, 5 engine workflows, PDF transfer mappings, admin `/processing` PDF monitoring table with feature-flag state.
- **Quality gates green:** typecheck 25/25, lint, format, boundaries, 187 Vitest tests, 97 E2E passed/7 skipped/0 failed (Chrome desktop+mobile), 20/20 Firefox+WebKit Phase 2 compat, web build (365 pages), admin build, API dry-run, mobile typecheck+export, Poppler independent validation, 25 screenshots, benchmarks.

## 2. Key files and gotchas

- **Engine:** `packages/pdf-engine/*.ts` (`index.ts` re-exports; heavy libs loaded dynamically inside functions). `@napi-rs/canvas` is loaded via a webpack-ignored dynamic specifier and unavailable in Workers. Render-dependent functions return `RENDER_UNAVAILABLE` without canvas.
- **Registry:** `packages/tool-registry/pdf-tools.ts` (46 tools factory), `pdf-examples.ts`, `fixtures.ts`, `zod-setup.ts` (must be imported before any Zod schema creation to keep strict CSP jitless; module-level schemas created before `z.config({jitless:true})` caused a Firefox CSP eval failure). `index.ts` spreads `pdfTools` into `registry as const`; keep literal ids.
- **Platforms:** base PDF platforms `web,api,remote-mcp,local-mcp,cli,sdk` + envs `browser,node,worker` for pure tools; `localPlatforms`/`localEnvironments` for the 13 excluded tools (`pdf_webp_to_pdf`, `pdf_images_to_pdf`, `pdf_to_jpg`, `pdf_to_png`, `pdf_to_webp`, `pdf_to_word`, `pdf_to_excel`, `pdf_to_powerpoint`, `pdf_extract_images`, `pdf_redact`, `pdf_compress_to_size`, `pdf_ocr`, `pdf_compare`). Publication audit enforces consistency (web+local-mcp always; api⇔remote-mcp; local-only must not declare worker/native).
- **CSP/webpack:** Next CSP includes `'wasm-unsafe-eval'` (PDF.js/Tesseract WASM), `worker-src 'self'`, same-origin `/pdfjs/` and `/ocr/` assets. Web + admin `next.config.ts` contain a custom `NormalModuleReplacementPlugin`-style hook + `resolve.fallback` to stub `node:fs`/`node:https` for PptxGenJS client branches. Keep both configs in sync.
- **OCR assets:** `apps/web/public/ocr/` (eng model, worker, SIMD-LSTM wasm core); Node tests use `apps/web/public/ocr` relative to repo cwd or `UTILORA_OCR_ASSETS`. Only `eng` is installed/tested; adding languages requires model files + OCR entry in `OCR_LANGUAGES` + registry enum/UI labels + test + embedded Unicode font consideration for non-Latin text layer.
- **Visual components:** `apps/web/components/processing/pdf-organizer.tsx`, `pdf-overlay-tools.tsx`, `pdf-forms-compare.tsx`, `pdf-page-canvas.tsx`, `pdf-visual-tool.tsx`; `apps/web/lib/pdf-browser.ts` (PDF.js workerSrc `/pdfjs/pdf.worker.min.mjs`, IntersectionObserver + 2-task concurrency limiter). Organizer docs set `inputs.plan`/`selectedPages`/`basePlan`; hidden fields configured in `lib/pdf-tool-ui.ts`.
- **Tool registry examples must execute:** `tests/core.test.ts` executes every tool example in Node. Use fixtures in `fixtures.ts`; OCR example relies on local assets; `pdf_extract_images` uses `examplePdfWithImageBytes`; `pdf_fill_forms` uses `exampleFormPdfBytes`; `pdf_unlock` uses `exampleEncryptedPdfBytes`.
- **Result renderers:** `apps/web/components/tool/result-renderers.tsx` — generic PDF path handles most outputs; `pdf_to_text`/`pdf_ocr` text copy/download; `PdfGenericResult` metric filtering; `PdfCompareResult` source previews use `files["input-0"]`/`["input-1"]` provided by workbench `resolveResultFiles`.
- **Tests:** `tests/phase3-pdf-engine.test.ts`, `phase3-workflows.test.ts`, `phase3-cli.test.ts`, `phase3-tooling.test.ts`; E2E `e2e/phase3.spec.ts` (desktop flows skip on mobile via `desktopOnly(isMobile)`; mobile screenshot + axe/overflow sweep). Poppler installed at `/opt/homebrew/bin/pdfinfo|pdftotext|pdftoppm` is test-only validation.
- **Mobile:** `apps/mobile/metro.config.js` stubs PDF/Node-only packages to `apps/mobile/stubs/empty.js` so the preserved 12 iOS foundation tools bundle cleanly. Do not add native PDF UI; native track is deferred.
- **Build order:** mobile build runs Expo export and writes `apps/mobile/dist`; web build ~365 static pages; admin build needs webpack stub; API dry-run shows 7.27 MB raw / 1.52 MB gzip.

## 3. Remaining deferred/blocked items and exact requirements

| Item                                                    | Status     | Requirement to implement safely                                                                                                                                                                                                                                                                 |
| ------------------------------------------------------- | ---------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| HEIC to PDF                                             | Blocked    | Approve a HEIC/HEIF decoder license (libheif LGPL or commercial) or a permissively licensed WASM decoder; add decoder lazy chunk, tests, fixture, expose `pdf_heic_to_pdf`.                                                                                                                     |
| Word/Excel/PowerPoint to PDF                            | Blocked    | Isolated LibreOffice/OnlyOffice conversion service (Cloudflare Container or dedicated service), private R2 temp files, explicit upload consent UI, queue/workflows with timeout/cancel/cleanup, fidelity/font tests, permission/cost approval. Keep `OFFICE_TO_PDF_STATUS` boundary until then. |
| Cryptographic signatures                                | Deferred   | PKI/certificate selection, PAdES/CMS library license review, trusted timestamping, verification UI, appearance, legal disclosures. Visual signature tool must keep non-crypto warnings.                                                                                                         |
| OCR additional languages + OSD + Unicode PDF text layer | Deferred   | Install/test `tessdata_fast` models, model picker limited to installed/tested, embedded Unicode font subset (fontkit + OFL/Apache font) and shaping/bidi for PDF text layer, OSD rotation test.                                                                                                 |
| API Worker bundle size                                  | Tech debt  | Externalize/split PDF/Office dynamic imports, move heavy code to isolated services, or remove remote registrations for rarely used libs; monitor 3 MB gzip Cloudflare limit.                                                                                                                    |
| Tool-page initial JS (1.60 MB raw/452 KB gzip)          | Tech debt  | Split `tool-ui` per tool/category, lazy-load `PdfVisualTool`/organizer/overlays, slim registry fixtures/examples from client bundle.                                                                                                                                                            |
| Website workflow runner for PDF workflows               | Deferred   | General runner UI binding file inputs via temp store for `PDF_WORKFLOWS`; templates page already lists engine workflows read-only.                                                                                                                                                              |
| Remote verification in real Workers                     | Unverified | Deploy staging API with real D1/R2 (approval), test API-listed PDF tools (esp. `pdf_to_text` PDF.js in Worker), external MCP clients/OAuth.                                                                                                                                                     |
| Cross-browser Phase 3 visual flows                      | Unverified | Add Phase 3 spec subset to Playwright Firefox/WebKit and investigate PDF.js/Canvas differences.                                                                                                                                                                                                 |
| Local tool kill switch from admin                       | Partial    | Feature flags disable remote API/MCP only; to disable a local website tool need runtime flag service or deploy/registry rollback.                                                                                                                                                               |

## 4. Recommended Phase 4 order

1. **Security & performance hardening:** reduce web initial JS and API Worker bundle; add SCA/SBOM, fuzzing for PDF/SVG/HTML parsers, memory profiling, large-file (16 MB/500 pages) benchmarks and true thumbnail virtualization.
2. **Cross-browser/accessibility:** extend Phase 3 E2E to Firefox/WebKit; manual screen-reader/zoom audits; physical mobile Safari/Chrome checks.
3. **Office/HEIC infrastructure (requires approval):** design isolated conversion/OCR service contract, privacy/consent flow, private R2/queue orchestration, licensing choice; publish tools only after fidelity/security tests.
4. **Developer/auth readiness:** staging deployment with real D1/R2/secrets, OAuth MCP, self-service API keys, remote PDF execution tests per tool, CLI upload helpers/fileId ergonomics.
5. **Workflow UI & cryptographic signatures:** expose 5 PDF workflows in website runner; evaluate certificate-based signing/PKI if product approves.
6. **Content/SEO:** monitor real search performance post-deployment (no fabricated analytics), add genuinely useful guides; keep one canonical compress-to-size page rather than thin file-size pages.

## 5. Commands

```bash
export PATH="/tmp/utilora-tools/node_modules/.bin:$PATH"
pnpm typecheck && pnpm lint && pnpm format:check && pnpm check:boundaries && pnpm test
pnpm --filter @utilora/web build && pnpm --filter @utilora/admin build && pnpm --filter @utilora/api build
pnpm --filter @utilora/mobile typecheck && pnpm --filter @utilora/mobile build
UTILORA_CHROME_PATH="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" pnpm test:e2e
pnpm test:e2e:compat
node --experimental-strip-types scripts/pdf-benchmarks.ts
node scripts/generate-pdf-sdk-types.ts
node scripts/generate-page-inventory.mjs
```

## Web tool layout review

Use the shared workbench for future tool pages. Keep files and options together, reserve room for visual editors and run the registry-driven layout test. See the [verification record](PHASE_1_TEST_REPORT.md#web-tool-layout-review) for checks and remaining coverage.
