# PDF Architecture (Phase 3)

**Date:** 2026-12-21  
**Scope:** Production PDF toolkit inside Utilora — 47 published PDF tools (46 of the 50-tool target plus the preserved page previewer), shared engine modules, visual workspace components, registry contracts, workflows, developer surfaces and admin monitoring.

## 1. Design goals

1. **Local-first by default.** Every published PDF tool processes files in browser memory (or Node for CLI/local MCP) with no automatic upload.
2. **One shared engine, no per-tool reimplementation.** All PDF logic lives in `@utilora/pdf-engine`; the registry only validates inputs, maps fields, emits file references and returns measured summaries.
3. **Canonical contracts.** Tool IDs, slugs, schemas, examples, aliases, environments and processing hints remain in `packages/tool-registry`.
4. **Honest boundaries.** Advanced operations are published only when they are genuinely reliable; HEIC to PDF and Office-to-PDF are not published.
5. **Security and privacy are release gates.** Encrypted PDFs are never opened without the authorized password; redaction is a clean image-only reconstruction, not a black rectangle; passwords and signatures never leave the execution lifecycle.
6. **Existing design system preserved.** New UI reuses neutral-ink + lime tokens, `components/ui` primitives, processing components and existing card/panel patterns.

## 2. Module map

```text
packages/pdf-engine/
├── index.ts            Public barrel, capabilities manifest, legacy adapters
├── core.ts             Validation, encryption-marker detection, loading/saving, metadata copy, errors
├── pages.ts            Page ranges/lists/groups/plans, extract, split, merge, insert, duplicate, reverse, crop, resize, organize
├── images-to-pdf.ts    Shared JPEG/PNG/WebP/TIFF/sanitized SVG → PDF engine
├── creation.ts         Text to PDF, safe HTML subset → PDF, compatible createPdf helper
├── rendering.ts        PDF.js loading, positioned text extraction, Canvas page rendering, embedded image extraction
├── overlays.ts         Page numbers, text/image watermarks (foreground/background), headers/footers
├── editing.ts          Metadata edit, visual overlay editor, annotation objects/flattening, visual signatures, AcroForm fill/inspect, flattening
├── encryption.ts       AES-256 / AES-128 protect and authorized unlock
├── compression.ts      JPEG/Flate image recompression + downsampling, optional rasterization, bounded target-size search
├── raster-utils.ts     Clean raster PDF builder shared by redaction and destructive compression
├── redaction.ts        Secure raster reconstruction redaction
├── ocr.ts              Tesseract.js OCR + searchable PDF text layer
├── office.ts           Editable Word/Excel/PowerPoint reconstruction + deferred Office→PDF boundary
├── inspection.ts       Legacy inspector + comprehensive document inspection
├── repair.ts           Recoverable xref/trailer/EOF repair with fresh rebuild and validation
├── comparison.ts       Metadata, text-line and low-resolution visual PDF comparison
├── utils.ts            Color parsing, base64, WinAnsi sanitization, clamping
└── tests             Engine covered by tests/phase3-pdf-engine.test.ts, tests/phase3-workflows.test.ts and benchmarks
```

The repository already had `packages/pdf-engine`; Phase 3 extends it in place rather than creating parallel packages (only new dependencies were added to its `package.json`).

## 3. Processing data flow

```text
FileSelection (signature validation, 16 MB cap)
   ↓ picked bytes / temporary fileId
ToolWorkbench + optional PdfVisualTool (organizer/editor/annotate/sign/redact/forms/compare/watermark)
   ↓ validated inputs (JSON strings for visual plans/elements/regions)
@utilora/tool-runtime execute()
   ↓ tool.execute(input, ctx) in registry pdf-tools.ts
@utilora/pdf-engine (dynamic import inside execute)
   ↓ bytes or file reference via ctx.files.writeFile (preferReferences)
Result renderer (FileResultSummary + PDF.js/browser preview + metrics + warnings)
   ↓ local temporary transfer
Compatible follow-up PDF tools (explicit Apply confirmation)
```

## 4. Registry and surfaces

