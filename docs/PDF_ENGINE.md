# PDF Processing Engine (Phase 3)

`@utilora/pdf-engine` (version 3.0.0) is the shared, platform-neutral PDF engine used by the website, local/remote MCP, REST API, SDKs and CLI. Heavy libraries are loaded with dynamic `import()` inside functions so metadata/listing routes stay light; no engine is imported eagerly by registry consumers.

## Selected libraries

| Library                              | Version         | License       | Role                                                                                                                                                                         |
| ------------------------------------ | --------------- | ------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `@cantoo/pdf-lib`                    | 2.11.1          | MIT           | Structural parsing/editing, creation, forms, AES encryption/decryption, SVG drawing, attachments, recovery. Drop-in maintained fork of `pdf-lib`; replaces `pdf-lib` 1.17.1. |
| `pdfjs-dist`                         | 6.5.438         | Apache-2.0    | Rendering to Canvas, positioned text extraction, embedded image extraction. Worker + CMaps + standard fonts served same-origin.                                              |
| `@napi-rs/canvas`                    | 1.2.1           | MIT           | Node/CLI Canvas backend for PDF.js rendering and WebP/GIF/BMP decoding. Dynamically imported with a bundler-ignored specifier; not available in Cloudflare Workers.          |
| `tesseract.js` + `tesseract.js-core` | 7.0.0           | Apache-2.0    | Local OCR (WASM) in browser and Node.                                                                                                                                        |
| `tessdata_fast` English model        | pinned download | Apache-2.0    | Installed/tested OCR language (`eng`), self-hosted under `/ocr/eng.traineddata.gz`.                                                                                          |
| `utif`                               | 3.1.0           | MIT           | TIFF decoding (single/multi-page).                                                                                                                                           |
| `docx`                               | 9.18.0          | MIT           | Editable Word reconstruction.                                                                                                                                                |
| `xlsx` (SheetJS CE)                  | 0.18.5          | Apache-2.0    | Editable Excel workbook reconstruction.                                                                                                                                      |
| `pptxgenjs`                          | 4.0.1           | MIT           | Editable PowerPoint text-box reconstruction.                                                                                                                                 |
| `@utilora/image-engine`              | workspace       | MIT (project) | PNG/JPEG decoding/encoding, resizing, alpha flattening.                                                                                                                      |

No AGPL/GPL PDF libraries (MuPDF, Poppler, Ghostscript, qpdf binaries, OCRmyPDF) are bundled. For PDF/Worker paths, LGPL HEIC decoders are not bundled (the image toolkit separately bundles the approved libheif/libde265 still decoder for local image tools only; see `docs/IMAGE_LIBRARY_LICENSES.md`). Full PDF license notes: `docs/PDF_LIBRARY_LICENSES.md`.

## Supported operations (published)

- **Validation and inspection:** signature/EOF/encryption-marker checks, comprehensive inspector (version, metadata, page sizes/orientation/rotation, forms/XFA, annotations, fonts + embedding, images, signature fields, attachments, JavaScript markers, encryption status), legacy `inspectPdf` preserved.
- **Page operations:** extract, delete, reorder, rotate, reverse, duplicate, insert pages/blank pages, merge with optional page plan, split (ranges, individual, fixed intervals, odd/even, selected pages), organize plans, CropBox crop, resize to A3/A4/A5/A6/Letter/Legal/Tabloid/custom (scale, stretch, boundaries).
- **Creation:** text→PDF (fonts, size, color, page sizes, orientation, margins, spacing, alignment, pagination), safe HTML subset→PDF, images→PDF (JPEG with EXIF orientation, PNG transparency, WebP via Canvas/Skia, TIFF via UTIF, sanitized SVG), compatible `createPdf` helper.
- **Conversion:** PDF→JPG/PNG/WebP, positioned text extraction (`all`/ranges, separators, scanned heuristic), embedded raster image extraction, editable Word/Excel/PowerPoint reconstruction.
- **Overlays and editing:** text/image/shape/line/freehand overlays, page numbers, text/image watermarks (foreground and background), headers/footers with tokens, standard annotation objects + flattened annotations, visual signatures, AcroForm inspect/fill/flatten, metadata edit/clear.
- **Optimization:** JPEG/Flate image recompression + downsampling, clean rewrite, metadata removal, opt-in destructive rasterization, bounded target-size search.
- **Protection and privacy:** AES-256/AES-128 encryption, authorized unlock, secure raster reconstruction redaction.
- **OCR and repair:** Tesseract OCR → text + searchable PDF with invisible text layer; structural repair (leading junk, trailing trim, missing EOF, broken xref/trailer) with fresh-document rebuild and validation.
- **Comparison:** metadata, page count, text line diff, low-resolution pixel diff images, added/removed/changed page lists, report text.
- **Capabilities manifest:** `PDF_ENGINE_CAPABILITIES` lists libraries, supported operations, deferred items and notes.

