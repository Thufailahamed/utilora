# Phase 6 Implementation Checklist

Status map for the 400-entry calculator catalog. Per-tool routes, inputs and
outputs are in `CALCULATOR_CATALOG.md`; formulas are in `FORMULA_REGISTRY.md`.

Legend: **Published** = in the registry, example executes, page renders.
**Preset** = covered by an existing calculator mode instead of a duplicate page.

## Group status

| Group                         | File                                            | Catalog | New specs | Status    |
| ----------------------------- | ----------------------------------------------- | ------- | --------- | --------- |
| A Basic mathematics           | `groups/arithmetic.ts`                          | 30      | 28        | Published |
| B Algebra                     | `groups/algebra.ts`                             | 30      | 30        | Published |
| C Geometry                    | `groups/geometry.ts`                            | 40      | 40        | Published |
| D Trigonometry                | `groups/trigonometry.ts`                        | 20      | 20        | Published |
| E Calculus                    | `groups/calculus.ts`                            | 25      | 25        | Published |
| F Linear algebra              | `groups/linear-algebra.ts`                      | 20      | 20        | Published |
| G Statistics and probability  | `groups/statistics.ts`, `groups/probability.ts` | 35      | 35        | Published |
| H Physics and mechanics       | `groups/physics.ts`                             | 40      | 40        | Published |
| I Electricity and electronics | `groups/electronics.ts`                         | 30      | 30        | Published |
| J Chemistry                   | `groups/chemistry.ts`                           | 25      | 25        | Published |
| K Construction and civil      | `groups/civil.ts`                               | 35      | 35        | Published |
| L Mechanical and thermal      | `groups/mechanical.ts`                          | 25      | 25        | Published |
| M Automotive                  | `groups/automotive.ts`                          | 15      | 15        | Published |
| N Date, time and calendar     | `groups/date-time.ts`                           | 15      | 15        | Published |
| O Academic and practical      | `groups/academic.ts`                            | 15      | 15        | Published |
| **Total**                     |                                                 | **400** | **398**   |           |

## Preset mappings

| Catalog entry                      | Canonical tool          | Mode                                         |
| ---------------------------------- | ----------------------- | -------------------------------------------- |
| 3 Percentage Calculator            | `percentage_calculator` | Existing tool (`of`, `change`, `difference`) |
| 6 Percentage Difference Calculator | `percentage_calculator` | `difference`                                 |

## Platform wiring

- [x] `catalog.ts` imports all 16 group modules.
- [x] `tool-registry/calculator-tools` translates every spec into a `ToolDefinition`.
- [x] `apps/web/lib/calculator-tool-ui.ts` derives a UI config for every calculator.
- [x] Generic calculator result renderer in `apps/web/components/tool/result-renderers.tsx`.
- [x] `exampleOutputs` regenerated for every calculator.
- [x] Registry, API, MCP and website count assertions updated.
- [x] Generated docs: catalog, formula registry, capability matrix, marketing metadata.
- [x] Page inventory regenerated.

## Verification checklist

- [x] `validateCalculatorCatalog()`: 398 specs valid.
- [x] `validateRegistry()`: 645 tools valid.
- [x] `pnpm typecheck` (25/25).
- [x] `pnpm lint`.
- [x] `pnpm format:check`.
- [x] `pnpm check:boundaries` (26 packages).
- [x] `pnpm test` (927 passed).
- [x] Web production build (2,118 static pages).
- [x] Phase 6 Playwright journeys (12 passed in Chrome; 12 in each of Firefox and WebKit).
- [x] All-tool layout sweep (645/645 pages at 1366/940 px and 390/320 px).
- [x] Admin production build.
- [x] Worker integration (`pnpm verify:workers`, local D1 API + remote MCP Worker).
- [x] Node benchmark of every calculator example (`CALCULATOR_BENCHMARKS.md`).
- [x] Firefox/WebKit compatibility for Phase 6 (12 journeys passed in each engine).
- [ ] Physical mobile devices.
- [ ] Real staging deployment and remote execution.
- [ ] Manual screen-reader audit.
