# Phase 3 PDF Test Report

**Date:** 2026-12-21  
**Environment:** macOS 25.5.0 arm64 (Apple M5, 10 cores, 16 GB RAM), Node v24.16.0, pnpm 10.30.0, TypeScript 5.9.3, Next.js 16.5.3, Playwright 1.66.1, Google Chrome 159.0.8154.108 (system executable), Playwright Firefox + WebKit 27.2, Python 3.15.2, Poppler 26.11.0 (`pdfinfo`, `pdftotext`, `pdftoppm` installed; used only for independent validation, not bundled).

## Verification matrix

| Check                                                                       | Command                                                                                                                            | Result                                                                                                                                                |
| --------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| TypeScript strict typecheck (all workspaces incl. web/admin/api/mcp/mobile) | `pnpm typecheck`                                                                                                                   | **PASS — 25/25 tasks**                                                                                                                                |
| ESLint                                                                      | `pnpm lint`                                                                                                                        | **PASS**                                                                                                                                              |
| Prettier                                                                    | `pnpm format:check`                                                                                                                | **PASS**                                                                                                                                              |
| Workspace boundaries/cycles                                                 | `pnpm check:boundaries`                                                                                                            | **PASS — 26 packages, no app imports in packages, no cycles**                                                                                         |
| Unit/integration Vitest                                                     | `pnpm test`                                                                                                                        | **PASS — 16 files, 187 tests**                                                                                                                        |
| Registry validation + examples                                              | `validateRegistry()`; `tests/core.test.ts`                                                                                         | **PASS — 69 tools, 9 live categories, 33 subcategory routes, 8 collections; all 69 examples execute in Node**                                         |
| Python SDK + accounting tests                                               | `PYTHONPATH=sdks/python python3 -m unittest discover -s sdks/python/tests`; `python3 -m unittest discover -s tests -p 'test_*.py'` | **PASS — 2 + 1 tests; Python manifest imports 47 PDF tools**                                                                                          |
| Web production build                                                        | `pnpm --filter @utilora/web build`                                                                                                 | **PASS — 365 static pages generated**                                                                                                                 |
| Admin production build                                                      | `pnpm --filter @utilora/admin build`                                                                                               | **PASS**                                                                                                                                              |
| API Worker dry-run bundle                                                   | `pnpm --filter @utilora/api build`                                                                                                 | **PASS — 7,265.98 KiB raw / 1,524.01 KiB gzip** (grew from Phase 2 due bundled PDF/Office dynamic imports; no deploy)                                 |
| Mobile compatibility                                                        | `pnpm --filter @utilora/mobile typecheck` + `pnpm --filter @utilora/mobile build`                                                  | **PASS — TypeScript clean; iOS + Android Expo export 1,381/1,375 modules, HBC bundle 3,933,622 bytes; web/Node-only PDF toolchains stubbed in Metro** |
| Page inventory                                                              | `node scripts/generate-page-inventory.mjs`                                                                                         | **PASS — 435 entries written (324 web, 74 native mobile, 37 admin)**                                                                                  |
| Browser E2E default (Chromium desktop + mobile emulation)                   | `UTILORA_CHROME_PATH=… pnpm test:e2e`                                                                                              | **PASS — 97 passed, 7 skipped (desktop-only visual flows skipped on mobile project), 0 failed in 1.0 min**; includes Phase 1/2 regressions + Phase 3  |
| Browser E2E compatibility (Firefox + WebKit)                                | `pnpm test:e2e:compat`                                                                                                             | **PASS — 20/20** (Phase 2 suite; Phase 3 visual flows not run in compat)                                                                              |
| Node PDF benchmarks                                                         | `node --experimental-strip-types scripts/pdf-benchmarks.ts`                                                                        | **PASS — 19 measurements → docs/benchmarks/pdf-benchmarks.json**                                                                                      |
| Browser bundle/interaction benchmarks                                       | `node scripts/browser-benchmarks.mjs`                                                                                              | **PASS → docs/benchmarks/browser-benchmarks.json**                                                                                                    |
| CLI PDF commands                                                            | `tests/phase3-cli.test.ts`                                                                                                         | **PASS — merge/split/rotate/compress/info/extract-text + overwrite protection**                                                                       |
| Independent Poppler validation                                              | ad-hoc script + encryption test                                                                                                    | **PASS — see below**                                                                                                                                  |

## Phase 3 automated coverage

