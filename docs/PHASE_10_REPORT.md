# Phase 10 Report

**Project:** Utilora
**Phase:** 10, Financial Calculator Platform
**Status:** Implemented and verified on the current tree
**Scope:** Website-first; native mobile development remains deferred

## Outcome

Phase 10 adds Utilora Finance: a shared financial engine, **100 financial capabilities** across the eight requested groups, a Finance division in the canonical registry, a finance-aware workspace, a `/finance` hub, saved scenarios and reports, seven connected workflows, and MCP/API/SDK/CLI exposure through the existing contracts.

The existing neutral-ink + lime theme, calculator runtime, registry and all previous functionality are preserved.

## Totals

| Measure                             |                                           Result |
| ----------------------------------- | -----------------------------------------------: |
| Implemented capabilities            |                                          **100** |
| Unique functional calculators       | **100** (100 unique formula ids; no alias pages) |
| Finance groups                      |                                      **8** (A–H) |
| Published Finance calculator pages  |                      **100** (`/finance/<slug>`) |
| Finance hub                         |                               **1** (`/finance`) |
| Populated Finance subcategory pages |                                           **10** |
| Finance workflow runner pages       |                                            **7** |
| Registry tools                      |                                          **778** |
| REST API tools                      |                                          **691** |
| Local MCP entries                   |                      **781** (778 + 3 discovery) |
| Remote MCP entries                  |                      **694** (691 + 3 discovery) |
| Web static pages                    |                                        **2,576** |
| Marketing metadata entries          |                                          **100** |

The 100 capabilities share engine functions, but each has its own stable id, slug, formula id, fields and declared outputs. Overlapping concepts such as investment growth, compound interest and future value are distinct user contracts built on the same time-value-of-money engine; no duplicate engine or thin alias tool was added.

## Shared financial engine

`@utilora/calculator-engine/finance` contains:

- time value of money and compound growth;
- interest, nominal/effective/periodic/real rates;
- cash-flow analysis;
- loan amortization and payoff strategies;
- investment returns and dollar-cost averaging;
- retirement accumulation, FI/FIRE and drawdowns;
- inflation adjustments;
- mortgage, rental and real-estate returns;
- business profitability and unit economics;
- progressive tax, payroll and VAT/sales-tax arithmetic;
- currency labels, money rounding and formatting;
- saved-scenario and chart-ready series support.

Monetary display rounding uses `Decimal` half-even at the currency minor unit. The engine distinguishes nominal rates, effective annual rates, APR-style loan periods, real returns and investment returns. Assumptions are stated on every calculator.

## Supported currencies

USD, EUR, GBP, AED, SAR, LKR, INR, SGD, AUD, CAD, MYR and JPY.

Currency selection changes labels and minor-unit rounding only. Ordinary finance calculations do not depend on a live exchange rate; the Phase 7 currency adapter is used only when a conversion tool explicitly requires a rate.

## Supported tax jurisdictions

| Jurisdiction          | Year        | Source                                                                 | Verification                 |
| --------------------- | ----------- | ---------------------------------------------------------------------- | ---------------------------- |
| United States federal | 2025        | IRS Rev. Proc. 2024-40; IRS Pub. 17 (2025); IRB 2025-45; SSA 2025 COLA | Last verified 2026-12-22     |
| Custom brackets       | User chosen | The user's own brackets and rates                                      | Not an official jurisdiction |

The US entry includes single, married filing jointly, married filing separately and head of household brackets and standard deductions, plus employee Social Security and Medicare. State/local taxes, credits, dependents, self-employment tax and AMT are excluded. No other country's brackets were invented or copied from a secondary source.

## Website experience

- `/finance` has search, 10 category filters, popular calculators, favorites, recents, five collections and original finance education.
- Each calculator page uses the shared calculator workbench with labelled inputs, currency selectors where money is involved, option labels, examples, formula, assumptions, limitations, privacy copy and FAQs.
- Finance number fields with bounds get an interactive slider. Slider changes rerun the calculation locally after a short debounce; typing stays explicit through the Calculate button.
- Results show currency/percentage-aware metrics.
- `FinanceInsights` renders line, bar and donut SVG charts from actual calculated series, with series toggles, SVG download and an accessible data table for every chart.
- Up to eight saved scenarios per calculator produce a comparison table and chart.
- Recent calculations are stored locally with a clear action and an option to reload their inputs.
- CSV and JSON exports cover the result; saved scenarios have their own CSV/JSON exports.
- PDF reports are generated locally by the shared PDF engine and include inputs, results, saved scenarios, formula, assumptions and the estimate disclaimer.
- The responsive layout was checked at desktop, tablet-ish 940/960 px and mobile 390/320 px widths.

