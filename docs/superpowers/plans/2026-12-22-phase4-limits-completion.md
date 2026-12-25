# Phase 4 Limits Completion Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking. (No git repository exists in this workspace, so commit steps are omitted.)

**Goal:** Complete the documented Phase 4 product limitations locally: multilingual OCR + OSD, HEIC→JPG/PNG with the approved LGPL decoder, local neural models for background removal/inpainting/super-resolution, a browser image-workflow runner, Firefox/WebKit Phase 4 compatibility, and lazy bundle splitting.

**Architecture:** Extend `@utilora/image-engine` with dynamic same-origin assets (HEIC WASM, ONNX Runtime WASM + models, OCR models/legacy core), wire new contracts/UI through the canonical registry, add a client workflow runner using `@utilora/workflow-engine` + `webFiles`, add a Phase 4 compat spec, and split registry/zod/UI/visual components out of initial client JS.

**Tech Stack:** TypeScript, Next.js 16 webpack, `@utilora/image-engine`, `@utilora/tool-registry`, `@utilora/tool-runtime`, `@utilora/workflow-engine`, `@keeratita/heic-converter`, `onnxruntime-web`, `tesseract.js`, Playwright, Vitest.

**Spec:** [docs/superpowers/specs/2026-12-22-phase4-limits-completion-design.md](../specs/2026-12-22-phase4-limits-completion-design.md)

## Global Constraints

- Local-first only; no paid APIs, cloud inference, deployment, publishing, live ads/payments or credentials.
- Use `zod-setup.ts` jitless Zod; no `eval`/`new Function`; production CSP `'wasm-unsafe-eval'` + `worker-src 'self'` only.
- Heavy libraries/assets must be dynamic imports/lazy same-origin files, never top-level in registry/client initial JS.
- 16 MB input, 16,000,000 pixels, 12,000 px side caps; keep honest errors/warnings and never fake AI/output.
- Preserve neutral-ink + lime design system, shared `ImageWorkspace`, accessible controls, reduced-motion behavior.
- Approved HEIC decoder: `@keeratita/heic-converter` (MIT wrapper; LGPL-3.0 libheif 1.23.7 + libde265 1.1.3 WASM) with LGPL notices/source links and HEVC patent caveat. This is not legal clearance.
- Local neural models: U²-Netp (Apache-2.0, 4.6 MB), MI-GAN pipeline v2 (MIT, 28.1 MB), Swin2SR-lightweight x2 quantized (Apache-2.0, 7.1 MB) via `onnxruntime-web` (MIT) from same-origin `/image-models/`.
- OCR languages installed/tested: `eng`, `spa`, `fra`, `deu`, `ita`, `por`, `rus`, `ara`, `hin`, `chi_sim`, `jpn`, `kor` + `osd` (tessdata_fast, Apache-2.0).
- `image_upscale` contract: keep `scale: "2"|"3"|"4"`; add only `method: "auto"|"ai"|"classical"`. `auto`/`ai` use neural 2× + Lanczos remainder for 3×/4× with warning; `ai` fails explicitly if model unavailable; `classical` Lanczos only.
- No native mobile expansion; preserve `apps/mobile`, run mobile typecheck/export when shared packages change.
- Use `/tmp/utilora-tools/node_modules/.bin` on `PATH`; system Chrome at `/Applications/Google Chrome.app/Contents/MacOS/Google Chrome`.

## Review Focus

- HEIC inputs with 10-bit/alpha/rotated containers or malformed/truncated bytes: decoder must apply orientation, reject bad/oversized files cleanly, and never hang the browser/Node process.
- Neural model/runtime unavailable, missing asset, cancellation or memory failure: `auto` falls back to classical with an explicit warning; `ai` fails explicitly; output reports actual `method` and never labels classical as AI.
- OCR with rotated images, script mismatch, unsupported language or missing model: OSD auto-rotation must rotate by the detected correction (not double-rotate), fall back with warning if OSD unavailable, and reject uninstalled languages before worker creation.
- Workflow runner failure paths: missing/oversized/wrong-type upload, invalid regions, step failure, cancellation, expired temp file; no fake Run button/result and intermediate temp files cleaned.
- Bundle split regressions: command palette/header search, tool execution/transfer/preview and workers still work after removing registry/UI imports from initial client JS; dynamic chunks load only when needed.

