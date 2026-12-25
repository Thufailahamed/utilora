# Generator Test Report

Recorded for Phase 9. Only executed checks are listed as passing.

| Check                                                    | Result                                            |
| -------------------------------------------------------- | ------------------------------------------------- |
| `pnpm test`                                              | **1,113 passed**, 28 files                        |
| Phase 9 engine suite (`tests/phase9-generators.test.ts`) | **131 passed**                                    |
| Generator capability examples                            | **100 / 100 executed in Node**                    |
| Registry examples                                        | **8 / 8 generator group tools completed in Node** |
| `validateRegistry()`                                     | **678 tools valid**                               |
| QR decoding (OpenCV `QRCodeDetector`)                    | **5 / 5 decoded**                                 |
| Phase 9 Playwright, Chrome desktop                       | **9 passed** (includes axe)                       |
| Phase 9 Playwright, Chrome mobile emulation              | **9 passed** (includes axe)                       |
| Phase 9 Playwright, Firefox + WebKit                     | **18 passed** (9 per engine, includes axe)        |
| Web production build                                     | Success, **2,259 static pages**                   |
| Generator benchmark                                      | **115.69 ms** average full-catalog pass           |
| `pnpm typecheck`                                         | Passed (25 tasks)                                 |
| `pnpm lint` / `pnpm format:check`                        | Clean                                             |
| `pnpm check:boundaries`                                  | 26 packages, no leakage or cycles                 |
| All-tool desktop sweep                                   | **678 / 678 pages** at 1366 and 940 px            |
| All-tool mobile sweep                                    | **678 / 678 pages** at 390 and 320 px             |
| Demo recording scenarios                                 | **5 passed** in Chrome desktop                    |
| Admin production build                                   | Success                                           |
| `pnpm verify:workers`                                    | Passed; local D1 API and remote MCP Worker        |

## What the Phase 9 suite covers

- Catalog integrity: 100 unique capabilities, 8 groups, 8 registered tools, every example executable.
- QR/barcode: PNG signature, SVG structure, EAN-13 and UPC-A check digits (valid and invalid), Code 128/39 checks and character rejection, oversized QR rejection, and a vector PDF export.
- Randomness: password length/charset/exclusions/uniqueness, impossible settings, prefixed tokens, UUID/ULID shapes, seeded reproducibility and non-secure labelling, seed rejection for secrets.
- Synthetic data: nested schema parsing, malformed schema/type rejection, reserved email domains, fictional phone ranges, CSV formula neutralisation, XML and SQL escaping, API envelopes and SQL DDL.
- Documents: exact subtotal/discount/tax/shipping/total arithmetic, HTML escaping, invalid currency/line items/discount rejection, and a real PDF export through the shared PDF engine (with page numbering).
- Puzzles/worksheets: every word placed in the word search, crossword entries match the grid, Sudoku has exactly one solution matching the answer, multiplication/arithmetic/spelling answer keys are accurate.
- Everyday: balanced teams, dice modifier arithmetic, coin counts and a simulated bracket champion.
- Batch: three bulk QR SVGs plus a valid ZIP signature.
- Workflows: text → Base64 → SHA-256, mock dataset → JSON → CSV and a failing step.

Browser coverage adds an axe scan on `/generators`, `/generators/design` and `/generators/documents` in Chrome desktop, Chrome mobile emulation, Firefox and WebKit, plus five deterministic recording scenarios (QR customisation, palette, mesh gradient, invoice, decision wheel).

## Independent checks

- `scripts/verify-qr-codes.mjs` writes real QR PNGs and decodes them with the system OpenCV (verification only, not bundled).
- `scripts/generator-benchmarks.ts` measures 10 runs per capability after warm-up.

## Not run or unverified

- Physical iOS/Android devices and a manual screen-reader audit.
- Real staging deployment and paid infrastructure.
- Live DNS/HTTP/WebSocket smoke tests (the network group is local-only by design).
- Hardware barcode-scanner verification.
- The all-tool sweeps run in Chrome; Firefox and WebKit cover the focused Phase 9 journeys and axe checks, not every tool page.