## Important implementation details

- **Encryption detection:** `/Encrypt` marker detection is conservative; content tools reject encrypted input unless the authorized password is passed to `unlockPdf`, which loads with `@cantoo/pdf-lib` and saves a fresh unencrypted document.
- **Rotated page coordinate mapping:** `visualPointToPdf`/`displayDimensions` map normalized visual (top-left) coordinates to unrotated PDF user space for rotations 0/90/180/270; text rotates by `pageRotation - elementRotation`; shapes/images rotate about their visual bottom-left origin.
- **Background watermarks:** the newly appended watermark content stream is moved to the front of the page Contents array so it paints behind existing content.
- **Flattening:** AcroForm fields flatten via `PDFForm.flatten()` (vector). Non-widget annotations with `/AP /N` appearance streams are injected as XObjects into page content and their annots removed; annotations without appearance streams are left in place and counted in `skippedAnnotations` with a warning.
- **Annotation objects:** standard `/Annot` dictionaries with Form XObject appearances and ExtGState opacity for Highlight, Underline, StrikeOut, Square, Circle, Line, Ink and Text (note) annotations. Text boxes are flattened deliberately for consistent rendering.
- **OCR searchable PDF:** rendered page images are embedded losslessly (PNG) and recognized words are drawn with `opacity: 0` using Helvetica; `pdftotext`/PDF.js independently extract the invisible text. Non-Latin scripts are limited by the standard font in the PDF layer.
- **Redaction:** all pages are rendered at the chosen DPI, boxes are painted black on canvas with a 1 px safety pad, then a fresh PDF is built from PNG/JPEG pages with stripped metadata. Tests verify empty text extraction, absence of original secret strings in raw output bytes and black pixels in the rendered result.
- **Compression:** direct stream mutation (`PDFRawStream.contents` + dictionary updates) recompresses DCTDecode and RGB/Gray FlateDecode 8-bit images; if the result is not smaller, original bytes are returned unchanged. Target-size mode tries up to 6 image candidates and 7 raster candidates within a maximum of 10 attempts.
- **Workers:** `renderPdfPages`, redaction, comparison and rasterizing compression need a Canvas implementation. Browser Canvas is used in browsers; `@napi-rs/canvas` is loaded dynamically in Node; Cloudflare Workers intentionally return `RENDER_UNAVAILABLE`.
- **Limits:** 16 MB input, 500 pages, 40,000,000 pixels per rendered page cap (24M per page, 12× cap total run), 10,000 px max dimension, 100 pages per render/image run, 50 OCR pages/run, 150 office reconstruction pages, 100 comparison pages/side, 300 extracted images, 100 redaction regions, 200 editor elements, 150 annotations, 30 signature placements.

## Tests

- `tests/phase3-pdf-engine.test.ts` — 17 grouped tests covering every engine module, malicious inputs, correction of page order/rotation, forms, encryption (with independent Poppler `pdfinfo` check), compression, target-size bounds, redaction proof, OCR searchable output, repair and comparison.
- `tests/phase3-workflows.test.ts` — five PDF workflows and intermediate cleanup.
- `tests/core.test.ts` — every registry example executes in Node.
- `scripts/pdf-benchmarks.ts` — measurements in `docs/benchmarks/pdf-benchmarks.json`.

## Known limitations

- Standard fonts cover WinAnsi/Latin only; complex scripts and RTL shaping are not supported in overlays/text creation.
- Resizing pages in scale/stretch mode rebuilds pages via embedded page objects; interactive forms/annotations may not survive that mode.
- Cropping only changes the CropBox; hidden content remains in the file.
- PDF repair cannot reconstruct destroyed objects; annotations/forms/outline may be lost.
- PDF to Word/Excel/PowerPoint is editable reconstruction, not pixel-perfect layout replication.
- HEIC to PDF and Office → PDF are not implemented/published.
- OCR non-English models, rotation correction (OSD) and embedded Unicode fonts for invisible layers are deferred.
