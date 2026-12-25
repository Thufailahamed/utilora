# Phase 4 Implementation Checklist

**Status: complete for published scope plus limits-completion work, with documented deferred/unverified items.** See [PHASE_4_REPORT.md](PHASE_4_REPORT.md) and [IMAGE_TEST_REPORT.md](IMAGE_TEST_REPORT.md) for evidence.

## Engine and codecs

- [x] `@utilora/image-engine` v2 modular architecture (`core`, `runtime`, `filters`, `processing`, `metadata`, `gif`, `compositing`, `formats`, `ocr`, `heic`, `ai`, `presets`, `index`)
- [x] Real PNG/JPEG/WebP/AVIF/BMP/GIF encode/decode paths with pure PNG/JPEG fallback for Workers
- [x] Progressive JPEG via MozJPEG WASM (verified SOF2 marker) and OxiPNG lossless PNG optimization
- [x] Animated GIF decode/re-encode with frame/disposal handling; preserves animation in GIF compressor
- [x] TIFF first-page decode + page count report; UTIF/ICO/SVG sanitized decode; ICO multi-size encode/validate; BMP pure codec
- [x] HEIC/HEIF still decode via approved `@keeratita/heic-converter` 0.8.0 (MIT wrapper; libheif 1.23.7 + libde265 1.1.3 LGPL-3.0 WASM) with notices/source links under `apps/web/public/heic/`; 8/10-bit primary still, EXIF orientation, SDR base-layer caveat, 16 MP/16 MB caps; no HEIC encoding
- [x] SVG active-content sanitizer + tests
- [x] 16 MB / 16,000,000 pixel / 12,000 px limits, AbortSignal cancellation, bounded loops and timeouts
- [x] Local neural models via lazy `onnxruntime-web` 1.31.1 WASM-only build: U²-Netp salient matte (Apache-2.0, 4.57 MB), MI-GAN inpainting (MIT, 28.08 MB), Swin2SR-lightweight x2 quantized (Apache-2.0, 7.08 MB, 64×64 tiles, ≤100 tiles); same-origin `/image-models/` with notices/licenses
- [x] Explicit methods/fallbacks: `auto` tries neural then falls back to named classical algorithm with warning; `ai` fails with `AI_MODEL_UNAVAILABLE`; `classical` runs color flood / diffusion-Laplace / Lanczos3 only; output reports real method/model/aiUsed/warnings
- [x] Classical background removal/replacement/chroma transparency, bounded diffusion/Laplace inpainting, Lanczos3 upscaling, deterministic histogram/gray-world auto-enhance remain labelled as non-AI
- [x] Metadata parse (EXIF/GPS/camera/DPI/ICC/XMP/IPTC/PNG text/thumbnail), lossless container strip, orientation bake, post-removal verification, DPI-only rewrite
- [x] Palette extraction, pixel compare + heatmap, compositing (text/watermark/meme/collage/combine/grid/thumbnail/passport sheet), favicon package
- [x] Multilingual Tesseract.js OCR with 12 installed/tested `tessdata_fast` languages (`eng`, `spa`, `fra`, `deu`, `ita`, `por`, `rus`, `ara`, `hin`, `chi_sim`, `jpn`, `kor`) + `osd` orientation/script detection using legacy core; rotation applied upright; OSD failure warns and continues
- [x] Versioned social (27) and passport/visa (8, sourced/dated) presets

## Tool registry (80 published / 0 blocked)

- [x] Group A conversion — 20 published (including `heic_to_jpg` and `heic_to_png`)
- [x] Group B compression — 10 published
- [x] Group C resize/transform — 12 published
- [x] Group D editing/enhancement — 12 published
- [x] Group E background/local intelligent — 8 published (neural + classical methods)
- [x] Group F creative — 8 published
- [x] Group G social/practical — 6 published
- [x] Group H inspection/privacy — 4 published
- [x] Canonical registry now **144 tools** (80 image + 47 PDF + 17 foundation/Phase 2 reference); `IMAGE_TOOL_IDS` length 80; `BLOCKED_IMAGE_TOOLS` empty; canonical Zod contracts, examples executing in Node, processing hints, limits, topics, descriptions, aliases
- [x] Remote exposure limited to 7 Worker-feasible image tools; 73 image tools local-only; publication audit 144/144 ready
- [x] Generated lightweight web catalog (`packages/tool-registry/catalog.ts`, `scripts/generate-tool-catalog.mjs`) validated against registry; client header/palette/search/workspaces use it instead of full registry

## Website and workspace

