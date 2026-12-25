# Code Editor Workspace

`apps/web/components/tool/developer-workspace.tsx` is the reusable developer workspace.

Implemented:

- Monaco-free, dependency-light code/textarea editor with a synchronised line-number gutter.
- Capability picker and fields derived from the canonical engine metadata.
- Search and replace-all in the primary editor.
- Split or stacked input/output layout, fullscreen mode and responsive 320 px behavior.
- Optional automatic local execution with debounce; network and key-generating capabilities require an explicit Run.
- Output tabs for text, table, JSON tree and sandboxed preview.
- Copy, download, text-file import and explicit result export.
- Font-size, tab-size and line-wrap preferences persisted locally.
- Keyboard shortcuts: Ctrl/Cmd+Enter runs; Ctrl/Cmd+Shift+F toggles fullscreen.
- HTML/CSS/SVG previews render in a sandboxed iframe with scripts disabled.

The workspace intentionally does not ship Monaco or CodeMirror: the current tasks are text transformations, and the existing design system plus a native textarea keeps the initial bundle small. A future rich editor can replace the editor surface without changing the capability contracts.
