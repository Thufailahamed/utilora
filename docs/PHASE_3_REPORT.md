# Utilora Phase 3 — PDF Toolkit Implementation Report

**Date:** 2026-12-21  
**Scope:** Complete local-first PDF toolkit — shared PDF engine expansion, 47 published PDF tools (46 of 50 target + preserved previewer), visual page organizer, editor/annotate/sign/redact/forms/compare/flatten/metadata/comparison, compression/target-size, AES encryption/unlock, OCR, repair, workflows, transfers, MCP/API/SDK/CLI, PDF category homepage, admin monitoring, tests, benchmarks and docs.  
**Companion documents:** [Architecture](PDF_ARCHITECTURE.md) · [Capability matrix](PDF_CAPABILITY_MATRIX.md) · [Test report](PDF_TEST_REPORT.md) · [Handoff](PHASE_4_HANDOFF.md) · [Engine](PDF_ENGINE.md) · [Catalog](PDF_TOOL_CATALOG.md) · [Benchmarks](PDF_BENCHMARKS.md) · [Licenses](PDF_LIBRARY_LICENSES.md).

## 1. Executive summary

Phase 3 turns the Phase 2 PDF foundation (4 structural tools, no renderer/OCR/encryption/compression) into a production-quality local-first PDF platform. **47 PDF tools are published**: 46 of the 50 requested tools plus the preserved `pdf_page_previewer`. Four target tools are honestly **blocked/deferred and unpublished**: HEIC to PDF (licensing/decoder), Word to PDF, Excel to PDF and PowerPoint to PDF (need an isolated LibreOffice/OnlyOffice conversion service). All published tools have canonical registry definitions, working browser pages, visual workflows, examples that execute in Node, automated tests, SEO copy, FAQs, capability matrix entries and docs.

**Verified final evidence:** typecheck 25/25, lint, formatting, boundaries (26 packages), **187 Vitest tests (16 files)**, Python SDK/accounting tests + 47-tool Python manifest, registry validation (69 tools / 9 live categories / 33 subcategories / 8 collections), web build **365 static pages**, admin build, API Wrangler dry-run (7,265.98 KiB raw / 1,524.01 KiB gzip, no deploy), mobile typecheck + Expo export (3.93 MB HBC), page inventory (435 entries), **97 passed / 7 skipped / 0 failed** Playwright default (desktop + mobile emulation), **20/20** Firefox+WebKit Phase 2 compat suite, 19 Node PDF benchmarks + browser benchmarks, independent Poppler validation for merge order/redaction/encryption/OCR text layer, and 25 Phase 3 screenshots in `docs/screenshots/phase3/`.

**Not claimed:** production/staging deployment, production R2/D1/secrets, paid compute, live ads, real auth accounts/OAuth MCP, package publication, app-store builds, Edge/physical mobile/Safari manual tests, Phase 3 visual flows in Firefox/WebKit, remote execution of every API-listed PDF tool in real Workers, exhaustive fuzzing or memory profiling.

## 2. Initial repository audit

Phase 2 delivered a strong processing foundation (runtime lifecycle, local-first router, workers, WASM registry, file-core validation/temp stores, 14 reference tools and 4 PDF tools) but PDF capability was deliberately limited:

- `packages/pdf-engine` was a single 588-line file wrapping pdf-lib 1.17.1: inspect, extract, rotate, reorder, delete, merge, createPdf, render adapter boundary. No rendering, text extraction, compression, encryption, forms, annotations, signatures, OCR, repair, comparison or Office work.
- No PDF.js/Tesseract/docx/xlsx/pptxgenjs/UTIF/canvas dependencies; encrypted PDFs were rejected; no visual page organizer or editor; PDF category used the generic published category template; no PDF homepage search/groups/workflow content; no PDF tool transfers/workflows beyond extract→rotate; no PDF SDK type manifest, CLI PDF subcommands or PDF admin monitoring.
- UI component architecture existed (`processing/*`, workbench, result renderers, tool-ui) and was reusable; design system rules forbid new palettes/fonts and fabricated stats.

All Phase 2 tests and docs were used as the baseline; legacy PDF tool IDs and routes were preserved (with redirects for changed slugs).

## 3. PDF architecture changes

