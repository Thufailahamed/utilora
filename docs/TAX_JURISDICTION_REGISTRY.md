# Tax Jurisdiction Registry

The registry is versioned in `packages/calculator-engine/finance/tax.ts`. Every built-in rule records the country, tax year, effective date, official source, brackets, supported deductions, assumptions and last verification date. Custom brackets are user supplied and are never labelled as an official jurisdiction.

## United States federal, tax year 2025

- **Country:** United States
- **Tax year:** 2025
- **Effective date:** 2025-01-01
- **Last verified:** 2026-12-22
- **Official source:** IRS Revenue Procedure 2024-40 (brackets); IRS Publication 17 (2025) and Internal Revenue Bulletin 2025-45 (standard deduction after OBBBA); SSA 2025 COLA fact sheet (FICA wage base).
- **Supported deductions:** Pre-tax deductions (for example traditional retirement contributions); Standard deduction or user-entered itemized deductions
- **Assumptions:** Federal income tax and employee FICA only: no state or local tax, credits, dependents, self-employment tax, or alternative minimum tax. Pre-tax deductions reduce income tax but not Social Security or Medicare wages. The additional 0.9% Medicare tax threshold is based on filing status.

### Standard deduction

| Filing status      | Amount |
| ------------------ | -----: |
| single             | 15,750 |
| married jointly    | 31,500 |
| married separately | 15,750 |
| head of household  | 23,625 |

### Brackets

| Filing status      | Upper bound | Rate |
| ------------------ | ----------: | ---: |
| single             |      11,925 |  10% |
| single             |      48,475 |  12% |
| single             |     103,350 |  22% |
| single             |     197,300 |  24% |
| single             |     250,525 |  32% |
| single             |     626,350 |  35% |
| single             |    no limit |  37% |
| married jointly    |      23,850 |  10% |
| married jointly    |      96,950 |  12% |
| married jointly    |     206,700 |  22% |
| married jointly    |     394,600 |  24% |
| married jointly    |     501,050 |  32% |
| married jointly    |     751,600 |  35% |
| married jointly    |    no limit |  37% |
| married separately |      11,925 |  10% |
| married separately |      48,475 |  12% |
| married separately |     103,350 |  22% |
| married separately |     197,300 |  24% |
| married separately |     250,525 |  32% |
| married separately |     375,800 |  35% |
| married separately |    no limit |  37% |
| head of household  |      17,000 |  10% |
| head of household  |      64,850 |  12% |
| head of household  |     103,350 |  22% |
| head of household  |     197,300 |  24% |
| head of household  |     250,500 |  32% |
| head of household  |     626,350 |  35% |
| head of household  |    no limit |  37% |

Social Security: 6.2% up to 176,100 of wages.

Medicare: 1.45% with an additional 0.9% above the filing-status threshold (single 200,000, married jointly 250,000, married separately 125,000, head of household 200,000).

## United States federal, tax year 2026

- **Country:** United States
- **Tax year:** 2026
- **Effective date:** 2026-01-01
- **Last verified:** 2026-12-25
- **Official source:** IRS Revenue Procedure 2025-32 (brackets and standard deduction); IRS self-employment tax guidance (2026 Social Security wage base and Medicare thresholds).
- **Supported deductions:** Pre-tax deductions (for example traditional retirement contributions); Standard deduction or user-entered itemized deductions
- **Assumptions:** Federal income tax and employee FICA only: no state or local tax, credits, dependents or alternative minimum tax. Pre-tax deductions reduce income tax but not Social Security or Medicare wages. The additional 0.9% Medicare tax threshold is based on filing status.

### Standard deduction

| Filing status      | Amount |
| ------------------ | -----: |
| single             | 16,100 |
| married jointly    | 32,200 |
| married separately | 16,100 |
| head of household  | 24,150 |

### Brackets

| Filing status      | Upper bound | Rate |
| ------------------ | ----------: | ---: |
| single             |      12,400 |  10% |
| single             |      50,400 |  12% |
| single             |     105,700 |  22% |
| single             |     201,775 |  24% |
| single             |     256,225 |  32% |
| single             |     640,600 |  35% |
| single             |    no limit |  37% |
| married jointly    |      24,800 |  10% |
| married jointly    |     100,800 |  12% |
| married jointly    |     211,400 |  22% |
| married jointly    |     403,550 |  24% |
| married jointly    |     512,450 |  32% |
| married jointly    |     768,700 |  35% |
| married jointly    |    no limit |  37% |
| married separately |      12,400 |  10% |
| married separately |      50,400 |  12% |
| married separately |     105,700 |  22% |
| married separately |     201,775 |  24% |
| married separately |     256,225 |  32% |
| married separately |     384,350 |  35% |
| married separately |    no limit |  37% |
| head of household  |      17,700 |  10% |
| head of household  |      67,450 |  12% |
| head of household  |     105,700 |  22% |
| head of household  |     201,750 |  24% |
| head of household  |     256,200 |  32% |
| head of household  |     640,600 |  35% |
| head of household  |    no limit |  37% |

Social Security: 6.2% up to 184,500 of wages.

Medicare: 1.45% with an additional 0.9% above the filing-status threshold (single 200,000, married jointly 250,000, married separately 125,000, head of household 200,000).

## Custom brackets

Custom mode accepts `upper:rate` pairs separated by commas, semicolons or newlines, ending with `inf:rate`. The final bracket must be unbounded. Rates must be between 0 and 100 and upper bounds must increase. Custom mode applies no statutory contributions unless the user models them elsewhere.
