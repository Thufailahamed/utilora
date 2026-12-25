# Image Enhancement and Color Adjustments

**Tools:** `image_brightness`, `image_contrast`, `image_saturation`, `image_exposure`, `image_temperature`, `image_sharpen`, `image_blur`, `image_noise_reduction`, `image_grayscale`, `image_sepia`, `image_invert`, `image_auto_enhance` (Group D).

All tools run locally in `@utilora/image-engine` (`filters.ts`, exported through `index.ts`), operate on RGBA pixels with alpha preserved, and do not bundle or call AI services. See [IMAGE_EDITING.md](IMAGE_EDITING.md) for the shared tool table and settings; this page records algorithm-level notes.

## Algorithms and behavior

| Tool                               | Algorithm                                                                                                                    | Practical notes                                                                                     |
| ---------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| Brightness / contrast / saturation | Per-channel scaling/offset around midpoint; luma-preserving saturation mix                                                   | Extreme values clamp; live preview in workspace is approximate CSS, export is full pixel processing |
| Exposure                           | Multiplicative gain (`2^EV`) with clamping                                                                                   | Positive EV can clip highlights                                                                     |
| Temperature                        | Warm/cool channel shift plus optional tint                                                                                   | Deterministic white-balance style adjustment, not RAW camera processing                             |
| Sharpen                            | Unsharp mask with amount/radius                                                                                              | Amplifies noise/compression artifacts if overused                                                   |
| Blur                               | 3-pass box approximation of Gaussian blur, premultiplied alpha                                                               | CPU-bound on large images; timeout/cancellation enforced                                            |
| Noise reduction                    | Median filter over configurable radius                                                                                       | Can soften fine texture                                                                             |
| Grayscale / sepia / invert         | Luma conversion, sepia matrix, `255 - channel`                                                                               | Alpha preserved                                                                                     |
| Auto enhance                       | Histogram percentile stretch + gray-world color balance + vibrance; outputs analysis (luminance percentiles, mean, clipping) | Deterministic classical enhancement with warning: not a generative AI model                         |

## Inputs, limits and metadata

- Lanczos/Canvas decode path supports the engine's supported formats; output defaults preserve PNG/JPEG/WebP selection per schema with quality controls.
- Pixel limits: 16,000,000 pixels and 12,000 px per side; tools run through tool runtime timeouts and cancellation.
- EXIF orientation is baked upright on decode; output metadata is not carried forward.
- No layers, curves, local masks, perspective/lens correction or RAW development. For privacy, use manual region tools (`image_blur_face`, `image_pixelate`) rather than global adjustments.

## Verification

`tests/phase4-image-engine.test.ts` checks real pixel changes for every adjustment plus blur/sharpen/noise/auto-enhance analysis; `tests/phase4-image-tools.test.ts` runs all examples and asserts auto-enhance warnings/analysis; Playwright (`e2e/phase4.spec.ts`) checks live preview filter changes and enhanced output text/warning.