- Rebuilt `packages/pdf-engine` into 17 focused modules (core, pages, images-to-pdf, creation, rendering, overlays, editing, encryption, compression, raster-utils, redaction, ocr, office, inspection, repair, comparison, utils) plus `index.ts` barrel and capabilities manifest, preserving Phase 2 exports for compatibility.
- Added shared coordinate transforms for rotated pages, page plans, raster PDF builder, image stream rewriter, annotation appearance flattening, AcroForm handling, OCR TSV parser/searchable layer, bounded target-size search and Office reconstruction.
- Added `packages/tool-registry/pdf-tools.ts` factory (46 tools) + `pdf-examples.ts` + fixtures (form PDF, encrypted PDF, image-embedded PDF, WebP, TIFF, JPEG, PNG, SVG) and retained `pdf_page_previewer`; `zod-setup.ts` guarantees jitless Zod before any schema creation (Firefox CSP fix).
- Added `apps/web/lib/pdf-tool-ui.ts` (all PDF tool UI copy/FAQs/visual mappings) and `components/pdf/pdf-home-client.tsx`; dedicated `app/pdf/page.tsx`; redirects in `next.config.ts`; CSP `'wasm-unsafe-eval'`; same-origin `/pdfjs/` and `/ocr/` assets; webpack node-scheme stubs in web+admin configs.
- Added visual components: `pdf-organizer.tsx` (shared organizer for 9 tools), `pdf-overlay-tools.tsx` (editor/annotate/sign/redact/watermark image upload), `pdf-forms-compare.tsx`, `pdf-page-canvas.tsx`, `pdf-visual-tool.tsx`, `lib/pdf-browser.ts` (lazy PDF.js with concurrency limiter).
- Extended workbench for generic multi-file `files` fields, multi-file transfer apply, hidden visual JSON fields, sensitive password fields, generic PDF result rendering (summary, preview, groups, attempts, warnings, metrics) and enhanced inspector/comparison views.
- Extended processing policies for repair/unlock (state validation), per-format image tools, multi-file limits and encrypted/damaged inputs.
- Platform restriction: 13 Canvas/OCR/Office toolchains removed from `api`/`remote-mcp` platforms and `worker` environments so they are never advertised as remotely executable.

## 4. Libraries selected and licensing review

Selected (all MIT/Apache-2.0/BSD-compatible): `@cantoo/pdf-lib` 2.11.1 (MIT, replaces pdf-lib), `pdfjs-dist` 6.5.438 (Apache-2.0), `@napi-rs/canvas` 1.2.1 (MIT, Node only), `tesseract.js`/core 7.0.0 (Apache-2.0), `tessdata_fast eng` (Apache-2.0), `utif` 3.1.0 (MIT), `docx` 9.18.0 (MIT), `xlsx` (SheetJS CE) 0.18.5 (Apache-2.0), `pptxgenjs` 4.0.1 (MIT). Rejected/deferred: MuPDF/AGPL, Ghostscript/AGPL, Poppler GPL (used only as external test validator), qpdf wasm (outdated/unverified), LibreOffice/OnlyOffice (isolated service required), libheif/heic-to/LGPL (HEIC blocked), OCRmyPDF native, jsPDF, PDFium bindings, commercial SDKs. Full table and obligations in `docs/PDF_LIBRARY_LICENSES.md`.

## 5. Tool-by-tool status (50 target tools)

**Published (46/50 target):**

- **Organize (12/12):** Merge (`/pdf/merge`), Split (`/pdf/split`), Extract (`/pdf/extract-pages`), Delete (`/pdf/delete-pages`), Reorder (`/pdf/reorder-pages`), Rotate (`/pdf/rotate`), Reverse (`/pdf/reverse-pages`), Duplicate (`/pdf/duplicate-pages`), Insert (`/pdf/insert-pages`), Crop (`/pdf/crop`), Resize (`/pdf/resize`), Organize (`/pdf/organize`).
- **Convert to PDF (8/12):** JPG→PDF, PNG→PDF, WebP→PDF (`/pdf/webp-to-pdf`), TIFF→PDF, SVG→PDF (sanitized), Text→PDF, HTML→PDF (safe subset), Images→PDF (mixed, grid).
- **Convert from PDF (8/8):** PDF→JPG, PNG, WebP, Text; PDF→Word/Excel/PowerPoint (editable reconstruction with documented fidelity limits); Extract Images.
- **Edit (10/10):** Edit (visual overlay editor), Add Page Numbers, Add Watermark (text/image, foreground/background/tile), Add Header and Footer, Annotate (standard objects + flattened), Sign (visual only), Fill Forms (AcroForm), Flatten, Redact (secure raster reconstruction), Edit Metadata.
- **Optimize/Protect/Inspect (8/8):** Compress, Compress to Target Size, Protect (AES-256/AES-128), Unlock (authorized password only), OCR (English searchable PDF/text), Repair, PDF Information Inspector (`/pdf/info`), Compare.
- **Extra preserved (not in 50):** `pdf_page_previewer` at `/pdf/pdf-page-previewer`.

