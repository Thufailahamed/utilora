# Image Compositing and Text Rendering

**Engine module:** `packages/image-engine/compositing.ts` \
**Rendering backend:** Canvas 2D via `createDrawCanvas` (browser Canvas/OffscreenCanvas or Node `@napi-rs/canvas` Skia). Pure-JS Worker environment has no Canvas; compositing tools are not exposed to remote API/MCP.

## 1. Primitives

| Function                           | Purpose                                                                                                                                                               |
| ---------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `parseColor`                       | Parses `#rgb`, `#rrggbb`, `#rrggbbaa`, `rgb()/rgba()` and clamps; invalid values fall back safely                                                                     |
| `drawTextOnImage`                  | Draws a text layer (font size %, color, alignment, baseline, opacity, rotation, background box, line-height, shadow/outline where supported, uppercase, line fitting) |
| `watermarkImage`                   | Repeats or places text watermarks scaled to image height                                                                                                              |
| `watermarkImageWithLogo`           | Engine API for image/logo watermark compositing                                                                                                                       |
| `createGradientBackground`         | Builds solid/linear color backgrounds used by background replacement                                                                                                  |
| `makeMeme`                         | Top/bottom single-line caption fitting with automatic font shrinking                                                                                                  |
| `makeCollage`                      | Original fixed slot layouts with gap/background/radius                                                                                                                |
| `combineImages`                    | Grid compositing with aspect-fit/crop                                                                                                                                 |
| `splitImageGrid`                   | Slices a raster into tiles, optionally duplicating overlap pixels                                                                                                     |
| `createYoutubeThumbnail`           | 1280×720 composition from source with original Utilora layout/template overlays (no copyrighted brand assets)                                                         |
| `createPassportSheet`              | Repeats a passport photo onto 4×6, 5×7, A4 or A5 sheets at print DPI                                                                                                  |
| `makeAvatar` / `cropToAspectRatio` | Center crop/avatar helpers in filters/processing                                                                                                                      |

## 2. Text resolution and fitting

- Text is measured on the actual 2D context (`measureText`) and wrapped/shrunk to fit configured width constraints; no dynamic code or HTML rendering is used.
- Font families come from platform system fonts (sans-serif stack); this means text appearance can differ slightly across OS/browser and is not claimed pixel-identical.
- Text inputs are plain strings drawn to pixels; no HTML/SVG/script markup is interpreted.

## 3. Memory, limits and limits of determinism

- Canvas dimensions are checked against 16,000,000 pixels and 12,000 px side caps before allocation; sheet/thumbnail dimensions are validated at print DPI.
- Very large collages scale down source images to slot fit before drawing to bound memory.
- Compositing output depends on Canvas antialiasing/font rasterization; icons/graphics may look slightly different between Chrome, Safari, Firefox and Node Skia.
- Metadata is not carried into re-encoded output.

## 4. Tests

`tests/phase4-image-engine.test.ts` verifies pixel presence/positions for text, watermarks, memes, thumbnails, collages, combine, grids and passport sheets. Tool tests execute every creative/social example and verify ZIP/ICO structures. Playwright verifies collage, passport sheet, YouTube thumbnail and favicon flows with result previews.
