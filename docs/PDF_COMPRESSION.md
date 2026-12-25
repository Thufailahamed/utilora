# PDF Compression (Phase 3)

## Why reserialization is not compression

Saving a PDF with `pdf-lib` rewrites the cross-reference/object streams; it does not make images smaller. Utilora only reports a reduction when bytes were genuinely removed. If the optimized document is not smaller, `compressPdf` returns the **original bytes unchanged** with `keptOriginal: true` and an explicit warning.

## Compress PDF (`compressPdf`)

### Strategy 1 — image recompression (default, non-destructive to text/vectors)

- Enumerates indirect `PDFRawStream` image XObjects through `@cantoo/pdf-lib` low-level context.
- **DCTDecode (JPEG):** accepted for `/DeviceRGB` and `/DeviceGray`, 8 bits per component, no mask/SMask. Decodes with pure `jpeg-js` (via `@utilora/image-engine`), optionally downsamples if the longest side exceeds `maxDimension` (bilinear resize), flattens alpha onto white, re-encodes at chosen JPEG quality, and replaces `contents` + `/Width`, `/Height`, `/Length`, `/Filter /DCTDecode`, `/ColorSpace /DeviceRGB`, `/BitsPerComponent 8`, deleting `/DecodeParms` and `/Decode`.
- **FlateDecode:** accepted for `/DeviceRGB`/`/DeviceGray`, 8-bit, no masks. Decodes through `decodePDFRawStream` (handles predictors), converts to RGBA, downsamples if needed, encodes JPEG, replaces the stream with DCTDecode when smaller.
- Skips CMYK, image masks, SMask/masked images, JPXDecode, non-8-bit and other filters (counted as `imagesSkipped`).
- Replacement threshold: encoded must be smaller than original (98.5% for existing JPEG or ≤100.5% when resampled).
- Metadata removal option clears Info fields, removes catalog `/Metadata` XMP stream, sets Producer to Utilora PDF Engine.
- Saves with object streams, which also drops unreachable objects from prior incremental revisions (clean rewrite).
- Reports `imagesOptimized`, `imagesResampled`, `imagesSkipped`, `strategy`, `keptOriginal`, `reduction`, `warnings`.

### Strategy 2 — rasterization (opt-in, destructive)

- Enabled only with `rasterize=yes` / `options.rasterize=true`; UI label clearly says destructive.
- PDF.js renders every page to JPEG at DPI (48–300, default 120) with chosen quality; a fresh PDF is built from page images; metadata stripped.
- Text is no longer searchable; links, forms, annotations, vector graphics, attachments and layers are discarded.
- Local browser/Node only for rasterization; default image optimization works in Workers.

### Presets

| Preset   | JPEG quality | Max image dimension | Raster DPI  |
| -------- | ------------ | ------------------- | ----------- |
| low      | 88           | 3000 px             | 150         |
| balanced | 75           | 2000 px             | 120         |
| high     | 55           | 1400 px             | 85          |
| custom   | user 10–100  | user 200–10000      | user 48–300 |

### Benchmark result

`docs/benchmarks/pdf-benchmarks.json`: generated 2-page image-heavy PDF (2,388,241 bytes, two 640×480 JPEG q100 images embedded via the image engine) → balanced preset **700,468 bytes (70.7% saved)** in ~197 ms median, 2 images optimized.

## Compress PDF to target size (`compressPdfToTargetSize`)

- UI accepts KB target (10–102,400 KB; e.g. 100, 200, 500, 1024, 2048, 5120 KB). Single canonical page; no thin pages per keyword/file size.
- If original ≤ target: immediate return with `targetMet: true`, 0 attempts.
- Otherwise bounded search **max 10 attempts**:
  - Up to 6 image-optimization candidates: (q80,max 2400), (q65,2000), (q50,1600), (q38,1200), (q28,900), (q20,700).
  - If not met and `allowRasterize` (default yes): up to remaining attempts from raster candidates (150 DPI/q72), (120/62), (96/52), (72/42), (60/32), (48/24), (36/18).
- Stops at the first candidate ≤ target; records every attempt `{strategy, quality, maxDimension?, dpi?, size}`.
- If unreachable, returns the smallest valid result (or original if all attempts larger) with `targetMet: false` and a clear warning explaining the closest achievable size and that exact target would require unacceptable loss/removal. **Never claims success falsely and never loops indefinitely.**
- Rasterization attempts are image-only and warnings say so.
- Benchmark: 2.4 MB image-heavy PDF, target 45% → met in 1 attempt (788,116 bytes, ~169 ms median).

## UI and test evidence

- `/pdf/compress`: preset/quality/maxDimension/stripMetadata/rasterize/DPI fields, real result metrics (original, compressed, reduction, saved bytes, images optimized/downsampled, strategy), warnings callout, PDF preview.
- `/pdf/compress-to-size`: target KB, allow rasterize, strip metadata, metrics (target/actual/target met/strategy/rasterized) and attempts table.
- `tests/phase3-pdf-engine.test.ts`: image-heavy reduction >5%, original returned for text-only PDF, target-size reachable within ≤10 attempts, unreachable target returns closest result with bounded attempts, already-small PDF zero attempts.
- E2E verifies both tool pages and honest original-returned messaging.

## Limitations

- PDFs using JPX/JPEG2000, CMYK JPEG, 1-bit/16-bit images, or masked/alpha images may not shrink in non-destructive mode.
- Already-optimized or vector/text-only PDFs may not shrink; rasterization or target-size mode is required for dramatic reduction on scans.
- Image quality trade-offs are user-selectable; no semantic/visual quality metric is computed.