Per-tool status/limitations/platform/test coverage are in `docs/PDF_CAPABILITY_MATRIX.md`.

**Blocked/deferred, unpublished (4):** HEIC to PDF, Word to PDF, Excel to PDF, PowerPoint to PDF. No placeholder cards, registry entries or sitemap URLs exist for them; `/pdf` explains why they are not available.

## 6. Browser-side processing and remote processing

- **Browser-side local processing:** all 47 PDF tools run in browser (Chrome verified for 9 desktop journeys + mobile pages); PDF.js rendering/thumbnails/text/images; pdf-lib editing/forms/encryption via Web Crypto; Tesseract OCR with local WASM/model; Canvas redaction/compression; document/qr/etc previews. Text/HTML creation runs in a local Web Worker when eligible. Heavy engines are dynamically imported; OCR models only load when OCR runs. No uploads for browser tools; temporary references expire (30 min) or clear on Reset/Settings.
- **Remote processing:** 34 PDF tools are API/remote-MCP-listed (Worker-feasible pure JS/WebCrypto operations). 13 Canvas/OCR/Office/bounded-raster tools are local-only. Existing R2/D1 upload/job infrastructure (fake-R2 tested) still handles explicitly authorized remote execution; no automatic upload on local failure. Office→PDF remote contract documented (`OFFICE_TO_PDF_STATUS`) but no paid isolated service provisioned.

## 7. Visual page organizer and PDF editor

- **Organizer:** lazy incremental PDF.js thumbnails, page numbers/source labels/rotation badges, drag-and-drop + keyboard move, select all/deselect/odd/even/range (`2-5`, `source:range`), rotate batch/per-page, duplicate (copies/placement), delete, undo/redo, grid/list, zoom, full-page preview modal, plan JSON across 9 tools; E2E verifies rotate/duplicate/undo/redo/range/export with axe 0 violations.
- **Editor:** text/image/rectangle/ellipse/line/freehand overlays, select/move/resize/rotate, properties (text/font/size/color/fill/stroke/opacity/rotation), delete, undo/redo, page nav/zoom, rotated-page coordinate mapping. Explicitly adds overlays; does not edit existing embedded text.
- **Annotate/Sign/Redact/Forms/Compare:** separate visual workspaces with object/flatten annotation modes, draw/type/upload signature pad with no persistence, secure redaction confirmation, auto-detected AcroForm fields, side-by-side comparison previews.

## 8. Compression, Office, OCR results

- **Compression benchmark:** 2.39 MB image-heavy 2-page PDF → 0.70 MB (**70.7% saved**) in 197 ms median; target-size 45% met in 1 bounded attempt (169 ms). Text-only PDF returns original unchanged with explanation. Rasterization opt-in destructive; target-size max 10 attempts and honest `targetMet=false` when unreachable.
- **Office conversion:** PDF→Word/Excel/PowerPoint produce real editable `.docx/.xlsx/.pptx` (paragraph/heading reconstruction, row/column clustering, editable text boxes) and reject scanned PDFs with OCR recommendation. Not pixel-perfect; no images/charts/exact layout. Office→PDF blocked (isolated service requirement documented); not published.
- **OCR:** English (`eng`) only installed/tested; browser E2E recognized example ("Page one", 96% confidence) and Node benchmark 1 page 95% confidence in ~750 ms; searchable PDF independently confirmed via Poppler `pdftotext`; other languages/OSD deferred and not exposed.

## 9. Security and privacy implementation

- Signature validation, 16 MB/500-page caps, per-operation pixel/image/page/region/element limits, render memory/pixel guards, safe filenames, loose validation only for repair/unlock, strict SVG/HTML sanitizers (no scripts/events/external fetch), no eval/new Function (Zod jitless verified in Firefox), CSP `'wasm-unsafe-eval'` without `'unsafe-eval'` in production.
- Encrypted PDFs never processed without authorized password; AES-256/AES-128 protect; unlock requires non-empty correct password and refuses cracking; validations include independent Poppler wrong-password rejection.
- Secure redaction: raster reconstruction with confirmation; tests prove text extraction empty, secret absent from raw bytes, black pixels rendered, metadata/forms/annotations/attachments gone.
- Passwords/signatures/form values/OCR text/file bytes never logged/stored/analytics; password inputs masked; signatures in memory only; payload-free runtime observer; local-first privacy copy on every tool; admin shows only aggregates/flags.
- 13 heavy PDF toolchains not exposed remotely; feature flags `tool_<id>` disable remote API/MCP execution; admin PDF table shows flag state and honest limits.

