# Image OCR (Multilingual + OSD)

**Tool:** `image_ocr` (`/image/ocr`) — local Tesseract.js OCR with installed `tessdata_fast` models and optional orientation/script detection (OSD).  
**Engine:** `packages/image-engine/ocr.ts`; assets: `apps/web/public/ocr/` (same-origin, lazy).

## 1. Installed languages and OSD

Twelve languages are installed and tested:

| Code      | Language (native)             | Model file               |
| --------- | ----------------------------- | ------------------------ |
| `eng`     | English (English)             | `eng.traineddata.gz`     |
| `spa`     | Spanish (Español)             | `spa.traineddata.gz`     |
| `fra`     | French (Français)             | `fra.traineddata.gz`     |
| `deu`     | German (Deutsch)              | `deu.traineddata.gz`     |
| `ita`     | Italian (Italiano)            | `ita.traineddata.gz`     |
| `por`     | Portuguese (Português)        | `por.traineddata.gz`     |
| `rus`     | Russian (Русский)             | `rus.traineddata.gz`     |
| `ara`     | Arabic (العربية)              | `ara.traineddata.gz`     |
| `hin`     | Hindi (हिन्दी)                 | `hin.traineddata.gz`     |
| `chi_sim` | Chinese Simplified (简体中文) | `chi_sim.traineddata.gz` |
| `jpn`     | Japanese (日本語)             | `jpn.traineddata.gz`     |
| `kor`     | Korean (한국어)               | `kor.traineddata.gz`     |

- Models come from `tessdata_fast` (Apache-2.0), gzipped and served same-origin. `IMAGE_OCR_LANGUAGES` exposes only installed/tested entries; unknown language codes fail with `INVALID_INPUT` before a worker is created.
- **OSD:** `osd.traineddata.gz` (tessdata_fast) plus legacy core `tesseract-core-simd.wasm.js`/`.wasm` are installed for `worker.detect()`. OSD is a separate lazy worker; normal OCR uses the LSTM-only core.
- Total `/ocr` asset directory is about 33 MB; only the selected language model and the core/OSD assets needed for a run are fetched lazily. Nothing is downloaded from a CDN.

## 2. Settings and pipeline

1. Validate/decode input via `decodeRaster` (16 MP/12,000 px caps; supported formats including PNG/JPEG/WebP/GIF/BMP/TIFF/AVIF/ICO/sanitized SVG).
2. Optional preprocessing: `grayscale` (default), `high-contrast` or `none`.
3. **OSD (`detectOrientation`, default true):** when enabled, a legacy/OSD worker loads `osd` and runs `worker.detect()` on the prepared image. If a valid `orientation_degrees` (0/90/180/270) is returned, the image is rotated clockwise by that amount before recognition and the result records `osd.rotatedDegrees`. If OSD cannot determine orientation or its assets fail to load, OCR continues on the original orientation and adds an explicit warning/`osd.available=false` note. Script hints/confidences are shown as best-effort hints only (not used to auto-switch language).
4. OCR worker loads the selected language model and recognizes text, returning `text`, `language`, `languageName`, `confidence`, word/line counts, `preprocess`, `osd` and warnings.
5. Result UI shows the actual language/native name, confidence, OSD orientation/script note and enabled TXT copy/download (`image-ocr-text.txt`).

Example output fields:

```json
{
  "text": "HOLA MUNDO",
  "language": "spa",
  "languageName": "Spanish (Español) · spa",
  "confidence": 95.1,
  "preprocess": "grayscale",
  "osd": {
    "requested": true,
    "available": true,
    "orientationDegrees": 0,
    "rotatedDegrees": 0,
    "script": "Latin",
    "scriptConfidence": 60,
    "orientationConfidence": 4,
    "note": "OSD detected upright orientation."
  }
}
```

## 3. Accuracy and limits

- Works best on clean, high-contrast printed text; accuracy varies with scan quality, font, rotation, script and layout. No handwriting-specific model is bundled.
- OSD orientation works best on pages with several lines of clear text; sparse crops may return no reliable orientation and fall back with a warning. Script identification is a statistical hint and can be wrong; inspect the output.
- Inputs are capped at 16 MP and the tool runs under a 180 s timeout; OCR is CPU-intensive on mobile devices.
- Cloudflare Workers/remote API cannot run OCR (needs WASM/worker/model assets); the tool is not exposed to remote API/MCP.

## 4. Privacy

- All OCR and OSD happen locally in the browser (or local Node tests/CLI when invoked locally). Image bytes, extracted text and OSD metadata are never uploaded or logged.
- Temporary result files remain owner-scoped and expire/clear with other temp files.

## 5. Tests and evidence

- `tests/phase4-image-engine.test.ts`: installed language catalog; real OCR for every installed model using generated fixtures (English, Spanish, French, German, Italian, Portuguese, Russian, Arabic, Hindi, Simplified Chinese, Japanese, Korean); OSD detects sideways/upside-down images and rotates them upright; unknown language rejected; OSD helper note.
- `tests/phase4-image-tools.test.ts`: canonical `image_ocr` contract accepts `spa`, extracts Spanish text, returns `languageName`/`osd`, rejects unknown language code as `INVALID_INPUT`.
- `e2e/phase4.spec.ts`: Chrome E2E runs English OCR (asserts `OSD orientation` metric) and uploads a generated Spanish fixture, runs `spa`, asserts Spanish text + OSD UI + local-processing metadata, captures `image-ocr-result.png` and `image-ocr-spanish-result.png`.
- Firefox/WebKit coverage: `e2e/phase4-compat.spec.ts` runs English OCR + OSD in both Firefox and WebKit (see `IMAGE_BROWSER_COMPATIBILITY.md`).

## 6. Adding or changing languages

1. Download the `tessdata_fast` `<code>.traineddata`, gzip it to `<code>.traineddata.gz` under `apps/web/public/ocr/`, record source/license in `IMAGE_MODEL_LICENSES.md`.
2. Add the entry to `IMAGE_OCR_LANGUAGES` in `packages/image-engine/ocr.ts` only after tests exist; update the Zod enum/field options in `packages/tool-registry/image-tools/intelligence.ts` and option labels in `apps/web/lib/image-tool-ui-data-b.ts`.
3. Add a real OCR fixture assertion in engine/tool tests (including script-specific fonts/rendering as needed), update docs/catalog/matrix and regenerate page inventory if UI copy/routes change.
