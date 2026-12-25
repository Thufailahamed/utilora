# PDF Editor, Overlays and Annotations (Phase 3)

## Edit PDF (`pdf_edit`)

A lightweight visual overlay editor (`PdfEditor` in `components/processing/pdf-overlay-tools.tsx`), not a full PDF Studio. It adds new content on top of pages; it does **not** edit or reflow existing embedded text.

### Supported elements

- **Text:** click with Text tool to add; properties panel edits content (≤5,000 chars), font size 4–200 pt, font variant (Helvetica/Times/Courier + bold/italic), color, opacity, rotation.
- **Image:** toolbar button opens PNG/JPEG picker (≤5 MB); image is read as a data URL and stored only in page memory; placed as a resizable/rotatable element.
- **Rectangle / Ellipse:** drag or click; stroke color/width, optional fill color, opacity.
- **Line:** drag on the page; stored as a normalized bounding box diagonal.
- **Freehand:** pointer/touch drawing; normalized page points (max 400) with live polyline preview.

### Editor interactions

- Page navigation (previous/next/number), zoom slider (0.8–2.4), PDF.js canvas stage with overlay layer.
- Element selection, drag to move, corner resize handle (rotation-aware local resize math), rotation input (−180…180° clockwise), opacity slider, stroke width.
- Delete selected element (button and Delete/Backspace when not typing), Undo/Redo (30 snapshots).
- Keyboard accessible tool buttons with `aria-pressed`; selected element properties labelled; stage has touch-action none and 40px controls on small screens.
- Export serializes `elements` JSON (hidden from the generic form) and the engine draws each element with `pdf-lib`.

### Coordinate system

- Elements use normalized visual coordinates (0–1, top-left origin) relative to the displayed page (PDF.js viewport after `/Rotate`).
- `visualPointToPdf` maps visual points into PDF user space for page rotations 0/90/180/270; drawing rotation is `pageRotation − elementRotation` (degrees CCW); text uses a center-anchored baseline calculation. This keeps overlays aligned on rotated pages and pages of different dimensions.
- Exported edits are flattened into page content (vector text/shapes/images where possible; text remains extractable). Encrypted PDFs are rejected.

## Reusable overlay infrastructure (`overlays.ts`)

### Page numbers (`addPageNumbers`)

Options: pages (`all`, ranges), start integer, format (`number`, `number-of-total`, `page-x-of-y`, `roman`, `alpha`), prefix/suffix, 9 positions, font (8 standard font variants), font size 5–72, hex color, margin 4–200 pt, opacity. Total counts refer to selected pages in the run. Implemented locally in browser/Node/Worker.

### Watermarks (`addWatermark`)

- **Text:** text ≤200 chars, font, size 6–300 (auto-fitted to page), color, opacity 0.02–1, rotation −180…180, positions: 9 anchor positions + `tile` (repeated diagonal grid, capped columns/rows), pages, margin.
- **Image:** PNG/JPEG data URL (≤4 MB; browser/Node local), width scale 5–100% of page width, opacity, rotation, anchor position, margin.
- **Placement:** `foreground` draws on top; `background` moves the newly created watermark content stream to the front of the page Contents array so it paints beneath existing content.
- Benchmark/test coverage: text, tile, background and image watermarks; extracted text preserves original + watermark; background placement keeps original content.

### Headers and footers (`addHeaderFooter`)

Left/center/right header and footer fields, pages, font, size 5–48, color, margin 8–200, separator line. Tokens replaced per page: `{page}`, `{pages}`, `{date}` (ISO), `{title}` (existing PDF title metadata). At least one position must be non-empty.

## Annotate PDF (`pdf_annotate`)

Component `PdfAnnotate` supports: Highlight, Underline, Strike-through, Rectangle, Circle, Line, Freehand, Note, Text box. Toolbar color/opacity/width, click or drag creation, select/move/resize, properties panel (note/textbox text, highlight comment, font size for text boxes, stroke, opacity), delete, undo/redo.

### Modes

- **Objects (`renderMode=objects`, default):** creates standard PDF `/Annot` dictionaries for Highlight, Underline, StrikeOut, Square, Circle, Line, Ink and Text (sticky note) with Form XObject appearance streams (`/AP /N`), opacity ExtGState, author, contents and print flag. Text box annotations are flattened deliberately so they render consistently across readers. Notes are standard `/Text` annotations with icon. Highlight/underline/strikeout include `/QuadPoints`.
- **Flatten (`renderMode=flatten`):** paints visuals directly into page content with `pdf-lib` and adds no annotation dictionaries.

Inspector reports annotation counts by subtype; flattening removes appearance-stream annotations.

## Flatten PDF (`pdf_flatten`)

- **Forms:** `PDFForm.flatten()` draws field appearances into page content and removes widgets; values remain vector/searchable in most cases.
- **Annotations:** non-widget annotations with `/AP /N` appearance streams are injected as XObjects into page content (scaled from `/BBox` to `/Rect`) and removed from `/Annots`; widgets are removed when forms flattening is enabled; Popup annotations are dropped. Annotations without standard appearance streams (for example a plain `/Text` note without AP) are left interactive and reported in `skippedAnnotations` with a warning.
- Does **not** rasterize pages; page text/vector content is preserved.
- UI clearly explains flatten forms vs annotations; full-page rasterization is only in Redact/Compression, never silent.

## Tests

- Engine: editor elements (text/rect/line/freehand/image), annotation objects count/types, flattening count/skipped warnings, flattened text extraction, metadata edit/clear/date validation, page numbers/watermarks/header-footer.
- E2E: `/pdf/edit` rectangle creation + export preview; `/pdf/redact`, `/pdf/sign`; axe + responsive sweeps include editor/annotate/sign pages.
- Known gaps: annotate page E2E does not draw every annotation type in browser (engine test covers all 9 types); text boxes are flattened in objects mode; editor line/freehand previews use bounding boxes; existing embedded text editing is out of scope.
