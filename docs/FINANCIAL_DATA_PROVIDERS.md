# Financial Data Providers

Utilora Finance is deliberately calculation-first. It does not bundle live market prices, salaries, inflation indices, cost-of-living indices or exchange rates into ordinary calculators.

## Data used by the platform

| Data                                                         | Source                                                                        | Runtime behaviour                                                                                                |
| ------------------------------------------------------------ | ----------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| Tax brackets, standard deductions, statutory contributions   | Versioned jurisdiction registry built from official publications (see below)  | Static, versioned in code; no network call.                                                                      |
| Currency labels and minor units                              | `CURRENCY_INFO` in the Finance engine                                         | Static list of 12 common currencies. Selecting EUR changes the label and rounding, not the numeric amount.       |
| Exchange rates                                               | Phase 7 currency adapter, only when a conversion tool explicitly needs a rate | Provider and timestamp are part of the result; a provider failure is an error, never a fabricated fallback rate. |
| Inflation                                                    | User input                                                                    | No live CPI is fetched or implied.                                                                               |
| Cost-of-living indices                                       | User input                                                                    | The user must supply indices from one consistent source and base year.                                           |
| Salaries, rents, property values, portfolio values, expenses | User input                                                                    | Never fetched, guessed or benchmarked against invented averages.                                                 |
| Market prices and returns                                    | User input or hypothetical scenarios                                          | Clearly labelled as hypothetical; no guarantee is implied.                                                       |
| Bank accounts, card balances, credit scores                  | Not connected                                                                 | Utilora does not request bank credentials or perform unauthorized banking integrations.                          |

## Built-in tax sources

The US federal 2025 jurisdiction records:

- **Brackets:** IRS Revenue Procedure 2024-40.
- **Standard deduction:** IRS Publication 17 (2025) and Internal Revenue Bulletin 2025-45 (post-OBBBA amounts).
- **Social Security and Medicare:** SSA 2025 COLA fact sheet and IRS Publication 15 (2025).

Tax year 2025 is effective from 2025-01-01 and was last verified on 2026-12-22. These rules are federal-only. State and local taxes, credits, dependents, self-employment tax and many other personal circumstances are excluded. The calculator names the jurisdiction and year next to the result.

## No unnecessary paid services

Phase 10 does not require a paid market-data API, AI service, bank connection or credit-bureau integration. The calculations are pure arithmetic. Adding a live data provider later would require:

1. a legitimate provider with documented terms;
2. an explicit user-initiated request;
3. provider disclosure and a timestamp in every result;
4. secret handling outside the browser bundle and logs;
5. a graceful error path with no invented fallback;
6. privacy and cost review.

## Related documents

- [TAX_JURISDICTION_REGISTRY.md](TAX_JURISDICTION_REGISTRY.md)
- [FINANCIAL_PRIVACY.md](FINANCIAL_PRIVACY.md)
- [FINANCE_ARCHITECTURE.md](FINANCE_ARCHITECTURE.md)
