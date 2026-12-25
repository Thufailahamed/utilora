# Image Processing Architecture (Phase 4)

**Status:** Implemented — 80 published image tools on the shared Utilora local-first foundation (Phase 4 limits completion, 2026-12-22).  
**Companion docs:** [IMAGE_ENGINE.md](IMAGE_ENGINE.md) · [IMAGE_TOOL_CATALOG.md](IMAGE_TOOL_CATALOG.md) · [IMAGE_CAPABILITY_MATRIX.md](IMAGE_CAPABILITY_MATRIX.md) · [IMAGE_WORKSPACE.md](IMAGE_WORKSPACE.md) · [IMAGE_SECURITY.md](IMAGE_SECURITY.md) · [IMAGE_TEST_REPORT.md](IMAGE_TEST_REPORT.md)

## 1. Goals and non-goals

**Goals**

- One canonical, platform-neutral image engine (`@utilora/image-engine`) reused by the website, Node/CLI, local MCP, SDK contracts and Worker-feasible API tools.
- Browser-first, local-first processing: no image upload for standard tools; no paid AI/segmentation APIs.
- Real decoding and real encoding for every advertised conversion/compression path.
- Honest capability boundaries: real local HEIC decoding (approved libheif/libde265 WASM), local neural models (U²-Netp segmentation, MI-GAN inpainting, Swin2SR 2× super-resolution) with explicitly labelled classical fallbacks, 12-language OCR + OSD, and no fabricated AI/generative claims. HEIC encoding, face recognition and generative text-to-image remain out of scope.
- Consistent shared workspace UI across all 80 published routes, reusing the neutral-ink + lime Utilora design system.
- Preserve Phase 2 processing infrastructure and Phase 3 PDF toolkit behavior, routes and tests.

**Non-goals for Phase 4**

- Full professional photo editor / Photo Studio, layer history, RAW development or non-destructive project files.
- Native iOS/Android implementation (`apps/mobile` is preserved, not expanded).
- Paid infrastructure, live ads, remote/cloud inference, Office conversion services, HEIC encoding or model downloads from third parties at runtime.
- Semantic image understanding / face recognition / biometrics.

## 2. Layer map

