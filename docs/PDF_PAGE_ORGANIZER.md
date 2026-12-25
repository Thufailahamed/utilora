# PDF Page Organizer

**Component:** `apps/web/components/processing/pdf-organizer.tsx`  
**PDF.js canvas helper:** `apps/web/lib/pdf-browser.ts`, `apps/web/components/processing/pdf-page-canvas.tsx`

## Shared usage

The organizer is reused by nine registry tools through `PdfVisualTool`:

- `pdf_merge` (multi-document pages with source labels)
- `pdf_split` (page selection → `mode: "selected"` + `selectedPages`)
- `pdf_page_extractor` (selection → output `plan`, order preserved)
- `pdf_delete_pages` (delete actions emit remaining-page `plan`)
- `pdf_reorder_pages` (reorder emits `plan`)
- `pdf_page_rotator` (per-page/batch rotation emits `plan` with rotation deltas)
- `pdf_duplicate_pages` (duplicate actions emit `plan`)
- `pdf_insert_pages` (base document organizer emits `basePlan`)
- `pdf_organize` (combines all operations, exports `plan`)

It also renders alongside the PDF editor, annotation, signature, redaction and form tools through the shared page canvas/navigation components.

## Implemented features

- Lazy, incremental PDF.js thumbnails via IntersectionObserver; only visible thumbnails render, with a 2-task render concurrency limiter and placeholder page labels.
- Page numbers, source document labels (merge/insert), rotation badges.
- Drag-and-drop reordering plus keyboard/button "Move earlier/later" controls.
- Multi-page selection: checkbox per page, Select all, Deselect all, Odd pages, Even pages, Range input (supports `2-5`, `1-2,4`, and `source:range` such as `2:1-3` for merged documents).
- Batch rotate left/right 90° and per-page rotate buttons; batch rotate with no selection rotates all pages in Rotate PDF mode.
- Duplicate selected (honours copies 1–5 and placement after/end inputs), delete selected or single page, with 500-page guard and at-least-one-page guard.
- Undo/redo history (30 snapshots) for all mutations.
- Grid/list views, thumbnail zoom slider (84–190 px), full-page preview modal (Escape/backdrop close, focus on close button).
- Page selection summary and polite status messages for blocked/edge actions.
- Touch-friendly controls and responsive grid; `touch-action: none` on drag surfaces; reduced-motion support.
- Keyboard-accessible controls with aria-pressed, aria-labels and focusable cards.

## Plan protocol

The organizer emits a JSON array consumed by `applyPagePlan` in `@utilora/pdf-engine`:

```json
[
  { "source": 0, "page": 2, "rotation": 90 },
  { "source": 1, "page": 1 }
]
```

- `source` is the 0-based source document index (merge only; 0 elsewhere).
- `page` is the 1-based page number in that source.
- `rotation` is an additional clockwise rotation (multiples of 90°), accumulated modulo 360° onto the copied page's existing `/Rotate`.
- Maximum 500 output pages; validation errors are clear and do not silently drop pages.

For `pdf_split` selection mode the organizer emits `selectedPages` (comma-separated) and sets `mode: "selected"`; the engine outputs selected pages as the first PDF and remaining pages as the second. For `pdf_page_extractor`, selection emits a `plan` array in selected order (so the organizer can reorder extracted pages). For other tools, `plan` takes precedence over typed fields only after a user mutation.

## Large-document strategy and limits

- Thumbnails are rendered at low target width (zoom × 1.7, capped) and only when visible.
- Only page counts are loaded upfront; each source PDF is parsed once via PDF.js and destroyed on unmount/file change.
- The organizer displays up to 500 pages (engine cap). Rendering hundreds of visible thumbnails is intentionally avoided by incremental rendering; full-page preview renders at ~940 px target width.
- No document bytes are uploaded; previews use in-memory PDF.js rendering.

## Tests

- E2E `e2e/phase3.spec.ts`: merge organizer preview + merge/download/transfer; rotate/duplicate/delete/undo/redo/select all/deselect/odd/even/range/zoom/export; split selection ZIP; responsive overflow + axe scans on `/pdf/merge`, `/pdf/organize` (desktop and mobile).
- Engine tests cover `applyPagePlan`, multi-source plans, rotations and invalid plan rejections.
