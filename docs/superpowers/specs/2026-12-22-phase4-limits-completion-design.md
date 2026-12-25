# Phase 4 Limits Completion — Design

**Date:** 2026-12-22  
**Status:** Draft for approval  
**Scope approved by partner:** “Finish product limitations” — multilingual OCR/OSD, cross-browser image flows, website workflow runner, bundle splitting, and licensed HEIC + local neural models where feasible without paid APIs.

## 1. Intent

Finish the product limitations documented at the end of Phase 4 so the published image toolkit does not stop at classical approximations, English-only OCR, unpublished HEIC routes, catalog-only image workflows, unverified cross-browser image flows, or a ~1.9 MB raw initial tool-page bundle.

Everything stays local-first: no paid APIs, no automatic upload, no deployment/publication/ads/payments, and no native mobile expansion. Blocked items that truly require external services or unapproved identity/biometric features remain out of scope.

## 2. Goals and non-goals

### Goals

1. Publish working HEIC→JPG and HEIC→PNG tools using an approved decoder without any server upload.
2. Add genuine local neural models for background removal/background replacement, object removal (inpainting), and super-resolution, replacing classical-only behavior as the default while preserving the classical algorithms as fallback/explicit modes.
3. Expand OCR to multiple installed/tested languages and add orientation/script detection (OSD) with automatic rotation when requested.
4. Add a real browser-based workflow runner for all six image workflows with file input, typed options, step progress, cancellation, output download/preview and local run history.
5. Verify and fix Phase 4 image flows in Firefox and WebKit, adding them to the compatibility suite.
6. Reduce initial JavaScript on tool pages and shared pages by splitting the registry, UI configs, visual workspaces, result renderers and navigation data into lazy chunks.
7. Keep docs, capability matrix, licenses/model provenance, marketing scenarios, tests, screenshots and benchmarks truthful and current.

### Non-goals

- No native mobile UI work; existing `apps/mobile` foundation stays preserved.
- No paid APIs, cloud inference, paid compute, deployment, package publication, live ads/payments or credentials.
- No HEIC/HEIF encoding, animated HEIC, or Live Photo video extraction.
- No face recognition/biometrics, generative replacement of removed objects, or arbitrary text-to-image generation.
- No remote API/remote MCP exposure for HEIC, OCR or neural image tools (WASM/models stay browser/Node local).
- No general-purpose file-bound workflow builder; the runner covers the six validated image workflows only. PDF workflows stay engine/CLI/template docs unless trivial reuse is safe.

## 3. Decisions I am making (builder calls)

### 3.1 Neural image models (all permissive licenses, same-origin lazy assets)

Use `onnxruntime-web` (MIT) dynamically imported in `packages/image-engine/` with a shared local-model runtime module (`ai-models.ts`). Model files and the minimal ORT WASM runtime live under `apps/web/public/image-models/`; Node tests/CLI load the same files from disk. No network model downloads at runtime.

| Capability                                  | Model                                                                                                                       | License / source | Size                                                                                                                                                                                                                                                                       | Execution plan |
| ------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- | ---------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------- |
| Background removal / background replacement | U²-Netp (`u2netp.onnx`), Apache-2.0, official ONNX republished by rembg / Heliosoph HF mirror                               | Model 4.6 MB     | Resize input to 320×320, ImageNet normalization, run ONNX, min-max normalize mask, upscale bilinear/Lanczos to source dimensions, composite. Real neural salient-object matte, ~0.8 s per run on Node WASM                                                                 |
| Object removal (inpainting)                 | MI-GAN pipeline v2 (`migan_pipeline_v2.onnx`), MIT (Picsart AI Research; `andraniksargsyan/migan`)                          | Model 28.1 MB    | Dynamic H/W (pad to multiple of 8); image uint8 RGB [1,3,H,W], mask uint8 [1,1,H,W] where 255 = known, 0 = hole (verified); output uint8 RGB [1,3,H,W]. Preserve known pixels exactly outside mask. Work at up to 1024 px longest side; downscale/composite back if larger |
| Super-resolution (2×)                       | Swin2SR lightweight x2 ONNX quantized (`swin2sr_lightweight_x2.onnx`), Apache-2.0 (base `caidas/swin2SR-lightweight-x2-64`) | Model 7.1 MB     | Tiled 64×64 input → 128×128 output with overlap/blending to reduce seams; output cap/16 MP limit; 2× only (classical scaler handles other factors). ~0.4 s per tile Node WASM; cap tile budget and show progress                                                           |