```text
packages/image-engine/
  core.ts          Raster model, pure raster ops, header inspection, pure PNG/JPEG codecs
  runtime.ts       Browser Canvas / Node Skia backends, BMP/TIFF/SVG/ICO decode, raster encode,
                   pure PNG/JPEG Worker fallback, progressive JPEG + AVIF WASM bridges
  filters.ts       Lanczos3 resampling, color adjustments, blur, sharpen, noise reduction,
                   auto-enhance analysis, pixelation, padding, borders, rounded corners, compositing
  processing.ts    Palette extraction, comparison metrics, classical background removal,
                   color-to-alpha transparency, diffusion inpainting, avatar crop
  compositing.ts   Canvas 2D text/watermark/meme/thumbnail/collage/combine/grid/passport-sheet rendering
  gif.ts           Animated GIF decode (gifuct-js) and encode/compress (gifenc)
  metadata.ts      EXIF/GPS/XMP/ICC/IPTC/PNG text parsing, lossless container metadata stripping,
                   DPI metadata rewriting (PNG pHYs, JFIF density), lossless PNG chunk helpers
  presets.ts       Versioned social-media presets and passport/visa requirement presets with sources/dates
  formats.ts       Multi-resolution ICO container writer/parser, Base64 helpers, favicon package builder
  ocr.ts           Tesseract.js multilingual OCR (12 tessdata_fast languages) + OSD orientation detection, lazy
  heic.ts          libheif/libde265 WASM HEIC/HEIF still decoder (lazy same-origin/Node assets)
  ai.ts            Local ONNX Runtime Web models: U²-Netp background matte, MI-GAN inpainting, Swin2SR 2× tiles
  index.ts         Public API, high-level remove-metadata/compress/target-size/PNG optimization, manifest
  shims.d.ts       Ambient types for utif/gifenc

packages/tool-registry/
  image-tools/
    helpers.ts     Shared schema/file/zip/emit helpers, tool factory (defineSingle), environment policy
    convert.ts     Group A (20 published, including heic_to_jpg / heic_to_png)
    compress.ts    Group B (10)
    transform.ts   Group C (12)
    edit.ts        Group D (12)
    intelligence.ts Group E (8)
    creative.ts    Group F (8)
    social.ts      Group G (6)
    inspect.ts     Group H (4)
    index.ts       IMAGE_TOOL_IDS, BLOCKED_IMAGE_TOOLS, createImageTools()
  image-example-outputs.ts   Deterministic example output metadata for registry validation
  image-marketing.ts         "One Tool a Day" deterministic demonstration scenarios
  index.ts         Canonical registry (base + PDF + image + other reference tools), validation, search

apps/web/
  app/image/page.tsx                 Dedicated `/image` category homepage
  components/image/image-home-client.tsx  Search + local recent/favorite tools
  components/image/image-studio.tsx  Upload-first studio on `/image`: open, edit, chain, undo, download
  components/image/studio-actions.ts Edits the studio runs in place, as settings over registry tools
  components/image/image-looks.tsx   Photo strips that start a studio edit
  components/image/image-page.css    Styles for `/image`
  components/processing/image-workspace.tsx Shared preview/compare/crop/region workspace + compare result view
  components/tool/workbench.tsx      Unified local execution workbench + batch panel + transfer controls
  components/tool/result-renderers.tsx Image result renderer (files, ZIP tables, metadata, palette, OCR, compare), lazy-loaded via next/dynamic
  components/tool/result-export.ts Pure result export helpers (no registry import)
  components/workflows/image-workflow-runner.tsx  Browser runner for the 6 image workflows (lazy workflow engine)
  lib/image-tool-ui.ts (+ data-a/b)  Generated ToolUiConfig content for every image tool (SEO/howTo/FAQs/limits)
  lib/processing-policies.ts         Image validation policies and multi-file limits
  lib/tool-icons.tsx                 Icon mapping for every image tool
  public/image-wasm/                 Lazy-loaded WASM binaries (AVIF encoder, MozJPEG, OxiPNG)
  public/ocr/                        Tesseract worker/legacy+LSTM cores, 12 tessdata_fast OCR models + osd
  public/heic/                       Lazy libheif/libde265 WASM decoder + license notices
  public/image-models/               Lazy ONNX models (U²-Netp, MI-GAN, Swin2SR) + ORT WASM + notices
  next.config.ts                     Legacy redirects (308), CSP (wasm-unsafe-eval), ORT WASM-only alias, node fallbacks
```

### Separation of responsibilities