---

### Task 1: Multilingual OCR + OSD assets/engine

**Files:**

- Create assets under `apps/web/public/ocr/` (`*.traineddata.gz` for 11 new languages + `osd.traineddata.gz`, `tesseract-core-simd.wasm.js`, `tesseract-core-simd.wasm`).
- Modify: `packages/image-engine/ocr.ts`, `packages/tool-registry/image-tools/intelligence.ts`, `apps/web/lib/image-tool-ui-data-b.ts`, `apps/web/components/tool/result-renderers.tsx`, docs (`IMAGE_OCR.md`, `IMAGE_MODEL_LICENSES.md`, `IMAGE_AI_MODELS.md`, `IMAGE_LIBRARY_LICENSES.md`).
- Test: `tests/phase4-image-engine.test.ts`, `tests/phase4-image-tools.test.ts`, `e2e/phase4.spec.ts`.

**Interfaces:**

- `IMAGE_OCR_LANGUAGES`: array of `{ code, name, nativeName, installed, tested, modelFile }` for 12 languages.
- `ImageOcrOptions`: add `detectOrientation?: boolean` (default `true`), keep `language`, `preprocess`, `signal`, `progress`, `assetBase`, `recognize`.
- `ImageOcrResult`: add `osd: { requested: boolean; available: boolean; orientationDegrees: number | null; rotatedDegrees: number; script: string | null; scriptConfidence: number | null; orientationConfidence: number | null; note: string }`.
- `ocrImage(bytes, options)` rotates image clockwise by `orientation_degrees` after OSD detection when `detectOrientation` is true; runs OCR worker for chosen language; OSD uses separate worker with `language = "osd"`, `legacyCore: true`, `legacyLang: true`; browser `corePath` only for OSD (`${origin}/ocr/tesseract-core-simd.wasm.js`), Node default resolution; warning on OSD failure (still runs OCR on original).

- [ ] Download/gzip tessdata_fast models (`spa fra deu ita por rus ara hin chi_sim jpn kor osd`) into `apps/web/public/ocr/`; copy `tesseract-core-simd.wasm(.js)` from `tesseract.js-core`; record sizes/sources/licenses.
- [ ] Failing tests: language catalog size/entries/schema accepts all codes, rejects unknown; real OCR for representative scripts using generated fixture images (render with `@napi-rs/canvas` system fonts where available; injected recognizer for any font unavailable); OSD detects 90°-rotated fixture and output text becomes readable; OSD unavailable retains original with warning.
- [ ] Implement `ocr.ts` language list, OSD worker, rotation via `rotateImage` from core, result fields/warnings; update tool schema `language` enum + field options + `detectOrientation` field + processing notes; output schema includes `osd`.
- [ ] Update result renderer language label (native name), OSD metric/section; update tool UI data language list/howTo/limitations/FAQs.
- [ ] Run engine/tool tests, web/typecheck, regenerate docs/matrix; add Chrome E2E for non-English OCR + OSD toggle.

### Task 2: Website image workflow runner

**Files:**

- Create: `apps/web/lib/image-workflow-ui.ts`, `apps/web/components/workflows/image-workflow-runner.tsx`, `apps/web/app/workflows/run/[workflowId]/page.tsx`, `e2e/phase4-workflows.spec.ts` (or extend phase4).
- Modify: `apps/web/app/workflows/templates/page.tsx`, `apps/web/components/workflows/workflow-tabs.tsx` if needed, `e2e/phase4.spec.ts`, `tests/phase4-workflows.test.ts`, docs (`IMAGE_WORKFLOWS.md`, `PAGE_INVENTORY.md` regenerated).
- Reuse: `runWorkflow`, `IMAGE_WORKFLOWS`, `webFiles`, `workflow-local.tsx`/`WorkflowTabs`, `recordWorkflowRun`, existing CSS/primitives, download helper (`recordDownload`).

