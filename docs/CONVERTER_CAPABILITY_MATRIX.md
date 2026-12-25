# Converter Capability Matrix

Generated from the Phase 7 catalog. “Unique functions” counts distinct conversion implementations inside a group, so aliases and reversed directions are not double-counted.

Total capabilities: **150**. Unique functions across all groups: **93**.

| Group | Name                               | Capabilities | Unique functions | Canonical tool           |
| ----- | ---------------------------------- | -----------: | ---------------: | ------------------------ |
| A     | Everyday measurements              |           20 |               19 | `unit_converter`         |
| B     | Scientific conversions             |           15 |               14 | `scientific_converter`   |
| C     | Electrical and electronics         |           15 |               11 | `electronics_converter`  |
| D     | Mechanical and thermal engineering |           15 |               15 | `engineering_converter`  |
| E     | Construction and agriculture       |           15 |                8 | `construction_converter` |
| F     | Digital and computing              |           15 |                6 | `digital_converter`      |
| G     | Cooking and household              |           10 |                5 | `cooking_converter`      |
| H     | International and regional         |           10 |                6 | `regional_converter`     |
| I     | Chemistry                          |           10 |                7 | `chemistry_converter`    |
| J     | Design and printing                |           10 |                6 | `design_converter`       |
| K     | Aviation and geography             |           10 |                5 | `aviation_converter`     |
| L     | Currency                           |            5 |                3 | `currency_converter`     |

## Conversion mechanics

| Mechanic                      | Supported | Where                                                                                  |
| ----------------------------- | --------- | -------------------------------------------------------------------------------------- |
| Exact rational factors        | Yes       | `conversion/rational.ts`, unit registry                                                |
| Affine conversions            | Yes       | absolute temperature (offsets)                                                         |
| Reciprocal conversions        | Yes       | resistance/conductance, resistivity/conductivity, fuel economy                         |
| Logarithmic conversions       | Yes       | dBm ↔ power                                                                            |
| Context-dependent conversions | Yes       | density, molar mass, PPI, propagation speed, speed of sound, map scale, gas conditions |
| Compound measurements         | Yes       | feet + inches in the length parser                                                     |
| Dimensional validation        | Yes       | quantity lookup rejects incompatible units                                             |
| Locale-aware formatting       | Yes       | `Intl.NumberFormat` in result formatting                                               |
| Scientific notation           | Yes       | precision settings                                                                     |

## Honest boundaries

- Currency rates need a network provider or explicitly supplied rates; provider and timestamp are always returned.
- Ingredient densities, clothing/shoe/ring sizes and some regional mappings are approximate by nature and are labelled as such.
- Gas-volume conversions assume ideal-gas behavior.
- This matrix describes implemented and tested conversion functions, not every possible unit in every measurement system.
