# Tool Page Templates

Published web tools use the registry and one responsive workbench. The layout adapts to the fields, result renderer and visual editor configured for each tool.

## 1. Shared tool page anatomy

1. **Breadcrumbs:** Home / Tools / Category / Tool.
2. **Tool header:** category icon, tool name and short description. The privacy panel contains availability and version details.
3. **Header actions:** favorite (real state), save to collection (dialog), share (Web Share/fallback copy).
4. **Main workbench (2 columns desktop, stacked mobile):**
   - Input panel: title/help, reset, fields segmented/grid, examples chips, validation error summary, primary run button, cancel button during execution, stage/progress indicator. File processing starts with file selection. Visual PDF tools place the editor beside the controls on wide screens and the result below.
   - Result panel: heading, local badge, specialized renderer, copy/download/save actions, feedback message, duration/version metadata, empty state explaining example readiness.
5. **Supporting sections:** local-file privacy callout, How to use (3 steps), Input & output table with schema field names/types, expandable example JSON, Limitations, Privacy & processing, FAQ, topic links and related tools.
6. **Developer access:** collapsed `<details>` at the bottom with agent-compatible badges, API `curl`, MCP tool call JSON, TypeScript SDK snippet, CLI commands and links to contract/playground. Human interface remains the focus.
7. **Ads boundary:** `AdSlot` below results (hidden unless ads are explicitly configured).

## 2. Template families

| #   | Template                             | Implemented in Phase 1                                        | Layout structure                                                                                                |
| --- | ------------------------------------ | ------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| 1   | Calculator                           | Percentage calculator                                         | Segmented mode options, two-column numeric inputs, hero result with formula note                                |
| 2   | Unit converter                       | Unit converter                                                | Value field, From/To ordered selects with optgroups, swap button, hero result with unit names                   |
| 3   | Text transformation/workspace        | Word counter, Text difference                                 | Plain text editor or side-by-side before/after panels; metrics cards or line-by-line diff list                  |
| 4   | Code/developer tool                  | JSON formatter, Base64, URL encoder                           | Mode option cards, monospace editor, syntax/format validation, code result or byte preview                      |
| 5   | File processing / document inspector | CSV structure inspector                                       | Monospace CSV editor + header mode options; row/column/header/missing-value summary table                       |
| 6   | Image/file inspector                 | Image information inspector                                   | File dropzone with preview summary/size limit; metric cards (dimensions, MIME, bytes, aspect ratio)             |
| 7   | File/hash inspector                  | SHA-256 checksum                                              | Text field + explicit file dropzone; selecting file clears text; monospaced 64-char digest result               |
| 8   | Generator (visual)                   | QR code generator                                             | Text + size fields; SVG preview in white frame, size/format/error-correction metrics; SVG copy/download         |
| 9   | Generator (batch identifiers)        | UUID generator                                                | Count field (1–1000); scrollable UUID rows with per-row copy, batch copy/download                               |
| 10  | Data analysis                        | CSV inspector outputs; word/diff summary                      | Metric cards + tables/chips, no raw JSON dump unless chosen by copy/download                                    |
| 11  | Interactive visualization            | Foundation via QR preview, diff highlighting and metric cards | Dedicated result renderer slot; future charts use `NativeResult`/`renderToolResult` switch rather than new page |
| 12  | Creative editor                      | Layout foundation only (not implemented)                      | Category/service boundaries describe future application-style workspace; no fake editor or canvas controls      |
| 13  | Game                                 | Category discovery layout foundation only                     | Public `/games` page is an honest empty-state discovery layout                                                  |
| 14  | Educational simulation               | `/learn` learning layout foundation                           | Subject/task preview slots + real study tools; no fake simulations                                              |
| 15  | Document builder                     | Not implemented                                               | Public `/pdf` and `/templates` layouts describe future builders without active controls                         |

