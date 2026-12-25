# Converter Benchmarks

Measured on 2026-12-22 with `scripts/converter-benchmarks.ts` on an idle machine.
These are **Node numbers**, not browser claims: Node v24.16.0, darwin/arm64,
20 runs per capability after one warm-up, average milliseconds per run.

| Capability                  | Id                              | Average ms |
| --------------------------- | ------------------------------- | ---------: |
| Wavelength                  | `b_wavelength`                  |     0.5239 |
| Frequency to wavelength     | `b_frequency_to_wavelength`     |     0.5165 |
| Photon energy               | `b_photon_energy`               |     0.4523 |
| Cups to grams               | `g_cups_to_grams`               |     0.3595 |
| Print dimensions            | `j_print_dimensions`            |     0.3542 |
| Material mass-to-volume     | `e_material_mass_to_volume`     |     0.3500 |
| Grams to cups               | `g_grams_to_cups`               |     0.3451 |
| Ingredient volume-to-weight | `g_ingredient_volume_to_weight` |     0.3439 |
| Material volume-to-mass     | `e_material_volume_to_mass`     |     0.3417 |
| Butter measurements         | `g_butter_measurements`         |     0.3362 |

Total across all 150 capabilities: **23.17 ms average per full catalog pass**
(about 0.15 ms per capability).

The slowest conversions are the ones that resolve several quantities and build
explanatory steps. Everything is far below an interactive threshold. Browser
timings were not measured; the Playwright journeys verify behavior, not speed.

Reproduce:

```bash
node --experimental-strip-types scripts/converter-benchmarks.ts
```
