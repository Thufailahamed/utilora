# Finance Test Report

**Phase 10 · final verification**

## Results

| Check                                                                    | Result                                           |
| ------------------------------------------------------------------------ | ------------------------------------------------ |
| `pnpm test`                                                              | **1,236 passed** in 29 files                     |
| Phase 10 Finance suite (`tests/phase10-finance.test.ts`)                 | **23 passed**                                    |
| Calculator catalog/robustness suite (`tests/phase6-calculators.test.ts`) | **16 passed** across 498 calculator specs        |
| `pnpm typecheck`                                                         | Passed (25 tasks)                                |
| `pnpm lint`                                                              | Passed                                           |
| `pnpm format:check`                                                      | Passed                                           |
| `pnpm check:boundaries`                                                  | 26 packages, no leakage or cycles                |
| Web production build                                                     | **2,576 static pages**                           |
| Admin production build                                                   | Passed                                           |
| `pnpm verify:workers`                                                    | Passed (local D1 API + remote MCP Worker)        |
| Phase 10 Playwright, Chrome desktop                                      | **6 passed** (includes axe)                      |
| Phase 10 Playwright, Chrome mobile emulation                             | **6 passed** (includes axe)                      |
| Phase 10 Playwright, Firefox + WebKit                                    | **12 passed** (6 per engine, includes axe)       |
| All-tool desktop sweep                                                   | **778 / 778 pages** at 1366 and 940 px           |
| All-tool mobile sweep                                                    | **778 / 778 pages** at 390 and 320 px            |
| Finance benchmark                                                        | **57.68 ms** average full 100-capability pass    |
| Marketing metadata                                                       | **100 entries** with verified calculated outputs |

## What the Phase 10 suite covers

- Catalog: exactly 100 capabilities, eight groups with the requested 15/15/15/10/10/10/15/10 split, unique ids and slugs, all registered in the Finance division.
- Every Finance subcategory populated: investing, loans, mortgages, savings, retirement, stocks, income-tax, business, budgeting and percentages.
- Every Finance example executed through `@utilora/tool-runtime`.
- Every Finance tool has UI metadata; money outputs have a currency field.
- Seven Finance workflows validate and run to completion with their documented defaults.

## Independent financial references

| Calculation               | Reference                                                                                               |
| ------------------------- | ------------------------------------------------------------------------------------------------------- |
| Compound interest         | 10,000 at 5% nominal compounded monthly for 10 years = `10,000 × (1 + 0.05/12)^120` ≈ **16,470.09**     |
| Monthly compounding       | 1,000 at 12% for one year = `1,000 × 1.01^12` = **1,126.83**                                            |
| Continuous compounding    | 1,000 at 10% for two years = `1,000 × e^0.2` = **1,221.40**                                             |
| Loan payment              | 200,000 at 6% over 30 years ≈ **1,199.10/month**                                                        |
| Zero-interest loan        | 12,000 over two years = **500/month**, 24 payments, **0 interest**                                      |
| Extra repayment           | Adding 250/month shortens the term and lowers both total interest and total paid                        |
| Inflation                 | 1,000 at 3% for 10 years = **1,343.92 future cost**, **744.09 today's value**                           |
| Retirement recurrence     | 100,000, 10,000 withdrawn at the start of each year, 5% return, 10 years = **30,821.59** ending balance |
| Decimal rounding          | Half-even at the currency minor unit; `2.675 USD` → **2.68**, `1.005 USD` → **1.00**                    |
| Currency text             | `USD 1,234.50`; JPY uses no minor unit                                                                  |
| US tax boundary           | Single 10% bracket at 11,925 taxable = **1,192.50**; at 11,926 = **1,192.62**                           |
| Zero and negative returns | 1,000 at 0% with 100/month for 10 years = **13,000**; 10,000 at −10% for two years = **8,100**          |

The tests also exercise invalid inputs, debt-line parsing, custom tax brackets, business break-even, large values (1 billion principal), and the mutation sweep that rejects any non-finite or undeclared output.

## Browser coverage

The Phase 10 Playwright journeys cover:

- the `/finance` hub, search and group filter;
- currency-formatted results, charts, saved-scenario comparison, CSV download, chart SVG download and PDF report download;
- finance sliders;
- the US federal tax jurisdiction label and tax year;
- a Finance workflow in the website runner;
- 320 px overflow;
- axe scans on `/finance` and the compound interest page in Chrome desktop, Chrome mobile emulation, Firefox and WebKit.

The all-tool sweep checks every published workbench at two widths per project and confirms no page-level or panel overflow and a visible primary action. Firefox and WebKit cover the focused Phase 10 journeys and axe checks, not every tool page.

## Benchmark

`node --experimental-strip-types scripts/finance-benchmarks.ts` runs every capability 25 times after a warm-up:

| Group                                  | Average ms |
| -------------------------------------- | ---------: |
| A. Investment and wealth               |       1.81 |
| B. Loans and debt                      |      40.33 |
| C. Mortgages and real estate           |      14.14 |
| D. Savings and retirement              |       0.86 |
| E. Stocks and portfolio analysis       |       0.17 |
| F. Salary, income and tax              |       0.09 |
| G. Business and profitability          |       0.14 |
| H. Personal finance and everyday money |       0.15 |
| **Full 100-capability pass**           |  **57.68** |

Loan Comparison (two full amortizations) is the slowest single calculator at 12.9998 ms; all results are comfortably inside the 10-second tool timeout.

## Honest boundaries

- Physical mobile devices, a manual screen-reader audit and real staging deployment are not claimed.
- Tax coverage is US federal 2025 plus custom brackets; state/local taxes and credits are excluded.
- Market prices, exchange rates, inflation and cost-of-living data are user supplied or absent; no live feed is used.
- Retirement projections are deterministic constant-return paths, not Monte Carlo success probabilities.
- Marketing videos are not recorded; the 100 demonstration metadata entries are ready for production.

## Decision calculators (2026-12-25)

Added group I: `freelance_tax`, `solar_panel_roi`, `car_insurance_comparison`, `saas_pricing_comparison` (104 Finance capabilities). Added the `us-federal-2026` jurisdiction from IRS Rev. Proc. 2025-32; the 2026 wage base and self-employment rules come from irs.gov pages (the SSA page refused the request).

Passed: 1,944 Vitest tests, tool matrix 935/935, typecheck, boundaries, web and admin builds, `verify:workers`. The four new pages ran in Chrome, Firefox and WebKit at 1280 and 390 px with no horizontal overflow and no serious or critical axe findings.

Not clean:

- `e2e/phase10.spec.ts` (Chrome): 6 passed, 6 failed. The hub test expects the previous Finance hub, which a concurrent redesign replaced. The compound-interest chart and slider tests do not find `.finance-chart`; the redesign's files were changing during this run.
- `pnpm lint`: one error in `scripts/tech/examples.mjs`, not touched here.
- `pnpm format:check`: four documents not touched here.
- Not run: all-tool layout sweep, mobile export, physical devices, screen-reader pass, deployment.

Later the same day: the income tax and gross-to-net calculators now default to `us-federal-2026`. Rerun passed 1,944 Vitest tests, tool matrix 935/935, typecheck, boundaries and the web build. `e2e/phase10.spec.ts` (Chrome): 10 passed, 2 failed (the hub test still expects the previous Finance hub). The earlier chart and slider failures no longer occur.
