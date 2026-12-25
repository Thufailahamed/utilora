# Phase 6 Handoff

**From:** Phase 5 — Text (70) and Files (40) divisions
**To:** Phase 6
**Read first:** `PHASE_5_REPORT.md` · `PHASE_5_IMPLEMENTATION_CHECKLIST.md` ·
`TEXT_FILE_TEST_REPORT.md` · `TEXT_ARCHITECTURE.md` · `FILE_ARCHITECTURE.md` ·
`TEXT_CAPABILITY_MATRIX.md` · `FILE_CAPABILITY_MATRIX.md` · `AGENTS.md`.

## What is ready

- 247 published tools (103 new): 71 text, 40 files, plus the existing PDF,
  image, developer and foundation tools.
- Shared engines: modular `@utilora/text-engine`, extended `@utilora/file-core`
  (checksums, binary), `@utilora/archive-engine` (USTAR), unchanged
  `@utilora/data-engine`.
- 103 new tool pages with UI configuration, renderers and registry contracts.
- 516 passing Vitest tests and 13 passing Phase 5 Playwright journeys.
- Generated catalogs and capability matrices.

## Priority 1: close correctness and verification gaps

1. **7Z extraction.** Requires a maintained decoder (for example a WASM 7-Zip
   build), license review, archive-bomb limits and a real fixture test. Do not
   publish `seven_zip_extractor` by renaming extensions.
2. **Firefox/WebKit compatibility.** Extend `playwright.compat.config.ts` to
   include `e2e/phase5.spec.ts` and run it. Fix any `Intl.Segmenter`, clipboard
   or file-input differences.
3. **Mobile export.** Shared packages changed: run
   `pnpm --filter @utilora/mobile typecheck && pnpm --filter @utilora/mobile build`.
4. **Admin/API builds** and `pnpm verify:workers` after the registry grew.
5. **Manual accessibility audit:** screen reader walkthrough, 400% zoom,
   keyboard-only file selection and hex-editor fields.
6. **Fuzz tests** for Markdown, OOXML readers and TAR/zip parsers with malformed
   corpora; profile `analyzeText` at 250k chars.

## Priority 2: finish the product surface

7. **Connected workflows:** define the eight chains from
   `TEXT_FILE_WORKFLOWS.md` in the workflow engine, add a text/file runner page
   with typed bindings, and E2E each chain.
8. **Text workspace enhancements:** line numbers, in-text find, fullscreen,
   wrap toggle, debounced live preview for lightweight tools, undo/redo, and a
   two-pane diff editor.
9. **Interactive hex editor:** clickable byte grid with virtualized rows,
   selection, undo/redo and patching, replacing the JSON edits field.
10. **Marketing metadata:** one deterministic scenario per tool for the One
    Tool a Day series (no fabricated results), plus screenshots/clips when
    approved.

## Priority 3: platform and polish

11. Dedicated `utilora text …` / `utilora files …` CLI subcommands only if they
    add value over `utilora tools execute`.
12. Browser benchmarks for the new pages and a fair comparison of text
    operations at the 250k limit.
13. Independent validation of generated XLSX/DOCX with Excel/LibreOffice where
    available.
14. Advanced spreadsheet features (multiple sheets, styles, date formatting on
    export) and richer DOCX extraction (headers, footers, lists, text boxes).
15. Real remote execution verification of pure tools in Workers with staging
    approval; confirm no local-only tool is advertised remotely.

## Gotchas

- `packages/tool-registry/text-tools/index.ts` and `file-tools/index.ts`
  materialize schema defaults into examples; keep this or the web form will
  reject undefined select values.
- `exampleOutputs` in `packages/tool-registry/examples.ts` is generated between
  `phase5:generated` markers by `scripts/generate-example-outputs.mjs`. Rerun it
  (and Prettier) after changing any Phase 5 tool schema or example.
- The text subcategory list is larger than before (12 populated topics); update
  `tests/website-first.test.ts` counts when adding tools.
- `tool-ui.ts` merges `textToolUi` and `fileToolUi`. A registry tool without a
  UI config returns 404 on its page.
- Archive ratio limit is 1000:1; entry/total size caps are the hard bound.
- The broken global `pnpm` shim means commands must use
  `PATH="/tmp/utilora-tools/node_modules/.bin:$PATH"`.

## Verification commands

```bash
export PATH="/tmp/utilora-tools/node_modules/.bin:$PATH"
pnpm typecheck && pnpm lint && pnpm format:check && pnpm check:boundaries && pnpm test
pnpm --filter @utilora/web build
UTILORA_CHROME_PATH="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" pnpm exec playwright test e2e/phase5.spec.ts
node --experimental-strip-types scripts/generate-example-outputs.mjs
node --experimental-strip-types scripts/generate-text-file-docs.mjs
```
