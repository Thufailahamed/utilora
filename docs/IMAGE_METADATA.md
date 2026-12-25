# Image Metadata: Inspection, Removal and DPI

**Engine module:** `packages/image-engine/metadata.ts` \
**Tools:** `image_inspector` (`/image/metadata`), `image_remove_metadata` (`/image/remove-metadata`), `image_dpi` (`/image/dpi`).

## 1. What is parsed

`readImageMetadata` reads only fields actually present and reports absent fields as null/false:

- Container basics: format/MIME, dimensions, file size, bit depth, alpha, orientation, frame count (GIF/animated), progressive flag, color space/channels where available.
- **EXIF:** make, model, software, date/time fields, artist, copyright, exposure time, f-number, ISO, focal length, lens model, flash, GPS latitude/longitude/altitude with raw values.
- **GPS warning:** the metadata viewer explicitly flags when GPS coordinates are embedded.
- **PNG text chunks:** `tEXt`/`iTXt`/`zTXt` keys/values present.
- **ICC profile:** presence, byte length, description where parsed.
- **XMP / IPTC:** presence and size.
- **Embedded thumbnail** and color profile presence.
- **DPI:** PNG `pHYs` and JPEG JFIF density when present.
- **HEIC/AVIF:** header dimensions/boxes where header-only parsing applies; compressed XMP limited to presence/size. HEIC pixels decode through the lazy libheif/libde265 WASM path for conversion tools; metadata parsing remains header-based.

Metadata viewer output is downloadable as `image-metadata-report.json`; it never fabricates missing fields.

## 2. Metadata removal

`removeImageMetadata` supports JPEG, PNG, WebP, AVIF and GIF (GIF re-encoded, all frames preserved).

- **Lossless container stripping:** For JPEG/PNG/WebP with EXIF orientation 1 (or absent) and `reencode` false, APP/EXIF/XMP/IPTC/ICC/text/comment/trailer chunks are removed at the container level while pixel data stays bit-identical. ICC is dropped by default; `keepColorProfile` preserves it where supported.
- **Orientation baking:** When EXIF orientation ≠ 1, pixels are decoded, rotated to the visual orientation and re-encoded so the image does not suddenly appear sideways after the orientation tag is removed.
- **AVIF/GIF/reencode path:** AVIF is decoded → re-encoded (pixels reconstructed, orientation baked); GIF is decoded frame-by-frame and re-encoded (comments/extensions dropped). The result reports `method: "reencode"`, `orientationApplied`, before/after sizes and warnings.
- **Verification:** After removal the engine re-parses the output and returns `remaining: { exif, gps, xmp, iptc, icc, text, thumbnail }`. The UI shows "EXIF: removed", "GPS: removed", etc., based on this real check.
- Output may be larger after re-encoding; size change is reported honestly. No fake byte guarantees.

## 3. DPI metadata

- **Read:** PNG `pHYs` and JPEG JFIF density; UI shows DPI/physical print size when present.
- **Rewrite (`image_dpi`):** For PNG, rewrites/inserts the `pHYs` chunk; for JPEG, rewrites JFIF density. Decoded pixel data stays byte-identical. Unsupported containers (WebP/GIF/BMP) are rejected with a clear error.
- DPI changes print-size interpretation only; use resizing tools to change pixel dimensions.

## 4. Limits and warnings

- Metadata parsing uses bounded reads; malformed/oversized IFD blocks are skipped rather than trusted.
- XMP/IPTC/ICC presence may be detected even when full structured parsing is not implemented; the report labels what is known.
- EXIF thumbnails are removed by container strip/re-encode; they are never displayed.
- Image formats re-encoded by conversion/edit tools do not carry original metadata; use `image_remove_metadata` when verification is required.

## 5. Tests and browser flows

- Engine tests cover EXIF/GPS/DPI/PNG text parsing, lossless JPEG strip, PNG pixel-identical strip, EXIF orientation baking and DPI rewrite without pixel changes.
- Tool tests cover fixture metadata report and removal report; E2E covers metadata viewer fields/GPS warning/JSON download and metadata remover verification.
