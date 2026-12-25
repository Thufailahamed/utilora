# Converter Architecture

Phase 7 turns the original length/mass/temperature unit converter into a
spec-driven conversion platform without adding a third-party conversion
dependency. The canonical implementation lives in
`packages/calculator-engine/conversion/`; the tool registry and website only
translate it into contracts and UI.

## Layers

| Layer               | Module            | Responsibility                                                                                                                                                                                                          |
| ------------------- | ----------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Exact arithmetic    | `rational.ts`     | BigInt rational parsing, arithmetic, comparison and rounded decimal display                                                                                                                                             |
| Unit registry       | `units.ts`        | Quantities, units, symbols, aliases, systems, exact factors, offsets and approximate flags                                                                                                                              |
| Conversion core     | `core.ts`         | Dimensional lookup, base conversion, absolute-zero checks, formatting, steps, alternatives and table rows                                                                                                               |
| Capability catalog  | `capabilities.ts` | The 150 requested capabilities, grouped A–L, each mapped to a canonical conversion function                                                                                                                             |
| Special conversions | `specials.ts`     | Cross-quantity and structured conversions (wavelength/frequency, photon energy, dBm, density, ingredient mass, bases, IEEE 754, timestamps, sizes, paper, zones, gas volume, pixels, CSS, Mach, coordinates, map scale) |
| Currency adapter    | `currency.ts`     | Provider fetch, manual-rate path, cache, provider/date disclosure and failure handling                                                                                                                                  |
| Execution           | `run.ts`          | Resolve a capability, validate context and return the shared result shape                                                                                                                                               |
| Advanced helpers    | `advanced.ts`     | Natural-language parser, multi-unit, batch and table conversion, registry lookup                                                                                                                                        |
| Presentation        | `presentation.ts` | Serialisable unit/context metadata for the browser workspace                                                                                                                                                            |
| Examples            | `examples.ts`     | Deterministic example input for every capability                                                                                                                                                                        |

The public subpath is `@utilora/calculator-engine/conversion`. The registry bridge
is `packages/tool-registry/converter-tools/`, and the browser workspace is
`apps/web/components/tool/converter-workspace.tsx`.

## Data flow

1. The registry tool validates its Zod input (`capability`, `value`, `from`,
   `to`, precision, locale and optional `context`).
2. `runConversion()` resolves the capability from the canonical catalog.
3. Same-quantity capabilities go through `convertMeasurement()`; special
   capabilities dispatch to one named function.
4. The result is validated against one shared output schema:
   `value`, `display`, `unit`, `formula`, `steps`, `assumptions`, `warnings`,
   `alternatives` and `table`.
5. The website renders the same contract; the API, MCP, SDK and CLI receive it
   through the existing runtime.

## Unit semantics

- **Linear:** `base = value × factor`. Examples: metres, pounds, litres.
- **Affine:** `base = value × factor + offset`. Used for absolute temperature
  in kelvin. Temperature _difference_ is a separate quantity with no offset.
- **Reciprocal:** custom `toBase`/`fromBase` functions. Used for
  resistance ↔ conductance, resistivity ↔ conductivity and fuel economy.
- **Logarithmic:** dBm ↔ power uses the decibel definition, not a linear factor.
- **Context-dependent:** wavelength/frequency needs a propagation speed;
  material density, ingredient mass, amount of substance, PPI, map scale and
  gas volume require the relevant context. Missing context is an error, never
  a guessed default (except documented physical reference conditions).

US and imperial units with the same name are separate entries. Digital
storage keeps decimal (`kB`, `MB`) and binary (`KiB`, `MiB`) prefixes separate.

## Precision and formatting

Factors are exact rationals where the definition is exact. Affine offsets and
fractions such as 5/9 are stored as fractions. Conversions use BigInt rational
arithmetic and only become doubles at the display boundary. `formatConverted()`
supports decimal places, significant figures, scientific notation and locale
grouping. Approximate or function-based conversions carry an explicit warning.

## Browser workspace

Each converter tool page receives serialisable metadata: capability labels,
unit choices with symbols and systems, context field definitions, formulas and
assumptions. The client workspace provides:

- capability selection, searchable unit inputs (datalist), swap and reset;
- instant, debounced local execution plus an explicit Convert action;
- precision, notation and locale settings;
- context inputs that appear only for the selected capability;
- formula, step-by-step working, assumptions, warnings, alternative units and
  a quick conversion table with CSV export;
- copy and text export of the result.

The `/converters` landing page adds a deterministic universal search, a quick
workspace, popular pairs, favorites and recent converters. Eight curated pair
pages live under `/converters/pairs/<pair>`.

## Security and limits

- Values are parsed as finite numbers; expressions are never evaluated with
  `eval` or `new Function`.
- Batch and table conversions are capped at 500 rows; multi-unit targets at 20;
  context objects at 30 keys; text inputs at 2,000 characters.
- CSV exports neutralise cells beginning with `=`, `+`, `-` or `@`.
- No file upload is required for any converter. Currency conversion is the only
  converter that may use the network, and it exposes no provider secret.
- The registry tool contracts, not the UI, enforce the input and output shapes.

## Extending

1. Add a quantity and its units to `units.ts` with an authoritative factor.
2. Add a capability seed to the appropriate group in `capabilities.ts`.
3. If it crosses dimensions, add one named function in `specials.ts` and wire
   it in `run.ts`.
4. Add presentation metadata in `presentation.ts` when the default quantity
   options are not enough.
5. Run the Phase 7 tests, regenerate the converter docs and example outputs,
   then run typecheck, lint, boundaries, builds and Playwright.