## 10. MCP, API, SDK, CLI, workflows

- **MCP:** local stdio 72 tools (69 + 3 discovery); remote 59 tools (56 API-listed + 3 discovery, only `remote-mcp` platforms); registry-derived schemas/examples. Structured file refs documented; 4 MB remote body limit; no path/URL inputs in PDF tools.
- **REST API:** same `/api/v1` gateway/auth/scopes/credits/idempotency; `/tools` returns 56 API-listed; 13 local-only PDF tools return 404 remotely; fake-R2 upload/job/ownership tests pass; API Worker dry-run 7,265.98 KiB raw / 1,524.01 KiB gzip (growth documented as debt).
- **SDK/CLI:** `scripts/generate-pdf-sdk-types.ts` generates TS `PDF_TOOL_IDS`/`PDF_TOOL_SCHEMAS` (47) and Python `pdf_tools_generated.py` from canonical schemas; TS typed `executeTyped` covers all ids; Python manifest import verified. CLI adds working local `utilora pdf merge|split|rotate|compress|info|extract-text` with overwrite protection and JSON summaries (`tests/phase3-cli.test.ts`), plus generic `tools execute` for all tools.
- **Transfers:** single-file follow-up mappings for PDF tools and multi-image creation; generic `files` transfer apply; merge/insert/compare intentionally excluded as target mappings; UI requires explicit Apply confirmation.
- **Workflows:** five engine-tested PDF workflows (merge→compress; organize→numbers→watermark; images→resize→compress; OCR→text; redact→metadata→protect) with budgets, permissions, cleanup (6 tests). Website templates page lists them read-only; website runner still executes only JSON checksum (honest limitation).

## 11. SEO, category homepage, responsive design, ads readiness

- Dedicated `/pdf` homepage: intro, real count (47 derived from registry), PDF search (12 results live), editorial picks labelled non-popularity, 7 task groups with live counts, recent/favorite local tools, 5 related workflows, privacy/honest limits, deferred tools explanation, developer/agent links, 8 FAQs with FAQPage + CollectionPage + Breadcrumb JSON-LD, ad slots (`category`, `below-results`) inert unless configured+consented.
- Every published PDF tool has unique title/description metadata, canonical URL, breadcrumbs, WebApplication/FAQ JSON-LD, how-to steps, limitations, privacy copy, FAQs, related tools and transfer suggestions. Sitemap/robots/service worker derive from registry; old routes 308 redirect.
- Responsive: E2E on desktop + iPhone 13 emulation; no horizontal overflow and axe **0 violations** on `/pdf` and representative PDF tools; organizer/editor/compare panels stack on narrow screens; touch-friendly controls; 25 screenshots.
- **Ads:** existing gated infrastructure reused; no live ads configured/activated; placement containers do not imitate buttons or interrupt processing.

## 12. Performance benchmarks

- Node: 100-page inspect 7.84 ms, merge 100 pages 16.0 ms, text extraction 100 pages 10.5 ms, render 10 pages JPG 28.6 ms, compress 2.4 MB→0.7 MB 197 ms, target-size 169 ms, redact 2 pages 164 ms, compare 10 pages 510 ms, AES round trip 8.6 ms, repair 1.1 ms, OCR 1 page 750 ms.
- Browser: tool-page initial JS **1,603,328 raw / 452,118 gzip-9** (grew from Phase 2 1.03 MB / 322 KB; technical debt from PDF schemas/UI/visual helper/fixtures in initial bundle); PDF extractor observed interaction 112 ms. Lazy engine chunks/assets not in initial JS. Details in `docs/PDF_BENCHMARKS.md`.

## 13. Automated tests, independent validation and builds

See `docs/PDF_TEST_REPORT.md` for full detail. Summary: 16 Vitest files/187 tests pass; 97 E2E passed, 7 skipped, 0 failed; 20/20 Firefox+WebKit Phase 2; 6 Python/SDK checks; registry 69 examples execute; web 365 pages; admin and API builds pass; mobile typecheck/export passes; page inventory 435 entries; Poppler independently confirmed merge order, redaction text removal, AES encryption + wrong-password rejection, OCR searchable text extraction.

**Screenshot locations:** `docs/screenshots/phase3/` (25 PNGs: pdf-home, pdf-home-mobile, pdf-merge, pdf-merge-result, pdf-organizer, pdf-organizer-result, pdf-organize-mobile, pdf-split, pdf-compress, pdf-compress-result, pdf-image-to-pdf, pdf-to-image, pdf-to-image-result, pdf-editor, pdf-editor-result, pdf-sign, pdf-sign-result, pdf-ocr, pdf-ocr-result, pdf-redact, pdf-redact-result, pdf-compare, pdf-compare-result, pdf-fill-forms, pdf-fill-forms-result).