**Interfaces:**

- `IMAGE_WORKFLOW_UI: Record<string, { title, description, outputHint, fields: Array<{ key, label, kind: "number"|"select"|"text"|"textarea", options?, min?, max?, step?, hint? }> }>` with fileId handled uniformly.
- Route `/workflows/run/[workflowId]` static params from `IMAGE_WORKFLOWS`; 404/notFound for unknown; metadata unique; robots index for available workflows.
- Client runner seeds uploaded file via `webFiles.write(bytes, name, mime)`, runs `runWorkflow(workflow, { environment: "browser", randomUUID: crypto.randomUUID, inputs, files: webFiles.executionFilesWithCleanup(), signal, onStepState, onProgress })`, resolves output `fileId`s via `webFiles.readFile`, displays images/ZIP/PDF preview+download, step list states/durations, error/empty states, cancel, Reset; records local run metadata.
- Privacy workflow `regions`: when image selected, provide "Use center region" helper computing a region from image dimensions via `inspectImage`; regions required textarea prefilled with center region for convenience.
- Templates page lists six image workflows with real “Run workflow” links; remove them from planned list; keep PDF templates read-only with honest copy.

- [ ] Failing E2E/Vitest: templates page shows 6 runnable image workflow links and no image workflow under planned; workflow UI metadata complete for all 6; runner uploads `example.png`, runs website optimization workflow, shows completed steps + output preview/download with WebP output; cancel/failed upload shows accessible error.
- [ ] Implement UI metadata, client runner, route page, template links/tabs copy.
- [ ] Add axe/mobile checks and screenshots (`image-workflow-runner.png`, `image-workflow-result.png`).
- [ ] Update docs + regenerate page inventory.

### Task 3: HEIC tools with approved LGPL decoder

**Files:**

- Install `@keeratita/heic-converter`; copy required wasm/glue assets to `apps/web/public/heic/` (determine exact files needed by package; include LICENSE/third-party notices).
- Create: `packages/image-engine/heic.ts`, add exports in `index.ts`; add `heic_to_jpg` and `heic_to_png` definitions in `packages/tool-registry/image-tools/convert.ts` + `IMAGE_TOOL_IDS` in `index.ts`; add fixture bytes (8-bit grid, 10-bit) in `fixtures.ts`; example outputs in `image-example-outputs.ts`; marketing entries; UI data; policies allow `.heic`; icons; transfers.
- Modify: `runtime.ts` `decodeRaster` to use new HEIC decoder when format heic (browser+Node); `packages/tool-registry/image-tools/index.ts` remove HEIC from `BLOCKED_IMAGE_TOOLS` (empty), update counts/tests; `/image` page blocked section/FAQs/copy/counts; `scripts/generate-image-docs.mjs`; tests (`phase4-image-engine`, `phase4-image-tools`, `phase4-tooling`, `core`, website-first, API/MCP counts only if needed; local MCP becomes 147 entries? verify); docs.

**Interfaces:**

- `decodeHeic(input: Uint8Array, options?: { environment?: "browser"|"node"; signal?: AbortSignal; assetBase?: string }): Promise<{ image: RasterImage; width; height; method: "libheif-wasm"; orientationApplied?: boolean; warnings: string[] }>`
  - Browser: lazy dynamic import `@keeratita/heic-converter` with `LibheifDecoder({ locateFile: () => "/heic/heic-decoder.wasm" })` (verify actual runtime fetch paths) or wasmBinary; Node: load wasm file from `apps/web/public/heic/heic-decoder.wasm` using `fs`/fetch fallback via `assetBase`/`UTILORA_HEIC_ASSETS`; pass raw bytes, decode RGBA, enforce MAX_PIXELS/MAX_DIMENSION before return.
  - Tools: validate format `heic`; decode; encode JPG (quality default 90, background flatten) / PNG; output with fields consistent with conversion tools (`bytes`, `filename`, `mime`, `format`, `size`, `width`, `height`, original/result sizes, warnings, method/decoder metadata if output schema permits). Verify actual output payload schema from `defineSingle` helper patterns and include summary fields.
