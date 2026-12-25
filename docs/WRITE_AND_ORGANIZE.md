# Text, Files, Generators and Developer hubs

The four hubs under "Write & organize" open with something that works. A visitor brings content, or presses a button, and gets a result before choosing a tool.

| Hub           | What it opens with                                                                            | Code                                              |
| ------------- | --------------------------------------------------------------------------------------------- | ------------------------------------------------- |
| `/text`       | A desk that marks stray spaces, HTML, repeats and invisible characters, and fixes them        | `components/text/`                                |
| `/files`      | A folder that identifies any file by its bytes, then previews, unpacks, converts and packs it | `components/files/`                               |
| `/generators` | A machine with ten live generators, settings and downloads                                    | `components/generators/{makers,maker-studio}`     |
| `/developer`  | A field that recognizes a pasted snippet and runs the matching tools                          | `components/developer/{detect,decoder,right-now}` |
| Shared        | Page frame, structured data, searchable index, privacy, questions                             | `components/hub/`                                 |

Paths are relative to `apps/web`. The pages are `apps/web/app/{text,files,generators,developer}/page.tsx` and replace the general category page for these four routes.

## Rules

- The registry and the two capability catalogs decide what is listed. A new text or file tool appears in the last group until it is given a place.
- All processing comes from the shared engines or from registry tools run in the browser. The hubs add detection and layout, not a second implementation.
- The generator and developer engines load with the first result, not with the page.
- `/generators/<tool>#<capability>` and `/developer/<tool>#<capability>` open a tool with that capability chosen. The index uses these links.
- `/developer` recognizes snippets by fixed rules in a fixed order. An unusual snippet can be read as something else.
- "Fix all" on `/text` leaves out words typed twice, because they can be intended.

## Limits and privacy

- Text: 250,000 characters. Files: 16 MB each, 64 MB and 50 files together. Developer snippets: 200,000 characters.
- Nothing is uploaded, logged or stored. Text and files stay in memory until the tab is closed or reloaded. Download names are added to the local download history, as elsewhere on the site.
- Renaming gives renamed copies in a ZIP. Originals are never changed.
- HTML results are shown in a sandboxed frame without scripts.

## Engine corrections

Found while building the pages, and covered by `tests/write-organize.test.ts`:

- **Remove duplicate lines** treated empty lines as duplicates and removed all but the first, although it was set to keep them.
- **cURL converters** read the backslash of a command that runs over several lines as its address.
- **cURL to Python** passed `headers=headers` even when no headers were defined.
- **Environment file, redact** left passwords inside connection strings visible.
- **JSON to TypeScript** declared the root type twice for objects.

## Verification, 2026-12-24

- Unit tests: 1,567 passed. Later edits were limited to a button label, one detection rule and styles.
- Type checks passed for the website, admin, API, MCP server, mobile, `text-engine` and `tool-registry`. Website and admin production builds passed.
- Production build in Chrome, desktop and emulated phone: `e2e/write-organize.spec.ts` and the phase 5, 8 and 9 specs passed. They cover axe in light and dark, overflow, downloads, wrong input and the absence of requests that send data.
- Two checks in `e2e/phase1.spec.ts` fail and do not concern these pages: line 201 expects `/audio` to be `noindex`, although it is published, and line 348 finds a sentence twice on the developer portal.

Not verified: Firefox, Safari, physical phones, a manual screen-reader pass, the all-tool layout sweep, `pnpm verify:workers` and a deployment.