**Infrastructure costs:** no paid infrastructure was provisioned and no remote/cloud jobs were run; measured cloud cost is **$0** in this phase; static asset weight adds 3.6 MB PDF.js assets + 8.4 MB OCR assets to the web deployment (lazily fetched). API Worker bundle grew to 1.52 MB gzip (Cloudflare Workers bundle limit 3 MB gzip compressed; currently under, monitor closely).

## 14. Completed / deferred / blocked / unverified

| Category                                                                    | Items                                                                                                                                                                                                                                                                                                                                                                                                                       |
| --------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Completed & verified**                                                    | 46 target PDF tools + preserved previewer; shared engine modules; visual organizer/editor/annotate/sign/redact/forms/compare; compression/target-size; AES encryption/unlock; OCR English searchable PDF; repair; inspector; comparison; PDF homepage/search; registry/UI/result integration; web/admin/API/mobile builds; 5 workflows; transfers; MCP/API/SDK/CLI; admin PDF monitoring; tests/benchmarks/docs/screenshots |
| **Partially completed / fidelity-limited (published with explicit limits)** | PDF→Word/Excel/PowerPoint editable reconstruction (no images/tables/layout fidelity); HTML→PDF safe subset (no CSS layout/images); visual signatures (not cryptographic); OCR English only (no OSD/other languages); compression default limited to JPEG/8-bit RGB/Gray Flate; repair recoverable damage only; redaction image-only trade-off                                                                               |
| **Deferred / blocked (unpublished)**                                        | HEIC to PDF (LGPL decoder/licensing); Word/Excel/PowerPoint to PDF (isolated LibreOffice/OnlyOffice service + private storage + consent); cryptographic digital signatures/PKI/timestamping; OCR extra languages + Unicode searchable font pipeline + OSD; qpdf-based advanced repair/encryption handlers                                                                                                                   |
| **Unverified**                                                              | Edge; physical Android/iPhone Safari; Safari app manual; Phase 3 visual flows in Firefox/WebKit; screen-reader/manual 400% zoom; remote API execution of every API-listed PDF tool in real Workers; production R2/D1/secrets; real external MCP/OAuth clients; 16 MB/500-page extreme stress inputs; exhaustive fuzzing; memory profiling; Lighthouse field metrics; SCA/SBOM audit                                         |
| **No production actions taken**                                             | No deploy, publish package, app-store upload, live ads, payments or credentials configured                                                                                                                                                                                                                                                                                                                                  |

## 15. Remaining blockers, deferred infrastructure and technical debt

**Blockers/authorization needed:** production/staging deployment; real R2 + D1 production IDs/secrets; isolated document conversion service (LibreOffice/OnlyOffice) for Office→PDF with upload consent/privacy review; licensed HEIC decoder approval; cryptographic signature PKI/timestamp design; legal review.

**Known technical debt:**

- Tool-page initial JS grew to 1.60 MB raw / 452 KB gzip; split tool UI configs, visual workspace components and registry fixtures into lazy chunks.
- API Worker bundle grew to 1.52 MB gzip; externalize or lazy-load PDF/Office libraries or route heavy tools to isolated services.
- Organizer renders up to 500 page cards with lazy thumbnails; very large docs could still do better with true window virtualization.
- Internal PDF form fields shared across duplicated pages may behave unexpectedly; noted in docs.
- XLSX CE 0.18.5 is older; review advisories/upgrade path.
- Phase 3 visual flows not in Firefox/WebKit CI; add cross-browser coverage.
- Website workflow runner does not execute the 5 PDF workflows yet; engine/API/CLI do.
- Phase 3 admin feature flags disable remote API/MCP execution; disabling local website tools still requires registry/deploy change.

## 16. Roadmap completion and Phase 4 readiness

Phase 3 succeeded on its core objective: a comprehensive, local-first, SEO-ready PDF toolkit with 46/50 target tools genuinely working and 4 honestly blocked. Phase 4 can build on: isolated conversion/OCR compute design, bundle optimization, cross-browser visual testing, real R2/D1 production readiness, auth/API key self-service, cryptographic signatures and broader Office/HEIC support after approval. See `docs/PHASE_4_HANDOFF.md`.

## Web tool layout review

Visual PDF tools use a wider editor beside the file settings on desktop. Narrow layouts stack controls, preview and result in reading order. See the [verification record](PHASE_1_TEST_REPORT.md#web-tool-layout-review) for checks and remaining coverage.
