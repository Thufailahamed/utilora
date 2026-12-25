# Image Model Licenses and Weights Inventory

## Installed model assets

### OCR / OSD (Phase 4)

| Asset                                | Path                   |                         Size (gzip) | Source / license                     | Used by                           | Verification                        |
| ------------------------------------ | ---------------------- | ----------------------------------: | ------------------------------------ | --------------------------------- | ----------------------------------- |
| `eng.traineddata.gz`                 | `apps/web/public/ocr/` |                         1,977,263 B | tessdata_fast (Apache-2.0)           | `image_ocr`, PDF OCR              | Node engine/tool tests + Chrome E2E |
| `spa.traineddata.gz`                 | `apps/web/public/ocr/` |                         1,127,472 B | tessdata_fast (Apache-2.0)           | `image_ocr`                       | Node OCR test + Chrome E2E          |
| `fra.traineddata.gz`                 | `apps/web/public/ocr/` |                           606,718 B | tessdata_fast (Apache-2.0)           | `image_ocr`                       | Node OCR test                       |
| `deu.traineddata.gz`                 | `apps/web/public/ocr/` |                           850,753 B | tessdata_fast (Apache-2.0)           | `image_ocr`                       | Node OCR test                       |
| `ita.traineddata.gz`                 | `apps/web/public/ocr/` |                         1,271,646 B | tessdata_fast (Apache-2.0)           | `image_ocr`                       | Node OCR test                       |
| `por.traineddata.gz`                 | `apps/web/public/ocr/` |                         1,000,057 B | tessdata_fast (Apache-2.0)           | `image_ocr`                       | Node OCR test                       |
| `rus.traineddata.gz`                 | `apps/web/public/ocr/` |                         1,599,729 B | tessdata_fast (Apache-2.0)           | `image_ocr`                       | Node OCR test                       |
| `ara.traineddata.gz`                 | `apps/web/public/ocr/` |                           716,716 B | tessdata_fast (Apache-2.0)           | `image_ocr`                       | Node OCR test                       |
| `hin.traineddata.gz`                 | `apps/web/public/ocr/` |                           923,163 B | tessdata_fast (Apache-2.0)           | `image_ocr`                       | Node OCR test                       |
| `chi_sim.traineddata.gz`             | `apps/web/public/ocr/` |                         1,723,396 B | tessdata_fast (Apache-2.0)           | `image_ocr`                       | Node OCR test                       |
| `jpn.traineddata.gz`                 | `apps/web/public/ocr/` |                         1,519,741 B | tessdata_fast (Apache-2.0)           | `image_ocr`                       | Node OCR test                       |
| `kor.traineddata.gz`                 | `apps/web/public/ocr/` |                         1,107,006 B | tessdata_fast (Apache-2.0)           | `image_ocr`                       | Node OCR test                       |
| `osd.traineddata.gz`                 | `apps/web/public/ocr/` |                         4,274,649 B | tessdata_fast (Apache-2.0)           | `image_ocr` OSD (`worker.detect`) | Node engine test + Chrome E2E       |
| `tesseract-core-simd-lstm.wasm(.js)` | `apps/web/public/ocr/` | 2,857,601 B wasm + 3,954,268 B glue | tesseract.js-core 7.0.0 (Apache-2.0) | OCR recognition worker            | Node + Chrome E2E                   |
| `tesseract-core-simd.wasm(.js)`      | `apps/web/public/ocr/` | 3,451,410 B wasm + 4,690,932 B glue | tesseract.js-core 7.0.0 (Apache-2.0) | Legacy/OSD worker                 | Node OSD + Chrome E2E               |
| `worker.min.js`                      | `apps/web/public/ocr/` |                           259,693 B | tesseract.js 7.0.0 (Apache-2.0)      | Browser OCR worker                | Chrome E2E                          |

### Local neural models and ONNX Runtime (Phase 4 limits completion)

