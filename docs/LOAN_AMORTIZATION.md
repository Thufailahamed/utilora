# Loan Amortization

Loan calculators share one recurrence in `packages/calculator-engine/finance/loans.ts`. The registry and UI never re-implement payment math.

## Payment formula

For principal `P`, periodic interest rate `i = APR / 100 / paymentsPerYear` and `n = years × paymentsPerYear` payments:

```
M = P × i / (1 − (1 + i)^−n)
```

For `i = 0`, the payment is simply `P / n`. The formula assumes a fixed rate, equal payments at the end of each period and no fees.

## Amortization recurrence

```
interest  = balance × i
principal = payment + extraPayment − interest
balance   = balance − principal
```

The final payment is clipped to the remaining balance. If the payment cannot cover the interest, the engine stops with a readable error instead of growing the balance forever. The schedule is bounded at **1,200 payments**.

## Example

A 12,000 loan at 0% over two years:

- payment: 12,000 / 24 = **500**
- total interest: **0**
- total paid: **12,000**
- first balance after payment: **11,500**

A 200,000 loan at 6% over 30 years has a principal-and-interest payment of approximately **1,199.10** per month. The exact result depends on the payment rounding convention; Utilora returns the formula value and rounds monetary outputs for display.

## Extra repayments

`amortization({ extraPayment })` adds the same extra amount to every payment, applied entirely to principal after interest. `earlyRepayment` compares:

- baseline interest and payments;
- accelerated interest and payments;
- interest saved;
- months saved;
- total extra paid.

A larger extra payment shortens the term and reduces total interest, but the result is still an estimate: lenders may apply prepayment penalties or different payment rules.

## Date-based schedules

The Loan Amortization calculator accepts an optional `YYYY-MM-DD` first-payment date. The CSV schedule then includes a date column. Dates advance by calendar month with a clamped day-of-month, using pure UTC arithmetic. No clock or time-zone-dependent “today” is read.

The schedule output is capped at 600 rows and 20,000 characters. For very long loans with extra payments, the summary and chart series remain available even though the CSV may be truncated.

## Refinancing

`refinance` computes the current and new payment, monthly savings, lifetime interest savings after closing costs and the break-even months:

```
break-even months = closing costs / monthly payment savings
```

If the new payment is not lower, the break-even is reported as zero months and the lifetime figure still includes closing costs.

## Credit cards

`creditCardPayoff` uses monthly compounding and the same recurrence. A payment at or below the monthly interest is rejected with a message to increase it. `creditCardTargetPayment` solves for the payment needed to clear a balance in a chosen number of months.

## Debt snowball and avalanche

Debt lines use `name, balance, APR, minimum payment`. Each month:

1. interest accrues on every balance;
2. minimum payments are made;
3. the extra budget goes to the target debt;
4. when a debt is cleared, its minimum rolls into the next target.

The snowball targets the smallest balance; the avalanche targets the highest APR. Both calculators also run the alternative method so the interest difference is real, not assumed. Limits: 20 debts and 1,200 months.

## Assumptions and limits

- Fixed interest rate for the whole term.
- Payments at the end of each period.
- No lender fees, escrow changes, rate resets, income-driven repayment or forgiveness unless the user models them.
- Results are estimates, not loan approvals or offers.
- The display rounds money; the stored result keeps double precision.

## Related calculators

- Universal Loan, Personal Loan, EMI, Auto Loan, Student Loan, Business Loan
- Loan Interest, Loan Affordability, Loan Comparison
- Early Loan Repayment, Loan Refinancing
- Credit Card Payoff, Debt Snowball, Debt Avalanche
- Mortgage and Mortgage Overpayment
