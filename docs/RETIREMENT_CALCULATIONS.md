# Retirement Calculations

Retirement tools separate three questions: how much is accumulated, how much income it might support and how long it lasts.

## Accumulation

`retirementProjection` grows current savings and monthly contributions to retirement age with a constant annual return, an annual fee and inflation:

```
savings = growthProjection(principal, contribution, net return, years)
real savings = savings / (1 + inflation)^years
```

Initial age, retirement age and retirement length are bounded. The calculator reports projected savings, today's purchasing power, total contributions, investment growth and the effective annual return. It also returns a sampled balance series and contribution series for the chart.

## Retirement income

```
annual withdrawal = nest egg × withdrawal rate
monthly withdrawal = annual / 12
```

The withdrawal rate is a planning assumption, not a safe-rate guarantee. The inflation-adjusted income is computed with the Fisher purchasing-power formula over the retirement length.

## Financial independence and FIRE

```
FI number = annual expenses / withdrawal rate
```

The FI calculator grows current savings at the **real return** (after inflation) and adds monthly contributions until the target is reached or 100 years pass. It returns the FI number, years and months to FI, projected balance, real return, a reached flag and a balance series.

FIRE applies a style multiplier to expenses:

| Style   | Multiplier |
| ------- | ---------: |
| Lean    |        70% |
| Regular |       100% |
| Fat     |       150% |

It then uses annual income minus expenses as the monthly contribution and reports the savings rate and projected FIRE age. The style labels describe different expense targets; they are not recommendations.

## Withdrawals

`retirementWithdrawal` models withdrawals at the **start** of each year:

```
withdraw
balance = (balance − withdrawal) × (1 + return)
withdrawal = withdrawal × (1 + inflation)
```

It reports the ending balance, total withdrawn, years lasted and whether the money lasted the full period. The balance series is included when it fits the chart limit.

`withdrawalDuration` repeats the same idea monthly, raising the withdrawal once a year with inflation. It is bounded at 1,200 months. If the balance is not depleted, the duration label says “Over 100 years” rather than pretending a precise date.

## Sequence-of-returns risk

A single constant-return path cannot show sequence risk. Two retirees with the same average return can have very different outcomes if poor returns arrive early in retirement. Treat the deterministic result as one arithmetic case, not a probability. Conservative, moderate and optimistic scenarios can be saved and compared in the finance workspace.

## Emergency reserves

`emergencyFund` multiplies essential monthly expenses by a target number of months and compares that target with current savings. If the monthly amount available is zero, the calculator reports `reachable: false` instead of an infinite duration.

## Assumptions and limits

- Constant returns, contributions and inflation; no market volatility path.
- No Social Security, pension, annuity, required minimum distribution or country-specific retirement account rules in the generic projection.
- Tax is not deducted unless an explicit tax input is supplied.
- Withdrawals are evaluated deterministically, not as a Monte Carlo success probability.
- Projections are hypothetical and can lose value; they are not a retirement plan or advice.

## Related calculators

- Retirement Savings, Retirement Income, Financial Independence, FIRE
- Retirement Withdrawal, Savings Withdrawal Duration, Emergency Fund
- Savings Goal, Monthly Savings Requirement, Investment Growth
