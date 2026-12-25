# PDF Conversion (Phase 3)

## Shared images-to-PDF engine (`images-to-pdf.ts`)

**One engine** powers `pdf_jpg_to_pdf`, `pdf_png_to_pdf`, `pdf_webp_to_pdf`, `pdf_tiff_to_pdf`, `pdf_svg_to_pdf` and `pdf_images_to_pdf`.

- **Detection:** file signatures via `@utilora/file-core` (`detectFileFormat`), never filename/MIME alone.
- **JPEG:** decoded with `@utilora/image-engine` (pure `jpeg-js` path applies EXIF orientation; browser Canvas path also applies image orientation), flattened onto the chosen background color, re-encoded at requested quality, embedded with `pdf-lib`.
- **PNG:** structure-inspected and embedded losslessly; transparency preserved unless background is opaque. Animated PNG uses the still image as provided by the decoder.
- **WebP:** decoded via browser Canvas or, in Node/CLI, `@napi-rs/canvas` (Skia). Animated WebP uses the first frame. Not exposed via remote API/Worker.
- **TIFF:** decoded with `utif`; single and multi-page TIFFs up to 50 pages; 16 MP per-page limit; RGBA converted to JPEG (opaque) or PNG (transparent background option).
- **SVG:** strict sanitizer before embedding with `@cantoo/pdf-lib` `embedSvg`:
  - Rejects `<script>`, `<foreignObject>`, iframe/object/embed/audio/video, DOCTYPE/ENTITY, `on*=` event handlers, `javascript:`, CSS `url(`/`@import`, CSS expressions, and external/unsupported `href`/`xlink:href` (allows internal `#id` and base64 `data:image/png|jpeg|webp|gif`).
  - 2 MB limit; dimensions parsed from width/height/viewBox and bounded.
- **HEIC/HEIF:** explicitly rejected with a clear `UNSUPPORTED_FORMAT` message (not published).
- **Options:** page size (A3/A4/A5/A6/Letter/Legal/Tabloid/custom), orientation (auto/portrait/landscape), margin (pt), fit (contain/cover/stretch), alignment (9 positions), JPEG quality 1–100, background hex or `transparent`, images per page (1/2/4 grid), output filename, 1–100 files, 180 decoded content items max.
- **Preservation:** no unexpected stretching in `contain`; cover fills cell and is clipped by page edges; page background painted when non-transparent; ordering follows FileSelection order.

## Text to PDF (`textToPdf`)

Fonts: Helvetica/Times/Courier + bold/italic variants (standard PDF fonts). Options: font size 6–96, hex color, page size/custom dimensions, orientation, margins 0–200 pt, line spacing 1–3, alignment left/center/right, title/author metadata. Word wrapping breaks long words; pagination is automatic up to 500 pages/250k chars. Standard fonts cover WinAnsi/Latin only; unsupported code points are replaced with `?` (documented in UI/docs).

## Safe HTML to PDF (`htmlToPdf`)

- Parses a sanitized structural subset: headings h1–h6, paragraphs, div/section/article blocks, lists ul/ol/li, blockquote, preformatted text, bold/strong, italic/em, underline/u, code, simple table rows (cells joined with `|`), horizontal rules, line breaks, HTML entities.
- Before parsing, removes script/style/iframe/object/embed/svg/math/template/head/noscript/frameset/frame blocks and comments/processing instructions; ignores all attributes/hrefs; never fetches URLs; 200k char limit.
- Lays out styled runs with standard fonts, wrapping, bullets (`- `), page breaks and A4/custom page options; returns a warning that CSS layout/images/links/scripts are intentionally not rendered.
- **Not** a browser engine; safe local rendering is prioritized over CSS fidelity.

## PDF to images (`renderPdfPages`)

- PDF.js 6.5.438 renders pages in browser Canvas or Node `@napi-rs/canvas`; worker + CMaps + standard fonts served from `/pdfjs/`.
- Formats: JPG, PNG, WebP; DPI 36–600, quality 1–100, background hex or `transparent` (JPG defaults white); respects page rotation and dimensions.
- Output dimensions = ceil(viewport at `dpi/72`). Tested 1 page @150 DPI (1240×1755 from A4-ish 595×842 pt), 10 pages @96 DPI.
- Limits: 24 MP per page, 10,000 px dimension, ~288 MP total per run, max 100 pages/tool run. Single page downloads directly; multiple pages are packaged in ZIP (`page-N.ext`).
- Engine source of truth: `@utilora/pdf-engine`; tool execution is local browser/Node only (excluded from remote API/MCP).

## PDF to text (`extractPdfText`)

- PDF.js positioned text items are grouped into lines by y coordinate, sorted by x, gap-aware spaces, optional whitespace normalization.
- Options: page range, separator (`markers`, `form-feed`, `blank`, `none`), max pages.
- Returns page count, extracted pages, per-page char counts, total non-whitespace chars, warnings, and `likelyScanned` (total non-whitespace chars < max(1, pages×5), or zero). Scanned/low-text PDFs produce an explicit recommendation to use OCR PDF.
- Limitations documented: reading order/multi-column/tables/footnotes are heuristic; embedded font Unicode depends on valid ToUnicode maps.

## PDF to Word / Excel / PowerPoint (editable reconstruction)

- **Word (`pdfToWord`, docx 9.18.0):** text lines grouped into paragraphs by vertical gap/size, headings by font size ratio to median (H1–H3), bullet markers converted to bullets, page breaks between source pages. Real editable `.docx` paragraphs, never image-only. Scanned PDFs rejected with `NO_TEXT_LAYER` + OCR recommendation. Warning documents loss of columns/tables/images/exact layout/fonts.
- **Excel (`pdfToExcel`, xlsx 0.18.5):** per-page text items grouped into visual rows by y; column x-clusters across the page; cells assigned to nearest cluster; one worksheet per page or single sheet; column widths set. Real `.xlsx`; no formulas/styles/merged cells/charts; warnings included.
- **PowerPoint (`pdfToPowerPoint`, pptxgenjs 4.0.1):** each PDF page becomes one 16:9 slide; each line becomes a positioned editable text box with scaled font size (7–60 pt, `fit: shrink`). Images/vector graphics are not reproduced; scans rejected.
- All three are local browser/Node platforms only (excluded from remote API/MCP) and tested up to 2-page fixtures with scanned rejection.

## Office to PDF boundary

`OFFICE_TO_PDF_STATUS` in `packages/pdf-engine/office.ts` records the exact blocked boundary:

- `available: false`
- Requires isolated LibreOffice/OnlyOffice conversion service (Cloudflare Container, dedicated service or external), private R2 temp storage with expiry/ownership, explicit upload consent and queue/workflow orchestration.
- No Word/Excel/PowerPoint→PDF tools are registered or published.

## Tests and independent validation

- `tests/phase3-pdf-engine.test.ts`: mixed PNG/JPEG/SVG/TIFF → PDF (4 pages), 2-image grid, SVG script/external ref rejection, text/HTML PDF generation, text extraction, rendering dimensions/JPG/PNG/WebP, embedded image extraction, Word/Excel/PowerPoint ZIP structures + scanned rejection.
- `tests/core.test.ts` executes every registry example (JPG/PNG/WebP/TIFF/SVG examples included).
- `e2e/phase3.spec.ts`: JPG→PDF preview/download; PDF→JPG single image preview/download; OCR searchable PDF; axe/responsive coverage.
