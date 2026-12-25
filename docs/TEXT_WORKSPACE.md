# Text Workspace

The shared workspace for text tools is the existing `ToolWorkbench` rendered
with the `text` layout. Phase 5 did not fork a per-tool editor.

## Implemented

- Input editor per declared field (textarea, single-line input, select,
  checkbox or file picker) with labels, hints, `aria-describedby` and
  `aria-invalid` error states.
- Segmented mode controls for short option sets, example loader, reset and a
  clear input action.
- Output panel with status, duration, copy action and download/export actions
  where the result provides a file or text export.
- Local favorites, recents and collections through the existing workspace
  store; no popularity or usage statistics are invented.
- Worker execution for pure text tools, with progress, cancellation and
  timeout handling from `@utilora/tool-runtime`.
- Result transfer to compatible tools through the local transfer store.
- Responsive layout: side-by-side panels on desktop, stacked on mobile, with
  no horizontal overflow at 320 px (verified in Playwright).

## Renderers

`result-renderers.tsx` renders `{ result }` text as a focusable code block,
Markdown output as sanitized HTML with a source view, speech plans as SSML with
a browser SpeechSynthesis player, similarity as a metric grid, extraction as a
numbered list with counts, keyword output as a table, and any other object as a
metric grid or labeled JSON.

## Deferred workspace enhancements

These were listed in the Phase 5 brief but are not implemented yet:

- Line numbers and in-text find inside the editor.
- Dedicated fullscreen editing mode and configurable word wrapping.
- Undo/redo beyond the browser's native textarea history.
- Debounced live preview for every lightweight tool (tools run on submit;
  the Markdown preview is a normal run, not live).
- A persistent side-by-side diff editor (the diff result is a styled
  side-effect-free list, not an editable two-pane editor).

They are UI-only additions; the processing contracts and engines already
support them.
