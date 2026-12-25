# File Preview Infrastructure

Phase 2 adds reusable preview components in `apps/web/components/processing/file-preview.tsx` and uses them from result renderers. Previews are lazy (rendered only when a result exists), local-only and never inline untrusted HTML.

## Supported previews

- **Images (`ImagePreview`)**: blob URL `<img>`, zoom in/out, fit, rotate 90°, fullscreen dialog, scrollable preview region, image metadata and before/after comparison grid (`BeforeAfterPreview`). SVG is rendered through `<img>` so embedded scripts do not execute.
- **PDF (`PdfPreview`)**: uses the browser's built-in PDF viewer through a local blob URL with `#page=N&zoom=page-width|page-fit|100&toolbar=1`. Controls provide previous/next page, fit width/page/100%, fullscreen dialog and page count. No PDF.js bundle is loaded, so thumbnails/rendering abstraction is deferred (`PdfRenderAdapter` boundary exists in `@utilora/pdf-engine`). Exact toolbar behavior varies by browser engine; previews are not available in browsers without built-in PDF viewing.
- **Text / JSON**: up to 160 KB decoded UTF-8 preview; JSON pretty-printed when parseable; clear truncation notice with download for full content.
- **CSV / TSV**: parsed with the safe `@utilora/text-engine` parser; displays up to 25 rows in a focusable, scrollable data table (`tabIndex=0`, region label), truncated preview notice.
- **Audio / Video**: `<audio>`/`<video controls preload="metadata">` using a temporary blob URL; formats depend on browser codec support. Media metadata inspector shows the input preview when it is an audio/video format and metadata metrics.
- **Unsupported formats**: honest "Preview is not available for .ext" fallback with file size and download guidance.

## Safety

- Never uses `dangerouslySetInnerHTML`. XML/SVG/HTML from untrusted files is never injected into the DOM.
- PDF preview runs in a separate iframe pointing at a local blob URL; PDF bytes are not uploaded. CSP allows `frame-src 'self' blob:` and `media-src 'self' blob:`.
- Blob URLs are created per component lifecycle and revoked on change/unmount. No object URL is stored in localStorage or shared.
- Preview truncation prevents loading entire huge documents into the DOM when partial rendering is possible. Unknown/office formats are download-only.

## Result integration

`renderToolResult` receives a `ResultFiles` map (`output` and `input` file bytes resolved from temporary storage) and uses `FilePreview`/`BeforeAfterPreview` for PDF, image, archive, text and media result cases. When a tool's output file reference has expired or is unavailable, the renderer shows an honest boundary message instead of a broken preview.
