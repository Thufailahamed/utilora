# Phase 7 Implementation Checklist

## Conversion capabilities (150 / 150)

|   # | Capability                             | Group | Status                         | Conversion function         |
| --: | -------------------------------------- | ----- | ------------------------------ | --------------------------- |
|   1 | Length                                 | A     | Implemented and example-tested | `length`                    |
|   2 | Distance                               | A     | Implemented and example-tested | `length`                    |
|   3 | Area                                   | A     | Implemented and example-tested | `area`                      |
|   4 | Volume                                 | A     | Implemented and example-tested | `volume`                    |
|   5 | Mass                                   | A     | Implemented and example-tested | `mass`                      |
|   6 | Temperature                            | A     | Implemented and example-tested | `temperature`               |
|   7 | Temperature difference                 | A     | Implemented and example-tested | `temperature_difference`    |
|   8 | Time                                   | A     | Implemented and example-tested | `time`                      |
|   9 | Speed                                  | A     | Implemented and example-tested | `speed`                     |
|  10 | Acceleration                           | A     | Implemented and example-tested | `acceleration`              |
|  11 | Angle                                  | A     | Implemented and example-tested | `angle`                     |
|  12 | Angular velocity                       | A     | Implemented and example-tested | `angular_velocity`          |
|  13 | Frequency                              | A     | Implemented and example-tested | `frequency`                 |
|  14 | Pressure                               | A     | Implemented and example-tested | `pressure`                  |
|  15 | Density                                | A     | Implemented and example-tested | `density`                   |
|  16 | Force                                  | A     | Implemented and example-tested | `force`                     |
|  17 | Energy                                 | A     | Implemented and example-tested | `energy`                    |
|  18 | Power                                  | A     | Implemented and example-tested | `power`                     |
|  19 | Torque                                 | A     | Implemented and example-tested | `torque`                    |
|  20 | Momentum                               | A     | Implemented and example-tested | `momentum`                  |
|  21 | Wavelength                             | B     | Implemented and example-tested | `wavelength_frequency`      |
|  22 | Frequency to wavelength                | B     | Implemented and example-tested | `wavelength_frequency`      |
|  23 | Photon energy                          | B     | Implemented and example-tested | `photon_energy`             |
|  24 | Wave number                            | B     | Implemented and example-tested | `wave_number`               |
|  25 | Magnetic flux                          | B     | Implemented and example-tested | `magnetic_flux`             |
|  26 | Magnetic flux density                  | B     | Implemented and example-tested | `magnetic_flux_density`     |
|  27 | Magnetic field strength                | B     | Implemented and example-tested | `magnetic_field_strength`   |
|  28 | Radioactivity                          | B     | Implemented and example-tested | `radioactivity`             |
|  29 | Absorbed radiation dose                | B     | Implemented and example-tested | `absorbed_dose`             |
|  30 | Equivalent radiation dose units        | B     | Implemented and example-tested | `equivalent_dose`           |
|  31 | Dynamic viscosity                      | B     | Implemented and example-tested | `dynamic_viscosity`         |
|  32 | Kinematic viscosity                    | B     | Implemented and example-tested | `kinematic_viscosity`       |
|  33 | Surface tension                        | B     | Implemented and example-tested | `surface_tension`           |
|  34 | Moment of inertia                      | B     | Implemented and example-tested | `moment_of_inertia`         |
|  35 | Angular momentum                       | B     | Implemented and example-tested | `angular_momentum`          |
|  36 | Current                                | C     | Implemented and example-tested | `electric_current`          |
|  37 | Voltage                                | C     | Implemented and example-tested | `voltage`                   |
|  38 | Resistance                             | C     | Implemented and example-tested | `electrical_resistance`     |
|  39 | Conductance                            | C     | Implemented and example-tested | `electrical_resistance`     |
|  40 | Charge                                 | C     | Implemented and example-tested | `electric_charge`           |
|  41 | Capacitance                            | C     | Implemented and example-tested | `capacitance`               |
|  42 | Inductance                             | C     | Implemented and example-tested | `inductance`                |
|  43 | Resistivity                            | C     | Implemented and example-tested | `resistivity`               |
|  44 | Conductivity                           | C     | Implemented and example-tested | `resistivity`               |
|  45 | Electric field strength                | C     | Implemented and example-tested | `electric_field`            |
|  46 | Potential gradient                     | C     | Implemented and example-tested | `electric_field`            |
|  47 | Current density                        | C     | Implemented and example-tested | `current_density`           |
|  48 | Ampere-hour to coulomb                 | C     | Implemented and example-tested | `electric_charge`           |
|  49 | Watt-hour to joule                     | C     | Implemented and example-tested | `energy`                    |
|  50 | dBm to power                           | C     | Implemented and example-tested | `dbm_power`                 |
|  51 | Volumetric flow                        | D     | Implemented and example-tested | `volumetric_flow`           |
|  52 | Mass flow                              | D     | Implemented and example-tested | `mass_flow`                 |
|  53 | Thermal conductivity                   | D     | Implemented and example-tested | `thermal_conductivity`      |
|  54 | Thermal resistance                     | D     | Implemented and example-tested | `thermal_resistance`        |
|  55 | Thermal resistivity                    | D     | Implemented and example-tested | `thermal_resistivity`       |
|  56 | Heat transfer coefficient              | D     | Implemented and example-tested | `heat_transfer_coefficient` |
|  57 | Specific heat capacity                 | D     | Implemented and example-tested | `specific_heat_capacity`    |
|  58 | Heat capacity                          | D     | Implemented and example-tested | `heat_capacity`             |
|  59 | Heat flux                              | D     | Implemented and example-tested | `heat_flux`                 |
|  60 | Specific energy                        | D     | Implemented and example-tested | `specific_energy`           |
|  61 | Specific volume                        | D     | Implemented and example-tested | `specific_volume`           |
|  62 | Thermal diffusivity                    | D     | Implemented and example-tested | `thermal_diffusivity`       |
|  63 | Permeability                           | D     | Implemented and example-tested | `permeability`              |
|  64 | Fuel economy                           | D     | Implemented and example-tested | `fuel_economy`              |
|  65 | Heating/cooling capacity               | D     | Implemented and example-tested | `power`                     |
|  66 | Land area                              | E     | Implemented and example-tested | `area`                      |
|  67 | Square feet to square metres           | E     | Implemented and example-tested | `area`                      |
|  68 | Acres to hectares                      | E     | Implemented and example-tested | `area`                      |
|  69 | Perches to acres                       | E     | Implemented and example-tested | `area`                      |
|  70 | Roods to perches                       | E     | Implemented and example-tested | `area`                      |
|  71 | Cubic feet to cubic metres             | E     | Implemented and example-tested | `volume`                    |
|  72 | Cubic yards to cubic metres            | E     | Implemented and example-tested | `volume`                    |
|  73 | Material volume-to-mass                | E     | Implemented and example-tested | `material_density`          |
|  74 | Material mass-to-volume                | E     | Implemented and example-tested | `material_density`          |
|  75 | Stress units                           | E     | Implemented and example-tested | `pressure`                  |
|  76 | Section modulus                        | E     | Implemented and example-tested | `section_modulus`           |
|  77 | Second moment of area                  | E     | Implemented and example-tested | `second_moment_of_area`     |
|  78 | Rainfall depth                         | E     | Implemented and example-tested | `length`                    |
|  79 | Agricultural yield                     | E     | Implemented and example-tested | `yield_per_area`            |
|  80 | Seed application rate                  | E     | Implemented and example-tested | `yield_per_area`            |
|  81 | Digital storage                        | F     | Implemented and example-tested | `data_storage`              |
|  82 | Bits to bytes                          | F     | Implemented and example-tested | `data_storage`              |
|  83 | Decimal/binary storage units           | F     | Implemented and example-tested | `data_storage`              |
|  84 | Data transfer rate                     | F     | Implemented and example-tested | `data_rate`                 |
|  85 | Bandwidth                              | F     | Implemented and example-tested | `data_rate`                 |
|  86 | Binary                                 | F     | Implemented and example-tested | `number_base`               |
|  87 | Decimal                                | F     | Implemented and example-tested | `number_base`               |
|  88 | Octal                                  | F     | Implemented and example-tested | `number_base`               |
|  89 | Hexadecimal                            | F     | Implemented and example-tested | `number_base`               |
|  90 | Universal number base                  | F     | Implemented and example-tested | `number_base`               |
|  91 | Integer representation                 | F     | Implemented and example-tested | `integer_representation`    |
|  92 | Signed/unsigned integers               | F     | Implemented and example-tested | `integer_representation`    |
|  93 | IEEE 754 floating-point representation | F     | Implemented and example-tested | `ieee754`                   |
|  94 | Unix timestamps                        | F     | Implemented and example-tested | `timestamp`                 |
|  95 | ISO 8601                               | F     | Implemented and example-tested | `timestamp`                 |
|  96 | Cooking volume                         | G     | Implemented and example-tested | `volume`                    |
|  97 | Cooking weight                         | G     | Implemented and example-tested | `mass`                      |
|  98 | Cups to grams                          | G     | Implemented and example-tested | `ingredient_mass`           |
|  99 | Grams to cups                          | G     | Implemented and example-tested | `ingredient_mass`           |
| 100 | Tablespoons to millilitres             | G     | Implemented and example-tested | `volume`                    |
| 101 | Teaspoons to millilitres               | G     | Implemented and example-tested | `volume`                    |
| 102 | Oven temperature                       | G     | Implemented and example-tested | `oven_temperature`          |
| 103 | Recipe serving scaling                 | G     | Implemented and example-tested | `recipe_scale`              |
| 104 | Butter measurements                    | G     | Implemented and example-tested | `ingredient_mass`           |
| 105 | Ingredient volume-to-weight            | G     | Implemented and example-tested | `ingredient_mass`           |
| 106 | Metric to imperial                     | H     | Implemented and example-tested | `length`                    |
| 107 | Imperial to metric                     | H     | Implemented and example-tested | `length`                    |
| 108 | US customary to metric                 | H     | Implemented and example-tested | `volume`                    |
| 109 | Shoe sizes                             | H     | Implemented and example-tested | `size_chart`                |
| 110 | Clothing sizes                         | H     | Implemented and example-tested | `size_chart`                |
| 111 | Ring sizes                             | H     | Implemented and example-tested | `size_chart`                |
| 112 | Paper sizes                            | H     | Implemented and example-tested | `paper_size`                |
| 113 | International date formats             | H     | Implemented and example-tested | `locale_format`             |
| 114 | International number formats           | H     | Implemented and example-tested | `locale_format`             |
| 115 | Time zones                             | H     | Implemented and example-tested | `time_zone`                 |
| 116 | Molar concentration                    | I     | Implemented and example-tested | `molar_concentration`       |
| 117 | Mass concentration                     | I     | Implemented and example-tested | `mass_concentration`        |
| 118 | Molality units                         | I     | Implemented and example-tested | `molality`                  |
| 119 | ppm                                    | I     | Implemented and example-tested | `concentration_ratio`       |
| 120 | ppb                                    | I     | Implemented and example-tested | `concentration_ratio`       |
| 121 | Percentage concentration               | I     | Implemented and example-tested | `concentration_ratio`       |
| 122 | Mole fraction                          | I     | Implemented and example-tested | `mole_fraction`             |
| 123 | Gas volume reference conditions        | I     | Implemented and example-tested | `gas_volume`                |
| 124 | Mass-to-mole                           | I     | Implemented and example-tested | `amount_mass`               |
| 125 | Mole-to-mass                           | I     | Implemented and example-tested | `amount_mass`               |
| 126 | Pixels to centimetres                  | J     | Implemented and example-tested | `pixel_size`                |
| 127 | Pixels to inches                       | J     | Implemented and example-tested | `pixel_size`                |
| 128 | Centimetres to pixels                  | J     | Implemented and example-tested | `pixel_size`                |
| 129 | Inches to pixels                       | J     | Implemented and example-tested | `pixel_size`                |
| 130 | DPI/PPI                                | J     | Implemented and example-tested | `pixel_size`                |
| 131 | Typography units                       | J     | Implemented and example-tested | `typography`                |
| 132 | CSS units                              | J     | Implemented and example-tested | `css_units`                 |
| 133 | Aspect ratios                          | J     | Implemented and example-tested | `aspect_ratio`              |
| 134 | Screen resolution references           | J     | Implemented and example-tested | `resolution_reference`      |
| 135 | Print dimensions                       | J     | Implemented and example-tested | `print_size`                |
| 136 | Nautical miles                         | K     | Implemented and example-tested | `length`                    |
| 137 | Knots                                  | K     | Implemented and example-tested | `speed`                     |
| 138 | Altitude units                         | K     | Implemented and example-tested | `length`                    |
| 139 | Flight speed units                     | K     | Implemented and example-tested | `speed`                     |
| 140 | Mach number                            | K     | Implemented and example-tested | `mach`                      |
| 141 | Geographic coordinate formats          | K     | Implemented and example-tested | `coordinate`                |
| 142 | Decimal degrees to DMS                 | K     | Implemented and example-tested | `coordinate`                |
| 143 | DMS to decimal degrees                 | K     | Implemented and example-tested | `coordinate`                |
| 144 | Map distance                           | K     | Implemented and example-tested | `map_scale`                 |
| 145 | Geographic distance units              | K     | Implemented and example-tested | `length`                    |
| 146 | Currency converter                     | L     | Implemented and example-tested | `currency`                  |
| 147 | Multi-currency converter               | L     | Implemented and example-tested | `currency`                  |
| 148 | Historical currency converter          | L     | Implemented and example-tested | `currency`                  |
| 149 | Currency minor units                   | L     | Implemented and example-tested | `currency_minor`            |
| 150 | International currency formatting      | L     | Implemented and example-tested | `currency_format`           |

