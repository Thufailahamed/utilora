# Conversion References

The converter registry implements published definitions. This page records the
reference system behind each family and the places where a value is approximate
by nature. It is not a metrology certificate, and no external metrology review
has been performed.

## Authoritative reference systems

| Domain                                           | Reference                                                            |
| ------------------------------------------------ | -------------------------------------------------------------------- |
| SI quantities, units and prefixes                | BIPM, _SI Brochure_ (9th edition)                                    |
| US legal units and customary measures            | NIST Handbook 44 and NIST SP 811                                     |
| International yard and pound                     | NIST SP 811; 0.9144 m and 0.45359237 kg by agreement                 |
| Quantities and unit names                        | ISO/IEC 80000 series                                                 |
| Chemistry amounts and constants                  | IUPAC; CODATA 2018 values                                            |
| Radioactivity, absorbed dose and equivalent dose | IAEA / ICRU nomenclature (Bq, Gy, Sv)                                |
| Digital storage                                  | IEC 80000-13 (binary prefixes) and decimal SI prefixes               |
| Floating-point representation                    | IEEE 754-2019                                                        |
| Currency codes and minor units                   | ISO 4217                                                             |
| Time zones and daylight saving                   | IANA time-zone database through the runtime's `Intl` data            |
| CSS length units                                 | W3C CSS Values and Units (1 in = 96 px)                              |
| Paper sizes                                      | ISO 216 (A, B, C series); North American sizes are inch-based        |
| Photon energy                                    | `E = hc/λ` with `h = 6.62607015 × 10⁻³⁴ J·s` and `c = 299792458 m/s` |

## Exact or defined factors used in the registry

| Conversion                | Factor / definition                                    |
| ------------------------- | ------------------------------------------------------ |
| inch                      | `0.0254` m exactly                                     |
| foot                      | `0.3048` m exactly                                     |
| yard                      | `0.9144` m exactly                                     |
| mile                      | `1609.344` m exactly                                   |
| nautical mile             | `1852` m exactly                                       |
| pound                     | `0.45359237` kg exactly                                |
| US gallon                 | `3.785411784` L exactly                                |
| Imperial gallon           | `4.54609` L exactly                                    |
| acre                      | `4046.8564224` m² exactly                              |
| standard atmosphere       | `101325` Pa exactly                                    |
| thermochemical calorie    | `4.184` J exactly                                      |
| BTU (International Table) | `1055.05585262` J                                      |
| knot                      | `1852/3600` m/s exactly                                |
| mechanical horsepower     | `550 ft·lbf/s`, about `745.6998715822702` W            |
| psi                       | `6894.757293168` Pa (from pound-force and square inch) |
| kWh                       | `3 600 000` J exactly                                  |
| litre                     | `0.001` m³ exactly                                     |
| hectare                   | `10 000` m² exactly                                    |

## Approximate or contextual values

These are labelled `approximate` or require context in the registry:

- Angle factors involving π (degrees, gradians, turns) and rpm ↔ rad/s.
- The parsec, the tropical year, and some regional or historical size charts.
- Ingredient densities for cooking (flour, sugar, butter, rice, oats and
  others). These vary with packing, moisture, grind and brand.
- Shoe, clothing and ring sizes. Regional charts are conventions, not physical
  constants, and differ by brand and fit.
- Currency exchange rates. They are provider data with a timestamp, not a
  fixed unit definition.
- Fuel economy, which is reciprocal: mpg ↔ L/100 km.
- Gas volume at reference conditions, which assumes ideal-gas behavior.
- Astronomical, aviation and map distances, where the map projection or
  atmosphere is a modeling choice.

## Deliberate exclusions

- No month or calendar-year unit is included because neither has a fixed
  duration. Unix timestamps and time-zone conversions use the calendar instead.
- No HEIC, image, PDF or media conversion is part of this unit registry; those
  live in their own engines.
- No live exchange rate is ever embedded as a constant.