### `tests/phase3-pdf-engine.test.ts` (17 tests)

1. Validation and legacy behavior (`validatePdfBytes`, `inspectPdf`, `parsePageRange`, invalid PDF, encrypted marker rejection).
2. Page operations: merge (simple + plan + rotation), split ranges/overlapping/individual/fixed/odd-even/selected, invalid range, extract, delete, reverse, duplicate (after/end), rotate accumulation (90+180+90=270), insert PDF/blank/with base plan, organize plan, crop boxes/invalid, resize scale/boundaries/auto/custom invalid.
3. Text PDF creation, wrap/alignment, sanitized HTML (script/style removed, headings/lists/tables/pre, extraction).
4. Images to PDF: PNG/JPEG/SVG/TIFF mixed (4 pages), 2-image grid, SVG script/external href blocked, bad binary rejected.
5. Text extraction markers/form-feed/scanned heuristic; render PNG/JPG/WebP dimensions; embedded image extraction (JPEG + PNG, min width filter).
6. PDF → Word/Excel/PowerPoint ZIP structures, counts, scanned PDF rejection.
7. Page numbers, text/background/tile/image watermarks, headers/footers tokens.
8. Editor overlays (text/rect/line/freehand/image), annotation objects (8 objects incl. highlight/underline/strikeout/rect/circle/line/ink/note + flattened textbox), flatten counts/skipped warning, flatten-only mode, metadata edit/clear/date rejection.
9. AcroForm inspection, required validation, invalid dropdown error, fill text/email/checkbox/dropdown/radio, flatten + extracted value.
10. Visual signatures typed + image + date, cryptographic=false warning, empty placements rejected.
11. AES-256 protect, marker/validation, encrypted inspector, unlock empty/wrong/correct, extracted text, AES-128, equal password rejection, **Poppler `pdfinfo -upw` independent check**.
12. Compression: image-heavy PDF reduces >5%, valid output, text-only returns original unchanged with warning; target-size reachable ≤10 attempts; unreachable target bounded ≤10; already-small zero attempts.
13. Redaction: text extraction empty, likelyScanned, raw bytes contain neither secret nor public line, metadata/form/attachment/annotation cleared, rendered pixel black, empty/out-of-page region rejected.
14. Repair: truncated PDF recovers 2 pages and text, broken startxref recovers, leading junk stripped, non-PDF rejected.
15. Inspector: version, page dimensions/orientation, metadata, annotations types/count, fonts, distinct sizes, attachment name/MIME, JavaScript false.
16. Comparison: page count/metadata/text/visual differences, added page, diff images, report text; identical docs have no changes.
17. OCR: image-only PDF detected as scanned, searchable PDF created, text HELLO/OCR/WORLD, PDF.js extracts invisible text from output, confidence >30, unsupported language rejected (60s timeout; runs ~0.4–0.8 s with cached model).

### `tests/phase3-workflows.test.ts` (6 tests)

Five workflows registered/validated; optimization (merge→compress), preparation (organize→numbers→watermark), image document (images→resize→compress), scanned document (OCR→text), secure preparation (redact→metadata→protect) all complete with verified outputs and intermediate temp-file cleanup (0.8 s total).

### `tests/phase3-cli.test.ts` (1 test)

End-to-end CLI with real files in temp dir: info JSON, merge, overwrite refusal then `--force`, rotate page 1, compress summary, split ZIP entries `part-1.pdf`/`part-2.pdf`, extract-text TXT + JSON, invalid merge args.

### `tests/phase3-tooling.test.ts` (4 tests)

Generated TS/Python PDF SDK manifests match registry 47 tools; transfer targets include single-file follow-ups and exclude merge/compare; structured `fileId` transfer preparation; remote platform exclusion list (13 tools) and environment consistency.

### Registry/API/MCP tests updated and passing

- `tests/core.test.ts`: 69 tools; executes every example including 47 PDF examples.
- `apps/api/api.test.ts`: discovery length 56, auth/quotas/uploads/jobs fake-R2 tests.
- `apps/mcp-server/mcp.test.ts`: local stdio 72 tools; `remote.test.ts`: 59 tools delegated.
- `tests/website-first.test.ts`: 33 subcategory routes, PDF convert route populated, publication audit 69/69 ready, SEO audit 119 entries.

## Browser E2E evidence (`e2e/phase3.spec.ts`)

Desktop project (9 tests passed in ~19 s standalone; included in full 97-pass run):

