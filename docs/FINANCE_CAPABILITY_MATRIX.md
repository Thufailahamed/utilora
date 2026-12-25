# Finance Capability Matrix

Generated from the catalog (104 capabilities). Every Finance calculator is pure and deterministic: no file input, no network, no clock, no randomness and no storage.

## Platforms and environments

| Capability                 | Value                                                                                                         |
| -------------------------- | ------------------------------------------------------------------------------------------------------------- |
| Registry category          | `finance`                                                                                                     |
| Registry platforms         | web, iOS, Android, API, remote MCP, local MCP, CLI, SDK                                                       |
| Runtime environments       | browser, native, node, worker                                                                                 |
| Side effects               | pure                                                                                                          |
| Network access             | none                                                                                                          |
| File access                | none                                                                                                          |
| Timeout                    | 10 seconds per execution                                                                                      |
| Input size                 | bounded numeric fields and text lists (20,000 characters per text field)                                      |
| Worker compatible          | yes                                                                                                           |
| Remote MCP / API           | yes, all eight groups are pure JavaScript                                                                     |
| Currencies                 | USD, EUR, GBP, AED, SAR, LKR, INR, SGD, AUD, CAD, MYR, JPY (labels and rounding; no exchange rate is applied) |
| Built-in tax jurisdictions | United States 2025, United States 2026 plus user-supplied custom brackets                                     |

## Per-capability contract

