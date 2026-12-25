# Calculator Group Contribution Guide

This guide is for contributors (human or agent) adding one calculator group to
the Utilora calculator platform. The canonical reference implementation is
`packages/calculator-engine/groups/arithmetic.ts`.

## Ownership

- You own **exactly one or two group files** under
  `packages/calculator-engine/groups/`.
- Do **not** edit `catalog.ts`, `index.ts`, the tool registry, the website, the
  tests, `AGENTS.md` or any other file. Wiring is done centrally after review.
- Do not install dependencies. The engine is dependency-free TypeScript.

## Required shape

```ts
import {
  defineCalculator,
  inputNumber,
  type CalculatorSpec,
} from "../core/spec.ts";
// import shared helpers from ../core/math.ts, ../core/precision.ts,
// ../units.ts, ../constants.ts, or ../index.ts when needed.

export const exampleSpecs: CalculatorSpec[] = [
  defineCalculator({
    id: "example_calculator",
    name: "Example calculator",
    slug: "example",
    topic: "mathematics",
    description: "One accurate sentence about what it computes.",
    keywords: ["search phrase", "another phrase"],
    formula: {
      id: "example_group.example",
      expression: "result = a + b",
      variables: "a, b = input values",
      assumptions: ["a and b are finite."],
      source: "Standard arithmetic",
    },
    fields: [
      { key: "a", label: "First value", kind: "number", default: 2 },
      { key: "b", label: "Second value", kind: "number", default: 3 },
    ],
    outputs: [{ key: "result", label: "Result", kind: "number" }],
    example: { a: 2, b: 3 },
    compute: (input) => ({
      result: inputNumber(input, "a") + inputNumber(input, "b"),
    }),
  }),
];
```

## Field and output kinds

- Field kinds: `number`, `select` (requires `options`), `text`, `boolean`.
- Output kinds: `number`, `integer`, `text`, `boolean`, `numbers` (finite number
  array), `texts` (string array).
- Every field has a concrete `default`; every field also appears in `example`.
- Use `min`/`max`/`step` for domains and `hint` for unit or format guidance.
- Multi-value inputs (lists, matrices, pairs) are `text` fields parsed with
  `parseNumberList`, `inputNumberList` or `inputMatrix` from `core/spec.ts`.
- 1–5 outputs per calculator. Name output keys in camelCase
  (`surfaceArea`, `standardDeviation`).

## Naming

- `id`: snake_case from the catalog name, e.g. `circle_area_calculator`.
- `slug`: kebab-case without the trailing "calculator", e.g. `circle-area`.
- `formula.id`: `<group>.<short_name>`, e.g. `geometry.circle_area`. Formula ids
  must be unique across the whole catalog.
- Keep the catalog `name` exactly as listed.

## Topics

`topic` must be one of `mathematics`, `science`, `engineering`, `finance`,
`construction`, `statistics`, `everyday`.

- Algebra, geometry, trigonometry, calculus, linear algebra, academic → mathematics.
- Statistics and probability → statistics.
- Physics, chemistry → science.
- Electronics, mechanical → engineering.
- Civil/construction → construction.
- Automotive, date/time → everyday.

## Correctness rules

- Pure deterministic functions only: no network, `Math.random`, `Date.now`,
  `eval` or `new Function`.
- Validate every domain: division by zero, negative under an even root,
  logarithm of a non-positive number, impossible triangle, singular matrix,
  negative factorials, probability outside 0–1, dates that do not exist.
  Throw `Error` with a clear, user-readable message.
- Guard against overflow and non-finite results before returning.
- Round for display only (`roundTo`, `toSignificantFigures`); keep numeric
  outputs meaningful.
- Respect the documented triangle inequality, angle ranges and unit systems.
- Prefer SI inputs. State the unit in the field label (e.g. "Radius (m)") and in
  the output `unit` when a value has a unit.
- Never fabricate a formula, constant or citation. Use standard formulas and a
  factual `source` such as "Standard geometry formulas", "Newtonian mechanics",
  "CODATA 2018 constants" or "ACI 318 concrete volume method".
- Do not claim professional-code compliance for engineering results. Add an
  assumption that results are preliminary estimates requiring a qualified
  engineer for design decisions.

## Quality bar

- Every catalog item becomes one working calculator: no placeholders, no `NaN`,
  no stub outputs.
- Include the genuinely useful secondary outputs (perimeter, area, steps,
  classification) that make the page worth visiting.
- Keep functions small and reusable; a second calculator in the same group
  should share helpers rather than copy formula logic.
- Bound every loop. Matrix sizes ≤ 8×8, sequences ≤ 10,000 terms, lists ≤ 10,000
  values, iterations ≤ 1,000.

## Verify before reporting

Run this from the repository root (replace names):

```bash
node --experimental-strip-types --input-type=module -e '
import { exampleSpecs } from "./packages/calculator-engine/groups/example.ts";
import { assertCalculatorSpecs } from "./packages/calculator-engine/core/spec.ts";
console.log(assertCalculatorSpecs(exampleSpecs), "specs valid");
'
```

`assertCalculatorSpecs` rejects duplicate ids/slugs/formula ids, runs every
example, and checks that each declared output exists with the right type and a
finite value. Then independently sanity-check at least five results against
known values.

Report: the file(s) created, the number of calculators, and anything you could
not implement honestly.
