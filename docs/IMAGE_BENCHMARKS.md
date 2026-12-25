# Image Performance Benchmarks (Phase 4)

All numbers below are real measurements from this repository, not estimates. Raw JSON: [`docs/benchmarks/image-benchmarks.json`](benchmarks/image-benchmarks.json) and [`docs/benchmarks/browser-benchmarks.json`](benchmarks/browser-benchmarks.json).

> **Host-load caveat:** these measurements were captured on `2026-12-21T23:50:07.218Z` (Node) and `2026-12-22T03:57:47.181Z` (browser) on a shared macOS host whose unrelated background load varied during the session (load averages observed from single digits to 15+). Single-run timings are therefore noisy and sometimes higher than idle runs. Treat the tables as real evidence that work executes on actual fixtures, not SLA targets; re-run on an idle machine with warm-up/multiple iterations before comparisons.

## Node engine environment

- macOS `darwin` `arm64`, Node `v24.16.0`, no warm-up (single run), Node Canvas via `@napi-rs/canvas` (Skia) where Canvas is required (browser-equivalent code paths run in Node via Skia/pure fallbacks).
- Fixtures: generated 1024×768 gradient photo, 800×600 deterministic noise raster, EXIF+GPS JPEG fixture (1,165 bytes), OCR fixture 520×160, HEIC 64×48 8-bit fixture, 256×256/128×128/64×64 synthetic rasters for neural runs, animated GIF fixture.
- Target-size case: 800×600 noise JPEG (421,975 bytes) target 50% (210,988 bytes) with max 18 iterations → `targetMet=true`, `attemptsUsed=7`, final 194,625 bytes.
- Heap-used delta measured around the script: `6.71 MB` (not a peak-memory profile; GC timing makes this non-authoritative).

| Workload                             | Detail                                                   | Time (ms) |
| ------------------------------------ | -------------------------------------------------------- | --------: |
| PNG encode                           | 1024×768 gradient photo                                  |    146.76 |
| PNG decode                           | 331102 bytes                                             |      4.42 |
| JPEG encode                          | 1024×768 q85                                             |      8.06 |
| JPEG decode                          | 154481 bytes                                             |      2.75 |
| WebP encode                          | 1024×768 q82                                             |     44.14 |
| WebP decode                          | 168616 bytes                                             |      7.37 |
| Resize Lanczos3                      | 1024×768 → 512×384                                       |     26.29 |
| Crop                                 | 800×600 from 1024×768                                    |      0.18 |
| Color adjustments                    | brightness + contrast + saturation 1024×768              |     14.11 |
| Blur                                 | 1024×768 radius 4                                        |    131.35 |
| Sharpen                              | 1024×768 amount 120 radius 1                             |     93.85 |
| Palette extraction                   | 1024×768, 8 colors                                       |     17.69 |
| Image comparison                     | 800×600 identical pair + diff image                      |      9.45 |
| Target-size compression              | 800×600 noise JPEG → 50% of original (max 18 attempts)   |     47.04 |
| Progressive JPEG encode              | 256×256 q80 via MozJPEG WASM                             |     35.37 |
| AVIF encode                          | 256×256 q55 via Skia                                     |     59.99 |
| Animated GIF compress                | fixture 2 frames → 8×8, 16 colors                        |      5.35 |
| Metadata read                        | EXIF+GPS JPEG fixture (1165 B)                           |      0.56 |
| Metadata strip (lossless)            | EXIF JPEG fixture                                        |      0.16 |
| OCR                                  | 520×160 fixture, eng, grayscale                          |    212.08 |
| OCR + OSD orientation detection      | 520×160 fixture, eng, OSD legacy core                    |    197.19 |
| HEIC decode (libheif WASM)           | 64×48 8-bit example.heic                                 |     13.44 |
| Neural background removal (U²-Netp)  | 256×256 synthetic raster, ORT WASM session load included |    975.49 |
| Neural inpainting (MI-GAN)           | 128×128 synthetic raster, one 32×32 region               |    885.14 |
| Neural 2× super-resolution (Swin2SR) | 64×64 synthetic raster → 128×128                         |   3403.17 |

