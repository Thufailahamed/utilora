# Phase 7 Report — Universal Conversion Platform

## Outcome

Phase 7 extends Utilora's existing unit converter into a shared conversion
platform. All **150 requested conversion capabilities** are implemented and
example-tested, backed by **93 unique conversion functions** over **66
quantities** and **445 units**. No third-party conversion or math library was
added.

The original `unit_converter` keeps its id and `/converters/length` route and
still accepts legacy `{value, from, to}` calls. It is now one of **17 converter
tools** in a registry of **661 published tools**.

## Implemented conversion capabilities

| Group                       | Capabilities | Examples                                                                                                                                                                                                                                 |
| --------------------------- | -----------: | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A. Everyday measurements    |           20 | length/distance, area, volume, mass, temperature and difference, time, speed, acceleration, angle, angular velocity, frequency, pressure, density, force, energy, power, torque, momentum                                                |
| B. Scientific               |           15 | wavelength ↔ frequency, photon energy, wave number, magnetic quantities, radioactivity, absorbed/equivalent dose, viscosities, surface tension, moment of inertia, angular momentum                                                      |
| C. Electrical/electronics   |           15 | current, voltage, resistance/conductance, charge (Ah→C), capacitance, inductance, resistivity/conductivity, field strength, potential gradient, current density, Wh→J, dBm→power                                                         |
| D. Mechanical/thermal       |           15 | volumetric/mass flow, thermal conductivity/resistance/resistivity, heat-transfer coefficient, specific heat, heat capacity, heat flux, specific energy/volume, thermal diffusivity, permeability, fuel economy, heating/cooling capacity |
| E. Construction/agriculture |           15 | land area, ft²→m², acres→hectares, perches/roods, ft³/yd³→m³, volume↔mass, stress, section modulus, second moment of area, rainfall, yield, seed rate                                                                                    |
| F. Digital/computing        |           15 | decimal/binary storage, bits/bytes, transfer rate, bandwidth, binary/decimal/octal/hex/universal bases, integer representation, signed/unsigned, IEEE 754, Unix/ISO timestamps                                                           |
| G. Cooking/household        |           10 | cooking volume/weight, cups↔grams, tablespoons/teaspoons, oven temperature, recipe scaling, butter, ingredient volume↔weight                                                                                                             |
| H. International/regional   |           10 | metric↔imperial, US customary↔metric, shoe/clothing/ring sizes, paper sizes, date/number formats, time zones                                                                                                                             |
| I. Chemistry                |           10 | molar/mass concentration, molality, ppm/ppb/percentage, mole fraction, gas reference conditions, mass↔mole                                                                                                                               |
| J. Design/printing          |           10 | px↔cm/in, DPI/PPI, typography, CSS units, aspect ratios, resolution references, print dimensions                                                                                                                                         |
| K. Aviation/geography       |           10 | nautical miles, knots, altitude, flight speed, Mach, coordinate formats, decimal↔DMS, map scale, geographic distance                                                                                                                     |
| L. Currency                 |            5 | converter, multi-currency, historical, minor units, international formatting                                                                                                                                                             |

Consolidation is explicit: for example, length and distance share one function;
resistance and conductance are reciprocal modes of one converter; binary,
decimal, octal and hexadecimal are presets of one base converter. The catalog
counts capabilities, while `UNIQUE_CONVERTER_IDS` counts functions.

The full matrix is in `CONVERTER_CAPABILITY_MATRIX.md`; every capability is
listed in `CONVERTER_CATALOG.md` and `PHASE_7_IMPLEMENTATION_CHECKLIST.md`.

## Engine

`packages/calculator-engine/conversion/` now contains:

- `rational.ts` — exact BigInt rational arithmetic.
- `units.ts` — the central quantity/unit registry with SI, metric, imperial,
  US customary, regional, digital and astronomical units.
- `core.ts` — dimensional conversion, affine offsets, formatting, steps,
  alternatives and table rows.
- `capabilities.ts` — the 150-capability catalog grouped A–L.
- `specials.ts` — cross-quantity and structured conversions.
- `currency.ts` — provider adapter, explicit manual rates, caching and
  provider/timestamp disclosure.
