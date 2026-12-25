# Financial Engine

`@utilora/calculator-engine/finance` is the shared, platform-neutral finance layer. Every Finance calculator calls it; the registry, website, API, MCP, SDK and CLI never re-implement its math.

## Modules

| Module          | Main exports                                                                                                                                                                                                                                                                    | Purpose                                                    |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------- |
| `types.ts`      | `CURRENCIES`, `CURRENCY_INFO`, `COMPOUNDING_OPTIONS`, `CONTRIBUTION_FREQUENCIES`, `PAYMENT_TIMINGS`, `AmortizationResult`, `DebtEntry`, guards and `sampleSeries`                                                                                                               | Shared vocabulary, validation and bounded series sampling. |
| `money.ts`      | `roundMoney`, `formatMoney`, `formatPercent`, `sumMoney`, `clamp`                                                                                                                                                                                                               | Exact display rounding and deterministic currency text.    |
| `rates.ts`      | `effectiveAnnualRate`, `nominalAnnualRate`, `periodicRateFromEffective`, `realRate`, `netOfFeeRate`, `annualPercentageRate`                                                                                                                                                     | Nominal, effective, periodic, real and fee-adjusted rates. |
| `tvm.ts`        | `growthProjection`, `futureValue`, `presentValue`, `requiredContribution`, `simpleInterest`, `compoundInterest`, `cagr`, `doublingTime`, `ruleOf72`, `inflationAdjustment`, `dollarCostAveraging`, `portfolioAllocation`                                                        | Time value of money, growth, inflation and allocation.     |
| `loans.ts`      | `loanPayment`, `effectiveLoanRate`, `remainingBalance`, `amortization`, `earlyRepayment`, `refinance`, `creditCardPayoff`, `creditCardTargetPayment`, `parseDebtLines`, `debtStrategy`, `loanAffordability`, `loanComparison`, `loanInterest`                                   | Amortization, payoff, refinance and debt strategies.       |
| `mortgage.ts`   | `mortgagePayment`, `mortgageAffordability`, `mortgageDownPayment`, `mortgageRefinance`, `mortgageOverpayment`, `rentVsBuy`, `rentalYield`, `rentalCashFlow`, `realEstateRoi`, `capRate`, `cashOnCash`, `propertyAppreciation`, `flipProfit`, `loanToValue`, `propertyBreakEven` | Home and property finance.                                 |
| `retirement.ts` | `retirementProjection`, `retirementIncome`, `financialIndependence`, `fireCalculator`, `retirementWithdrawal`, `savingsWithdrawalDuration`, `savingsGoal`, `monthlySavingsRequirement`, `emergencyFund`                                                                         | Accumulation, FI/FIRE and drawdown.                        |
| `stocks.ts`     | `stockProfit`, `averageSharePrice`, `stockReturn`, `dividendYield`, `dividendIncome`, `dividendReinvestment`, `priceEarningsRatio`, `earningsPerShare`, `portfolioReturn`, `portfolioRebalance`                                                                                 | Share, dividend and portfolio arithmetic.                  |
| `tax.ts`        | `TAX_JURISDICTIONS`, `progressiveTax`, `calculateIncomeTax`, `vatCalculator`, `salesTax`, `salaryBreakdown`, `hourlyToAnnual`, `annualToHourly`, `overtimePay`, `salaryIncrease`, `bonusCalculator`                                                                             | Versioned tax rules and payroll conversions.               |
| `business.ts`   | `grossProfit`, `netProfit`, `profitMargin`, `markup`, `breakEven`, `revenueCalculator`, `businessCashFlow`, `operatingMargin`, `ebitda`, `customerAcquisitionCost`, `customerLifetimeValue`, `ltvToCac`, `monthlyRecurringRevenue`, `annualRecurringRevenue`, `startupRunway`   | Profitability and unit economics.                          |
| `personal.ts`   | `monthlyBudget`, `expenseAllocation`, `discountCalculator`, `tipCalculator`, `billSplit`, `inflationCalculator`, `purchasingPower`, `netWorth`, `debtToIncome`, `costOfLivingComparison`                                                                                        | Everyday money arithmetic.                                 |
| `catalog.ts`    | `FINANCE_GROUPS`, `FINANCE_SPECS`, `FINANCE_CAPABILITIES`, `FINANCE_BY_ID`, `FINANCE_BY_SLUG`, `assertFinanceCatalog`                                                                                                                                                           | The canonical 100-capability catalog.                      |

