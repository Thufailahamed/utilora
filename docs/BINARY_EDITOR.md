# Binary Viewer and Hex Editor

## Binary viewer

`binary_file_viewer` renders bounded offset/hex/ASCII rows:

- Configurable bytes per row (4–64, default 16).
- Start offset and maximum rows (1–512, default 128).
- Each row has its byte offset, space-separated hex and printable ASCII
  (`.` for non-printable bytes).
- Output includes total size, shown bytes, next offset and a truncated flag, so
  large files are paged rather than rendered at once.
- No interpretation or execution of the content.

## Hex editor

`hex_editor` applies controlled byte replacements:

- Input: a file plus `edits: [{ offset, hex }]` (1–1000 edits, each hex string
  up to 4096 digits).
- Edits are applied to a **copy** in order, with bounds checking: an edit past
  the end fails with the file size in the message.
- The output is a downloadable modified file with original and new SHA-256,
  the number of modified bytes and the edit count.
- The original file is never overwritten.
- The tool warns that modifying binary data can corrupt the file.

## Current UI boundary

The web form exposes the edits as a JSON field and the output as a downloadable
copy. An interactive clickable hex grid with undo/redo is not implemented; the
browser textarea's undo the undo history, and every run is recomputed from the
original bytes. Virtualized rendering is unnecessary while rows are capped at
512 per page.

## Safety

- Inspected binaries are never executed.
- No file is written to disk automatically.
- Output sizes are capped by the runtime.