### What these timings mean

- Real PNG/JPEG/WebP encode/decode, Lanczos3 resizing, filters, palette k-means, comparison heatmap, bounded target-size search, progressive JPEG WASM, AVIF (Node Skia), animated GIF re-encode, metadata strip, HEIC decode, OCR/OSD and local ONNX neural inference all executed on actual fixtures; no mocked timers.
- PNG encode/decode uses pure JS and is slower than native JPEG/WebP paths in Node; expected and relevant to Worker fallback.
- Neural timings include first session creation/model loading for U²-Netp, MI-GAN and Swin2SR (sessions are cached in-process for subsequent runs); these are CPU WASM runs, not GPU/cloud inference.
- OCR includes Tesseract model/worker initialization; OCR + OSD loads the legacy OSD core/model. HEIC includes libheif/libde265 WASM initialization.
- Blur/sharpen/palette/comparison are pure JS pixel loops; large images scale with pixel count and are subject to caps/timeouts.

## Browser production measurements (Chrome 159.0.8154.113, desktop 1280×900)

- Browser: `159.0.8154.113` (system Google Chrome), headless, viewport `1280×900`, `hardwareConcurrency=10`, deviceMemory=16 GB, crossOriginIsolated=`false`.
- Server: local production build (`next start`), captured `2026-12-22T03:57:47.181Z`. Single-run observations include Playwright overhead.

### Initial JavaScript referenced by server HTML (same-origin scripts)

| Route                     | Script tags | Raw JS bytes | Gzip-9 JS bytes |
| ------------------------- | ----------: | -----------: | --------------: |
| `/`                       |          14 |      812,441 |         231,370 |
| `/tools`                  |          15 |      820,631 |         233,786 |
| `/calculators/percentage` |          18 |      971,027 |         282,238 |
| `/image`                  |          14 |      816,327 |         232,124 |
| `/image/resize`           |          18 |      971,027 |         282,238 |
| `/image/compress`         |          18 |      971,027 |         282,238 |
| `/image/convert`          |          18 |      971,027 |         282,238 |
| `/image/crop`             |          18 |      971,027 |         282,238 |
| `/image/ocr`              |          18 |      971,027 |         282,238 |
| `/pdf`                    |          14 |      816,235 |         232,087 |
| `/pdf/extract-pages`      |          18 |      971,027 |         282,238 |
| `/pdf/organize`           |          18 |      971,027 |         282,238 |
| `/text/word-counter`      |          18 |      971,027 |         282,238 |

- Tool pages are **971,027 raw / 282,238 gzip** initial HTML script bytes; `/image` is **816,327 raw / 232,124 gzip**; `/` is **812,441 raw / 231,370 gzip**. Before bundle splitting, tool pages were 1,922,340 raw / 537,403 gzip and `/image` 1,427,036 / 398,262.
- **How the split works:** server tool pages pass a serializable tool descriptor + UI config to `ToolWorkbench`; `@utilora/tool-runtime.execute` dynamically imports the full registry; `ToolResultView`, `ImageWorkspace` and `PdfVisualTool` are lazy chunks; header/command palette/search/workspaces use the generated lightweight catalog (`@utilora/tool-registry/catalog`) and `@/lib/format` pure helpers.
- **Lazy assets verified not in initial HTML scripts:** AVIF WASM (3.49 MB), MozJPEG WASM (252 KB), OxiPNG WASM (236 KB), HEIC decoder WASM (~610 KB), ONNX Runtime WASM (~14 MB), local models (U²-Netp 4.6 MB, MI-GAN 28.1 MB, Swin2SR 7.1 MB) and OCR assets (~33 MB). They load only when their tool executes.
- **Offline warm-up nuance:** after hydration, tool pages warm the lazy execution registry + result/workspace chunks (and PDF visual when needed) so the service-worker caches them and visited tools remain executable offline. Those post-load chunks are **not** included in the initial HTML script byte counts above; they add post-hydration transfer and were added specifically to satisfy offline tool execution after splitting.
- Gzip figures are gzip-9 of each referenced script; real CDN Brotli transfer sizes may differ. Cache hits are excluded.

