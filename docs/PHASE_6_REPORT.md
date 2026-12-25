# Phase 6 Report

**Phase 6 — Universal Calculator Platform (400-entry catalog)**
Date: 2026-12-22 · Status: complete for the published catalog, with the
documented deferrals below.

## 1. Initial repository audit

The repository ended Phase 5 with 247 published tools, one calculator
(`percentage_calculator`), a `@utilora/calculator-engine` containing only
`Decimal`, a bounded expression parser, statistics, unit conversion and a
`CalculationResult` helper, a spec-driven text/file tool pattern, and a generic
registry-driven web workbench. Phase 6 extended that foundation instead of
replacing it.

## 2. Shared architecture

- `calculator-engine` gained `core/spec.ts` (the `CalculatorSpec` contract,
  typed accessors, shape validation and example execution checks),
  `core/math.ts` (special functions and numerical primitives),
  `core/precision.ts`, `constants.ts`, `units.ts`, 16 group modules and
  `catalog.ts` (the single combined catalog and derived formula registry).
- `tool-registry` gained `calculator-tools/`, which translates each spec into a
  typed Zod contract and a canonical `ToolDefinition`. No formula lives in the
  registry.
- The web app gained `lib/calculator-tool-ui.ts`, which derives page copy,
  examples, FAQs, result labels and assumptions from the same spec, plus a
  generic calculator result renderer. No calculation lives in React.
- Detailed design: `CALCULATOR_ARCHITECTURE.md`.

## 3. Library evaluation

No new dependency was installed. The platform reuses the existing
dependency-free TypeScript engine plus Zod in the registry. Math.js,
decimal.js, big.js, fraction.js, Nerdamer, jStat, ECharts, Plotly, D3, JSXGraph,
KaTeX and MathLive were considered but not needed for this catalog:

- decimal arithmetic already exists in the engine (`Decimal`, BigInt-based),
- fractions use exact integer arithmetic,
- statistics and special functions were implemented and tested in
  `core/math.ts`,
- charts are optional and the current result contract is textual/numeric,
- adding several megabytes of symbolic/visualization libraries would have
  contradicted the browser-first, low-cost requirement.

The existing safe expression parser is used instead of an eval-based evaluator.

## 4. Licensing review

No license changed: all new code is original TypeScript in the workspace, using
only existing permissively licensed dependencies. No GPL/AGPL dependency was
introduced.

## 5. Totals

| Metric                          | Count                                                      |
| ------------------------------- | ---------------------------------------------------------- |
| Catalog entries                 | **400 / 400**                                              |
| New calculator specs            | **398**                                                    |
| Pre-existing calculator reused  | 1 (`percentage_calculator`)                                |
| Documented preset/alias         | 1 (percentage difference = the existing `difference` mode) |
| Published calculator tools      | **399**                                                    |
| Calculator tools before Phase 6 | 1                                                          |
| Registry total                  | **645** (247 before)                                       |
| Web static pages                | **2,118** (919 before)                                     |
| REST API tools                  | 559                                                        |
| Local MCP tools                 | 648                                                        |
| Remote MCP tools                | 562                                                        |

## 6. Tool-by-tool status

All 398 new specs are listed with their route, inputs and outputs in
`CALCULATOR_CATALOG.md`; formulas are in `FORMULA_REGISTRY.md`; per-tool
contracts are in `CALCULATOR_CAPABILITY_MATRIX.md`. The percentage difference
entry is intentionally not a separate page.

## 7. Catalog groups

