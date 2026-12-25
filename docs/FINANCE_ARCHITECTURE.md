# Finance Architecture

**Phase 10 · Utilora Finance**

Utilora Finance is a website-first financial calculator platform built on the existing calculator contract. It adds one shared financial engine, a 100-capability catalog, a Finance division in the registry, a finance-aware workspace and seven connected workflows. It does not create a parallel calculator system, a second design system or a separate execution runtime.

## Layers

| Layer                      | Location                                                                                | Responsibility                                                                                                                                |
| -------------------------- | --------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| Financial engine           | `packages/calculator-engine/finance/`                                                   | Pure time-value-of-money, loan, mortgage, retirement, stock, tax, business and personal-finance functions. No DOM, network, clock or storage. |
| Calculator specs           | `packages/calculator-engine/groups/finance-*.ts`                                        | Fields, outputs, formula metadata, examples and one `compute` per capability.                                                                 |
| Canonical catalog          | `packages/calculator-engine/finance/catalog.ts`                                         | Eight groups (A–H), 100 capabilities, routes and catalog assertions.                                                                          |
| Unified calculator catalog | `packages/calculator-engine/catalog.ts`                                                 | Combines the calculator-directory specs with `FINANCE_SPECS`.                                                                                 |
| Registry bridge            | `packages/tool-registry/calculator-tools/`                                              | Turns each spec into a typed registry tool in the `finance` category.                                                                         |
| Website workspace          | `apps/web/components/tool/`, `apps/web/components/finance/`                             | Inputs, sliders, result rendering, charts, scenarios, history and exports.                                                                    |
| Finance hub                | `apps/web/components/finance/finance-hub.tsx`                                           | Search, groups, popular tools, favorites, recents, collections and education on `/finance`.                                                   |
| Workflows                  | `packages/workflow-engine/index.ts`                                                     | Seven typed, budgeted, permission-scoped Finance workflows.                                                                                   |
| Platform surfaces          | `apps/api`, `apps/mcp-server`, `packages/cli`, `packages/sdk-typescript`, `sdks/python` | The same registry contracts through REST, MCP, CLI and SDK.                                                                                   |

## Request flow

1. The user opens `/finance/<slug>`.
2. The Next.js server resolves the tool from the canonical registry and passes a serialisable `ClientTool` plus `ToolUiConfig` to the workbench.
3. The workbench validates the form, then executes the tool through `@utilora/tool-runtime` in a local Web Worker when possible.
4. `@utilora/calculator-engine` runs the spec's pure `compute` function. The registry validates the output against the declared schema.
5. `CalculatorResult` formats money, percentages and metrics. `FinanceInsights` draws charts from the calculated series, offers saved scenarios and local history, and exports CSV, JSON or a PDF report.

No financial input is sent to Utilora during a browser calculation. API, MCP, SDK and CLI execution is a separate, explicit action.

## Division and topics

Finance tools are registered under the `finance` product category. Their topics map to the Finance subcategories:

| Topic         | Group coverage                             |
| ------------- | ------------------------------------------ |
| `investing`   | A. Investment and wealth                   |
| `loans`       | B. Loans and debt                          |
| `mortgages`   | C. Mortgages and real estate               |
| `savings`     | D. Savings tools                           |
| `retirement`  | D. Retirement tools                        |
| `stocks`      | E. Stocks and portfolio analysis           |
| `income-tax`  | F. Salary and tax                          |
| `business`    | G. Business and profitability              |
| `budgeting`   | H. Personal finance                        |
| `percentages` | F. VAT/sales tax and H. discount/tip/split |

The calculator-directory subcategory named `finance` remains for the legacy percentage calculator and for calculator-directory navigation. It is not the Finance division.

## Contracts

Every Finance capability is a `CalculatorSpec`:

- unique `id`, `slug` and formula `id`;
- `division: "finance"` and a Finance `topic`;
- typed fields with concrete defaults and bounds;
- declared outputs with kind, optional unit, display format and chart marker;
- a runnable example;
- one pure `compute`.

`defineCalculator` validates the shape and materialises defaults into the example. `assertCalculatorSpecs` executes every example and checks the declared output contract for finite numbers, integers, text, booleans, number lists and text lists.

## Precision and rate conventions

- Monetary display rounding uses `Decimal` half-even at the currency's minor unit.
- Stored values are IEEE-754 doubles for the calculator contract. The engine uses exact decimal arithmetic where the operation is additive or multiplicative and a number is only exposed at the boundary.
- A **nominal rate** is the quoted annual rate before compounding.
- An **effective annual rate (EAR)** includes compounding: `(1 + r/m)^m − 1`, or `e^r − 1` for continuous compounding.
- An **APR** on a loan is the nominal annual rate divided by payment periods for the payment formula; the effective rate is reported separately.
- An **investment return** is the change in value over a period. It is not a promise of future performance.
- The **real rate** uses the Fisher relationship: `(1 + nominal)/(1 + inflation) − 1`.

## Bounded work

All loops are bounded by input-independent limits: loans and cards stop at 1,200 payments, debt strategies at 1,200 months, retirement projections at 120 years, withdrawal durations at 1,200 months, chart series at 120 sampled points, debt lines at 20 and text-list portfolio lines at 100. Invalid or unreachable inputs fail with a readable error rather than returning `NaN` or `Infinity`.

## Platform exposure

Finance calculators are pure JavaScript and are exposed to:

- Web browser (the primary implemented surface);
- REST API / remote MCP;
- local MCP;
- CLI and SDK;
- iOS and Android declaratively, preserved for the deferred native roadmap.

They read no files, use no network and need no API key when run locally. Remote execution reuses the existing API authorisation, quota and credit rules.

## Related documents

- [FINANCIAL_ENGINE.md](FINANCIAL_ENGINE.md)
- [FINANCIAL_CALCULATOR_CATALOG.md](FINANCIAL_CALCULATOR_CATALOG.md)
- [FINANCE_CAPABILITY_MATRIX.md](FINANCE_CAPABILITY_MATRIX.md)
- [FINANCIAL_FORMULA_REFERENCES.md](FINANCIAL_FORMULA_REFERENCES.md)
- [LOAN_AMORTIZATION.md](LOAN_AMORTIZATION.md)
- [INVESTMENT_PROJECTIONS.md](INVESTMENT_PROJECTIONS.md)
- [RETIREMENT_CALCULATIONS.md](RETIREMENT_CALCULATIONS.md)
- [TAX_JURISDICTION_REGISTRY.md](TAX_JURISDICTION_REGISTRY.md)
- [FINANCIAL_DATA_PROVIDERS.md](FINANCIAL_DATA_PROVIDERS.md)
- [FINANCIAL_PRIVACY.md](FINANCIAL_PRIVACY.md)
- [FINANCE_MCP_INTEGRATION.md](FINANCE_MCP_INTEGRATION.md)
- [FINANCE_TEST_REPORT.md](FINANCE_TEST_REPORT.md)
- [PHASE_10_REPORT.md](PHASE_10_REPORT.md)