WASM runtime: ship only the production WASM artifacts required by `onnxruntime-web` (verify minimal `ort-wasm-simd-threaded.wasm` + JS glue; single-thread when cross-origin isolation is absent; threads configured safely). This is a lazy asset, never in initial JS.

Tool behavior/contracts:

- `image_remove_background` and `image_change_background`: add `method: "auto" | "ai" | "classical"` (default `auto`: try local neural model; if model/runtime unavailable, fall back to classical with an explicit warning). AI mode fails honestly if model cannot run; it never silently pretends classical is AI. Keep existing tolerance/feather/background fields; classical uses them; AI mode uses solid/gradient composite and edge color estimate as needed. Report `method`/`model`/`fallback` in output and result renderer (replace “classical-border-color-flood” text with actual method).
- `image_remove_object`: add `method: "auto" | "ai" | "classical"` (default `auto` → MI-GAN; fallback classical diffusion inpainting with warning). Output reports model/method and that local MI-GAN neural inpainting was used when successful.
- `image_upscale`: add only `method: "auto" | "ai" | "classical"` (no extra scale field; keep existing `scale: "2" | "3" | "4"`). Default `auto` uses neural 2× when `scale=2`, and for `scale=3/4` runs neural 2× first followed by Lanczos3 resampling for the remaining factor, returning explicit warnings that two-stage resampling was used and reporting both stages. `method: "ai"` uses the same neural-first path (2× neural, classical remainder for 3×/4×; fails explicitly if the model cannot run rather than silently switching to classical). `method: "classical"` runs Lanczos3 only. Output caps (16 MP/12,000 px) and bounded tile budgets apply; model is lightweight tiled 2× SR, not generative face restoration.
- Engine API: add explicit AI functions (`removeBackgroundNeural`, `inpaintRegionsNeural`, `upscaleNeural2x`) plus model loader/progress/abort support; existing classical functions remain untouched as fallback/tests. Tests can inject local asset base and skip/fallback only with explicit flag.
- UI copies, FAQs, warnings, marketing scenarios and capability docs change from “no AI model bundled” to accurate model names/licenses/asset sizes and remaining limits (e.g., U²-Netp is lightweight general segmentation; MI-GAN is small inpainting, struggles on complex structure; Swin2SR is 2× lightweight tiled SR).

### 3.2 HEIC conversion (license choice escalated in section 4)

Implement `heic_to_jpg` and `heic_to_png` (IDs already reserved in docs/blocked list) plus shared HEIC decode path in `@utilora/image-engine` (`decodeHeic`), integrated before Canvas in `decodeRaster` where appropriate. Tools:

- Input: HEIC/HEIF bytes; validate signature/magic via file-core + ISO BMFF `ftyp` HEIC brands. Enforce 16 MB/16 MP/12,000 px caps before decoding where headers allow.
- Decode → apply container orientation/transforms → encode JPG (quality/background flattening) or PNG (preserve alpha if decoder outputs it) via existing `encodeRaster`; strip metadata (decoders output pixels only).
- Output reports decoder method, source dimensions, orientation applied, warnings for unsupported profiles/HDR (honest: no HDR tone mapping; SDR base layer).
- Local-only platforms (`web`, `local-mcp`, `cli`, `sdk`; browser/node environments). Remove HEIC from `BLOCKED_IMAGE_TOOLS`, add real registry definitions in `convert.ts`, fixtures including valid 8-bit, 10-bit and malformed HEIC, examples, UI content, icons, marketing scenarios, policies, docs. Published image tool count becomes 80/80.
- Website `/image` updates: remove blocked-HEIC section/FAQ text, add HEIC tools to conversion group/counts, keep honest limitations (no HEIC encoding, HDR caveat, decoder support matrix).

