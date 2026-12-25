# Converter Test Report

Recorded on 2026-12-22 in this repository. Only checks that were actually run
are listed as passing.

## Passing

| Check                           | Command                                                                             | Result                                                                              |
| ------------------------------- | ----------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| Typecheck (all packages + apps) | `pnpm typecheck`                                                                    | Passed                                                                              |
| Lint                            | `pnpm lint`                                                                         | Clean                                                                               |
| Formatting                      | `pnpm format:check`                                                                 | All files match Prettier                                                            |
| Boundaries                      | `pnpm check:boundaries`                                                             | 26 packages, no cycles or app leakage                                               |
| Unit/integration tests          | `pnpm test`                                                                         | **965 passed**, 27 files                                                            |
| Phase 7 tests                   | `pnpm exec vitest run tests/phase7-converters.test.ts`                              | **19 passed**                                                                       |
| Registry validation             | `validateRegistry()`                                                                | **661 tools valid**                                                                 |
| Every converter tool example    | registry execution in Node                                                          | **17 / 17 converter tools completed**                                               |
| Every capability example        | `runConversion(exampleForCapability(cap))`                                          | **150 / 150 completed**                                                             |
| Web production build            | `pnpm --filter @utilora/web build`                                                  | Success, **2,189 static pages**                                                     |
| Admin production build          | `pnpm --filter @utilora/admin build`                                                | Success                                                                             |
| Worker integration              | `pnpm verify:workers`                                                               | Local D1 API + remote MCP Worker; converter execution through the Worker-backed API |
| Phase 7 E2E, Chrome desktop     | `pnpm exec playwright test e2e/phase7.spec.ts --project=desktop`                    | **4 passed**                                                                        |
| Phase 7 E2E, Chrome mobile      | `pnpm exec playwright test e2e/phase7.spec.ts --project=mobile`                     | **4 passed**                                                                        |
| Phase 7 E2E, Firefox + WebKit   | `pnpm exec playwright test --config playwright.compat.config.ts e2e/phase7.spec.ts` | **8 passed** (4 per engine)                                                         |
| Converter benchmark             | `node --experimental-strip-types scripts/converter-benchmarks.ts`                   | **23.17 ms** average full-catalog pass                                              |
| All-tool layout sweep, desktop  | `pnpm exec playwright test e2e/tool-layout.spec.ts --project=desktop`               | **661/661 pages** at 1366 and 940 px (7.1 min)                                      |
| All-tool layout sweep, mobile   | `pnpm exec playwright test e2e/tool-layout.spec.ts --project=mobile`                | **661/661 pages** at 390 and 320 px (8.6 min)                                       |

## Phase 7 tests

`tests/phase7-converters.test.ts` covers:

- Exact length, area, volume, mass, pressure, energy, power, speed and nautical
  values against independent known values.
- US vs imperial gallons, absolute temperature vs temperature difference and
  rejection below absolute zero.
- Squared, cubed and digital-storage units; decimal MB vs binary MiB.
- Round-trip conversion for the first four units of every quantity.
- Very large and very small values.
- Incompatible units and missing density context.
- Manual currency rates rejected without provider and timestamp.
- Daylight-saving transition formatting through IANA rules.
- Binary → decimal and ISO 8601 → Unix timestamp.
- Deterministic natural-language parsing, including compound feet/inches and
  ingredient density.
- Batch conversion, conversion tables, invalid-row reporting and bounded sizes.
- All 150 capability examples execute.

## Browser journeys

`e2e/phase7.spec.ts` verifies:

1. `/converters` shows universal search, popular pairs and the quick workspace;
   searching `100 cm to inches` returns 39.37….
2. `/converters/length` converts 1 km to miles, swaps units, and exposes the
   formula, steps and conversion table.
3. `/converters/cooking` and `/converters/digital` run the real cooking-density
   and number-base engines.
4. `/converters/design` has no horizontal overflow at 320 px.

## Not run / unverified

| Item                                             | Reason                                                                                   |
| ------------------------------------------------ | ---------------------------------------------------------------------------------------- |
| Physical iOS/Android devices                     | Website-first phase; no device access                                                    |
| Manual screen-reader audit                       | Requires a VoiceOver/NVDA walkthrough                                                    |
| Real staging deployment and production Cache API | No deployment authorized                                                                 |
| Automated live-currency browser test             | Provider availability would make CI non-deterministic; the endpoint was checked manually |
| Connected converter workflows                    | Deferred to Phase 8                                                                      |
| Embeddable iframe widgets                        | Deferred to Phase 8                                                                      |

## Counts after Phase 7

- Conversion capabilities: **150**.
- Unique conversion functions: **93**.
- Quantities / units: **66 / 445**.
- Converter tools: **17** (12 capability-family tools + 5 universal/advanced).
- Curated pair pages: **8**.
- Registry tools: **661**.
- REST API tools: **575**. Local MCP: **664**. Remote MCP: **578**.
- Web static pages: **2,189**.