| ID  | Calculator                                 | Topic       | Inputs | Outputs | Formats           | Charts                                                     |
| --- | ------------------------------------------ | ----------- | -----: | ------: | ----------------- | ---------------------------------------------------------- |
| A1  | Investment Growth Calculator               | investing   |      8 |       7 | currency, percent | balanceSeries, contributionSeries                          |
| A2  | Compound Interest Calculator               | investing   |      5 |       5 | currency, percent | balanceSeries                                              |
| A3  | Simple Interest Calculator                 | investing   |      4 |       3 | currency          | —                                                          |
| A4  | Future Value Calculator                    | investing   |      5 |       3 | currency, percent | —                                                          |
| A5  | Present Value Calculator                   | investing   |      5 |       3 | currency, percent | —                                                          |
| A6  | Return on Investment Calculator            | investing   |      5 |       4 | percent, currency | —                                                          |
| A7  | Compound Annual Growth Rate Calculator     | investing   |      4 |       3 | percent, currency | —                                                          |
| A8  | Investment Doubling Time Calculator        | investing   |      1 |       3 | plain             | —                                                          |
| A9  | Rule of 72 Calculator                      | investing   |      1 |       3 | plain             | —                                                          |
| A10 | Regular Investment Contribution Calculator | investing   |      7 |       5 | currency          | balanceSeries, contributionSeries                          |
| A11 | Lump Sum Investment Calculator             | investing   |      5 |       4 | currency, percent | balanceSeries                                              |
| A12 | Dollar-Cost Averaging Calculator           | investing   |      3 |       8 | currency, percent | valueSeries                                                |
| A13 | Inflation-Adjusted Investment Calculator   | investing   |      6 |       4 | currency, percent | —                                                          |
| A14 | Investment Fee Impact Calculator           | investing   |      6 |       5 | currency, percent | —                                                          |
| A15 | Portfolio Allocation Calculator            | investing   |      6 |       7 | currency, percent | allocationLabels, allocationValues                         |
| B1  | Universal Loan Calculator                  | loans       |      6 |       6 | currency          | balanceSeries, interestSeries                              |
| B2  | Personal Loan Calculator                   | loans       |      5 |       5 | currency, percent | —                                                          |
| B3  | EMI Calculator                             | loans       |      4 |       4 | currency, percent | —                                                          |
| B4  | Auto Loan Calculator                       | loans       |      8 |       5 | currency          | —                                                          |
| B5  | Student Loan Calculator                    | loans       |      5 |       5 | currency          | —                                                          |
| B6  | Business Loan Calculator                   | loans       |      5 |       5 | currency          | —                                                          |
| B7  | Loan Amortization Calculator               | loans       |      6 |       8 | currency          | balanceSeries, interestSeries, principalSeries             |
| B8  | Loan Interest Calculator                   | loans       |      5 |       4 | currency, percent | —                                                          |
| B9  | Loan Affordability Calculator              | loans       |      7 |       3 | currency          | —                                                          |
| B10 | Loan Comparison Calculator                 | loans       |      6 |       7 | currency          | —                                                          |
| B11 | Early Loan Repayment Calculator            | loans       |      5 |       6 | currency          | baselineBalanceSeries, acceleratedBalanceSeries            |
| B12 | Loan Refinancing Calculator                | loans       |      7 |       5 | currency          | —                                                          |
| B13 | Credit Card Payoff Calculator              | loans       |      6 |       4 | currency          | —                                                          |
| B14 | Debt Snowball Calculator                   | loans       |      3 |       6 | currency          | —                                                          |
| B15 | Debt Avalanche Calculator                  | loans       |      3 |       6 | currency          | —                                                          |
| C1  | Mortgage Calculator                        | mortgages   |      9 |       9 | currency, percent | balanceSeries, interestSeries                              |
| C2  | Mortgage Affordability Calculator          | mortgages   |      8 |       4 | currency          | —                                                          |
| C3  | Mortgage Down Payment Calculator           | mortgages   |      6 |       6 | currency, percent | —                                                          |
| C4  | Mortgage Refinance Calculator              | mortgages   |      7 |       5 | currency          | —                                                          |
| C5  | Mortgage Overpayment Calculator            | mortgages   |      5 |       6 | currency          | baselineBalanceSeries, acceleratedBalanceSeries            |
| C6  | Rent vs Buy Calculator                     | mortgages   |     14 |       8 | currency          | —                                                          |
| C7  | Rental Yield Calculator                    | mortgages   |      5 |       5 | currency, percent | —                                                          |
| C8  | Rental Property Cash Flow Calculator       | mortgages   |      9 |       5 | currency, percent | —                                                          |
| C9  | Real Estate ROI Calculator                 | mortgages   |      6 |       4 | currency, percent | —                                                          |
| C10 | Capitalization Rate Calculator             | mortgages   |      3 |       2 | percent, currency | —                                                          |
| C11 | Cash-on-Cash Return Calculator             | mortgages   |      3 |       2 | percent           | —                                                          |
| C12 | Property Appreciation Calculator           | mortgages   |      4 |       3 | currency, percent | —                                                          |
| C13 | Property Flipping Profit Calculator        | mortgages   |      8 |       5 | currency, percent | —                                                          |
| C14 | Loan-to-Value Ratio Calculator             | mortgages   |      3 |       4 | percent, currency | —                                                          |
| C15 | Property Investment Break-Even Calculator  | mortgages   |      8 |       4 | currency, percent | —                                                          |
| D1  | Savings Growth Calculator                  | savings     |      7 |       5 | currency          | balanceSeries, contributionSeries                          |
| D2  | Savings Goal Calculator                    | savings     |      5 |       5 | currency          | —                                                          |
| D3  | Monthly Savings Requirement Calculator     | savings     |      5 |       4 | currency          | —                                                          |
| D4  | Emergency Fund Calculator                  | savings     |      5 |       5 | currency, percent | —                                                          |
| D5  | Retirement Savings Calculator              | retirement  |      8 |       8 | currency, percent | savingsSeries, contributionSeries                          |
| D6  | Retirement Income Calculator               | retirement  |      5 |       4 | currency          | —                                                          |
| D7  | Financial Independence Calculator          | retirement  |      7 |       7 | currency, percent | balanceSeries                                              |
| D8  | FIRE Calculator                            | retirement  |      9 |       9 | currency, percent | balanceSeries                                              |
| D9  | Retirement Withdrawal Calculator           | retirement  |      6 |       5 | currency          | balanceSeries                                              |
| D10 | Savings Withdrawal Duration Calculator     | retirement  |      5 |       7 | currency          | balanceSeries                                              |
| E1  | Stock Profit Calculator                    | stocks      |      5 |       5 | currency, percent | —                                                          |
| E2  | Stock Average Price Calculator             | stocks      |      2 |       4 | currency          | —                                                          |
| E3  | Stock Return Calculator                    | stocks      |      4 |       4 | percent, currency | —                                                          |
| E4  | Dividend Yield Calculator                  | stocks      |      3 |       2 | percent, currency | —                                                          |
| E5  | Dividend Income Calculator                 | stocks      |      4 |       5 | currency          | —                                                          |
| E6  | Dividend Reinvestment Calculator           | stocks      |      7 |       7 | currency, percent | valueSeries                                                |
| E7  | Price-to-Earnings Ratio Calculator         | stocks      |      3 |       3 | percent           | —                                                          |
| E8  | Earnings Per Share Calculator              | stocks      |      4 |       2 | currency          | —                                                          |
| E9  | Portfolio Return Calculator                | stocks      |      2 |       6 | percent           | —                                                          |
| E10 | Portfolio Rebalancing Calculator           | stocks      |      2 |       4 | currency, percent | —                                                          |
| F1  | Salary Calculator                          | income-tax  |      4 |       6 | currency          | —                                                          |
| F2  | Hourly to Annual Salary Calculator         | income-tax  |      6 |       4 | currency          | —                                                          |
| F3  | Annual to Hourly Salary Calculator         | income-tax  |      4 |       4 | currency          | —                                                          |
| F4  | Gross-to-Net Salary Calculator             | income-tax  |      9 |      15 | currency, percent | —                                                          |
| F5  | Overtime Pay Calculator                    | income-tax  |      5 |       4 | currency          | —                                                          |
| F6  | Salary Increase Calculator                 | income-tax  |      4 |       4 | currency, percent | —                                                          |
| F7  | Bonus Calculator                           | income-tax  |      4 |       4 | currency          | —                                                          |
| F8  | Income Tax Calculator                      | income-tax  |      9 |      11 | currency, percent | —                                                          |
| F9  | VAT Calculator                             | percentages |      4 |       3 | currency          | —                                                          |
| F10 | Sales Tax Calculator                       | percentages |      4 |       3 | currency          | —                                                          |
| G1  | Gross Profit Calculator                    | business    |      3 |       2 | currency, percent | —                                                          |
| G2  | Net Profit Calculator                      | business    |      6 |       3 | currency, percent | —                                                          |
| G3  | Profit Margin Calculator                   | business    |      3 |       2 | percent, currency | —                                                          |
| G4  | Markup Calculator                          | business    |      3 |       3 | currency, percent | —                                                          |
| G5  | Break-Even Point Calculator                | business    |      4 |       6 | currency, percent | unitSeries, profitSeries                                   |
| G6  | Revenue Calculator                         | business    |      5 |       5 | currency          | —                                                          |
| G7  | Business Cash Flow Calculator              | business    |      7 |       6 | currency          | cashFlowSeries                                             |
| G8  | Operating Margin Calculator                | business    |      3 |       2 | percent, currency | —                                                          |
| G9  | EBITDA Calculator                          | business    |      6 |       2 | currency          | —                                                          |
| G10 | Customer Acquisition Cost Calculator       | business    |      4 |       2 | currency          | —                                                          |
| G11 | Customer Lifetime Value Calculator         | business    |      4 |       3 | currency          | —                                                          |
| G12 | LTV-to-CAC Ratio Calculator                | business    |      3 |       2 | plain             | —                                                          |
| G13 | Monthly Recurring Revenue Calculator       | business    |      5 |       3 | currency          | —                                                          |
| G14 | Annual Recurring Revenue Calculator        | business    |      3 |       3 | currency          | —                                                          |
| G15 | Startup Cash Runway Calculator             | business    |      5 |       4 | currency          | cashSeries                                                 |
| H1  | Monthly Budget Calculator                  | budgeting   |     10 |       7 | currency, percent | expenseLabels, expenseValues                               |
| H2  | Expense Allocation Calculator              | budgeting   |      5 |       5 | currency          | allocationLabels, allocationValues                         |
| H3  | Discount Calculator                        | percentages |      5 |       7 | currency, percent | —                                                          |
| H4  | Tip Calculator                             | percentages |      5 |       5 | currency          | —                                                          |
| H5  | Bill Split Calculator                      | percentages |      6 |       4 | currency          | —                                                          |
| H6  | Inflation Calculator                       | budgeting   |      4 |       4 | currency, percent | —                                                          |
| H7  | Purchasing Power Calculator                | budgeting   |      4 |       3 | currency, percent | —                                                          |
| H8  | Net Worth Calculator                       | budgeting   |      3 |       8 | currency, percent | assetLabels, assetValues, liabilityLabels, liabilityValues |
| H9  | Debt-to-Income Ratio Calculator            | budgeting   |      3 |       3 | percent, currency | —                                                          |
| H10 | Cost of Living Comparison Calculator       | budgeting   |      4 |       4 | currency, percent | —                                                          |
| I1  | Freelance Tax Calculator                   | income-tax  |     10 |      13 | currency, percent | —                                                          |
| I2  | Solar Panel ROI Calculator                 | investing   |     12 |       9 | percent, currency | cumulativeSeries, labels                                   |
| I3  | Car Insurance Quote Comparison Calculator  | budgeting   |     12 |       6 | currency          | expectedCosts, labels                                      |
| I4  | SaaS Pricing Comparison Calculator         | business    |     19 |       6 | currency          | totals, labels                                             |