Preferred decoder (pending partner approval of LGPL): `@keeratita/heic-converter` (MIT wrapper; bundles libheif 1.23.7 + libde265 1.1.3 as LGPL-3.0 WebAssembly; zero runtime dependencies; CSP-safe without eval; 610 KB wasm; works in browser and Node). Dynamic import; copy only the required wasm/glue assets to `apps/web/public/heic/` and include LGPL license notices + source link. Verified in temp recon: decodes 8-bit grid, iPhone sample and 10-bit sample in browser-like WASM (Node `LibheifDecoder`).

Permissive fallback if LGPL is declined: `@stacksjs/ts-heic` (MIT, ~104 KB pure TypeScript, works browser+Node; tested 1280×720 in 91 ms, 2048×1536 in 311 ms; supports 8-bit 4:2:0 single/grid HEIC, rotation/mirror) plus `heic-net` (MIT .NET-WASM worker, 8 MB assets) browser fallback for 10-bit/alpha; Node/CLI 10-bit and 4:2:2/4:4:4 would be rejected with a clear error and documented as a remaining Node limitation. This fallback is less complete than the LGPL option.

### 3.3 OCR languages and OSD

- Assets under `apps/web/public/ocr/` (same-origin, lazy per language):
  - Models from `tessdata_fast` (Apache-2.0), gzipped as `*.traineddata.gz`: keep `eng`; add `spa` (Spanish), `fra` (French), `deu` (German), `ita` (Italian), `por` (Portuguese), `rus` (Russian), `ara` (Arabic), `hin` (Hindi), `chi_sim` (Simplified Chinese), `jpn` (Japanese), `kor` (Korean), plus `osd.traineddata.gz` for OSD. Estimated total gz model weight ~23 MB (all lazy, one language loaded per run).
  - Copy `tesseract-core-simd.wasm.js` and `tesseract-core-simd.wasm` (~8 MB) for legacy/OSD core; current LSTM-only core stays default for normal OCR.
- `IMAGE_OCR_LANGUAGES` expands to the 12 languages with `installed: true, tested: true` only after tests exist; each entry has code/name/native label/modelFile. Schema enums/fields update in `intelligence.ts`; option labels + UI copy update.
- `ocrImage` options: `language`; `preprocess`; `detectOrientation?: boolean` (default false or true? default `true` when language run includes OSD? Choose default `true` for auto-orientation with clear result field; if OSD fails, continue with warning). When enabled, run OSD (`worker.detect` with legacyCore/legacyLang on `osd` + chosen language data) on original/prepared image, rotate image by detected clockwise orientation (0/90/180/270) before recognition, return `osd: { orientationDegrees, rotatedDegrees, script, scriptConfidence, orientationConfidence }` or null/unavailable warning. Do not silently claim OSD when unavailable. If OSD finds script mismatch, warn (user still chose language).
- OSD worker must load legacy core + OSD model; ensure Node tests use local assets and browser uses same-origin core paths (explicit `corePath` currently points to simd-lstm; for OSD pass non-lstm core path and `legacyCore: true`, `legacyLang: true`; verify Tesseract.js worker behavior in recon/implementation).
- UI result renderer: show actual selected language name/native name, OSD orientation/script (or “not requested/unavailable”), confidence. Add `language` label map; update TXT export unchanged.
- Tests: schema/catalog; real OCR for generated fixtures in a representative subset per script (at least English, Spanish/French/German, Russian, Arabic, Hindi, Chinese, Japanese, Korean — generate synthetic text images using Node Canvas/system fonts; if a platform font cannot render a script reliably, test model load/engine path with injected recognizer and document the gap honestly); OSD auto-rotation test on a rotated English fixture; Chrome E2E for one non-English language + OSD; compat subset.