| Asset                                                               | Path                                |           Size | Source / license                                                                                                                                                               | Used by                                                            | Verification                                                                     |
| ------------------------------------------------------------------- | ----------------------------------- | -------------: | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------ | -------------------------------------------------------------------------------- |
| `u2netp.onnx`                                                       | `apps/web/public/image-models/`     |    4,574,861 B | U²-Netp salient object detection; ONNX checkpoint from `Heliosoph/u2net-onnx`; Apache-2.0 (`licenses/U2NET-APACHE-2.0.txt`)                                                    | `image_remove_background`, `image_change_background` (auto/ai)     | Real Node inference tests + Chrome E2E (`neural-u2netp`)                         |
| `migan_pipeline_v2.onnx`                                            | `apps/web/public/image-models/`     |   28,079,181 B | MI-GAN inpainting pipeline v2 (`andraniksargsyan/migan`); MIT (`licenses/MIGAN-MIT.txt`)                                                                                       | `image_remove_object` (auto/ai)                                    | Real Node inference (outside-mask bytes unchanged) + Chrome E2E (`neural-migan`) |
| `swin2sr_lightweight_x2.onnx`                                       | `apps/web/public/image-models/`     |    7,082,844 B | Swin2SR-lightweight x2 quantized ONNX export from `Xenova/swin2SR-lightweight-x2-64` (base `caidas/swin2SR-lightweight-x2-64`); Apache-2.0 (`licenses/SWIN2SR-APACHE-2.0.txt`) | `image_upscale` (auto/ai, 2× neural + Lanczos remainder for 3×/4×) | Real Node 64×48→128×96 inference + Chrome E2E (`neural-swin2sr`)                 |
| `ort/ort-wasm-simd-threaded.mjs`, `ort/ort-wasm-simd-threaded.wasm` | `apps/web/public/image-models/ort/` | 24 KB + ~14 MB | ONNX Runtime Web 1.31.1; MIT (`licenses/ONNXRUNTIME-MIT.txt`)                                                                                                                  | Local neural inference in browser/Node                             | Real browser/Node inference; WASM-only alias avoids JSEP runtime                 |

Provenance notices are summarized in `apps/web/public/image-models/NOTICE.md`; full license texts are in `apps/web/public/image-models/licenses/`. These are local same-origin assets loaded only on first neural tool run (sessions cached in memory per runtime). No API keys, remote model downloads or cloud inference are used. Licensing review/HEVC-style patent questions for model weights are not legal advice.

Browser `FaceDetector` is a browser-provided API, not a bundled model; it is used only when the browser exposes it and fails gracefully when absent.

## Model provenance requirements

- Do not add downloaded model weights without recording source URL, version/commit, license file, checksum, size and intended runtime.
- Keep model assets outside the initial JS bundle (lazy same-origin fetch only).
- For any future non-OCR model, complete the governance checklist in [IMAGE_AI_MODELS.md](IMAGE_AI_MODELS.md) before adding to this file.

## OCR / OSD limitations tied to the models

- All OCR models are `tessdata_fast` (smaller/faster, lower accuracy than `best`); accuracy varies on low-resolution scans, stylized fonts, rotation, mixed scripts and handwriting (no handwriting-specific model).
- OSD is best-effort on pages with multiple lines of clear text and may return no orientation or a low-confidence script hint on sparse crops; the engine falls back with an explicit warning and never auto-switches the selected OCR language based on the script hint.
- Redistribution must preserve Apache-2.0 notices/license text as applicable.

## Verification

`tests/phase4-image-engine.test.ts` runs real OCR for all twelve installed languages and OSD auto-rotation coverage, plus real ONNX inference for U²-Netp/MI-GAN/Swin2SR and HEIC decode; `tests/phase4-image-tools.test.ts` covers canonical tool contracts, methods/fallbacks and `AI_MODEL_UNAVAILABLE`; `e2e/phase4.spec.ts` covers English + Spanish OCR, HEIC, neural background removal/object removal/upscale in Chrome, and `e2e/phase4-compat.spec.ts` covers OCR/HEIC/neural tools in Firefox and WebKit. All model assets are same-origin; no calls leave the device.
