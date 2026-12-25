# Secure PDF Redaction (Phase 3)

## Guarantee and approach

Drawing a black rectangle over PDF text is **not** redaction: the underlying text remains extractable. Utilora implements redaction as **secure raster reconstruction**:

1. User draws normalized redaction boxes on pages in the `PdfRedact` visual component (drag, move, resize, numeric position/size inputs, multi-page, undo/redo, delete, max 100 regions).
2. User must check an explicit confirmation box acknowledging that every page will be permanently rasterized and the text layer/hidden data destroyed.
3. Engine renders **every page** at chosen DPI (96–300, default 150) to PNG (default, lossless) or JPEG using PDF.js Canvas (browser or Node `@napi-rs/canvas`).
4. Before encoding, each redaction region is painted solid black (`#000000`) on the rendered canvas with a 1 px safety pad so anti-aliased boundary pixels cannot leak.
5. A brand-new PDF is built from the rendered page images only, with stripped metadata (no Info fields), no annotations, no forms, no attachments, no scripts, no outlines, no hidden layers and no original text/vector content.
6. Output page dimensions match the original displayed size (DPI-corrected), preserving page order and count.

The original PDF is never modified.

## Why this is secure (within documented scope)

- Original text operators, embedded fonts, image objects, annotations, forms, attachments, layers and incremental revisions are not copied into the output.
- Hidden content outside redaction boxes is also flattened to pixels; only visual pixels outside boxes survive.
- The user cannot forget to flatten an annotation or form field: none are carried over.
- UI and result warnings explain the trade-off honestly: output is image-only, not searchable/selectable, and may be larger; users are told to verify the output before release.

## Trade-offs (explicit, never hidden)

- Text is no longer searchable or selectable.
- File size may increase (PNG pages) or quality may drop (JPEG option).
- Redaction cannot be undone from the output; the original file should be retained only if authorized.
- If a page renders sensitive content outside drawn boxes (e.g., outside visible region), it remains visible; users must inspect output.

## UI (`/pdf/redact`)

- PDF.js page canvas with always-active redaction box drawing (drag), page navigation, zoom, undo/redo, delete selected, per-page/all-page counts.
- Boxes render as solid black with red selection outline; draft dashed outline.
- Confirmation checkbox gates execution by clearing the serialized `regions` input until checked; visual status explains why.
- Selected box numeric X/Y/width/height percentage controls.
- Output resolution and format fields (PNG/JPEG); result preview shows image-only PDF; warnings repeated.

## Engine (`redactPdf` / `parseRedactionRegions`)

- Validates 1–100 regions; page integer within range; normalized x/y 0..1, width/height >0, box inside page; clamps tiny overflows; rejects out-of-page boxes.
- `renderPdfPages` `onCanvas` hook paints boxes; render limits per page 24 MP/10,000 px; page count ≤500 but practical limit due memory (render max total ~288 MP).
- `buildPdfFromRasterPages` embeds PNG/JPEG images exactly on pages with matching point dimensions; `stripMetadata: true` means no title/author; sets Producer/Creator Utilora PDF Engine only.

## Tests

`tests/phase3-pdf-engine.test.ts` verifies:

- Output text extraction returns empty string and `likelyScanned=true`.
- Raw output bytes do **not** contain the original secret string "SECRET-CODE-9988" or public line string.
- Inspector reports no title, zero annotations, no forms, no attachments.
- Rendered output pixel inside the redaction region is black (<10 RGB channels).
- Empty regions and out-of-page regions are rejected.
- E2E `/pdf/redact`: draws a box, confirms, runs, verifies result file "redacted.pdf", "Rasterized Yes", warning text, PDF preview, screenshots `pdf-redact.png` / `pdf-redact-result.png`.
- Workflow `pdf-secure-preparation` chains redact → metadata removal → AES-256 protect and verifies empty text after authorized unlock.

## Known limitations

- Raster-only approach; no vector-preserving redaction or searchable text outside boxes.
- OCR text embedded in a searchable PDF is flattened away with the rest of the text layer.
- Not a substitute for legal redaction compliance review; users must verify output.