### 3.4 Website image workflow runner

- Data/UI: `apps/web/lib/image-workflow-ui.ts` defines per-workflow metadata for the six `IMAGE_WORKFLOWS`: title, description, input field list derived from workflow `inputs` (file picker for `fileId`; numbers/selects/text/textarea for options; `regions` textarea/help for privacy), accepted image types, expected output description. No fake workflows.
- New route `/workflows/run/[workflowId]` (static params from `IMAGE_WORKFLOWS`, server metadata, breadcrumb, WorkflowTabs). Client component `ImageWorkflowRunner`:
  - Select/upload an image (validated by file-core policy: 16 MB, image signature; drag/drop optional via existing FileSelection primitives/tokens, or simple accessible file input styled with existing classes).
  - Render inputs with labels/hints/defaults from workflow definition; validate required inputs client-side.
  - **Run locally:** seed file to `webFiles.write(bytes, name, mime)`; call `runWorkflow(workflow, { environment: "browser", randomUUID: crypto.randomUUID, inputs, files: webFiles.executionFilesWithCleanup() })`; stream step state/progress via callbacks; support Cancel via AbortController; clean intermediate files handled by workflow engine; delete seeded input temp file after run if appropriate.
  - Results: resolve output file references via `webFiles.readFile`, render real image preview (before/after or output preview) and download links (including ZIP/PDF from document workflow); show per-step status/duration/credits; show warnings/error codes honestly. Record completed/failed run metadata via `recordWorkflowRun` (no payload storage).
  - Empty/failed states, accessible live status, axe/responsive/mobile.
- Discovery: `/workflows/templates` replaces “planned runner UI” and lists the six image workflows as runnable cards linking to `/workflows/run/<id>` with step lists/budgets; PDF section remains engine-tested templates (not runnable) unless trivial reuse is added; `/workflows`/tabs copies updated; `PAGE_INVENTORY.md` regenerated; sitemap/metadata for new route.
- Workflows with required `regions` (privacy): prefill a sensible center region? Better provide a default JSON region computed? For the website runner, require the user to enter coordinates; provide a “Use center region” helper? Since we do not know image dimensions before decode, we can decode via image-engine in browser to compute a center 25% region button. Simpler: prefill `[{"x":0,"y":0,"width":0,"height":0}]` invalid is bad; instead prefill example center computed from image dimensions when file is selected using `inspectImage`. Implement helper to set `regions` to center box on file select for privacy workflow.
- Tests: Vitest for workflow UI metadata/derivation + engine untouched; Playwright desktop E2E for website optimization workflow (upload fixture, run, see steps, preview/download WebP), privacy or social workflow validation maybe; mobile/axe check. Ensure no fake “Run” on PDF workflows.

### 3.5 Cross-browser image flows

- Add `e2e/phase4-compat.spec.ts` (or extend a compat spec) included in `playwright.compat.config.ts` alongside phase2 spec: run on Firefox + WebKit with reduced motion. Cover representative Phase 4 flows that exercise browser APIs: image homepage/search, PNG→WebP conversion, AVIF conversion (WASM), crop pointer drag maybe skip pointer if cross-browser shaky? But user asked fully working, include pointer drag and fix if issues; metadata viewer, OCR English (worker/WASM), background removal (new neural model if possible; at least classical/AI path if ORT WASM works), compare modes, maybe HEIC decode if decoder works across Firefox/WebKit; avoid overly huge runtime.
- Fix any failures found (scroll behavior already handled via reducedMotion; AVIF WASM path `/image-wasm/avif_enc.wasm`; Tesseract worker paths; ORT threads; WebKit `createImageBitmap` differences). Document verified browser versions and any disabled/unavailable features honestly. If ORT WASM/WebGPU fails in Firefox/WebKit, fall back to classical and report that as explicit fallback rather than failing flow, but test that fallback is truthful; aim for neural works in all three if feasible (WASM is standard).
- Update `IMAGE_BROWSER_COMPATIBILITY.md`, `IMAGE_TEST_REPORT.md`, matrix.

