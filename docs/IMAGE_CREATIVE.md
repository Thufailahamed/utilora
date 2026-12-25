# Creative Image Tools

**Group F (8 tools)** — local compositing and creative exports rendered with the shared Canvas/Skia backend and returned as real raster files.

| Tool ID                 | Route                    | Capability                                                                                                                                               | Key options / behavior                                                                                                                                     |
| ----------------------- | ------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `photo_collage`         | `/image/collage`         | Combine 1–9 images into fixed original slot layouts (`2-horizontal`, `2-vertical`, `3-horizontal`, `3-featured`, `4-grid`, `5-grid`, `6-grid`, `9-grid`) | Layout, gap, background, radius, format/quality; source images are center-cropped into slots                                                               |
| `image_watermark`       | `/image/watermark`       | Text watermark (single or tiled) scaled by image height                                                                                                  | Text, position/tile, opacity, color, rotation; logo compositing exists in engine API (`watermarkImageWithLogo`) but the published field UI is text-focused |
| `image_add_text`        | `/image/add-text`        | Adds wrapped/positioned text overlay with styling                                                                                                        | text, font size, color, alignment, position, opacity/background, rotation                                                                                  |
| `image_add_border`      | `/image/add-border`      | Solid border frame with configurable width/color                                                                                                         | width, color                                                                                                                                               |
| `image_rounded_corners` | `/image/rounded-corners` | Applies rounded corners with alpha (supersampled/Canvas path)                                                                                            | radius, background/format                                                                                                                                  |
| `image_combine`         | `/image/combine`         | Combines 2–9 images in a grid                                                                                                                            | columns/rows fit, gap, background, format/quality                                                                                                          |
| `image_split_grid`      | `/image/split-grid`      | Splits an image into rows × columns tiles packaged as ZIP                                                                                                | rows, columns, optional overlap (duplicate edge pixels intentionally), output format                                                                       |
| `meme_generator`        | `/image/meme`            | Adds top/bottom single-line captions using Canvas text fitting (system bold sans-serif; not bundled Impact)                                              | topText, bottomText, font sizing auto-fit, format/quality                                                                                                  |

## Shared behavior

- All tools decode uploaded/example files locally, render on Canvas 2D (`apps/web` browser or `@napi-rs/canvas` Skia in Node) and encode a genuine output.
- `photo_collage` and `image_combine` accept multiple files (`1–9` / `2–9`); `image_split_grid` returns a ZIP of tiles with deterministic row-major names; ZIP output is inspected/validated before download.
- Fonts are resolved from platform font stacks; text metrics can vary slightly between operating systems/browsers. Layout/exports are real but not pixel-identical across platforms.
- Creative outputs are re-encoded without preserving source EXIF/XMP metadata.
- Limits: 16 MP/12,000 px output caps; images are center-cropped to fit slots; no multilayer free-form canvas, animations or Photoshop-style blending modes.

## Tests

`tests/phase4-image-engine.test.ts` covers text rendering, watermarks, memes, thumbnails, collages, combine, grid splitting and passport sheets. `tests/phase4-image-tools.test.ts` runs all eight tool examples and asserts key outputs. Playwright covers `/image/collage` and creative result previews.