| Group                         | Catalog items | New specs | Notes                                                                                 |
| ----------------------------- | ------------- | --------- | ------------------------------------------------------------------------------------- |
| A Basic mathematics           | 30            | 28        | Percentage and percentage-difference entries reuse the existing percentage calculator |
| B Algebra                     | 30            | 30        | Bounded polynomial and equation solvers                                               |
| C Geometry                    | 40            | 40        | Plane and solid figures                                                               |
| D Trigonometry                | 20            | 20        | Functions, laws and coordinate geometry                                               |
| E Calculus                    | 25            | 25        | Numeric methods plus a bounded symbolic layer                                         |
| F Linear algebra              | 20            | 20        | Matrices ≤ 8×8, vectors                                                               |
| G Statistics and probability  | 35            | 35        | Descriptive statistics, distributions and tests                                       |
| H Physics and mechanics       | 40            | 40        | SI mechanics and fluids                                                               |
| I Electricity and electronics | 30            | 30        | Circuits, components, power                                                           |
| J Chemistry                   | 25            | 25        | Periodic table, solutions, gas laws, balancing                                        |
| K Construction and civil      | 35            | 35        | Materials and preliminary structural estimates                                        |
| L Mechanical and thermal      | 25            | 25        | Drives, hydraulics, heat transfer                                                     |
| M Automotive                  | 15            | 15        | Fuel, tires, engines, EVs                                                             |
| N Date, time and calendar     | 15            | 15        | UTC calendar arithmetic                                                               |
| O Academic and practical      | 15            | 15        | GPA, attendance, scales, screens                                                      |

Topic distribution of the 398 new specs: mathematics 174, science 65,
engineering 55, statistics 36, construction 35, everyday 33.

## 8. Precision architecture

IEEE-754 doubles by default, exact `Decimal` for decimals and display,
exact integer fractions, explicit rounding modes and significant figures.
Approximations are named in the formula registry with their error bounds.
See `CALCULATOR_PRECISION.md`.

## 9. Units and constants

SI-first inputs with units in every label, unit families in `units.ts`, CODATA
constants and material properties in `constants.ts`, UTC ISO dates for date
calculators. See `CALCULATOR_UNITS.md`.

## 10. Formula registry

`FORMULA_REGISTRY` is derived from the catalog at module load and requires
unique formula ids. Every entry records the expression, variables, assumptions
and a factual source. It is generated into `FORMULA_REGISTRY.md`; a duplicate id
fails `validateCalculatorCatalog()`.

## 11. Input validation

Zod at the registry boundary (types, enums, bounds, length caps) plus domain
validation inside each formula (readable errors). Outputs are parsed against
their declared schema, so non-finite or mistyped values fail the execution.

## 12. Explanation and visualization

Each page explains the formula, assumptions and precision in the UI and FAQ.
No charting library was added; results are numeric/textual with labeled
outputs. Interactive graphing is deferred (see the Phase 7 handoff).

## 13. Browser-side processing

All calculators are pure JavaScript and worker-compatible. The web workbench
runs them in a local Web Worker when available, with inline fallback, real
progress state and cancellation. No calculator needs WASM, Canvas or a network
request.

## 14. Remote processing

Calculators declare the standard platform set because they are pure, but real
execution against a deployed Worker/R2/D1 stack was not verified in this phase
(no deployment was authorized). Local Node execution is verified.

## 15. MCP compatibility

Local MCP exposes 648 entries (645 tools + 3 discovery); remote MCP exposes 562
(559 + 3 discovery). Calculator inputs are small JSON objects with no files.
See `CALCULATOR_MCP_API.md`.

## 16. API compatibility

The REST gateway exposes 559 tools including every calculator. Scopes, quotas,
idempotency and file-storage rules are unchanged; calculators need no file
storage. See `CALCULATOR_MCP_API.md`.

## 17. SDK and CLI compatibility

The TypeScript SDK calls calculators by id through `client.execute(id, input)`;
the Python SDK uses the same contract. The CLI runs them with
`tools execute <id> --input input.json` locally or with `--remote`. No
calculator-specific CLI subcommands were added.

## 18. Connected workflows

Not implemented in this phase. The existing workflow engine and image/reference
workflows are preserved. Text/file workflow chains from the Phase 5 handoff
remain deferred; no calculator workflow was added without a runner and tests.

## 19. Security and privacy

No eval/new Function, bounded parser and loops, domain validation, no network,
filesystem, clock or randomness, no payload logging, React text rendering only.
See `CALCULATOR_SECURITY.md`.

## 20. SEO

