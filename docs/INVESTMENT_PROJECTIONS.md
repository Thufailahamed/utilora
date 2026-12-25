# Investment Projections

Investment calculators answer arithmetic questions about a **hypothetical constant return**. They do not forecast markets and they do not recommend a security or allocation.

## Growth with contributions

For a starting principal `P`, contribution `C`, periodic net return `i` and `n` contribution periods:

```
balance(n) = P(1 + i)^n + C × ((1 + i)^n − 1) / i
```

For beginning-of-period contributions the annuity term is multiplied by `(1 + i)`. When `i = 0`, the annuity factor is just `n` and the balance is `P + C × n`.

The engine derives `i` from the effective annual rate at the contribution frequency, so monthly contributions and quarterly compounding compose correctly.

## Nominal vs effective

A nominal rate is quoted before compounding. The effective annual rate is:

```
EAR = (1 + r/m)^m − 1
```

or `e^r − 1` for continuous compounding. The projection uses the EAR; the calculator reports the periodic rate and the effective rate alongside the nominal input.

## Fees

An annual fee is applied multiplicatively:

```
net return = (1 + gross return) / (1 + fee) − 1
```

The fee-impact calculator compares the ending balance with and without the fee, reports the dollar drag and the share of gross growth lost.

## Inflation

The real value of a nominal future balance is:

```
real value = nominal value / (1 + inflation)^years
```

Inflation is user supplied and held constant. The investment-growth and retirement calculators show both nominal and real values; they do not present a nominal balance as purchasing power.

## Dollar-cost averaging

The DCA calculator accepts a list of purchase prices and a fixed amount per period. It accumulates `amount / price` shares, reports the average cost and the final value at the last price, and compares that with investing the same total at the first price as a lump sum. Both outcomes are arithmetic on the supplied price path, not a recommendation of either method.

## Portfolio allocation

Allocation percentages must add to 100%. The dollar amount for each asset is `portfolio × percent / 100`. The calculator does not suggest an allocation.

## Scenario comparison

Every Finance result can be saved as a local scenario. Two or more saved scenarios produce a comparison table and a chart of the first metric. Changing an input and saving again is the supported way to compare conservative, moderate and optimistic returns or contributions.

## Assumptions

- The return is constant for the projection; real markets vary.
- Contributions are made at the selected frequency.
- Fees are a constant annual percentage of assets.
- Taxes are not deducted unless a tax input is explicitly supplied.
- Inflation is constant.
- No dividends, trading costs, slippage or sequence-of-returns effect is modeled in the basic projection.

## Responsible presentation

Every projection carries the disclaimer that returns are hypothetical and investments can lose value. A negative annual return is accepted; the engine does not fabricate a floor at zero. A projected balance is not a guaranteed future balance.

## Worked example

Invest 10,000 at a 7% effective annual return for 10 years with no contributions:

```
10,000 × 1.07^10 = 19,671.51
```

With monthly contributions of 500, the annuity term is added using the monthly equivalent of the same effective rate. The exact Utilora result is available in the calculator's reference example and marketing metadata.

## Related calculators

- Investment Growth, Compound Interest, Simple Interest, Future Value, Present Value
- Return on Investment, CAGR, Doubling Time, Rule of 72
- Regular Investment Contribution, Lump Sum Investment, Dollar-Cost Averaging
- Inflation-Adjusted Investment, Investment Fee Impact, Portfolio Allocation
- Retirement Savings, Retirement Income, Financial Independence, FIRE
