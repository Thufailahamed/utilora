# PDF Tool Catalog (Phase 3)

**47 PDF tools published** (46 target tools + preserved `pdf_page_previewer`). All published tools have canonical registry definitions, browser UI pages, examples that execute in Node, automated tests and documentation. **4 target tools are deferred/blocked and intentionally unpublished**: HEIC to PDF, Word to PDF, Excel to PDF, PowerPoint to PDF.

## Group A — Organize PDF (12/12 published)

| #   | Tool                | ID                    | Route                  | Notes                                                                                                                   |
| --- | ------------------- | --------------------- | ---------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| 1   | Merge PDF           | `pdf_merge`           | `/pdf/merge`           | 2–30 PDFs, reorder files, visual plan for page-level order/rotation, output filename; mixed sizes preserved             |
| 2   | Split PDF           | `pdf_split`           | `/pdf/split`           | Ranges/groups (`;`), individual, fixed intervals, odd/even, selected pages; PDF or ZIP output; uncovered pages reported |
| 3   | Extract PDF pages   | `pdf_page_extractor`  | `/pdf/extract-pages`   | Text ranges or organizer selection; preserves selected order via plan; old route redirects                              |
| 4   | Delete PDF pages    | `pdf_delete_pages`    | `/pdf/delete-pages`    | Range or organizer deletion; at least one page kept                                                                     |
| 5   | Reorder PDF pages   | `pdf_reorder_pages`   | `/pdf/reorder-pages`   | Drag-and-drop organizer, move buttons, typed full permutation                                                           |
| 6   | Rotate PDF          | `pdf_page_rotator`    | `/pdf/rotate`          | 90/180/270 clockwise, all/selected pages, per-page rotation in organizer; old route redirects                           |
| 7   | Reverse PDF pages   | `pdf_reverse_pages`   | `/pdf/reverse-pages`   | Reverses page order structurally                                                                                        |
| 8   | Duplicate PDF pages | `pdf_duplicate_pages` | `/pdf/duplicate-pages` | 1–5 copies per selected page, after original or at end; ≤500 pages                                                      |
| 9   | Insert PDF pages    | `pdf_insert_pages`    | `/pdf/insert-pages`    | Insert pages from second PDF at position, blank pages, optional base organizer plan                                     |
| 10  | Crop PDF            | `pdf_crop`            | `/pdf/crop`            | Margin-based CropBox on selected pages; explains hidden content remains                                                 |
| 11  | Resize PDF pages    | `pdf_resize`          | `/pdf/resize`          | A3/A4/A5/A6/Letter/Legal/Tabloid/custom, portrait/landscape/auto, scale/stretch/boundaries, margins                     |
| 12  | Organize PDF        | `pdf_organize`        | `/pdf/organize`        | Visual workspace: reorder, rotate, duplicate, delete, undo/redo, grid/list, zoom, full-page preview, range selection    |

## Group B — Convert to PDF (8/12 published; 4 deferred)

| #   | Tool              | ID                  | Route                | Status / notes                                                                    |
| --- | ----------------- | ------------------- | -------------------- | --------------------------------------------------------------------------------- |
| 13  | JPG to PDF        | `pdf_jpg_to_pdf`    | `/pdf/jpg-to-pdf`    | Published — EXIF-aware decode + re-encode, shared engine                          |
| 14  | PNG to PDF        | `pdf_png_to_pdf`    | `/pdf/png-to-pdf`    | Published — lossless PNG embed, transparent background option                     |
| 15  | WebP to PDF       | `pdf_webp_to_pdf`   | `/pdf/webp-to-pdf`   | Published — Canvas browser / Node Skia decode; local platforms only               |
| 16  | HEIC to PDF       | —                   | —                    | **Blocked / deferred** — no permissively licensed HEIC decoder bundled            |
| 17  | TIFF to PDF       | `pdf_tiff_to_pdf`   | `/pdf/tiff-to-pdf`   | Published — UTIF decode, single/multi-page up to 50 pages                         |
| 18  | SVG to PDF        | `pdf_svg_to_pdf`    | `/pdf/svg-to-pdf`    | Published — sanitized SVG vector embedding; active content/external refs rejected |
| 19  | Text to PDF       | `pdf_text_to_pdf`   | `/pdf/text-to-pdf`   | Published — font/size/color/page/orientation/margins/spacing/alignment/pagination |
| 20  | HTML to PDF       | `pdf_html_to_pdf`   | `/pdf/html-to-pdf`   | Published — safe structural subset, no scripts/CSS/network                        |
| 21  | Word to PDF       | —                   | —                    | **Blocked / deferred** — needs isolated LibreOffice/OnlyOffice service            |
| 22  | Excel to PDF      | —                   | —                    | **Blocked / deferred** — needs isolated conversion service                        |
| 23  | PowerPoint to PDF | —                   | —                    | **Blocked / deferred** — needs isolated conversion service                        |
| 24  | Images to PDF     | `pdf_images_to_pdf` | `/pdf/images-to-pdf` | Published — mixed JPG/PNG/WebP/TIFF/SVG, ordering, 1/2/4 images per page grid     |

## Group C — Convert from PDF (8/8 published)

