# Creative Templates, Layouts and Original Assets

## Collage layouts (`photo_collage`)

Original fixed slot layouts (not copied from third-party templates): `2-horizontal`, `2-vertical`, `3-horizontal`, `3-featured`, `4-grid`, `5-grid`, `6-grid`, `9-grid`. Each defines slot rectangles within the output aspect ratio; source images are center-cropped (`cover`) into slots with configurable gap, background, corner radius, format and quality.

## YouTube thumbnail (`youtube_thumbnail`)

Outputs 1280×720 using original Utilora drawing/text templates (title text with automatic fitting, background gradient/accent and source photo composition). **No copyrighted logos, channel branding, or scraped assets** are included.

## Passport sheets (`passport_photo` sheet mode)

Repeats the generated passport crop onto print sheet sizes defined in `PHOTO_SHEET_SIZES`: 4×6 in (102×152 mm), 5×7 in (127×178 mm), A4 (210×297 mm) and A5 (148×210 mm), rendered at 300 or 600 DPI with crop/alignment guides not printed. The date of preset verification is shown in results.

## Meme/generator text

- Meme captions are single-line top/bottom text fitted automatically by Canvas text measurement; font uses available system bold sans-serif (not bundled Impact).
- Watermarks/add-text support case, opacity, color, position, rotation and backgrounds; no external fonts are downloaded (system font stack).
- AVIF/MozJPEG/OxiPNG WASM and Tesseract OCR assets are stored locally under `apps/web/public/` and lazy-loaded; no third-party template or font CDN calls occur.

## Instagram grid (`instagram_grid`)

Slices an aspect-corrected source into rows × columns tiles (1–12 per axis) with optional overlap, exporting a ZIP of PNG/JPG/WebP tiles in row-major order. Tiles are independent images; nothing is uploaded/published.

## Determinism notes

Layout geometry and pixel operations are deterministic; text glyph rasterization may vary slightly across platforms/browser fonts. Template changes should update this doc, engine tests (`tests/phase4-image-engine.test.ts`) and Chrome E2E screenshots.