### 3.6 Bundle splitting

Root causes identified: initial JS includes `zod` (~398 KB raw), full registry + fixtures (~300 KB raw, chunk 7591), all tool UI configs/workbench (~400+ KB page chunk), result renderers/visual workspaces, and site-header/command-palette importing the full registry (shared on every page).

Plan:

1. **Lazy tool runtime registry:** in `packages/tool-runtime/index.ts`, replace the top-level static `getTool` value import with dynamic `await import("@utilora/tool-registry")` inside `execute` (keep type-only imports). This keeps registry + zod + tool implementations in an async chunk loaded on first Run in browser; Node/CLI/MCP still work (one-time dynamic import). Verify worker runtime path and tests.
2. **Server-provided tool config:** `app/[category]/[slug]/page.tsx` (server) serializes the specific tool metadata/fields/example/processing hints and UI config (`getToolUi`) and passes them as props to `ToolWorkbench`. Refactor `ToolWorkbench` to accept `tool` + `config` props instead of importing `getTool`, `getToolUi`, and `tool-ui.ts`; `result-renderers` accepts category/tool descriptor instead of calling `getTool`. Keep types-only imports. Transfer source name: resolve via transfer record or pass a lightweight name map/lazy lookup; avoid full registry.
3. **Lazy visual/result components:** replace static imports of `ImageWorkspace`, `ImageCompareResultView`, `PdfVisualTool`, and heavy result renderers with `next/dynamic` client chunks loaded only when `config.visual` matches or a result exists. Keep shared Loading skeleton/accessible fallback. Result content still renders fully after lazy load.
4. **Decouple shared navigation from registry:** create a lightweight serializable catalog (e.g., server builds `CatalogEntry[]` from registry and passes to a client `SiteHeader`/`CommandPalette` wrapper in root layout; or generate `packages/tool-registry/catalog-light.ts` with no zod/fixtures/executables, kept in sync via a generator/validation test). `navigation.ts` and header/command palette consume only this lightweight metadata and a local search function; server pages that need full registry stay server-side. Remove zod/registry from shared layout client chunks. Check other client components on measured routes (`/`, `/tools`, `/image`, tool pages) and refactor similarly where they pull the full registry; at minimum measured initial JS should drop materially.
   - Update tests that assert command palette search/navigation, header nav, tools directory, shortcuts.
5. **Icons/UI content:** if still large after above, reduce icon map duplication or split tool icons; measure chunk composition with browser-benchmarks before/after.
6. **Targets (report actuals):** tool-page initial JS reduce from 1,922,340 raw / 537,403 gzip to ideally ≤~1.1 MB raw / ≤~300 KB gzip; `/` and `/image` below current 1.43 MB / 398 KB gzip. Heavy engine/model/OCR assets remain lazy; document actual final measurements. Do not sacrifice functionality; update `PROCESSING_BENCHMARKS.md` and `IMAGE_BENCHMARKS.md`.

### 3.7 Docs, tests, verification