The first nine families are actively rendered by `renderToolResult` (web) and `NativeResult` (mobile). Templates 11–15 are layout foundations documented here for Phase 2+, and are **not** presented as implemented tools.

## 3. Registry/UI contract

- **Business logic:** every tool lives in `packages/tool-registry/index.ts` with Zod input/output, example, fields, limits, environments and metadata. Do not duplicate formulas in UI.
- **UI metadata:** web-specific copy lives in `apps/web/lib/tool-ui.ts` (`layout`, panel titles, run label, friendly option labels, field hints/placeholders, examples, howTo, limitations, privacy, FAQs). This keeps user-facing copy out of the contract while preserving the single execution contract.
- **Runtime state:** `validating → preparing → processing → completed | failed | cancelled | timed-out`; web displays phase labels, progress bar and cancel; mobile displays ActivityIndicator/stage and cancel.
- **Errors:** runtime remains safe/generic; UI provides field-level precondition messages and maps known runtime failure modes to actionable copy.
- **Result rendering:** inputs remain visible while results show; editing clears stale results to avoid mismatched output; reset restores the example.
- **Export:** text extensions/content/mime are explicitly mapped per tool; download logs local metadata only.
- **Local file handling:** files ≤1 MB read in browser; explicit “Save locally” persists to IDB files store on web; native picker bytes are held in memory for the run and not uploaded.

## 4. Reference tool coverage (all 12)

| Tool                        | Web template/renderer                        | Native support                          | Shared validation tests                           |
| --------------------------- | -------------------------------------------- | --------------------------------------- | ------------------------------------------------- |
| Percentage calculator       | Calculator + hero result                     | Chips, numeric inputs, hero result      | Core tests incl. change/difference/zero base      |
| Unit converter              | Converter + hero result + swap               | Wrapping unit chips + swap              | Core tests incl. incompatible units/absolute zero |
| Word & character counter    | Text workspace + metric cards                | Multiline input + metrics               | Unicode code-point test                           |
| JSON formatter/validator    | Code editor + code result + valid badge      | Mono input + result                     | Invalid JSON test                                 |
| QR code generator           | Generator + SVG preview + metrics            | Matrix preview + metrics                | Square matrix/SVG test                            |
| Image information inspector | File dropzone + metric cards                 | Native picker + metrics                 | Unsupported image rejection                       |
| SHA-256 checksum            | Text/file dual source + digest               | Native picker + mono digest             | Known digest test                                 |
| UUID generator              | Count + copyable rows                        | Mono list output                        | Batch v4/uniqueness test                          |
| Base64 encoder/decoder      | Mode cards + code/bytes preview              | Mode chips + hex preview                | Unicode round trip/invalid Base64                 |
| URL encoder/decoder         | Mode cards + code output                     | Mode chips + result                     | Unicode/percent decoding                          |
| CSV structure inspector     | Mono textarea + metric cards + missing table | Input + metrics + missing rows          | Quoted fields/missing counts                      |
| Text difference analyzer    | Side-by-side inputs + line diff              | Side-by-side inputs + colored line diff | Added/removed line grouping                       |

## 5. Adding a new tool checklist

- [ ] Add definition in canonical registry with contract, example, fields, topics, limits and metadata.
- [ ] Ensure category/subcategory exists and tool passes `validateRegistry()`.
- [ ] Add UI config in `lib/tool-ui.ts` (option labels, examples, how-to, limitations, privacy, FAQs).
- [ ] Add specialized result renderer case (web `result-renderers.tsx`, mobile `tool-result.tsx`) if output is not plain JSON/text.
- [ ] Add mobile validation maps if select options need friendly labels.
- [ ] Add/extend unit tests for execution and boundaries.
- [ ] Add route sweep tool path and, for reference tools, E2E/mobile checks.
- [ ] Confirm tool is still local-first by default and does not log payloads.
- [ ] Only then allow it in category counts, search, collections and mega-menu picks.