1. `/pdf`: 47 count, 7 groups, 55 cards, search (compress-to, OCR, no-match), CollectionPage/FAQPage JSON-LD, no overflow, axe 0 violations, screenshot.
2. `/pdf/merge`: 2 file cards, 4 organizer cards with rendered canvas, merge result preview iframe, transfer menu, download `merged.pdf`.
3. `/pdf/organize`: rotate, duplicate, undo/redo, select all/deselect/odd/even/range, zoom, export preview, axe 0 violations.
4. `/pdf/split`: selected-pages mode auto-switch, ZIP groups `part-1.pdf`/`part-2.pdf`.
5. `/pdf/compress` and `/pdf/compress-to-size`: honest original-return and target-met output.
6. `/pdf/jpg-to-pdf` and `/pdf/to-jpg`: PDF/image previews, JPG download.
7. `/pdf/edit` and `/pdf/sign`: draw rectangle → selected properties → export; typed signature + date → export with non-crypto warning.
8. `/pdf/ocr`, `/pdf/redact`, `/pdf/compare`, `/pdf/fill-forms`: real local OCR (96% confidence, "Page one"), redaction confirmation + result, side-by-side iframe previews + report, form fill.
9. Responsive/axe/overflow sweep on `/pdf`, `/pdf/merge`, `/pdf/organize`, `/pdf/compress`, `/pdf/sign`, `/pdf/compare` for desktop and mobile + mobile screenshot.

Mobile project runs homepage, responsive/axe sweep, and all Phase 1/2 regression tests; 7 desktop-only Phase 3 visual flow tests are skipped by design on mobile to bound runtime.

## Independent output validation (Poppler 26.11.0)

Using engine outputs written to temp files (not bundled; development-only validation):

- **Merged page plan:** `pdfinfo` → 4 pages; `pdftotext` order `BRAVO-TWO ALPHA-ONE BRAVO-ONE ALPHA-TWO` matches plan.
- **Redaction:** `pdftotext` returned empty string; `pdfinfo` 2 pages; raw output bytes do not contain `SECRET-TOKEN-4242`.
- **AES-256 protect:** `pdfinfo -upw wrong` rejected with incorrect password; `pdfinfo -upw user-secret` → `Encrypted: yes`, 1 page; `pdftotext -upw user-secret` extracts original content.
- **OCR searchable PDF:** `pdftotext` extracts `UTILORA SEARCHABL` (1 page) from the image-only OCR output, independently confirming the invisible text layer (PDF.js extraction matches). Word appears slightly truncated by width-fit font sizing; documented limitation.

## Benchmarks (details in `docs/PDF_BENCHMARKS.md`)

- Node: 100-page inspect 7.84 ms; merge 2×50 pages 16.02 ms; text extraction 100 pages 10.48 ms; render 1 page PNG 150 DPI 37.4 ms; render 10 pages JPG 96 DPI 28.58 ms; compress 2.39 MB image-heavy → 0.70 MB (70.7% saved) 197 ms; target-size 169 ms; redaction 2 pages 164 ms; compare 10 pages 510 ms; AES protect+unlock 8.57 ms; repair 1.1 ms; OCR 1 page 750 ms.
- Browser: tool-page initial JS 1,603,328 raw / 452,118 gzip-9 (grew from Phase 2; documented technical debt); PDF extractor click→result 112 ms observed.

## Screenshots

`docs/screenshots/phase3/` — 25 PNGs covering PDF homepage (desktop/mobile), merge, organizer (desktop/mobile), split, compress, image-to-PDF, PDF-to-image, editor, signature, OCR, redaction, compare, form filling and result states.

## Failed/blocked/unverified

- No test failures in the final default/compat runs.
- **Unverified:** Edge, physical Android/iPhone Safari, Safari app manual run, screen-reader/manual zoom audits, Phase 3 visual flows in Firefox/WebKit, remote API execution of every API-listed PDF tool inside real Cloudflare Workers, production R2/D1, real external MCP clients/OAuth MCP, exhaustive parser fuzzing, memory profiling, 16 MB/500-page extreme inputs.
- **Not tested as complete:** HEIC to PDF, Word/Excel/PowerPoint to PDF, cryptographic signatures, OCR languages other than English, OSD rotation correction. These are not published and not counted as complete.
- **Notes:** The host had no fatal contention in final runs. E2E mobile skips 7 desktop-only visual flows intentionally. Admin build required adding the Node-scheme webpack stub (same as web) because the admin registry client imports PptxGenJS transitively; fixed and verified.

