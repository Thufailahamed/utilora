# Phase 6 Test Report

Recorded on 2026-12-22 in this repository. Only results that were actually run
are listed as passing.

## Passing

| Check                                 | Command                                                                             | Result                                                                                |
| ------------------------------------- | ----------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| Typecheck (all packages + apps)       | `pnpm typecheck`                                                                    | 25/25 turbo tasks passed                                                              |
| Lint                                  | `pnpm lint`                                                                         | Clean (0 errors)                                                                      |
| Formatting                            | `pnpm format:check`                                                                 | All files match Prettier                                                              |
| Unit/integration tests                | `pnpm test`                                                                         | **930 passed**, 26 files                                                              |
| Calculator catalog validation         | `validateCalculatorCatalog()`                                                       | **398 specs valid** in 28.9 ms                                                        |
| Registry validation                   | `validateRegistry()`                                                                | **645 tools valid**                                                                   |
| Web production build                  | `pnpm --filter @utilora/web build`                                                  | Success, **2,118 static pages**                                                       |
| Admin production build                | `pnpm --filter @utilora/admin build`                                                | Success                                                                               |
| Worker integration                    | `pnpm verify:workers`                                                               | Local D1 API + remote MCP Worker; a calculator executed through the Worker-backed API |
| Phase 6 E2E (Chrome desktop + mobile) | `pnpm exec playwright test e2e/phase6.spec.ts`                                      | **12 passed**                                                                         |
| Phase 6 E2E (Firefox + WebKit)        | `pnpm exec playwright test --config playwright.compat.config.ts e2e/phase6.spec.ts` | **12 passed** (4.3 min)                                                               |
| All-tool layout sweep, desktop        | `pnpm exec playwright test e2e/tool-layout.spec.ts --project=desktop`               | **645/645 pages** at 1366 and 940 px (6.8 min)                                        |
| All-tool layout sweep, mobile         | `pnpm exec playwright test e2e/tool-layout.spec.ts --project=mobile`                | **645/645 pages** at 390 and 320 px (8.9 min)                                         |
| Calculator benchmark                  | `node --experimental-strip-types scripts/calculator-benchmarks.ts`                  | 6.72 ms average full-catalog pass                                                     |

The first mobile sweep found the longest run-button labels clipping at 320 px
on 10 calculator pages. The action label now falls back to "Calculate" when it
would exceed 32 characters, and `.tool-run-row .button-primary` wraps instead
of forcing a nowrap overflow. The re-run passed all 645 pages.

## New Phase 6 tests

`tests/phase6-calculators.test.ts` (16 tests):

- Catalog validation: unique ids/slugs/formula ids, declared output contracts,
  full formula registry.
- Registry integration: every spec is published under `/calculators/<slug>`
  and resolves by id, slug and route.
- Runtime execution of every calculator example.
- Website presentation: one UI config per calculator, output keys and example
  in sync, unique titles, FAQs and how-to steps.
- Arithmetic known values and domain errors (expression safety, percentages,
  fractions, decimals, number theory, roots, logarithms, rounding, significant
  figures).
- Cross-group known values (quadratic, determinant, mean, combinations, kinetic
  energy, Ohm's law, concrete volume, gear ratio, GPA, derivative,
  Newton–Raphson, circle area, sine, molar mass, fuel consumption, numerical
  integration, Simpson, trapezoidal).
- Robustness mutation pass: every calculator receives boundary, zero, negative,
  alternate-select and malformed-text inputs; the result is either a readable
  `Error` or a declared, finite output. No `NaN`, `Infinity`, undeclared keys or
  oversized arrays were produced.

## Not run / unverified

| Item                                         | Reason                                                      |
| -------------------------------------------- | ----------------------------------------------------------- |
| Physical Android/iOS devices                 | No device access; website-first phases defer native work    |
| Manual screen-reader audit                   | Requires a VoiceOver/NVDA walkthrough                       |
| Production deployment and production R2/D1   | No deployment was authorized                                |
| Browser benchmarks for calculator pages      | Not added to `scripts/browser-benchmarks.mjs`               |
| Independent Excel/LibreOffice validation     | Not applicable to calculator outputs                        |
| Phase 5 text/file journeys in Firefox/WebKit | Compat config now includes Phase 6 but not the Phase 5 spec |

## Counts after Phase 6

- Calculator catalog entries: 400 (398 new specs + the pre-existing percentage
  calculator + one documented percentage-difference preset).
- Published calculator tools: 399.
- Registry tools: 645 (247 before).
- REST API tools: 559. Local MCP: 648. Remote MCP: 562.
- Web static pages: 2,118 (919 before).