- [x] Dedicated `/image` homepage with 80 real tools, 8 groups, 88 cards, search, recent/favorite tools, FAQs/JSON-LD, privacy/honest boundaries, inert ad slots
- [x] Shared `ImageWorkspace` (zoom/fit/fullscreen/before-after slider/checkerboard/crop drag/region draw/approximate CSS preview) used by all 80 tool pages
- [x] Dedicated result widgets/exports: metadata report, palette CSS, OCR TXT (+ language/OSD metrics), Base64, compare modes, method/model/decoder/fallback readouts, generic image/ZIP summaries/warnings
- [x] Boolean field support, image policies/max files, icons, batch eligibility, tool UI copy for all 80 tools
- [x] Canonical slugs + 308 legacy redirects; blocked tools absent from registry/routes/cards/sitemap/search
- [x] Website image workflow runner at `/workflows/run/[workflowId]` for the 6 image workflows with validated local upload, typed fields, step progress, cancel, download, privacy/workflow auto-fill helpers, local run history metadata; templates page links only runnable workflows
- [x] Responsive/mobile layouts, axe 0 violations and no overflow on tested pages; reduced-motion scroll rule
- [x] Bundle split: tool pages server-pass serialized tool descriptor/config; `ToolResultView`, `ImageWorkspace`, `PdfVisualTool` lazy; tool-runtime dynamic-imports registry on execute; tool-page initial JS reduced to ~971 KB raw / ~282 KB gzip and `/image` to ~816 KB raw / ~232 KB gzip
- [x] Firefox/WebKit Phase 4 compatibility subset in `e2e/phase4-compat.spec.ts` (homepage/search, conversion, HEIC, OCR, crop drag, neural background removal, compare, neural upscale, AVIF WASM, metadata) — 26/26 compat tests pass
- [ ] Manual screen-reader/400% zoom/physical-device audit (deferred; documented)
- [ ] Firefox/Safari/Edge visual parity for every Phase 4 tool (only the tested compat subset is verified)

## Workflows, transfers, CLI, API/MCP, admin

- [x] 6 image workflows with typed bindings/budgets/cleanup, end-to-end tests (incl. image→PDF step) and runner metadata tests
- [x] Transfer mappings for single-image follow-ups + image→PDF; multi-file-only targets excluded; structured fileId transfer tests; transfer metadata lookup uses lightweight catalog
- [x] CLI `utilora image resize|compress|convert|crop|rotate|flip|remove-metadata|palette|batch-resize` with overwrite protection + tests
- [x] Local MCP **147** entries incl. all 80 image tools; remote MCP 61 entries incl. 7 image tools; REST API 58 tools incl. 7 image tools
- [x] API body limits, auth/scopes/credits/idempotency/R2 boundaries reused; fake-R2 tests pass; no paid infrastructure
- [x] Admin `/processing` Image toolkit monitoring panel updated for 80 tools/HEIC/OCR 12+OSD/local models (registry-derived, honest telemetry note); admin build stubs Node `module` and aliases ORT WASM-only
- [x] 80 "One Tool a Day" deterministic marketing scenarios prepared (not published/posted)
- [ ] Real Cloudflare Worker/R2/D1 execution of API image tools (unverified; no deploy authorization)

## Documentation and SEO

- [x] Updated `IMAGE_ARCHITECTURE.md`, `IMAGE_ENGINE.md`, `IMAGE_CODECS.md`, `IMAGE_WORKSPACE.md`, `IMAGE_AI_MODELS.md`, `IMAGE_BACKGROUND_REMOVAL.md`, `IMAGE_UPSCALING.md`, `IMAGE_INPAINTING.md`, `IMAGE_OBJECT_REMOVAL.md`, `IMAGE_OCR.md`, `IMAGE_LIBRARY_LICENSES.md`, `IMAGE_MODEL_LICENSES.md`, `IMAGE_WORKFLOWS.md`, `IMAGE_BROWSER_COMPATIBILITY.md`, `IMAGE_BENCHMARKS.md`, `IMAGE_TEST_REPORT.md`
- [x] Updated `IMAGE_CONVERSION.md`, `IMAGE_COMPRESSION.md`, `IMAGE_EDITING.md`, `IMAGE_ENHANCEMENT.md`, `IMAGE_GIF.md`, `IMAGE_FAVICON.md`, `IMAGE_TEMPLATES.md`, `IMAGE_PRIVACY.md`, `IMAGE_METADATA.md`, `IMAGE_CREATIVE.md`, `IMAGE_COMPOSITING.md`, `IMAGE_SOCIAL_MEDIA.md`, `IMAGE_PRESETS.md`, `IMAGE_INSPECTION.md`, `IMAGE_API.md`, `IMAGE_MCP.md`, `IMAGE_CLI.md`, `IMAGE_SECURITY.md`, `IMAGE_ACCESSIBILITY.md`, `IMAGE_SEO.md`, `IMAGE_DEPLOYMENT.md`, `IMAGE_MARKETING_DEMONSTRATIONS.md`
- [x] Generated `IMAGE_TOOL_CATALOG.md`, `IMAGE_CAPABILITY_MATRIX.md`, `PAGE_INVENTORY.md` (603 entries: 550 web, 16 mobile, 37 admin)
- [x] Updated `AGENTS.md` (Phase 4 rules incl. bundle boundary/model/HEIC/OCR policy), `ROADMAP.md`, `ADDING_A_TOOL.md`, `PROCESSING_BENCHMARKS.md`, `PHASE_4_REPORT.md`, `PHASE_5_HANDOFF.md`, `README.md`
- [x] 29 verified screenshots in `docs/screenshots/phase4/`
- [x] 80 marketing scenarios covered; no fabricated stats/AI claims; honest limits for neural/HEIC/OCR documented
- [ ] Marketing posts/videos actually produced/published (approval required; not done)
- [ ] Production deployment, package publishing, live ads/payments (not authorized; not done)