## Web tool layout review

The layout regression covers PDF page thumbnails, action buttons and the shared workbench. No PDF engine or output format changed. See the [verification record](PHASE_1_TEST_REPORT.md#web-tool-layout-review) for checks and remaining coverage.

## PDF page redesign: files first (2026-12-23)

`/pdf` now takes files before the tool is chosen. Files stay in tab memory (`apps/web/lib/pdf-tray.ts`, cleared after 30 idle minutes, on reload, or from Settings) and reach the chosen tool through the existing local transfer store. A transfer without a source tool means the visitor picked both file and job, so the workbench loads it without a second confirmation; results passed between tools still ask.

- Unit suite: 1475 tests passed (32 files).
- `e2e/phase3.spec.ts` in Chrome, desktop and mobile: 13 passed, 7 desktop-only flows skipped on mobile. This covers the drop, rejection, handoff, return and merge journey, plus axe on the empty and loaded page.
- Checked by hand-written script at 320, 390, 768, 1024 and 1440 px: no horizontal overflow, no console errors. Scanned, form, password-protected, damaged and JPG files each got the matching suggestion.
- Not run for this change: Firefox, WebKit, physical devices, a manual screen-reader pass.

## PDF tool pages redesign (2026-12-24)

All 47 PDF tool pages now share one workbench: `apps/web/components/pdf/pdf-tool-page.tsx`, `components/pdf/tool/*` and `components/pdf/pdf-tool.css`, with controls defined in `lib/pdf-fields.ts`. The shared `components/tool/workbench.tsx` no longer renders PDF tools. Sections above that mention `.tool-panel`, `.pdf-org-card` or `.pdf-stage-overlay` describe the earlier UI.

Behaviour changes:

- Pages start empty instead of with an example file; a sample is one click away.
- The multi-file batch panel was rebuilt in the new design (`components/pdf/tool/many.tsx`, on `@utilora/batch-engine`). It is on the 16 tools whose options suit any PDF. PDF Inspector no longer has it, because a report is not a file to download. Checked in Chrome against a production build: each of the 16 tools with two PDFs, plus damaged, locked and dropped files (`e2e/phase3.spec.ts`).
- The `tool_desktop_sidebar` ad slot is not on PDF tool pages. `tool_below_result` and `tool_related_content` are.
- Temporary copies of results are deleted after every run. Repeated large results used to end in "Temporary storage quota exceeded."

Engine fixes:

- `extractPdfImages` reads images that PDF.js hands to browsers as bitmaps (ordinary scanned JPEG pages were skipped) and images shared by several pages.
- Marks, text and overlays use the visible page box, so they land where drawn on turned and cropped pages (`packages/pdf-engine/visual.ts`).
- `imagesToPdf` with `fit: "cover"` stays inside the margin.

Evidence:

- Unit suite: 1485 tests passed (33 files), including `tests/pdf-visual-placement.test.ts` (8 rotation and crop cases, cover fit, shared images). Typecheck (web, mobile, API, engine), lint on the changed areas, package boundaries and a production web build passed.
- Every tool was run in Chrome with real files. Outputs were checked with `pdfinfo`; edit, annotate, sign, redact and form output was rendered with `pdftoppm` and compared with the screen by eye. `pdftotext` found no text in redacted output.
- Option sweep over 23 tools: 159 radio, select and checkbox choices applied. 153 ran without failure; 6 were not run in that pass because the file was still opening or the choice needs more input first. Image extraction was then run 24 times in a row in both formats.
- axe and overflow on all 47 tools: empty and loaded, dark at 390 px, light at 1440 px, widths 320 to 1024. The issues found (tip contrast in dark mode, one heading level in Compare) were fixed and rechecked on 8 tools.
- `e2e/phase3.spec.ts` against the production build in Chrome desktop and mobile passes; the desktop-only flows are skipped on mobile. `e2e/tool-layout.spec.ts` passes for the PDF category.
- Phase 1 and 2 browser regressions: 52 passed, 4 failed. The failures are two tests in both projects: the `/audio` noindex expectation and the "Inspect media" flow. Neither touches PDF.
- Not run: Firefox and WebKit (not installed here), physical devices, a manual screen-reader pass, the all-tool layout sweep outside PDF, mobile export, the admin build.