- Platform exposure: local-only (`platformsLocal`/`environmentsLocal`), workerCompatible false; `processing.notes` truthful (SDR base layer, no HDR tone mapping, LGPL decoder, no HEIC encode).
- Image homepage counts 80, groups A 20, conversion group includes HEIC routes; blocked section removed/replaced with remaining limits (no HEIC encoding, HDR caveat); FAQ updated; page metadata 80 tools.

- [ ] Add fixtures (generate small valid 8-bit & 10-bit HEIC via existing temp corpus artifacts or sips; verify decode in Node test; include synthetic small files in repo with provenance); failing engine tests decode both → JPG/PNG real signatures/dims, orientation case, malformed/bad-magic rejection, oversized header rejection.
- [ ] Implement `heic.ts`, runtime integration, assets/license notices; verify Node + then browser decode (Chrome E2E).
- [ ] Add registry tools/IDs/examples/UI copy/icons/policies/marketing/transfers; update blocked list and counts; tests.
- [ ] Update `/image` page, generator docs, docs matrix/codecs/conversion/licenses/AI models; regenerate catalog/matrix/page inventory.
- [ ] Playwright E2E: `/image/heic-to-jpg` & `/image/heic-to-png` example run, real download, result dimensions, method/license note; homepage 80 count; screenshots.

### Task 4: Local neural models for background removal, inpainting, super-resolution

**Files:**

- Install `onnxruntime-web` (verify minimal dist files); copy required ORT runtime assets + model files into `apps/web/public/image-models/` (`ort/`, `u2netp.onnx`, `migan_pipeline_v2.onnx`, `swin2sr_lightweight_x2.onnx`, model source/license notices).
- Create: `packages/image-engine/ai.ts` (or `ai-models.ts`) exporting ORT session loader, preprocessing, `removeBackgroundNeural`, `inpaintRegionsNeural`, `upscaleNeural2x`; add exports in `index.ts`.
- Modify tools: `image_remove_background` & `image_change_background` (`intelligence.ts`), `image_remove_object`, `image_upscale`; UI data for these tools; result renderer method/model readouts if generic handles; workflows (`image-ecommerce-product` may pass method; privacy unaffected); tests/benchmarks/docs (`IMAGE_AI_MODELS.md`, `IMAGE_MODEL_LICENSES.md`, `IMAGE_BACKGROUND_REMOVAL.md`, `IMAGE_INPAINTING.md`, `IMAGE_UPSCALING.md`, `IMAGE_WORKSPACE`/creative notes as needed).

**Interfaces:**

- `loadAiModel(name: "u2netp"|"migan"|"swin2sr", options?: { environment?: "browser"|"node"; assetBase?: string; signal?: AbortSignal }): Promise<Session>` with cached sessions; browser ORT `wasmPaths` same-origin `/image-models/ort/`, Node uses local files; `numThreads` safe default 1 (or 2 if crossOriginIsolated and available); `env.allowRemoteModels` N/A (direct ORT no remote).
- `removeBackgroundNeural(image: RasterImage, options?: { signal?, progress?, modelBase?, environment? }): Promise<{ image: RasterImage; method: "neural-u2netp"; model: string; warnings: string[] }>`
  1. Resize to 320×320; input RGB planar float32 `(v/255 - mean)/std` with ImageNet mean/std; run `u2netp.onnx` input name from session; take first output (d1), min-max normalize; resize matte back to source dims (bilinear or Lanczos via canvas) and apply as alpha (premultiplied-aware) to preserve color unpremultiplied; return RGBA cutout.