Every calculator gets the existing tool template: unique title/description,
canonical URL, breadcrumbs, JSON-LD, FAQs, related tools and sitemap inclusion.
The SEO audit covers 714 entries with 0 errors and unique titles/descriptions.
No thin duplicate page was created for percentage difference. See
`CALCULATOR_SEO.md`.

## 21. Responsive design and accessibility

The generic workbench reuses the existing responsive grid, focus-visible
styles, ARIA-described fields, error alerts, 44px targets and reduced-motion
behavior. Phase 6 Playwright checks axe on the calculator home and a tool page
and asserts no horizontal overflow at the mobile viewport; the all-tool layout
sweep covers every new page at two desktop and two mobile widths. The first
mobile sweep found the longest run-button labels clipping at 320 px on 10
pages; the action label now falls back to "Calculate" above 32 characters and
the primary button wraps. The re-run passed all 645 pages at 390 and 320 px,
and the Phase 6 journeys pass in Firefox and WebKit as well.

## 22. Marketing readiness

`docs/calculator-marketing.json` now contains one deterministic scenario per
new calculator (problem, demo input, expected result, hook, tutorial title,
category) generated from the same example the tests execute. No video was
recorded or published. See `CALCULATOR_MARKETING.md`.

## 23. Performance

Calculators are lightweight pure functions. The engine has no third-party
runtime dependency and no lazy WASM. A Node benchmark of every example measured
**6.72 ms for a full catalog pass**, with the slowest calculator (critical
points) at 1.88 ms; see `CALCULATOR_BENCHMARKS.md`. Browser benchmarks were not
run in this phase.

## 24. Automated test results

See `CALCULATOR_TEST_REPORT.md`: **930 Vitest tests pass** across 26 files,
including the new `tests/phase6-calculators.test.ts` (catalog integrity, known
values, domain errors and runtime execution) and the per-tool reference
execution in `tests/core.test.ts`.

## 25. Build results

- `pnpm typecheck`: 25/25 workspace tasks.
- `pnpm lint`: clean.
- `pnpm format:check`: clean.
- `pnpm check:boundaries`: 26 packages, no cycles or app leakage.
- `pnpm test`: 930 passed.
- `pnpm --filter @utilora/web build`: success, 2,118 static pages.
- `pnpm --filter @utilora/admin build`: success.
- `pnpm verify:workers`: passed; the remote MCP Worker listed its tools and
  executed a calculator through the local API.
- Playwright Phase 6: 12 passed in Chrome (desktop + mobile) and 12 passed in
  each of Firefox and WebKit.
- All-tool layout sweep: 645/645 pages at 1366 and 940 px, 645/645 at 390 and
  320 px.

## 26. Screenshots

`docs/screenshots/phase6/` holds the calculator home and basic calculator
captured by the Phase 6 Playwright suite (desktop project).

## 27. Infrastructure costs

Nothing was provisioned or deployed. The platform is static/browser-side and
adds no paid service. Cost impact: none measured.

## 28. Blockers

- Real remote Worker execution verification requires an authorized staging
  deployment. Local Miniflare verification (`pnpm verify:workers`) passes.
- Physical iOS/Android device verification remains out of scope for the
  website-first phases. The Phase 6 Playwright journeys themselves pass in
  Chrome, Firefox and WebKit (see the test report).

## 29. Deferred capabilities

Interactive graphing/visualization, a MathLive-style math keyboard, richer
step-by-step derivations, CAS-grade symbolic integration, contingency-table
chi-square, additional distributions, advanced spreadsheet/word processing
(not calculator-specific), connected workflows, and dedicated CLI subcommands.

## 30. Technical debt

- The legacy percentage calculator keeps its custom renderer instead of the
  generic one.
- Several catalog neighbors overlap in intent (mean/average, Ohm's law and its
  dedicated variants, mole-to-mass/mass-to-mole); they were kept as distinct
  pages because their inputs and outputs differ, but a future consolidation
  review should confirm search intent.
- Count assertions in six test files must be updated whenever tools are added.
- Marketing metadata is prepared but no content pipeline consumes it yet.

## 31. Phase 7 readiness

The engine, contracts, pages, docs and tests are in place. `PHASE_7_HANDOFF.md`
lists the prioritized remaining work.