| Concern                      | Module                                                                                                                                         | Notes                                                                                                                                                                                                                                                                                        |
| ---------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Decoding                     | `runtime.ts` (`decodeRaster`), `core.ts` (`decodePng`), `gif.ts` (`decodeGifFrames`), `metadata.ts`                                            | Header sniffing (`file-core`) → format-specific decoder. Canvas/Skia first; pure JS fallback (PNG/JPEG) for Workers; TIFF via UTIF; GIF frames via gifuct-js; BMP pure decoder.                                                                                                              |
| Encoding                     | `runtime.ts` (`encodeRaster`), `core.ts` (`encodePng`), `gif.ts` (`encodeGifAnimation`), `formats.ts` (`encodeIco`), `core.ts` (`encodeImage`) | Real encoders per format; BMP pure; progressive JPEG via MozJPEG WASM; AVIF via WASM (browser) or Skia (Node); GIF via gifenc.                                                                                                                                                               |
| Format conversion            | `runtime.ts`, `tool-registry/image-tools/convert.ts`                                                                                           | Universal converter + direct routes share one pipeline.                                                                                                                                                                                                                                      |
| Transformations              | `core.ts` (crop/rotate/flip/orientation), `filters.ts` (`resizeHighQuality`, padding, extend, border, rounded corners)                         | Lanczos3 resampling in pure TS for deterministic cross-environment output.                                                                                                                                                                                                                   |
| Filters / color              | `filters.ts`                                                                                                                                   | Single-pass adjustment pipeline, box-approx Gaussian blur, unsharp sharpen, median noise reduction, histogram auto-enhance, pixelation.                                                                                                                                                      |
| Compositing / creative       | `compositing.ts`                                                                                                                               | Canvas 2D drawing over `createDrawCanvas` browser/Skia backend; text wrapping/fitting; collage/combine/thumbnail/passport sheet; preview == export code path.                                                                                                                                |
| Metadata                     | `metadata.ts`                                                                                                                                  | Parser reads only real fields; lossless container strip preserves pixels; DPI metadata rewrite never touches pixels.                                                                                                                                                                         |
| Neural image tools           | `ai.ts` + same-origin `/image-models/`                                                                                                         | Lazy `onnxruntime-web` (WASM-only entry) sessions: U²-Netp salient matte (4.6 MB, Apache-2.0), MI-GAN inpainting (28.1 MB, MIT), Swin2SR-lightweight x2 quantized (7.1 MB, Apache-2.0, 64×64 overlapping tiles). `auto` falls back to classical with visible warning; `ai` fails explicitly. |
| Classical image tools        | `processing.ts`, `filters.ts`                                                                                                                  | Border-color flood cutout, chroma transparency, diffusion/Laplace inpainting, Lanczos3 (+unsharp) upscaling, deterministic auto-enhance, palette k-means, pixel diff. Never mislabelled as AI.                                                                                               |
| OCR / OSD                    | `ocr.ts`                                                                                                                                       | Tesseract.js WASM + 12 installed `tessdata_fast` models and `osd` model with legacy core from same-origin `/ocr`.                                                                                                                                                                            |
| HEIC decode                  | `heic.ts`                                                                                                                                      | Approved `@keeratita/heic-converter` (MIT wrapper; LGPL-3.0 libheif 1.23.7 + libde265 1.1.3 WASM) for 8/10-bit primary stills; orientation applied; SDR base layer warning for HDR gain maps.                                                                                                |
| Validation / schemas         | `tool-registry/image-tools/*` + `zod-setup.ts`                                                                                                 | Zod jitless schemas with defaults, refines, 16 MB/16 MP limits, file-source contracts, output refs.                                                                                                                                                                                          |
| Workspace / preview / export | `image-workspace.tsx`, `workbench.tsx`, `result-renderers.tsx`                                                                                 | Shared zoom/pan-by-scroll, before/after split, checkerboard, crop overlay, region overlay, live approximate CSS filter preview, fullscreen dialog, download/copy/transfer/batch.                                                                                                             |

## 3. Execution flow

1. **Tool page** (`/image/<slug>`) statically generated from registry (`dynamicParams = false`). Legacy slugs 308-redirect to the canonical slugs.
2. **Workbench** builds initial state from `tool.example`, validates chosen local file with `@utilora/file-core` policy (signature + limits), and renders the shared `ImageWorkspace` + auto-generated field controls (numbers, selects, text, boolean toggles, file picker).
3. **Run** invokes `@utilora/tool-runtime.execute(tool.id, inputs, { environment: "browser" })`: schema validation → lifecycle events → timeout/cancellation → execute → output schema validation → output size/metadata checks. Legacy base tools may use the local Worker; file tools execute locally on the main thread using the shared engine dynamic imports.
4. **Tool executor** (`image-tools/*.ts`) validates expected input format where relevant, decodes through `image-engine`, runs the operation, encodes, and returns either inline bytes or a structured temp `fileId` reference (`ctx.files.writeFile`, `preferReferences`).
5. **Result renderer** resolves stored files, shows metrics/attempts/entries/warnings, before/after preview, downloads, JSON/TXT exports for reports, and local temp transfers to compatible tools (including image → PDF).
6. **Cleanup**: object URLs revoked by preview components; execution temp references expire/cleanup per `@utilora/file-core`; batch panel stores outputs in browser temp store; no payload logging.

## 4. Platform / environment policy