## Supported currencies

- USD
- EUR
- GBP
- AED
- SAR
- LKR
- INR
- SGD
- AUD
- CAD
- MYR
- JPY

## Built-in tax jurisdictions

| Jurisdiction                         | Tax year    | Effective  | Verified       | Source                                                                                                                                                                                 |
| ------------------------------------ | ----------- | ---------- | -------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| United States federal, tax year 2025 | 2025        | 2025-01-01 | 2026-12-22     | IRS Revenue Procedure 2024-40 (brackets); IRS Publication 17 (2025) and Internal Revenue Bulletin 2025-45 (standard deduction after OBBBA); SSA 2025 COLA fact sheet (FICA wage base). |
| United States federal, tax year 2026 | 2026        | 2026-01-01 | 2026-12-25     | IRS Revenue Procedure 2025-32 (brackets and standard deduction); IRS self-employment tax guidance (2026 Social Security wage base and Medicare thresholds).                            |
| Custom brackets (user supplied)      | User chosen | Immediate  | Not applicable | The user's own brackets and rates; never presented as official.                                                                                                                        |

## Known boundaries

- Monetary outputs use IEEE-754 arithmetic with exact-decimal display rounding; tax brackets and interest are calculated from the documented formulas.
- Projections assume constant returns and are hypothetical, not guarantees.
- Loan and mortgage results are estimates; lenders may use different compounding, fees, escrow and underwriting.
- Built-in tax rules are federal-only and exclude state, local and personal credits unless stated.
- Currency selection changes labels and minor-unit rounding only. It never invents an exchange rate.
- Cost-of-living indices are user supplied; no location index data is bundled.
