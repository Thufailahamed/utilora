# Image Resizing, Transformation and Editing

**Groups C (12 tools) and D (12 tools)** — all implemented locally in `@utilora/image-engine` and published.

## 1. Resize and transform (Group C)

| Tool ID                   | Route                      | Behavior                                                                                                                  | Key settings                                           |
| ------------------------- | -------------------------- | ------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------ |
| `image_resizer`           | `/image/resize`            | Resize by width, height or scale using Lanczos3; defaults keep aspect ratio; stretch/contain/cover fit modes              | width, height, scale, fit, background, format, quality |
| `bulk_image_resizer`      | `/image/bulk-resize`       | 1–20 images resized with shared settings; ZIP + per-file report                                                           | files, width, height, fit, format                      |
| `image_cropper`           | `/image/crop`              | Exact pixel rectangle crop; visual crop overlay syncs with numeric inputs; outside pixels discarded                       | x, y, width, height, format, quality                   |
| `circle_crop`             | `/image/circle-crop`       | Center square crop masked by a 4×4 supersampled circle; transparent PNG output                                            | size, background                                       |
| `image_rotate`            | `/image/rotate`            | 90/180/270° clockwise rotation                                                                                            | angle, format, quality                                 |
| `image_flip`              | `/image/flip`              | Horizontal/vertical mirror                                                                                                | direction                                              |
| `image_aspect_ratio`      | `/image/aspect-ratio`      | Crop to a target aspect ratio (center by default)                                                                         | ratio, fit/crop mode                                   |
| `image_resize_percentage` | `/image/resize-percentage` | Percentage width/height scaling                                                                                           | percent                                                |
| `image_physical_size`     | `/image/physical-size`     | Computes pixel dimensions from physical size × DPI (e.g., cm/mm/inch at print DPI)                                        | width/unit, height/unit, DPI                           |
| `add_padding`             | `/image/add-padding`       | Adds border padding in a chosen color                                                                                     | padding, color                                         |
| `extend_image_canvas`     | `/image/extend-canvas`     | Extends canvas dimensions with anchor placement and fill                                                                  | width, height, anchor, color                           |
| `image_dpi`               | `/image/dpi`               | Rewrites only DPI metadata (PNG `pHYs`, JPEG JFIF density); decoded pixels stay byte-identical; WebP/GIF/BMP are rejected | dpiX, dpiY                                             |

**Limits:** decoded/intermediate/output rasters are capped at 16,000,000 pixels and 12,000 px per side; oversized output returns an explicit error. Contain fit pads with the chosen background; cover fit crops overflow. Cropping cannot reveal pixels outside the source.

## 2. Color and enhancement (Group D)

| Tool ID                 | Route                    | Real algorithm                                                                                                                        | Notes                                                                  |
| ----------------------- | ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| `image_brightness`      | `/image/brightness`      | Per-channel brightness offset/gain                                                                                                    | Preview is approximate CSS; export is real pixel processing            |
| `image_contrast`        | `/image/contrast`        | Contrast around midpoint                                                                                                              | Alpha preserved                                                        |
| `image_saturation`      | `/image/saturation`      | Saturation scaling via luma-preserving mix                                                                                            | Alpha preserved                                                        |
| `image_exposure`        | `/image/exposure`        | Exposure in EV (`2^EV` gain)                                                                                                          | Clamped output                                                         |
| `image_temperature`     | `/image/temperature`     | Warm/cool white-balance shift (plus tint)                                                                                             | Clamped channels                                                       |
| `image_sharpen`         | `/image/sharpen`         | Unsharp mask with amount/radius controls                                                                                              | Alpha-safe; can amplify noise                                          |
| `image_blur`            | `/image/blur`            | Three-pass box approximation of Gaussian blur with premultiplied alpha                                                                | CPU-bound on large images; timeout/cancellation apply                  |
| `image_noise_reduction` | `/image/noise-reduction` | Median filter with configurable radius                                                                                                | Trades detail for noise smoothing                                      |
| `image_grayscale`       | `/image/grayscale`       | Luma conversion                                                                                                                       | Optional method/amount per schema                                      |
| `image_sepia`           | `/image/sepia`           | Sepia tone matrix                                                                                                                     | Alpha preserved                                                        |
| `image_invert`          | `/image/invert`          | 255 − channel value                                                                                                                   | Alpha preserved                                                        |
| `image_auto_enhance`    | `/image/auto-enhance`    | Deterministic histogram percentile stretch + gray-world color balance + vibrance and analysis (luminance percentiles, mean, clipping) | **Not AI/generative**; warning states deterministic classical analysis |

## 3. Execution and fallback behavior

- Input is decoded via the shared `decodeRaster` path (browser Canvas or Node Skia, with pure PNG/JPEG fallback where supported). EXIF orientation is baked upright before edits; outputs do not carry orientation tags.
- Filters are implemented in pure TypeScript operating on RGBA `Uint8ClampedArray`; they are deterministic given the same input and parameters across browser/Node, aside from format codec differences.
- Output is encoded by `encodeRaster`; PNG outputs are losslessly optimized with OxiPNG when it reduces size. Format-specific lossy quality settings affect only real encoders.
- Metadata is not copied into re-encoded outputs. Use [Remove Image Metadata](IMAGE_METADATA.md) to verify removal on unchanged containers.

## 4. Honest limitations

- No layers, undo history, curves, selective color, content-aware resize, RAW development, lens correction or non-destructive project files.
- Auto-enhance can clip highlights or shift white balance on intentionally stylized images; inspect before export.
- Global blur/sharpen/noise reduction applies to the whole image; region privacy tools are separate.
- `image_dpi` changes print-size metadata only; it does not resample pixels. `image_physical_size` computes target pixels from physical dimensions.

## 5. Tests

`tests/phase4-image-engine.test.ts` covers Lanczos3 resize and contain/cover fit, crop/rotate/flip/pad/extend/rounded corners, all color adjustments, sharpen/blur/noise/auto-enhance/pixelate; `tests/phase4-image-tools.test.ts` exercises every published tool example and key outputs. Browser flows cover resize live adjustment and crop drag (`e2e/phase4.spec.ts`).
