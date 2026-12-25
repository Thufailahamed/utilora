# Calculator Units

## Principle

Inputs are SI-first and every field label states its unit, for example
`Radius (m)`, `Mass (kg)`, `Time (s)`. A calculator that genuinely converts
units exposes a unit select backed by `packages/calculator-engine/units.ts`
instead of silently guessing.

## Unit families

| Family      | Units (base first)                                    |
| ----------- | ----------------------------------------------------- |
| length      | m, km, cm, mm, in, ft, yd, mi, nmi                    |
| mass        | kg, g, mg, t, lb, oz, st                              |
| area        | m², cm², mm², km², in², ft², yd², acre, ha            |
| volume      | m³, L, mL, cm³, in³, ft³, yd³, US gal/qt/pt/cup/fl oz |
| time        | s, min, h, day, week                                  |
| speed       | m/s, km/h, mph, kn, ft/s                              |
| pressure    | Pa, kPa, MPa, bar, atm, psi, mmHg                     |
| energy      | J, kJ, cal, kcal, Wh, kWh, BTU                        |
| power       | W, kW, MW, hp, BTU/h                                  |
| force       | N, kN, kgf, lbf                                       |
| angle       | deg, rad, grad, turn                                  |
| data        | B, KB, MB, GB, KiB, MiB, GiB                          |
| temperature | °C, °F, K                                             |

Temperature is affine, not multiplicative: it is converted through Celsius and
rejects values below absolute zero. Every other family converts through a base
unit with documented factors.

## Structural and construction inputs

Structural calculators use metres, millimetres, square millimetres, cubic
metres, kilograms and newtons. Where a formula needs a different internal unit
(for example mm⁴ for a second moment of area), the field label states the unit
and the conversion happens inside the calculation, never silently in the label.

## Angles

Trigonometric calculators have an explicit degree/radian mode. Slope and roof
calculators report degrees, percent grade and ratio so the unit is never
ambiguous.

## Dates and times

Dates are ISO `YYYY-MM-DD` values interpreted as UTC calendar dates so results
do not depend on the machine timezone or daylight-saving transitions. Clock
times are `HH:MM` or `HH:MM:SS` durations without a timezone. Years are limited
to 1–9999 and invalid dates (2026-02-30) are rejected.

## Chemistry

Molar mass uses IUPAC standard atomic weights in g/mol (u per atom). Elements
without a standard atomic weight use the longest-lived isotope mass number,
which the calculator output identifies. Gas-law temperatures are kelvin and
non-positive values are rejected.

## Display units

Outputs declare a unit only when the value has one (`m²`, `N·m`, `Hz`, `°`).
Dimensionless results (ratios, probabilities, indices, counts) have no unit.
The result renderer appends the declared unit; the API payload keeps the raw
number plus the output schema metadata.
