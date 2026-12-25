# Image Compression and Target-Size Optimization

## Tools (Group B)

| Route                     | ID                        | What it does                                                                                                                                                                        |
| ------------------------- | ------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/image/compress`         | `image_compressor`        | Universal compressor: Auto/JPEG/PNG/WebP/AVIF, quality, lossless flag, progressive JPEG, max width/height, background, keep-original-if-smaller. Worker-feasible PNG/JPG core path. |
| `/image/compress-jpg`     | `compress_jpg`            | JPEG-only quality/progressive/dimension caps; keeps original if re-encode is larger.                                                                                                |
| `/image/compress-png`     | `compress_png`            | Lossless OxiPNG WASM optimization (levels 1–6); optional dimension caps (lossy dimensions); keeps original when OxiPNG does not shrink.                                             |
| `/image/compress-webp`    | `compress_webp`           | WebP re-encode quality/dimension caps.                                                                                                                                              |
| `/image/compress-avif`    | `compress_avif`           | AVIF re-encode quality/dimension caps (WASM/Skia).                                                                                                                                  |
| `/image/compress-gif`     | `compress_gif`            | Animated GIF re-encode: palette colors 2–256, scale %, keep every Nth frame, optional fixed delay; preserves all selected frames; keeps original if larger.                         |
| `/image/compress-to-size` | `image_compress_to_size`  | Bounded target-size search; see below.                                                                                                                                              |
| `/image/bulk-compress`    | `bulk_image_compressor`   | 1–20 images, one shared setting, sequential processing, partial success, per-file report, ZIP download.                                                                             |
| `/image/optimize-for-web` | `optimize_images_for_web` | 1–20 images → resize to max W/H → convert WebP/JPEG/AVIF → compress → metadata/EXIF stripped → ZIP.                                                                                 |
| `/image/progressive-jpeg` | `progressive_jpeg`        | Genuine progressive JPEG via MozJPEG WASM in browser/Node; verifies SOF2 marker.                                                                                                    |

## Compression presets in the UI

Compression preset wording is represented by the settings the tool actually exposes: **maximum quality** (quality 90–95, no dimension limit), **high quality** (80–85), **balanced** (75–80), **small file size** (50–65), **maximum compression** (low quality + optional dimension caps), **custom**. The tools do not hide an automatic size reduction: dimensions change only when max width/height/scale options are explicitly set (except GIF scale option).

## Honest size reporting

- `FileResultSummary` shows original size, result size, actual percentage, `keptOriginal` badge, and warnings.
- If re-encoding produces a file larger than the source **and the output format matches the input format**, the engine keeps the original bytes and returns `keptOriginal=true` with a warning. If the user explicitly converts to a different format, the converted output is returned and marked as larger (e.g., PNG→JPG of a 79-byte fixture) — never hidden.
- `reduction = 1 - resultSize / originalSize` is computed from actual bytes.
- PNG optimization is **lossless**; resizing PNG or changing JPEG/WebP/AVIF quality is lossy and reported as such.
- EXIF/XMP/GPS/ICC metadata is removed by re-encoding unless the original is kept unchanged.

## Target-size compression (`image_compress_to_size`)

**Goal:** get at or below a target in KB (UI/schema range 10 KB–100 MB) without unbounded processing.

**Inputs:** `targetSize` KB, `format` (`auto`/`jpeg`/`webp`/`avif`), `minQuality` (1–100, default 20), `allowResize` (bool), `preserveTransparency` (bool), `maxIterations` (4–40, default 18), `background`.

**Algorithm (`compressToTargetSize`):**

1. Decode once. Determine output format: explicit format, or Auto → keep JPEG/WebP/AVIF; if alpha and Auto → WebP (or JPEG flattened if transparency not preserved); otherwise JPEG.
2. If the original already meets the target and the output format matches the source, return the original unchanged (`keptOriginal=true`, `targetMet=true`).
3. **Phase 1 — quality search at full resolution:** bounded binary search over quality `[minQuality, 100]` (≤7 quality probes, counting against `maxIterations`). Record every attempt `{attempt, quality, width, height, size}`. If a probe fits, search higher quality; if not, lower.
4. **Phase 2 — dimension search if allowed and target still unreachable:** reduce dimensions by 0.8× per step down to `minDimension` (default 320 px), probing up to three qualities (`≤95`, `55`, `minQuality`) per size until one fits or attempts run out. Never exceeds `maxIterations` (hard cap 40).
5. Track the smallest candidate. If target met, return it. If unreachable, return the smallest candidate **or the original if it is smaller and same format**. Report `targetMet=false`, `attempts`, `attemptsUsed`, `finalQuality`, `finalWidth/Height`, and an explanatory warning.

**Guarantees:** bounded attempts (never loops indefinitely); no promise that arbitrary byte targets are reachable; never silently lowers quality/dimensions below `minQuality` / minimum dimension constraints; if the result is larger than the original and same format, the original is kept.

**Tested evidence:** engine test reaches a reachable 35% target and rejects an unreachable 1 KB target with `minQuality=95`, `allowResize=false` (`targetMet=false`, attempts ≤ maxIterations). Node benchmark on 800×600 noise JPEG (421,975 B): target 50% (210,988 B) met in 7 attempts, 194,625 B result, 48.19 ms. See [IMAGE_BENCHMARKS.md](IMAGE_BENCHMARKS.md).

## Bulk behavior

- `bulk_image_compressor`, `optimize_images_for_web`, `bulk_image_resizer`, `social_media_resizer`: sequential per-file processing (bounds memory), partial success with per-file status/error, ZIP of successful outputs, max 20 images (workbench reorders/pastes/drops files).
- Batch workbench panel is enabled for simple single-image tools except crop/region/privacy/watermark/text/OCR/metadata/favicon/etc. (see capability matrix). Dedicated bulk tools cover multi-file needs.