- `inpaintRegionsNeural(image, regions, options?): Promise<{ image; method: "neural-migan"; model; warnings }>`: validate regions; pad/crop working image to multiples of 8 (max longest side 1024; if larger, downscale working image then upscale/feather composite inside mask back to original); build mask uint8 `255` known, `0` inside region(s) (verify exact semantics); run `migan_pipeline_v2.onnx` with `image` uint8 planar RGB [1,3,H,W], `mask` uint8 [1,1,H,W]; decode `result` uint8 planar RGB → RGBA; composite result inside mask and original unchanged outside mask; return warnings.
- `upscaleNeural2x(image, options?): Promise<{ image; method: "neural-swin2sr"; model; warnings; tiles: number }>`: tile source into 64×64 patches with overlap (e.g., 8 px) and blend output 2× size; cap total input pixels/tiles (e.g., max 512×512 = 64 tiles input; 16 MP output cap; if tile budget exceeded return explicit error suggesting smaller input or classical); input float32 RGB /255; output tensor channel-first [1,3,2H,2W], clamp/round to RGBA; stitch with overlap blending; preserve alpha? If input has alpha, process RGB and upscale alpha separately (Lanczos) or handle compositing; warnings mention tiled lightweight 2× SR.
- Tool contracts:
  - Background remove/change: input `method: z.enum(["auto","ai","classical"]).default("auto")`; output/result extra method/model/fallback/warnings. `auto`: try neural unless environment or unsupported? always try; on error fallback classical with warning "Neural model unavailable; used classical color segmentation." `ai`: throw explicit `AI_MODEL_UNAVAILABLE` / error. `classical`: unchanged classical behavior (preserve tolerance/feather fields). For change background: neural cutout then composite solid/gradient background; if backgroundMode image? inspect existing fields and preserve all; AI path supports solid/gradient; for image background, composite cutout over supplied background image (existing behavior). Ensure output alpha/size.
  - Object removal: input `method` default `"auto"`; `auto` tries MI-GAN, falls back classical diffusion with warning; `ai` fails explicitly; classical existing. Output method/model/fallback.
  - Upscale: input `method` default `"auto"`; existing `scale` enum 2/3/4. For 2×: auto/ai neural 2×; fallback classical for auto; ai error if unavailable. For 3×/4×: auto/ai neural 2× then Lanczos remainder (`scale/2`); warnings state two-stage resampling and model/method; classical Lanczos only. Preserve existing fields (sharpen etc. if present). Output reports method/model/stages/warnings.
- UI/data: update field hints/options labels for method; rewrite limitations/howTo/FAQs to describe local models + classical fallback; keep privacy local. Add method explanation note. Result renderer: ensure method/model/fallback/warnings show (generic ImageResult extras/warnings likely does; verify and add readable metrics if not).
- Tests:
  - Engine tests using real models from `apps/web/public/image-models` (Node ORT; generous timeout 60–120s): U2Netp mask cutout on synthetic/real fixture (e.g., a generated solid background + centered shape/portrait fixture must produce transparent corner / non-empty alpha difference), MI-GAN inpainting changes masked pixels and preserves unmasked pixels exactly, Swin2SR 64×64→128×128 doubles dimensions and modifies pixels, caching/progress; missing-asset fallback path via invalid assetBase/browser no asset; abort signal.
  - Tool tests: auto/ai/classical modes update method/warnings; classical regression unchanged; structured fileId; output validation.
  - Browser E2E: `/image/remove-background` default AI result method neural-u2netp (may wait longer for model/ORT load) + classical mode still works; `/image/remove-object` AI result; `/image/upscale` AI 2× result dims; update existing test expecting classical warning to test both/choose classical or adjust assertions; model assets not in initial HTML; screenshots.
- [ ] Asset procurement/copy + license notices (`IMAGE_MODEL_LICENSES.md`, `IMAGE_LIBRARY_LICENSES.md`).
- [ ] Implement ORT runtime + engine functions with unit tests.
- [ ] Update tools/contracts/UI/result renderer/workflow inputs (e-commerce workflow should still pass with default auto; verify tests).
- [ ] Update docs/benchmarks/matrix + add E2E flows; run gates.

### Task 5: Firefox + WebKit Phase 4 image compatibility

**Files:**

- Create: `e2e/phase4-compat.spec.ts`; modify `playwright.compat.config.ts` testMatch; fix product/test bugs found.
- Modify: `docs/IMAGE_BROWSER_COMPATIBILITY.md`, `IMAGE_TEST_REPORT.md`, `IMAGE_CAPABILITY_MATRIX.md` generator notes.

