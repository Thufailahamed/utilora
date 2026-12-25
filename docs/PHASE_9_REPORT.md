# Phase 9 Report — Universal Generator Toolkit

## Outcome

Phase 9 delivers **100 generation capabilities** backed by **10 functional generator tools**: eight new generator group tools plus the preserved `qr_generator` and `uuid_generator`. The registry grows from 670 to **678 published tools**. The shared implementation is `@utilora/text-engine/generator`; the workspace is `GeneratorWorkspace`, and `/generators` now has a searchable 100-capability toolbox.

## Capability coverage

| Group                                        | Tool                  | Capabilities |
| -------------------------------------------- | --------------------- | -----------: |
| A · QR codes and barcodes                    | `generator_codes`     |           15 |
| B · Passwords, identifiers and randomisation | `generator_random`    |           10 |
| C · Design and visual assets                 | `generator_design`    |           15 |
| D · Text and naming                          | `generator_text`      |           10 |
| E · Developer and mock data                  | `generator_data`      |           15 |
| F · Business and documents                   | `generator_documents` |           15 |
| G · Education and productivity               | `generator_education` |           10 |
| H · Everyday and creative                    | `generator_everyday`  |           10 |
| **Total**                                    | **8 group tools**     |      **100** |

The two preserved tools serve `qr_text` (simple QR) and `uuid`. Aliases and reversed directions are not counted as separate tools.

## Platform results

- **REST API:** 591 tools.
- **Local MCP:** 681 entries.
- **Remote MCP:** 594 entries.
- **Web:** 2,259 static pages (2257 before the two generator workflow runner routes), including the `/generators` toolbox, 8 generator tool pages and 8 populated generator subcategory routes.
- **SDK/CLI:** available through the existing registry-derived clients.

All eight generator groups are pure JavaScript and are exposed on the remote API Worker. The Phase 8 network group remains local-only.

## Exports

SVG, PNG, PDF, CSS, JSON, CSV, XML, SQL, HTML, TXT, ICS, VCF and ZIP, depending on the capability. Each generator only advertises formats it actually produces. PNG rasterisation of visual assets happens in the browser; QR and barcode PNGs are produced by the engine. PDF is produced by the shared PDF engine from printable HTML.

## Templates

Thirteen original templates ship in `GENERATOR_TEMPLATES`: three invoice, three quotation, three receipt variants, two certificates, a business card, three visual templates, one mock API fixture, one worksheet, one Sudoku and one decision wheel. Template metadata includes stable ids, defaults, editable fields, preview kind, formats and licensing.

## Browser compatibility

Phase 9 Playwright journeys pass in Chrome desktop, Chrome mobile emulation, Firefox and WebKit: landing search/filter, live SVG preview, QR artifacts, invoice preview + PDF download, explicit secret generation, wheel and Sudoku, generator workflow runner and 320 px overflow.

## MCP and API compatibility

The eight group tools use the shared runtime contracts and are listed in `GENERATOR_MCP_INTEGRATION.md`. Artifacts and generated secrets are returned only to the caller and are never logged or persisted automatically.

## Security verification

- Secure generators use Web Crypto with unbiased rejection sampling; seeds are refused for secrets.
- XML text is escaped; JSON keys are sanitised; SQL values are quoted; CSV formulas are neutralised.
- HTML previews run in `sandbox="allow-modals"` iframes with scripts disabled.
- Colours and logo data URIs are validated; QR content and batch sizes are capped.
- Synthetic data uses reserved domains and fictional phone ranges.
- Documents are marked as drafts and are not legal or tax advice.

## Performance

- Node benchmark: **115.69 ms** average for a full 100-capability catalog pass (10 runs each after warm-up; QR rasterisation dominates).
- QR decoding: 5/5 generated PNGs decoded by OpenCV's independent `QRCodeDetector`.
- All registry examples execute in Node.

## Marketing demonstration readiness

`docs/generator-marketing.json` contains 100 entries with a real-world problem, sample input, expected output, video hook, tutorial title, caption, canonical URL and formats. Five deterministic Playwright recording scenarios cover QR customisation, colour palettes, mesh gradients, invoice creation and the decision wheel. No ads or social assets were activated.

## Tests and builds

`pnpm test` passes **1,113 tests** in 28 files. Typecheck, lint, formatting and boundary checks pass. The web production build succeeds with **2,259 static pages**; the admin build succeeds. Phase 9 browser journeys and accessibility checks pass in Chrome desktop/mobile, Firefox and WebKit, the five demo recording scenarios pass, the 678-tool desktop and mobile layout sweeps pass, and `pnpm verify:workers` passes. Exact evidence is in `GENERATOR_TEST_REPORT.md`.

## Remaining and deferred

- Binary artifact hand-off between workflow steps is deferred; see `PHASE_10_HANDOFF.md`.
- Crosswords use a bounded greedy interlock and Sudoku difficulty is given-count based, not human-technique rated.
- Full XSD/TOML validation from Phase 8 remains bounded.
- Live network smoke tests, real staging deployment, physical devices and a manual screen-reader audit remain unverified.
- All-tool sweeps run in Chrome; Firefox and WebKit cover the focused Phase 9 journeys and axe checks, not every tool page.

## Shared website header · 2026-12-22

The header uses neutral surfaces, a lime active-page underline and compact menus with a separate footer for collection links. Desktop menus now center within the header and scroll on short screens. See the Chrome results and remaining verification issues in the [test report](PHASE_1_TEST_REPORT.md#shared-website-header--2026-12-22).

## Website icon motion · 2026-12-22

The homepage now links to six published categories with colored icons, a desktop pause control and a compact layout on narrow screens. Shared tool and category icons respond to hover and keyboard focus. See [the website test report](PHASE_1_TEST_REPORT.md#website-icon-motion--2026-12-22) for checks and outstanding issues. No deployment or native app changes.

## Update, 2026-12-24: new hub

`/generators` now opens with a working tool above the searchable index. Structure, engine corrections, checks and unverified items: [WRITE_AND_ORGANIZE.md](WRITE_AND_ORGANIZE.md).
