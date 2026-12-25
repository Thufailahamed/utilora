# Image Inspection, Palette and Comparison

**Group H tools:** `image_inspector` (`/image/metadata`), `image_remove_metadata` (`/image/remove-metadata`), `image_palette` (`/image/color-palette`), `image_compare` (`/image/compare`).

## 1. Image metadata viewer

- Header-only parsing of real container data: dimensions, MIME, bit depth/alpha, orientation, frames/animation, progressive flag, DPI/physical size, EXIF camera/exposure fields, GPS coordinates, PNG text chunks, ICC presence/description, XMP/IPTC presence, embedded thumbnail and color profile flags.
- Shows a clear privacy warning when GPS is embedded. Never invents absent fields; HEIC/AVIF header dimensions and box presence can be inspected; HEIC pixels can now also be decoded/converted through the approved libheif WASM path.
- Downloadable JSON report (`image-metadata-report.json`) and safe text export; no binary output.
- Pure JS parser: the one image tool preserved for iOS/Android-compatible contracts in registry (`image_inspector`), and available in Node/Worker/API.

## 2. Palette extraction

- `extractPalette` builds a deterministic 5-bit-per-channel histogram (up to ~80k sampled pixels), then runs weighted k-means in RGB to produce the requested palette (2–12 colors, default 6).
- Output includes hex, RGB values, pixel share/weight and a CSS variable block (`--palette-1: ...;`). No AI or external color service.
- Palette swatches render in the result UI with copy/download of the CSS/JSON report.
- Limit: dominant color quantization may merge similar accents and is not a curated brand palette generator.

## 3. Image comparison

- Requires exactly two images (A and B).
- Computes RGBA pixel metrics after normalizing dimensions (reports dimension mismatch), including changed pixels, exact RGBA match, mean absolute error / channel differences, numeric similarity percentage and a generated PNG difference heatmap.
- `similarityPercent` is a numeric pixel-difference score, **not semantic/image-understanding equivalence**.
- Result UI provides interactive modes: Before/After slider, Difference heatmap and Side by side, with metric cards.
- Outputs the heatmap PNG and a JSON/text report; works with images of different dimensions by reporting size differences honestly (see engine implementation for canvas alignment).

## 4. Tests and browser flows

- Engine tests cover deterministic palette extraction, pixel comparison metrics, heatmap generation; tool tests cover metadata inspector/removal, palette output and compare outputs with fixture files.
- Playwright verifies metadata viewer fields/GPS warning/JSON download, method-labeled background removal, palette swatches/CSS, compare mode switching (before/after, heatmap, side-by-side), and OCR result.