- Update generated `IMAGE_TOOL_CATALOG.md` / `IMAGE_CAPABILITY_MATRIX.md` (80 tools, no blocked HEIC entries, AI/HEIC/OCR details, test coverage), `docs/IMAGE_AI_MODELS.md`, `IMAGE_MODEL_LICENSES.md`, `IMAGE_LIBRARY_LICENSES.md`, `IMAGE_CODECS.md`, `IMAGE_CONVERSION.md`, `IMAGE_BACKGROUND_REMOVAL.md`, `IMAGE_INPAINTING.md`, `IMAGE_UPSCALING.md`, `IMAGE_OCR.md`, `IMAGE_BROWSER_COMPATIBILITY.md`, `IMAGE_WORKFLOWS.md`, `IMAGE_WORKSPACE.md`, `IMAGE_BENCHMARKS.md`, `IMAGE_TEST_REPORT.md`, `PHASE_4_REPORT.md`, `PHASE_4_IMPLEMENTATION_CHECKLIST.md`, `PAGE_INVENTORY.md`, `ROADMAP.md`, `AGENTS.md` Phase 4 rules (HEIC no longer blocked; AI models listed; lazy asset rules), `ADDING_A_TOOL.md`, `PROCESSING_BENCHMARKS.md`, `README` if needed.
- Tests: extend Phase 4 engine/tool/workflow/CLI/tooling tests; new model/HEIC/OCR tests with realistic timeouts; Playwright E2E updated counts/assertions (AI method labels, HEIC tools, OCR languages/OSD, workflow runner, bundle), new compat spec; screenshots added; browser/Node benchmarks re-run idle if possible.
- Full gates: `pnpm typecheck`, `lint`, `format:check`, `check:boundaries`, `test`, web/admin/API builds, mobile typecheck/export, Chrome E2E, Firefox+WebKit compat, Python SDK/accounting tests, docs/page inventory generation. No deploy/publish/ads/payments.

## 4. Decision needed from partner (only blocking item)

**HEIC decoder license.** Preferred implementation uses `@keeratita/heic-converter` (MIT wrapper containing LGPL-3.0 libheif/libde265 WASM) for complete browser + Node HEIC support (8/10-bit, grid, orientation). It requires shipping LGPL notices/source links and accepting LGPL obligations (and HEVC patent licensing is a separate legal consideration). Alternative is permissive MIT-only (`ts-heic` + browser `heic-net` fallback), which works fully in browsers for 8-bit and 10-bit HEIC but leaves Node/CLI 10-bit HEIC unsupported.

## 5. Risks and mitigations

- **Asset weight:** models ~40 MB, ORT ~20 MB, OCR models/core ~30 MB, HEIC WASM ~0.6–8 MB. All are lazy same-origin static assets outside initial JS and loaded only on use; document exact sizes; models cached per session. Page builds still small; static deployment asset size grows.
- **Test/runtime time:** ONNX/OCR/HEIC inference adds seconds in Node/browser tests and E2E; give generous per-test/timeouts, keep real model tests representative; cache sessions; avoid parallel ORT oversubscription in Vitest (maybe test file timeouts 60–120 s).
- **Model quality:** lightweight models are honest baselines; UI/docs state limits (not Photoshop-grade, no generative reconstruction). Keep classical fallback and explicit method reporting.
- **Cross-browser:** WASM/worker differences in Firefox/WebKit; fall back explicitly if a runtime cannot run a model and report method; fix real failures found.
- **Divergence of registry metadata:** generating or validating lightweight catalog against full registry prevents drift; tests must cover.
- **No fake AI/HEIC:** tests assert real outputs/warnings/method labels; remove old “not AI/no decoder” copy everywhere once real models/decoders land; blocked lists updated.

## 6. Implementation order

1. OCR multilingual + OSD (assets, engine, schema/UI, tests/docs).
2. Website image workflow runner (route, UI, templates, tests/docs).
3. HEIC tools after partner license decision (decoder module, tools, fixtures, UI, docs/matrix).
4. Local neural models (ORT runtime/assets, engine functions, tool modes/UI/warnings, tests/docs).
5. Cross-browser Phase 4 compatibility spec + fixes.
6. Bundle splitting refactor (runtime dynamic registry, server props, lazy workspaces/results, lightweight nav catalog) + benchmark.
7. Full docs/catalog/inventory regeneration, benchmarks, gates, final report.
