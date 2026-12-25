# Image Conversion

All conversion tools share one pipeline: `inspectImage` → `decodeRaster` (real decoder) → optional background flattening → `encodeRaster` (real encoder) → `inspectImage`/metadata verification. A file is never converted by renaming its extension.

## Tools (Group A)

| Route                                | Input                                                          | Output                         | Special behavior                                                                                                             |
| ------------------------------------ | -------------------------------------------------------------- | ------------------------------ | ---------------------------------------------------------------------------------------------------------------------------- |
| `/image/convert` (`image_converter`) | PNG, JPG, WebP, GIF, BMP, TIFF, AVIF, HEIC, ICO, sanitized SVG | PNG, JPG, WebP, AVIF, BMP, GIF | Universal converter; quality/background/outputName; Worker-feasible PNG/JPG path                                             |
| `/image/jpg-to-png`                  | JPG/JPEG                                                       | PNG                            | Lossless pixels; EXIF orientation applied; metadata dropped                                                                  |
| `/image/png-to-jpg`                  | PNG                                                            | JPG                            | Quality; transparent pixels flattened to chosen background                                                                   |
| `/image/webp-to-jpg`                 | WebP (first frame)                                             | JPG                            | Background flattening for alpha                                                                                              |
| `/image/webp-to-png`                 | WebP                                                           | PNG                            | Alpha preserved                                                                                                              |
| `/image/jpg-to-webp`                 | JPG                                                            | WebP                           | Canvas/Skia WebP encoder                                                                                                     |
| `/image/png-to-webp`                 | PNG                                                            | WebP                           | Alpha preserved                                                                                                              |
| `/image/avif-to-jpg`                 | AVIF (first frame)                                             | JPG                            | Background flattening                                                                                                        |
| `/image/avif-to-png`                 | AVIF                                                           | PNG                            | Alpha preserved                                                                                                              |
| `/image/jpg-to-avif`                 | JPG                                                            | AVIF                           | Lazy WASM encoder in browser; Skia in Node                                                                                   |
| `/image/png-to-avif`                 | PNG                                                            | AVIF                           | Alpha supported                                                                                                              |
| `/image/svg-to-png`                  | Sanitized SVG                                                  | PNG                            | Optional custom width/height (0 = intrinsic); transparent background                                                         |
| `/image/svg-to-jpg`                  | Sanitized SVG                                                  | JPG                            | Custom width/height, quality, background                                                                                     |
| `/image/tiff-to-jpg`                 | TIFF (first page)                                              | JPG                            | Page count read/reported; >1 page warning                                                                                    |
| `/image/tiff-to-png`                 | TIFF (first page)                                              | PNG                            | Multi-page warning                                                                                                           |
| `/image/bmp-to-png`                  | BMP                                                            | PNG                            | Exact dimensions; standard BMP variants                                                                                      |
| `/image/image-to-ico`                | Any supported                                                  | ICO                            | Center-crops square; up to 8 sizes 1–256 px; PNG entries with directory offsets                                              |
| `/image/heic-to-jpg` (`heic_to_jpg`) | HEIC/HEIF (primary still)                                      | JPG                            | Quality/background; local libheif/libde265 WASM decoder; orientation applied; SDR base-layer warning if HDR gain map present |
| `/image/heic-to-png` (`heic_to_png`) | HEIC/HEIF (primary still)                                      | PNG                            | Lossless PNG from decoded HEIC; same decoder/limits; no HEIC encoding                                                        |
| `/image/image-to-base64`             | Any supported                                                  | Data URL + raw Base64          | Byte-for-byte; **EXIF in source remains in payload**; no re-encode                                                           |

**HEIC/HEIF:** `heic_to_jpg` and `heic_to_png` are published using the approved lazy libheif 1.23.7 + libde265 1.1.3 WASM decoder (LGPL-3.0; notices in `apps/web/public/heic/`). Other image tools can read HEIC inputs through `decodeRaster`. Only the primary still is decoded; HEIC encoding, animated HEIC/Live Photo video and HDR gain-map tone mapping are not offered. See [IMAGE_CODECS.md](IMAGE_CODECS.md) and [IMAGE_CAPABILITY_MATRIX.md](IMAGE_CAPABILITY_MATRIX.md).

## Settings semantics

- **Quality (1–100):** passed to actual encoder: JPG/WebP/AVIF lossy encoders; ignored for lossless PNG/BMP. Default 88–90.
- **Background color:** used when target has no alpha (JPEG) or when explicitly flattening. Default `#ffffff`.
- **Output filename (`outputName`):** sanitized (path separators/control chars stripped, extension fixed); default names like `converted-image.avif`, `image.png`.
- **Transparency:** preserved by PNG/WebP/AVIF/GIF; JPEG flattens using alpha compositing (not a black background).
- **EXIF orientation:** decoded pixels are upright before encoding; new output contains no EXIF orientation tag.
- **Metadata:** conversion re-encodes pixels; EXIF/XMP/IPTC/ICC/text chunks are not copied. Use Remove Image Metadata explicitly for privacy verification; see [IMAGE_METADATA.md](IMAGE_METADATA.md).
- **Animation/multi-page:** static conversion tools use first frame/page; TIFF page count and GIF frame count are reported. Only GIF Compressor preserves animation frames.

## Validation & errors

- Signature-based format detection; wrong input format on direct routes returns structured `UNSUPPORTED_FORMAT` with guidance to use the Universal Converter.
- Unsafe SVG (scripts, event attributes, foreignObject, external references, DOCTYPE/ENTITY, CSS url()/@import) fails before rasterization.
- Output pixel caps (16 MP, 12,000 px side) enforced for resizing/rasterizing; decode rejects invalid/truncated data.
- In Worker environments, formats requiring Canvas/Skia (`webp`, `avif`, `gif`, `tiff`, `svg`, `ico` decode except pure PNG entries) return explicit errors rather than fake results.

## Examples

Registry examples execute in Node for every tool (`tests/core.test.ts` loop); `tests/phase4-image-tools.test.ts` asserts actual output formats for WebP/AVIF/PNG/SVG/ICO/Base64; Playwright `e2e/phase4.spec.ts` verifies AVIF bytes contain `ftypavif` in the browser download.