### Navigation timing (single observed run, local production server)

| Route                     | TTFB (ms) | FCP (ms) | Load event (ms) | Observed goto (ms) |
| ------------------------- | --------: | -------: | --------------: | -----------------: |
| `/`                       |         4 |        0 |             116 |                130 |
| `/tools`                  |        20 |        0 |              52 |                 64 |
| `/calculators/percentage` |        11 |        0 |              48 |                 57 |
| `/image`                  |        19 |        0 |              46 |                 52 |
| `/image/resize`           |         5 |        0 |              19 |                 36 |
| `/image/compress`         |         5 |        0 |              19 |                 38 |
| `/image/convert`          |         6 |        0 |              19 |                 35 |
| `/image/crop`             |         5 |        0 |              20 |                 37 |
| `/image/ocr`              |        50 |        0 |             148 |                194 |
| `/pdf`                    |        10 |        0 |              50 |                 81 |
| `/pdf/extract-pages`      |        21 |        0 |              44 |                 55 |
| `/pdf/organize`           |         9 |        0 |              35 |                 54 |
| `/text/word-counter`      |        12 |        0 |              30 |                 65 |

`FCP=0` means no first-contentful-paint entry was returned in that run (measurement artifact), not zero paint time. TTFB/load figures are local loopback, not network/CDN or real-user field data.

### Interaction observations (Playwright action → result visible; includes automation overhead)

| Interaction                                            | Route                      | Observed elapsed (ms) | Runtime-reported meta                                 |
| ------------------------------------------------------ | -------------------------- | --------------------: | ----------------------------------------------------- |
| Word counter via Web Worker                            | `/text/word-counter`       |                   902 | Completed in 1 msProcessed in a local Web Worker1.0.0 |
| CSV to JSON (worker-eligible text/data tool)           | `/files/csv-to-json`       |                   837 | Completed in 5 msProcessed in a local Web Worker1.0.0 |
| Image resizer (example PNG → default resize)           | `/image/resize`            |                   862 | Completed in 35 msProcessed in your browser1.0.0      |
| Image converter PNG → AVIF (lazy AVIF WASM)            | `/image/convert`           |                   841 | Completed in 107 msProcessed in your browser1.0.0     |
| Image background remover (default Auto: local U²-Netp) | `/image/remove-background` |                  1849 | Completed in 1214 msProcessed in your browser1.0.0    |
| PDF page extractor (example 2-page PDF)                | `/pdf/extract-pages`       |                   838 | Completed in 57 msProcessed in your browser1.0.0      |

- The PNG→AVIF conversion triggers lazy AVIF WASM loading and a real AVIF encode. The default background remover runs the local U²-Netp neural model on first use (fetch/model load + inference), not the classical fallback; observed time includes automation overhead and model download.

## What these numbers do not show

- No production deployment, CDN, edge latency, remote Worker execution latency or paid compute was measured; no cloud cost was incurred.
- No memory profiler, long-run soak test or multi-file 20×16 MB stress benchmark was run. Heap delta is illustrative only.
- Physical mobile devices, Firefox, Safari/WebKit, Edge and low-end hardware performance were not benchmarked here (functional compat subset is reported in `IMAGE_BROWSER_COMPATIBILITY.md`). Chrome DevTools CPU throttling was not applied.
- Browser benchmark routes cover representative pages, not a per-route Lighthouse/Core Web Vitals audit. Post-hydration warm-up chunks are excluded from initial JS totals as noted.

## Re-run commands

```bash
node --experimental-strip-types scripts/image-benchmarks.ts
# Start production server on 5493, then:
BENCHMARK_URL=http://127.0.0.1:5493 UTILORA_CHROME_PATH="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" node scripts/browser-benchmarks.mjs
```