**Coverage:** `/image` homepage search/no overflow; `/image/convert` PNG→WebP or JPG download; `/image/convert` AVIF WASM conversion (download ftypavif or explicit error if unsupported — aim pass); `/image/resize` example run; `/image/crop` pointer drag -> numeric values; `/image/metadata` EXIF/GPS + JSON download; `/image/ocr` English extraction; `/image/remove-background` auto AI works or honest fallback warning (and assert method text); `/image/compare` modes; maybe `/image/heic-to-jpg` example. Keep runtime reasonable; use reducedMotion mode, 60-90s timeouts; skip only browser-inherent features with documented reason (don't hide failures).

- [ ] Write spec, run Firefox+WebKit, fix failures (e.g., ORT wasm path, OCR core path, pointer scroll, download handling).
- [ ] Final compat run includes Phase 2 suite + Phase 4 compat spec; document exact pass counts/times and any unverified features.

### Task 6: Bundle splitting + final docs/evidence

**Files:**

- Modify: `packages/tool-runtime/index.ts`, `apps/web/app/[category]/[slug]/page.tsx`, `apps/web/components/tool/workbench.tsx`, `apps/web/components/tool/result-renderers.tsx`, `apps/web/lib/tool-ui.ts` (server-only config lookup), site header/command palette/root layout/navigation/catalog client modules, worker-client/worker runtime if needed, `scripts/browser-benchmarks.mjs` if routes adjust, `scripts/generate-image-docs.mjs`, docs.

**Steps:**

- [ ] Baseline: record current initial JS (1,922,340 raw / 537,403 gzip tool pages; 1,427,036 / 398,262 `/image`) and chunk membership; snapshot before edits via browser benchmark.
- [ ] Refactor `tool-runtime` to dynamic-import registry inside `execute` (keep type-only imports); verify Node/CLI/MCP/worker tests; update worker if static registry assumptions.
- [ ] Server-pass `tool` descriptor + config to `ToolWorkbench`; remove client imports of `getTool`/`getToolUi`/tool-ui configs; refactor `result-renderers` to accept tool/category props; resolve transfer source name without registry (e.g., transfer record metadata or lazy dynamic import in handler); ensure `tool-ui.ts` not bundled client-side.
- [ ] Lazy load `ImageWorkspace` / `ImageCompareResultView` / `PdfVisualTool` / heavy result renderers via `next/dynamic` (accessible loading placeholder); verify previews still work.
- [ ] Decouple site header/command palette/search experience from full registry: pass a serializable catalog (tool summaries + categories/collections/nav data) from server layout or add generated lightweight catalog module (`packages/tool-registry/catalog.ts` generated/validated against registry) used by client components; preserve search/navigation behavior; update affected client pages (`/tools`, `/`, `/image`, workspaces) that import registry only for display/search.
- [ ] Measure with browser benchmarks; iterate until meaningful reduction (target tool pages ≤~1.1 MB raw/≤~300 KB gzip; record actual). Run E2E incl. command palette/search, tool layout, workflow runner.
- [ ] Update `IMAGE_ARCHITECTURE.md`, `IMAGE_WORKSPACE.md`, `IMAGE_BENCHMARKS.md`, `PROCESSING_BENCHMARKS.md`, `PHASE_4_REPORT.md`, `PHASE_4_IMPLEMENTATION_CHECKLIST.md`, `PHASE_5_HANDOFF.md`, `ROADMAP.md`, `AGENTS.md`, `ADDING_A_TOOL.md`, `README.md`.
- [ ] Regenerate docs (`node scripts/generate-image-docs.mjs`, `node scripts/generate-page-inventory.mjs`), run Prettier, run full gates: typecheck, lint, format:check, boundaries, tests, web/admin/API builds, mobile typecheck+export, Chrome E2E, compat suite, benchmarks, Python tests. Clean temp artifacts. Record actual evidence, no overclaims.