## Platform requirements

- [x] Central unit and quantity registry with SI, metric, imperial, US customary and regional units.
- [x] Linear, affine, reciprocal and logarithmic conversion paths.
- [x] Context-dependent conversions that require density, molar mass, PPI, speed, scale or reference conditions.
- [x] Dimensional compatibility validation and readable errors.
- [x] Exact rational arithmetic with arbitrary precision.
- [x] Precision, significant figures, scientific notation and locale-aware display.
- [x] US/imperial gallon distinction, absolute temperature vs difference, decimal vs binary storage.
- [x] Universal natural-language conversion search (deterministic, no AI API).
- [x] Multi-unit, batch and conversion-table tools.
- [x] REST API, MCP, SDK and CLI exposure through the canonical registry.
- [x] Unit registry explorer (list, definition, factor).
- [x] Currency adapter with provider/date disclosure, caching and explicit failure handling.
- [x] Converter landing page with universal search, quick workspace, categories, popular pairs, favorites and recents.
- [x] Curated conversion-pair landing pages.
- [x] Marketing metadata for every capability.
- [x] Node unit/integration tests for every capability example plus round-trips and boundaries.
- [x] Playwright journeys for converter landing, length, cooking, number base and 320 px layout.
- [ ] Connected converter workflows (deferred; see PHASE_8_HANDOFF.md).
- [ ] Embeddable iframe widgets (deferred; see PHASE_8_HANDOFF.md).
- [ ] Real staging deployment verification (not authorized).
- [ ] Physical iOS/Android device verification (website-first phase).