- `run.ts` — capability execution.
- `advanced.ts` — natural-language parser, multi-unit, batch, table and registry
  lookup.
- `presentation.ts` and `examples.ts` — serialisable UI metadata and
  deterministic examples.

Linear, affine, reciprocal and logarithmic paths are supported. Context is
required rather than guessed for density, molar mass, PPI, propagation speed,
speed of sound, map scale and gas reference conditions. US and imperial gallons
are separate units; absolute temperature and temperature difference are
separate quantities; decimal and binary storage prefixes are separate.

## Website

- `/converters` now has universal conversion search, a quick conversion
  workspace, organized categories, popular pairs, favorites and recent
  converters.
- Every converter tool page uses `ConverterWorkspace`: searchable unit inputs,
  swap, reset, instant results, precision/notation/locale controls, contextual
  fields, formula, steps, assumptions, warnings, alternative units, a quick
  table with CSV export, copy and download.
- Eight curated pair pages are published under `/converters/pairs/...`:
  inches→centimeters, kilograms→pounds, Celsius→Fahrenheit, acres→perches,
  square feet→square meters, cups→grams, megabytes→gigabytes and
  binary→decimal.
- The existing neutral-ink/lime design system and shared components are
  preserved.

## Agent and developer integration

The 17 converter tools are canonical registry entries, so they are exposed
through the REST API (**575** tools), local MCP (**664** entries), remote MCP
(**578** entries), SDKs and CLI using existing auth, quotas and credits.
Universal tools include `convert_units`, `convert_multiple_units`,
`batch_convert_units`, `conversion_table` and `unit_registry`. The shared
`ConversionResult` contract carries value, display, unit, formula, steps,
assumptions, warnings, alternatives and table data.

## Accuracy and references

Factors come from published definitions (SI/BIPM, NIST, IUPAC, IEC, IEEE, ISO,
IANA and CSS references). Exact factors use rationals; approximate or
contextual values are marked. Tests include independent known values,
round-trips, temperature offsets, squared/cubed units, regional differences,
large/small values, missing context, number bases, currency-source failures,
daylight-saving transitions and incompatible units. See
`CONVERSION_REFERENCES.md` and `UNIT_REGISTRY.md`.

## Security and performance

- No `eval`/`new Function`; finite-number validation and bounded text inputs.
- Batch/table caps of 500 rows, 20 multi-unit targets, 30 context keys.
- CSV formula neutralisation.
- No file uploads; currency is the only network path and never exposes a key.
- Node benchmark: **23.17 ms** for a full 150-capability catalog pass
  (`CONVERTER_BENCHMARKS.md`). Browser performance was not benchmarked.

## Verification

- `pnpm typecheck`, `pnpm lint`, `pnpm format:check`, `pnpm check:boundaries`:
  passed.
- `pnpm test`: **965 passed** across 27 files.
- Registry: **661 / 661 valid**; every tool example executes.
- Web build: **2,189 static pages**. Admin build: success.
- `pnpm verify:workers`: passed, including converter execution through the
  Worker-backed API.
- Phase 7 Playwright: 4 passed on Chrome desktop, 4 on Chrome mobile, and 4
  each on Firefox and WebKit.
- All-tool layout sweep: **661/661 pages** at desktop widths 1366 and 940 px, and **661/661** at mobile widths 390 and 320 px.
- Full evidence and unverified items: `CONVERTER_TEST_REPORT.md`.

## Marketing readiness

`docs/converter-marketing.json` has 150 entries, each with a demonstration
input, verified expected result, video hook, suggested title, caption and
canonical URL. These are prepared metadata; no video or social asset was
generated and no advertisement was activated.

## Remaining blockers and deferred functionality

- **Connected converter workflows** (six requested chains) are deferred to
  Phase 8; the workflow engine exists but converter-specific templates and UI
  journeys were not built.
- **Embeddable iframe widgets** are deferred to Phase 8.
- Real staging deployment and production Cache API verification were not
  authorized.
- Physical iOS/Android devices and a manual screen-reader audit were not
  available.
- Live currency conversion is provider-dependent and is not part of automated
  browser tests; manual-rate paths are deterministic and tested.

See `PHASE_8_HANDOFF.md` for the prioritized continuation.