| Environment                        | Decode/encode backend                                                                                                           | Supported image tools                                                                                                                                                                                                                                                                                              |
| ---------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Browser (`web`)                    | DOM/Offscreen Canvas + createImageBitmap/Image; lazy WASM AVIF/MozJPEG/OxiPNG/libheif + ONNX Runtime; Tesseract worker          | All 80                                                                                                                                                                                                                                                                                                             |
| Node/CLI/local MCP                 | `@napi-rs/canvas` (Skia) via dynamic `webpackIgnore` import + pure JS fallbacks; WASM/models loaded from local assets with `fs` | All 80 (uses internal ESM clients; documented MCP server is stdio wrapper)                                                                                                                                                                                                                                         |
| Cloudflare Worker (API/remote MCP) | No Canvas/Skia: pure PNG/JPEG codecs + pure header metadata parser                                                              | 7 Worker-feasible tools: `image_converter`, `image_compressor`, `image_resizer`, `image_cropper`, `image_rotate`, `image_flip`, `image_inspector` (PNG/JPEG core path; WebP/AVIF/GIF/TIFF/SVG return an explicit unavailable error in real Workers). Everything else is local-only and absent from API/remote MCP. |
| Native mobile                      | Preserved Phase 1/2 foundation only; no new native UI                                                                           | `image_inspector` contract remains compatible with the preserved mobile client (`image_inspector` still declares iOS/Android, header-only parser). Phase 4 tools are web/agent-only per website-first strategy.                                                                                                    |

## 5. Dependency and bundle boundaries

- No new state-management, styling, drag-and-drop, crop or UI-kit dependency was introduced; the workspace uses React + existing CSS variables/primitives and the existing Dialog focus trap.
- No OpenCV/Fabric/Konva/FFmpeg dependency was added: the required crops, drawing layers, text measurement, collages and thumbnails are implemented on the Canvas 2D context shared by browser/Skia; pixel filters are pure TS.
- Heavy codecs and model assets are loaded lazily only inside execution: AVIF (~3.3 MB), MozJPEG (~246 KB), OxiPNG (~231 KB), libheif (~610 KB), ONNX Runtime WASM (~14 MB), U²-Netp (4.6 MB), MI-GAN (28.1 MB), Swin2SR (7.1 MB), Tesseract worker/cores/models (`/ocr` ~33 MB total, fetched per language/OSD). Initial bundles contain no codec/model binaries; first run downloads only the needed asset.
- The browser `onnxruntime-web` import is webpack-aliased to `onnxruntime-web/wasm` so the JSEP/WebGPU runtime is not bundled.
- The website bundles a lightweight generated catalog (`packages/tool-registry/catalog.ts`) for header/palette/search; the full registry loads on first execution. Tool pages server-pass the serialized tool descriptor and UI config to `ToolWorkbench`; `ToolResultView`, `ImageWorkspace` and `PdfVisualTool` are lazy chunks.
- AVIF encoding uses `@jsquash/avif` WASM in browsers (Canvas cannot encode AVIF in Chrome) and Skia in Node; progressive JPEG uses `@jsquash/jpeg` (MozJPEG) in both.
- `@napi-rs/canvas` fails cleanly when unavailable; pure JPEG encode fallback was added in Phase 4 so Worker-feasible legacy tools keep working without Canvas.

## 6. Testing & extension

- New image tools: add engine primitives (tested in `tests/phase4-image-engine.test.ts`), add registry definition in the matching `image-tools/*.ts` group, add `IMAGE_TOOL_IDS` entry, add `image-tool-ui-data-a/b.ts` content, add deterministic fixture/example output, update marketing scenario, regenerate catalog/matrix with `node scripts/generate-image-docs.mjs` and refresh the lightweight web catalog with `node --experimental-strip-types scripts/generate-tool-catalog.mjs` (then Prettier).
- Run `tests/phase4-image-tools.test.ts` (all 80 examples execute, platform invariants, representative assertions), `tests/phase4-workflows.test.ts` (6 workflows + runner metadata), `tests/phase4-cli.test.ts` (CLI), `tests/phase4-tooling.test.ts` (marketing/transfer), `tests/web-catalog.test.ts` (catalog parity) and Playwright `e2e/phase4.spec.ts` / `e2e/phase4-workflows.spec.ts` / `e2e/phase4-compat.spec.ts`.
- Never add a tool whose function depends on a paid API/model or a container you cannot run; keep it unpublished and document the requirement in `IMAGE_CAPABILITY_MATRIX.md`.