## Interactive visualizations

Investment growth, compound interest, loan balances, principal-versus-interest, amortization series, income/expense allocation, portfolio allocation, retirement savings, business cash flow, break-even profit and scenario comparisons are supported by the chart data contracts. Every visualization uses calculated values; none uses decorative or fabricated data.

## Scenario comparison

Users can save conservative, moderate and optimistic runs (or any other inputs) as named scenarios. The comparison shows the primary metric across scenarios, a table of saved values and scenario-level CSV/JSON export. Scenarios and history stay in `localStorage` on the device and can be cleared.

## MCP, API, SDK and CLI compatibility

All 100 Finance tools are pure JavaScript and worker-compatible, so they are exposed on the web, REST API, remote MCP, local MCP, SDK and CLI surfaces. They declare the same platforms and environments as the shared registry contract. Representative canonical ids include `compound_interest`, `investment_growth`, `universal_loan`, `loan_amortization`, `loan_comparison`, `mortgage_calculator`, `rental_yield`, `retirement_savings`, `dividend_income`, `portfolio_return`, `profit_margin`, `break_even_point`, `startup_cash_runway` and `net_worth`.

Remote execution reuses the existing API-key scopes, rate limits, credits and idempotency. Finance tools have no file inputs, so they do not need R2 storage or jobs.

## Security and privacy

- Calculations are pure: no network, filesystem, clock, randomness or storage in the engine.
- Browser execution is local through the shared runtime; remote API/MCP is an explicit separate action.
- Confidential financial inputs are never logged. Execution metrics are payload-free.
- Saved scenarios and history are local-only, plainly disclosed as potentially sensitive and clearable.
- CSV exports neutralize spreadsheet formulas for text cells.
- PDF reports are generated locally from escaped HTML.
- No bank credentials, account connections or unauthorized banking integrations exist.
- Invalid domains fail with readable errors; the 498-spec mutation sweep confirms no non-finite or undeclared outputs for the catalog.

## Performance

`scripts/finance-benchmarks.ts` measured **57.68 ms** for a full 100-capability pass (25 runs per calculator after warm-up). The slowest calculator is Loan Comparison at **12.9998 ms** because it runs two complete amortizations; every calculator is far below the 10-second tool timeout. Charting is inline SVG with no heavy charting library.

## Marketing readiness

`docs/finance-marketing.json` contains 100 entries, each with the real-world question, demo inputs, the calculated expected result, primary output, video hook, tutorial title, social caption, visualization configuration and canonical URL. Ten flagship entries have hand-written questions. Videos are not recorded; no returns are promised and every entry carries a hypothetical-example disclosure.

## Verification

- `pnpm test`: **1,236 passed** in 29 files.
- Phase 10 Finance suite: **23 passed**.
- Typecheck, lint, format and boundary checks pass.
- Web build: **2,576 static pages**; admin build passes.
- `pnpm verify:workers` passes.
- Phase 10 Playwright: **6** Chrome desktop, **6** Chrome mobile, **12** Firefox + WebKit, with axe checks.
- All-tool layout sweep: **778/778** pages on desktop (1366/940 px) and **778/778** on mobile (390/320 px), in Chrome.
- Independent references verified compound interest, loan payments, zero-interest amortization, extra repayments, inflation, retirement withdrawals, decimal rounding, currency text, tax bracket boundaries and negative returns.

Full evidence is in [FINANCE_TEST_REPORT.md](FINANCE_TEST_REPORT.md).

## Remaining blockers and deferred functionality

- More tax jurisdictions require official, verified sources and are deferred.
- No live market-price, inflation or cost-of-living feed is bundled.
- Retirement projections are deterministic; sequence-of-returns risk is not modeled as a probability.
- The amortization table is exposed as CSV plus chart series; a richer paginated table is deferred.
- Chart interaction is keyboard-accessible through data tables and series toggles, but point-level hover is basic.
- Marketing videos are not recorded.
- Real staging deployment, physical mobile devices and a manual screen-reader audit remain unverified.

See [PHASE_11_HANDOFF.md](PHASE_11_HANDOFF.md) for the next steps.

## Homepage gallery update

The homepage and shared desktop header were refreshed. The gallery links to live categories and supports keyboard access and reduced motion. Chrome responsive and accessibility checks passed. See the [verification notes](PHASE_1_TEST_REPORT.md#homepage-gallery-verification) for build settings, test reruns and remaining browser coverage.