## Rate conventions

- **Nominal annual rate:** quoted before compounding. The engine converts it to an effective annual rate with the selected compounding frequency.
- **Effective annual rate (EAR):** `(1 + r/m)^m − 1`, or `e^r − 1` for continuous compounding.
- **Periodic rate:** the rate for one payment or contribution period, derived from the EAR so compounding and payment frequency compose correctly.
- **APR on an amortizing loan:** the nominal annual rate divided by payments per year is used in the payment formula. The effective annual rate is reported separately.
- **Real rate:** the Fisher relationship `(1 + nominal)/(1 + inflation) − 1`.
- **Return:** a historical or hypothetical percentage change, never a promise.

## Money and rounding

`roundMoney` converts to `Decimal`, rounds half-even to the currency's minor unit and returns a number. `formatMoney` produces deterministic text such as `USD 1,234.50`; JPY uses zero decimals. The UI formats currency with `Intl.NumberFormat` using the selected currency and the same minor-unit convention. Display rounding never changes the stored double.

## Contributions and timing

`growthProjection` supports monthly, quarterly and annual contributions, beginning-of-period or end-of-period timing, an annual fee drag and any supported compounding frequency. Contributions use the effective annual rate converted to their own frequency. A zero rate reduces the annuity factor to the number of periods.

## Loan amortization

For principal `P`, periodic rate `i` and `n` payments:

```
payment = P × i / (1 − (1 + i)^−n)
```

When `i = 0`, `payment = P / n`. Each period charges `balance × i`, applies the payment plus any extra principal and reduces the balance. The final payment is clipped to the remaining balance. The full schedule is bounded at 1,200 payments and the month-by-month date column, when requested, uses pure UTC calendar arithmetic rather than the current clock.

## Retirement drawdowns

Withdrawals happen at the start of each period, then the remaining balance grows. Inflation increases the withdrawal. A constant return is assumed; sequence-of-returns risk is not modeled by a single deterministic path.

## Tax

`calculateIncomeTax` resolves a jurisdiction from the versioned registry, applies the selected filing status and standard or itemized deduction, walks progressive brackets and optionally adds Social Security and Medicare. Custom brackets use the same progressive walker but carry no statutory contributions and are labelled as user supplied.

## Validation and limits

- All numbers must be finite.
- Principal and property values must be positive where required.
- Rates above −100% and below practical ceilings are enforced.
- Loan and retirement horizons are capped.
- Text lists are capped (20 debts, 100 share/portfolio lots, 50 net-worth or rebalance lines).
- Chart series are sampled to at most 120 points.
- Invalid domains fail with a readable `Error`; the runtime converts it into a structured tool error.

## Boundaries

- IEEE-754 doubles back the calculator contract; exact decimal is used for money rounding and additive totals.
- The engine does not fetch market prices, exchange rates, inflation indices or tax data at runtime.
- No Monte Carlo, machine learning or personalized recommendation is used.
- Cost-of-living indices are user supplied.
- Built-in tax rules are federal-only for the listed jurisdiction and year.

## Related documents

- [FINANCIAL_FORMULA_REFERENCES.md](FINANCIAL_FORMULA_REFERENCES.md)
- [LOAN_AMORTIZATION.md](LOAN_AMORTIZATION.md)
- [INVESTMENT_PROJECTIONS.md](INVESTMENT_PROJECTIONS.md)
- [RETIREMENT_CALCULATIONS.md](RETIREMENT_CALCULATIONS.md)
- [TAX_JURISDICTION_REGISTRY.md](TAX_JURISDICTION_REGISTRY.md)
