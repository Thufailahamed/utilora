# Finance MCP, API, SDK and CLI Integration

Finance calculators are ordinary registry tools, so they reuse the existing developer and agent infrastructure instead of adding a finance-specific server.

## Exposure

| Surface    | Finance availability                                            |
| ---------- | --------------------------------------------------------------- |
| Web app    | 100 pages under `/finance/<slug>` plus the `/finance` hub       |
| REST API   | All 100 are API-listed (pure JavaScript, worker-compatible)     |
| Remote MCP | All 100 are exposed                                             |
| Local MCP  | All 100 are exposed                                             |
| SDKs       | The generated TypeScript and Python tool contracts include them |
| CLI        | `utilora` can run them through the shared registry/runtime path |
| Workflows  | Seven finance workflows                                         |

Current platform totals after Phase 10: **778 registry tools**, **691 API-listed tools**, **781 local MCP entries** (778 tools + 3 discovery) and **694 remote MCP entries** (691 + 3 discovery).

## Representative tool ids

| Tool id                                      | Capability            | Primary output                                              |
| -------------------------------------------- | --------------------- | ----------------------------------------------------------- |
| `compound_interest`                          | Compound interest     | `totalBalance`, `interestEarned`, `effectiveAnnualRatePct`  |
| `investment_growth`                          | Investment growth     | `futureValue`, `investmentGrowth`, `inflationAdjustedValue` |
| `loan_payment` equivalents: `universal_loan` | Loan payment          | `monthlyPayment`, `totalInterest`, `totalPaid`              |
| `loan_amortization`                          | Amortization schedule | `schedule`, `balanceSeries`, `interestSeries`               |
| `loan_comparison`                            | Compare loans         | `paymentA`, `paymentB`, `interestDifference`                |
| `mortgage_calculator`                        | Mortgage              | `monthlyPayment`, `totalInterest`, `ltvPct`                 |
| `rental_yield`                               | Rental yield          | `grossYieldPct`, `netYieldPct`                              |
| `retirement_savings`                         | Retirement savings    | `projectedSavings`, `inflationAdjustedSavings`              |
| `dividend_income`                            | Dividend income       | `annualIncome`, `perPayment`                                |
| `portfolio_return`                           | Portfolio return      | `portfolioReturnPct`                                        |
| `profit_margin`                              | Profit margin         | `marginPct`                                                 |
| `break_even_point`                           | Break-even            | `breakEvenUnits`, `breakEvenRevenue`                        |
| `startup_cash_runway`                        | Cash runway           | `runwayMonths`, `runwayLabel`                               |
| `net_worth`                                  | Net worth             | `netWorth`, `totalAssets`, `totalLiabilities`               |

Tool names in the brief such as “calculate_compound_interest” map to these stable canonical ids. No duplicate alias tools are registered.

## Typed contracts

Every tool declares a Zod input and output schema generated from its `CalculatorSpec`:

- Inputs: numbers, booleans, bounded text and enumerations for currency, compounding, timing, filing status and jurisdiction.
- Outputs: numbers, integers, text, booleans, bounded number arrays and bounded text arrays.
- Money outputs carry a `currency` input and a display format; the numeric value is not converted by a hidden exchange rate.
- Tax outputs include the jurisdiction name and tax year.

Example API call:

```bash
curl -X POST "https://api.utilora.com/api/v1/tools/compound_interest/execute" \
  -H "Authorization: Bearer $UTILORA_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"principal":10000,"annualRate":5,"years":10,"compounding":"monthly","currency":"USD"}'
```

The exact host, key format and response envelope are documented in the API reference for the deployed environment. Local MCP uses the same tool id and input object.

## Discovery

- `GET /api/v1/tools` lists API tools.
- `GET /api/v1/tools/:id` returns one tool's metadata.
- `POST /api/v1/tools/search` searches tools.
- `POST /api/v1/tools/:id/execute` runs one tool.
- MCP clients call `tools/list` and `tools/call` with the same ids and arguments.

## Authorisation, quotas and accounting

Remote Finance execution reuses the existing API-key scopes, rate limits, credits and idempotency. Local browser, local MCP, CLI and SDK execution does not need a remote API key. Finance tools have no file inputs, so no R2 upload or job is involved.

## Logging and confidentiality

The platform does not log confidential financial inputs. Metrics are payload-free (tool id, duration, state). The caller is responsible for what it sends to a remote API and for protecting its key and client.

## Workflows

Seven typed workflows are registered in the workflow engine and runnable in the website:

1. `finance-budget-invest-retire`
2. `finance-property-investment`
3. `finance-loan-repayment-plan`
4. `finance-salary-emergency-fund`
5. `finance-business-plan`
6. `finance-unit-economics`
7. `finance-dividend-reinvestment`

Each declares budgets and a permission allow-list of the tools it may call.

## Environment truth

All Finance calculators are pure JavaScript, so they may run in browser, Node and Worker environments according to the shared registry contract. Native mobile declarations are preserved but native development is deferred. No Finance calculator needs a network, file, clock or random source.

## Related documents

- [FINANCE_ARCHITECTURE.md](FINANCE_ARCHITECTURE.md)
- [FINANCIAL_PRIVACY.md](FINANCIAL_PRIVACY.md)
- [../docs/DEVELOPER_API.md](DEVELOPER_API.md)