- `packages/tool-registry/pdf-tools.ts` is a factory receiving `define`, fixtures and limits from `index.ts`. It returns a `const` tuple of typed tool definitions, so `ToolId`, `ToolInput` and `ToolOutput` retain literal types for the TypeScript SDK.
- `packages/tool-registry/pdf-examples.ts` holds schema-valid sample outputs; `examples.ts` merges them.
- `packages/tool-registry/fixtures.ts` includes generated PDF, form PDF, encrypted PDF, image-embedded PDF, JPEG, PNG, WebP, TIFF, SVG example inputs; every registry example executes in Node (`tests/core.test.ts`).
- **Platform exposure:** 34 PDF tools declare `api` / `remote-mcp` and `worker` environments. Thirteen tools requiring Canvas rendering, Tesseract model/WASM, or document Office toolchains are restricted to `web`, `local-mcp`, `cli`, `sdk` and `browser`/`node`: `pdf_webp_to_pdf`, `pdf_images_to_pdf`, `pdf_to_jpg`, `pdf_to_png`, `pdf_to_webp`, `pdf_to_word`, `pdf_to_excel`, `pdf_to_powerpoint`, `pdf_extract_images`, `pdf_redact`, `pdf_compress_to_size`, `pdf_ocr`, `pdf_compare`. This prevents them from being advertised as remotely executable in Workers.
- **Routes:** canonical `/pdf/<slug>` routes are generated from the registry. Redirects preserve old Phase 2 routes: `/pdf/pdf-inspector → /pdf/info`, `/pdf/pdf-page-extractor → /pdf/extract-pages`, `/pdf/pdf-page-rotator → /pdf/rotate`. `/pdf` is a dedicated category homepage.
- **Tool UI:** `apps/web/lib/pdf-tool-ui.ts` adds copy, FAQs, option labels, field hints, visual mappings and hidden JSON fields; `tool-ui.ts` spreads it into the canonical map.
- **Visual tooling:** `components/processing/pdf-organizer.tsx` (shared visual page organizer), `pdf-overlay-tools.tsx` (editor, annotate, sign, redact, watermark image upload), `pdf-forms-compare.tsx` (form filler, side-by-side compare preview), `pdf-page-canvas.tsx` (PDF.js canvas stage/navigation), `pdf-visual-tool.tsx` dispatcher.
- **Browser PDF helper:** `apps/web/lib/pdf-browser.ts` lazily imports `pdfjs-dist/legacy/build/pdf.mjs`, uses same-origin worker `/pdfjs/pdf.worker.min.mjs`, and limits concurrent page renders to two tasks.
- **Policies:** `apps/web/lib/processing-policies.ts` provides loose policies for repair/unlock (encrypted/damaged inputs), per-format image policies and multi-file limits.
- **Result rendering:** `components/tool/result-renderers.tsx` adds an enhanced inspector view, a generic PDF result summary (PDF preview, image preview, groups, attempts, warnings) and a dedicated comparison summary with source previews.

## 5. Static assets and CSP

- `apps/web/public/pdfjs/` — PDF.js worker, CMaps and standard fonts (3.6 MB).
- `apps/web/public/ocr/` — Tesseract worker, SIMD-LSTM WASM core and the English `tessdata_fast` model (8.4 MB, loaded lazily only on OCR execution).
- CSP adds `'wasm-unsafe-eval'` to `script-src` (for PDF.js/Tesseract WASM) and keeps `worker-src 'self'`, `object-src 'none'`, no `'unsafe-eval'` in production. Node-only browser branches in PptxGenJS (`node:fs`/`node:https`) are stubbed in Next webpack config for client bundles.

## 6. Workflows, transfers, MCP/API/SDK/CLI

- **Workflow engine:** five validated PDF workflows added (`pdf-document-optimization`, `pdf-document-preparation`, `pdf-image-document`, `pdf-scanned-document`, `pdf-secure-preparation`) in `packages/workflow-engine/index.ts`, with intermediate temp cleanup and budget/permission validation.
- **Transfers:** `packages/tool-transfer` maps single-file PDF follow-ups and multi-image creation; merge/insert/compare are intentionally excluded because one transferred file is insufficient. Workbench handles `files` array transfers generically.
- **MCP/API:** local MCP auto-registers all 72 entries (69 tools + 3 discovery); remote MCP and REST `/api/v1/tools` expose only tools declaring `api`/`remote-mcp` (56 tools incl. 34 PDF + 3 discovery = 59 remote MCP entries).
- **SDK/CLI:** `scripts/generate-pdf-sdk-types.ts` writes `packages/sdk-typescript/pdf-tools.generated.ts` and `sdks/python/utilora/pdf_tools_generated.py` from canonical schemas. CLI adds `utilora pdf merge|split|rotate|compress|info|extract-text` with overwrite protection (`--force`).
- **Admin:** `/processing` adds a PDF toolkit monitoring table with engines, environments, local/remote status, limits, credits and per-tool `tool_<id>` feature-flag state; it explicitly states which per-tool metrics are not collected.

## 7. Deliberate trade-offs and deferred items

| Area             | Decision                                                                                                                                                              |
| ---------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Secure redaction | Raster reconstruction (no text layer, metadata, annotations, forms, attachments). Secure but non-searchable; explicit warning and confirmation checkbox.              |
| Compression      | Genuine JPEG/Flate image recompression and downsampling; rasterization opt-in and destructive; target-size search bounded to 10 attempts and honest when unreachable. |
| Office → PDF     | Not published; needs isolated LibreOffice/OnlyOffice service and explicit upload consent. `OFFICE_TO_PDF_STATUS` documents requirements.                              |
| PDF → Office     | Editable text/table/slide reconstruction (`docx`, `xlsx`, `pptxgenjs`), not pixel-perfect; rejected for scanned PDFs with OCR recommendation.                         |
| HEIC → PDF       | Not published; no permissively licensed HEIC decoder bundled.                                                                                                         |
| Signatures       | Visual only; no certificate/PKI cryptography. Architecture boundary left for future cryptographic signing.                                                            |
| OCR              | English model only; OSD rotation correction and other languages deferred until models are installed and tested.                                                       |
| HTML → PDF       | Safe structural subset (no CSS layout/images/network); scripts/styles/iframes stripped.                                                                               |
| Mobile           | Preserved; Metro stubs web/Node-only PDF toolchains so the 12 iOS foundation tools still bundle/typecheck.                                                            |

See `docs/PDF_CAPABILITY_MATRIX.md` for tool-by-tool detail and `docs/PHASE_3_REPORT.md` for evidence and remaining work.
