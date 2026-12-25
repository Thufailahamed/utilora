# Image Toolkit Browser Compatibility

## 1. Verified environments

| Environment                                                                               | Coverage                                                                                                                                           | Result                                                                                                                                                 |
| ----------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Google Chrome 159 (system executable, macOS arm64, headless) — desktop + mobile emulation | Full Playwright default suite incl. `e2e/phase4.spec.ts`, `e2e/phase4-workflows.spec.ts`, `e2e/tool-layout.spec.ts`, responsive/axe/offline sweeps | **117 passed, 19 skipped (desktop-only flows on mobile project), 0 failed** across all 9 spec files (final per-spec runs on desktop + mobile projects) |
| Firefox + WebKit (Playwright 1.66.1, reduced motion)                                      | `pnpm test:e2e:compat`: Phase 2 suite (`e2e/phase2.spec.ts`) + Phase 4 compat spec (`e2e/phase4-compat.spec.ts`)                                   | **26/26 passed** (13 Firefox + 13 WebKit, 31.6 s; compat config uses reduced motion, 180 s test / 15 s expect timeouts)                                |
| Node v24.16.0 (macOS arm64)                                                               | All image engine/tools/workflows/CLI/tests and benchmarks                                                                                          | Passed (341 Vitest tests in 22 files)                                                                                                                  |
| Native mobile                                                                             | Preserved Expo app typecheck + export (`apps/mobile`), no Phase 4 native UI                                                                        | Passed; website-first strategy unchanged                                                                                                               |

### Phase 4 Firefox + WebKit coverage (`e2e/phase4-compat.spec.ts`)

The three Phase 4 compat tests run in both Firefox and WebKit and cover:

1. **Homepage, conversion, HEIC and OCR:** `/image` homepage search for HEIC, no horizontal overflow; `/image/convert` example run; `/image/heic-to-jpg` local libheif WASM conversion (`heic-converted.jpg`, `libheif`, 64 × 48 px); `/image/ocr` English extraction with OSD orientation metric. Tesseract's legacy-core informational console notices (`LSTM requested…`, `Invalid resolution 0 dpi`, `Too few characters…`) are filtered as library notices; unexpected console errors still fail the test.
2. **Workspace, neural models, compare and upscale:** `/image/crop` pointer drag updates numeric crop fields; `/image/remove-background` default Auto runs real U²-Netp inference (`neural-u2netp` + U²-Netp model text); `/image/compare` difference heatmap renders; `/image/upscale` runs real Swin2SR neural 2× (`neural-swin2sr`, 4 × 4 px output).
3. **AVIF WASM and metadata:** `/image/convert` PNG → AVIF via lazy `@jsquash/avif` WASM; `/image/metadata` EXIF report; `/image/remove-metadata` verifies EXIF/GPS removed (`metadata-removed.jpg`).

## 2. Feature verification matrix

| Feature                                                                    | Chrome                               | Firefox                                   | Safari/WebKit                             |
| -------------------------------------------------------------------------- | ------------------------------------ | ----------------------------------------- | ----------------------------------------- |
| PNG/JPEG/WebP decode/encode via Canvas                                     | Verified                             | Verified (convert/crop/metadata)          | Verified (convert/crop/metadata)          |
| AVIF encode via `@jsquash/avif` WASM                                       | Verified (download bytes `ftypavif`) | Verified (result `converted-image.avif`)  | Verified (result `converted-image.avif`)  |
| HEIC decode via libheif/libde265 WASM                                      | Verified (JPG + PNG downloads)       | Verified (JPG result)                     | Verified (JPG result)                     |
| Progressive JPEG via MozJPEG WASM                                          | Verified Node + browser smoke        | Not separately exercised in compat subset | Not separately exercised in compat subset |
| OxiPNG lossless optimization via WASM                                      | Verified Node + browser smoke        | Not separately exercised in compat subset | Not separately exercised in compat subset |
| Tesseract OCR + OSD                                                        | Verified (English + Spanish E2E)     | Verified (English + OSD)                  | Verified (English + OSD)                  |
| Crop/region pointer overlays                                               | Verified desktop + mobile            | Verified crop drag                        | Verified crop drag                        |
| Neural U²-Netp background removal                                          | Verified Chrome E2E                  | Verified Auto neural path                 | Verified Auto neural path                 |
| Neural MI-GAN object removal                                               | Verified Chrome E2E                  | Not separately exercised in compat spec   | Not separately exercised in compat spec   |
| Neural Swin2SR 2× upscale                                                  | Verified Chrome E2E                  | Verified                                  | Verified                                  |
| Compare result modes                                                       | Verified Chrome E2E                  | Verified heatmap                          | Verified heatmap                          |
| Metadata viewer / remover                                                  | Verified Chrome E2E                  | Verified                                  | Verified                                  |
| Command palette/header catalog search                                      | Verified Chrome E2E                  | Not separately exercised in compat spec   | Not separately exercised in compat spec   |
| Offline visited tool execution (service worker cache + lazy chunk preload) | Verified Chrome desktop + mobile E2E | Not run                                   | Not run                                   |

**Do not claim** full parity across every tool, file type or interaction in Firefox/Safari from this subset. Feature availability is detected at runtime; unsupported decode/encode paths throw explicit errors instead of fabricating output.

## 3. WebKit scroll/click compatibility finding

During compatibility verification, WebKit tests timed out clicking controls far below the fold once the expanded image/tool pages became taller. The cause was `html { scroll-behavior: smooth; }` combined with WebKit's automated scrolling during clicks. Fix: `@media (prefers-reduced-motion: reduce) { html { scroll-behavior: auto; } }` (an accessibility improvement), and the compat Playwright config requests `reducedMotion: "reduce"`. Compat timeouts are 180 s per test / 15 s expect to tolerate host load; the final run passed 26/26 in 31.6 s with no skips. This is a product/test-harness compatibility fix, not a hidden skip.

## 4. Bundle/offline compatibility fix (Chrome)

After splitting the full registry out of initial client JS, the service worker still caches `/_next/static/` assets fetched by the browser. `ToolWorkbench` now warms the lazy execution registry and result/workspace chunks after hydration (`preloadRegistry` + dynamic imports), and `runToolInWorker` falls back to inline execution when `navigator.onLine === false`, so a visited tool remains executable offline (verified desktop + mobile in `e2e/web.spec.ts`, 3.0 s).

## 5. Not verified

- Edge, physical Android/iPhone browsers, Safari manual click/scroll and touch gestures.
- Every Phase 4 tool in Firefox/WebKit (only the compat subset above is tested); MozJPEG/OxiPNG WASM, MI-GAN inpainting, compare other modes, and workflow runner are not separately exercised there yet.
- Large-file memory behavior per browser, offline image workflow runner execution, and service-worker caching of the large lazy model/OCR/HEIC assets (intentionally not pre-cached).
- Browser version floor for OffscreenCanvas/WebAssembly/AVIF support; modern evergreen browsers are assumed but unverified individually.
