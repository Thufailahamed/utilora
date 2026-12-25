# Calculator Architecture

Phase 6 turns `@utilora/calculator-engine` into the single source of truth for
every calculator on the website, API, MCP servers, SDKs and CLI. There is one
package, one spec contract and one implementation per formula.

## Layers

```text
packages/calculator-engine/
  index.ts                  existing primitives: Decimal, safe expression
                            parser, statistics, units, CalculationResult
  core/spec.ts              CalculatorSpec contract, accessors, validation
  core/math.ts              numerical primitives and special functions
  core/precision.ts         rounding, significant figures, display helpers
  constants.ts              CODATA constants and material properties
  units.ts                  unit families and conversion
  groups/*.ts               16 group modules: pure formulas + specs
  catalog.ts               combines the groups, derives the formula registry

packages/tool-registry/
  calculator-tools/shared.ts   spec -> Zod input/output/fields translation
  calculator-tools/index.ts    spec -> canonical ToolDefinition

apps/web/
  lib/calculator-tool-ui.ts    spec -> ToolUiConfig (copy, examples, FAQs,
                               result labels, assumptions)
  components/tool/            generic workbench + calculator result renderer
```

Nothing in `calculator-engine` imports React, Next.js, the registry or the
network. The dependency direction is always:

```text
calculator-engine  ->  tool-registry  ->  web / API / MCP / SDK / CLI
        ^                    |
        |                    v
   tool-runtime  <----  execution adapters
```

## The spec contract

Every calculator is a `CalculatorSpec`:

- stable `id` (`snake_case`) and `slug` (unique URL segment),
- `name`, `topic` (one of the Calculators subcategories), `description`,
  optional search `keywords`,
- `formula`: id, expression, variables, assumptions and a factual source,
- `fields`: typed inputs with defaults, options, bounds, hints and textarea rows,
- `outputs`: typed output declarations with labels and optional units,
- `example`: a concrete, runnable input,
- `compute`: one pure function from validated input to declared output.

`defineCalculator()` validates the shape and materializes missing example
defaults. `assertCalculatorSpecs()` executes every example and verifies that
each declared output exists with the right type and a finite value. The catalog
is validated in the unit tests and during documentation generation.

Platform exposure, MCP/API compatibility and publication status are not
duplicated in the spec. They are derived from the canonical tool definition:
every published spec is exposed wherever its pure runtime contract is declared
supported, and a spec that is not in `catalog.ts` is not published at all.
Visualization is likewise derived from the typed outputs; no calculator ships a
chart until a shared visualization layer exists.

## From spec to tool

`createCalculatorTools()` translates each spec into the canonical
`ToolDefinition`:

- number fields become bounded `z.number()` schemas,
- select fields become `z.enum` of their options,
- text fields are length-bounded strings, booleans are booleans,
- outputs become a typed `z.object` with finite-number and bounded-array checks,
- `execute` calls `spec.compute` and parses the result against the output
  schema, so a broken formula fails loudly instead of returning an invalid
  payload,
- the tool declares topic, platform/environment compatibility, a 10-second
  timeout and `processing: { engine: "calculator-engine", workerCompatible:
true, localOnly: true, complexity: "light" }`.

The registry therefore needs no per-calculator boilerplate: one array spread
publishes the whole platform, and a new calculator cannot drift between the
engine, the registry and the website.

## From spec to website

`calculatorToolUi` derives a `ToolUiConfig` for every calculator:

- title, description, run label and mode fields,
- field hints, textarea sizes and examples,
- how-to steps, assumptions and limitations,
- privacy note and four FAQs,
- serializable result metadata (output labels, units, formula, assumptions).

The workbench is generic: it renders fields from the registry contract, runs
the tool through `@utilora/tool-runtime` (in a Web Worker when possible), and
the result renderer displays the primary output as a hero value plus the
remaining outputs as labeled metrics. No calculation happens in a React
component.

## Execution

Calculators are pure and worker-compatible, so the website runs them in the
local worker when the browser provides one and inline otherwise. The runtime
performs input validation, timeout, cancellation, output validation and
structured errors. A domain error (division by zero, impossible triangle,
singular matrix) is a normal failed execution with a readable message shown in
the form; it never produces a fabricated result.

## Extending the catalog

1. Add the formula and spec to the matching `groups/<group>.ts` (or a new group
   file), reusing helpers in the same file or `core/math.ts`.
2. Import the group in `catalog.ts` and add it to `groups`.
3. Add a UI-specific override only if the generic config is insufficient.
4. Run `validateCalculatorCatalog()`, the calculator tests, the registry
   tests and the documentation generators.

See `docs/CALCULATOR_CONTRIBUTION.md` for the full contributor rules.