| #   | Tool                    | ID                   | Route                 | Notes                                                                             |
| --- | ----------------------- | -------------------- | --------------------- | --------------------------------------------------------------------------------- |
| 25  | PDF to JPG              | `pdf_to_jpg`         | `/pdf/to-jpg`         | DPI/quality/background; single JPG or ZIP; local platforms                        |
| 26  | PDF to PNG              | `pdf_to_png`         | `/pdf/to-png`         | Lossless, transparent background option; local platforms                          |
| 27  | PDF to WebP             | `pdf_to_webp`        | `/pdf/to-webp`        | Canvas/Skia WebP encode; local platforms                                          |
| 28  | PDF to Text             | `pdf_to_text`        | `/pdf/to-text`        | Positioned text layout, page separators, scanned-PDF detection/OCR recommendation |
| 29  | PDF to Word             | `pdf_to_word`        | `/pdf/to-word`        | Editable paragraph/heading reconstruction (fidelity limits documented)            |
| 30  | PDF to Excel            | `pdf_to_excel`       | `/pdf/to-excel`       | Row/column clustering from text positions, XLSX output                            |
| 31  | PDF to PowerPoint       | `pdf_to_powerpoint`  | `/pdf/to-powerpoint`  | One 16:9 slide per page, editable text boxes                                      |
| 32  | Extract images from PDF | `pdf_extract_images` | `/pdf/extract-images` | Embedded raster XObjects via PDF.js, PNG/JPG, single/ZIP; min size filters        |

## Group D — Edit and customize PDF (10/10 published)

| #   | Tool                  | ID                      | Route                    | Notes                                                                                                                                  |
| --- | --------------------- | ----------------------- | ------------------------ | -------------------------------------------------------------------------------------------------------------------------------------- |
| 33  | Edit PDF              | `pdf_edit`              | `/pdf/edit`              | Visual overlay editor: text, image, rectangle, ellipse, line, freehand; select/move/resize/rotate, undo/redo; existing text not edited |
| 34  | Add page numbers      | `pdf_add_page_numbers`  | `/pdf/add-page-numbers`  | Start/format/prefix/suffix/9 positions/fonts/color/margin/pages                                                                        |
| 35  | Add watermark         | `pdf_add_watermark`     | `/pdf/add-watermark`     | Text/image, opacity, rotation, 9 positions/tile, foreground/background                                                                 |
| 36  | Add header and footer | `pdf_add_header_footer` | `/pdf/add-header-footer` | Left/center/right, tokens `{page}`, `{pages}`, `{date}`, `{title}`, line, typography                                                   |
| 37  | Annotate PDF          | `pdf_annotate`          | `/pdf/annotate`          | Highlight, underline, strikeout, rectangle, circle, line, ink, sticky note, text box; objects or flatten                               |
| 38  | Sign PDF              | `pdf_sign`              | `/pdf/sign`              | Draw/type/upload visual signature, placement, date/name; not cryptographic; no storage                                                 |
| 39  | Fill PDF forms        | `pdf_fill_forms`        | `/pdf/fill-forms`        | AcroForm text/checkbox/radio/dropdown/option list; required validation; optional flatten; XFA rejected                                 |
| 40  | Flatten PDF           | `pdf_flatten`           | `/pdf/flatten`           | Vector form flatten + appearance-stream annotation flatten; reports skipped annots                                                     |
| 41  | Redact PDF            | `pdf_redact`            | `/pdf/redact`            | Secure image-only reconstruction with black boxes; confirmation; strips text/metadata/annots/forms/attachments                         |
| 42  | Edit PDF metadata     | `pdf_edit_metadata`     | `/pdf/edit-metadata`     | Edit/clear Info fields/dates; notes XMP/attachments not sanitized                                                                      |

## Group E — Optimize, protect and inspect PDF (8/8 published)

| #   | Tool                        | ID                     | Route                   | Notes                                                                                                                              |
| --- | --------------------------- | ---------------------- | ----------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| 43  | Compress PDF                | `pdf_compress`         | `/pdf/compress`         | Real JPEG/Flate image recompression + downsampling, presets, metadata strip, opt-in rasterization; returns original if not smaller |
| 44  | Compress PDF to target size | `pdf_compress_to_size` | `/pdf/compress-to-size` | 10–102400 KB target; max 10 bounded attempts; reports targetMet/closest result/attempts                                            |
| 45  | Protect PDF                 | `pdf_protect`          | `/pdf/protect`          | AES-256 (default) / AES-128, user/owner passwords, permissions                                                                     |
| 46  | Unlock PDF                  | `pdf_unlock`           | `/pdf/unlock`           | Authorized password only; no cracking/bypass                                                                                       |
| 47  | OCR PDF                     | `pdf_ocr`              | `/pdf/ocr`              | English Tesseract model; searchable PDF (+text) or text-only; 50 pages/run                                                         |
| 48  | Repair PDF                  | `pdf_repair`           | `/pdf/repair`           | Leading junk, trailing data, missing EOF, broken xref/trailer; clean rebuild + validation                                          |
| 49  | PDF information inspector   | `pdf_inspector`        | `/pdf/info`             | Rich metadata/pages/forms/annotations/fonts/images/signatures/attachments/encryption report; old route redirects                   |
| 50  | Compare PDF documents       | `pdf_compare`          | `/pdf/compare`          | Side-by-side previews, metadata/page/text/visual diff, changed/added/removed pages, report ZIP with diff PNGs                      |

## Preserved extra tool

| Tool               | ID                   | Route                     | Notes                                                                          |
| ------------------ | -------------------- | ------------------------- | ------------------------------------------------------------------------------ |
| PDF page previewer | `pdf_page_previewer` | `/pdf/pdf-page-previewer` | Phase 2 browser-native preview tool retained (not part of the 50-tool target). |

## Legacy redirects

- `/pdf/pdf-inspector` → `/pdf/info` (308)
- `/pdf/pdf-page-extractor` → `/pdf/extract-pages` (308)
- `/pdf/pdf-page-rotator` → `/pdf/rotate` (308)
