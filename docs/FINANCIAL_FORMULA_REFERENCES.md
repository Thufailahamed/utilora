# Financial Formula References

Generated from 104 Finance calculator specs. Each entry records the expression, variables, assumptions and source used by the engine.

## A. Investment and wealth

### A1 Investment Growth Calculator

- **Calculator id:** `investment_growth`
- **Formula id:** `finance.investment_growth`
- **Expression:** `FV = P(1+i)^n + C[((1+i)^n − 1)/i](1+i if due)`
- **Variables:** P = starting investment, C = contribution, i = periodic net return, n = periods.
- **Assumptions:** The annual return and fee are constant for the whole projection. Contributions are made at the selected frequency. Projections are hypothetical, assume a constant return, and are not guaranteed. Investments can lose value; actual returns vary.
- **Source:** Standard future-value annuity formula
- **Route:** `/finance/investment-growth`

### A2 Compound Interest Calculator

- **Calculator id:** `compound_interest`
- **Formula id:** `finance.compound_interest`
- **Expression:** `A = P(1 + r/n)^(nt), or A = Pe^(rt) for continuous compounding`
- **Variables:** P = principal, r = nominal annual rate, n = periods per year, t = years.
- **Assumptions:** No contributions or withdrawals are made. The nominal annual rate is converted to an effective annual rate for the projection. Projections are hypothetical, assume a constant return, and are not guaranteed. Investments can lose value; actual returns vary.
- **Source:** Standard compound-interest formula
- **Route:** `/finance/compound-interest`

### A3 Simple Interest Calculator

- **Calculator id:** `simple_interest`
- **Formula id:** `finance.simple_interest`
- **Expression:** `I = P × r × t; A = P + I`
- **Variables:** P = principal, r = annual rate as a decimal, t = years.
- **Assumptions:** Interest is not reinvested.
- **Source:** Standard simple-interest formula
- **Route:** `/finance/simple-interest`

### A4 Future Value Calculator

- **Calculator id:** `future_value`
- **Formula id:** `finance.future_value`
- **Expression:** `FV = PV(1 + i)^n`
- **Variables:** PV = present value, i = periodic rate, n = periods.
- **Assumptions:** No additional contributions. Projections are hypothetical, assume a constant return, and are not guaranteed. Investments can lose value; actual returns vary.
- **Source:** Time-value-of-money future value
- **Route:** `/finance/future-value`

### A5 Present Value Calculator

- **Calculator id:** `present_value`
- **Formula id:** `finance.present_value`
- **Expression:** `PV = FV / (1 + i)^n`
- **Variables:** FV = future value, i = periodic rate, n = periods.
- **Assumptions:** The discount rate is constant. The future amount is certain only for the arithmetic; real returns are uncertain.
- **Source:** Time-value-of-money present value
- **Route:** `/finance/present-value`

### A6 Return on Investment Calculator

- **Calculator id:** `return_on_investment`
- **Formula id:** `finance.roi`
- **Expression:** `ROI = (final − initial − costs) / (initial + costs) × 100`
- **Assumptions:** Final value is before any taxes not entered as costs. Annualized ROI assumes the gain is distributed evenly over the holding period.
- **Source:** Standard return-on-investment definition
- **Route:** `/finance/return-on-investment`

### A7 Compound Annual Growth Rate Calculator

- **Calculator id:** `cagr_calculator`
- **Formula id:** `finance.cagr`
- **Expression:** `CAGR = (ending / beginning)^(1/years) − 1`
- **Assumptions:** The beginning value must be positive. The ending value must not be negative.
- **Source:** Standard compound annual growth rate
- **Route:** `/finance/compound-annual-growth-rate`

### A8 Investment Doubling Time Calculator

- **Calculator id:** `doubling_time`
- **Formula id:** `finance.doubling_time`
- **Expression:** `t = ln(2) / ln(1 + r)`
- **Assumptions:** The return is positive and constant. Projections are hypothetical, assume a constant return, and are not guaranteed. Investments can lose value; actual returns vary.
- **Source:** Compound growth with a constant rate
- **Route:** `/finance/doubling-time`

### A9 Rule of 72 Calculator

- **Calculator id:** `rule_of_72`
- **Formula id:** `finance.rule_of_72`
- **Expression:** `approximate years = 72 / annual return percent`
- **Assumptions:** A mental-math approximation; accuracy varies with the rate.
- **Source:** Rule of 72 approximation
- **Route:** `/finance/rule-of-72`

### A10 Regular Investment Contribution Calculator

- **Calculator id:** `regular_investment_contribution`
- **Formula id:** `finance.regular_contribution`
- **Expression:** `FV = C[((1+i)^n − 1)/i](1+i if beginning)`
- **Assumptions:** The contribution and return stay constant. Projections are hypothetical, assume a constant return, and are not guaranteed. Investments can lose value; actual returns vary.
- **Source:** Future value of an ordinary annuity / annuity due
- **Route:** `/finance/regular-investment-contribution`

### A11 Lump Sum Investment Calculator

- **Calculator id:** `lump_sum_investment`
- **Formula id:** `finance.lump_sum`
- **Expression:** `FV = P(1 + i)^n`
- **Assumptions:** No contributions or withdrawals. Projections are hypothetical, assume a constant return, and are not guaranteed. Investments can lose value; actual returns vary.
- **Source:** Compound growth of a lump sum
- **Route:** `/finance/lump-sum-investment`

### A12 Dollar-Cost Averaging Calculator

- **Calculator id:** `dollar_cost_averaging`
- **Formula id:** `finance.dca`
- **Expression:** `shares = Σ(amount / price); average cost = invested / shares`
- **Assumptions:** The same amount is invested each period. Prices are user supplied; the last price values the final holding. Projections are hypothetical, assume a constant return, and are not guaranteed. Investments can lose value; actual returns vary.
- **Source:** Arithmetic mean cost of periodic purchases
- **Route:** `/finance/dollar-cost-averaging`

### A13 Inflation-Adjusted Investment Calculator

- **Calculator id:** `inflation_adjusted_investment`
- **Formula id:** `finance.inflation_adjusted_investment`
- **Expression:** `real value = nominal value / (1 + inflation)^years`
- **Assumptions:** Inflation is constant and compounds annually. The nominal projection uses a constant return. Projections are hypothetical, assume a constant return, and are not guaranteed. Investments can lose value; actual returns vary.
- **Source:** Fisher purchasing-power relationship
- **Route:** `/finance/inflation-adjusted-investment`

### A14 Investment Fee Impact Calculator

- **Calculator id:** `investment_fee_impact`
- **Formula id:** `finance.fee_impact`
- **Expression:** `net return = (1 + gross)/(1 + fee) − 1`
- **Assumptions:** The fee is charged as a percentage of assets every year. Returns before fees are constant. Projections are hypothetical, assume a constant return, and are not guaranteed. Investments can lose value; actual returns vary.
- **Source:** Multiplicative net-of-fee return
- **Route:** `/finance/investment-fee-impact`

### A15 Portfolio Allocation Calculator

- **Calculator id:** `portfolio_allocation`
- **Formula id:** `finance.portfolio_allocation`
- **Expression:** `asset value = portfolio × target percent / 100`
- **Assumptions:** Targets are user chosen and must add to 100%. This is arithmetic, not a recommendation of any asset mix.
- **Source:** Percentage allocation arithmetic
- **Route:** `/finance/portfolio-allocation`

## B. Loans and debt

### B1 Universal Loan Calculator

- **Calculator id:** `universal_loan`
- **Formula id:** `finance.universal_loan`
- **Expression:** `M = P i / (1 − (1 + i)^−n)`
- **Variables:** P = principal, i = periodic rate, n = number of payments.
- **Assumptions:** Fixed rate for the whole term. This is an estimate using a fixed rate and regular payments. Lender fees, escrow, rate changes and approval criteria may produce different terms.
- **Source:** Standard amortizing loan payment formula
- **Route:** `/finance/universal-loan`

### B2 Personal Loan Calculator

- **Calculator id:** `personal_loan`
- **Formula id:** `finance.personal_loan`
- **Expression:** `payment = amortized payment; total cost = payments + fee`
- **Assumptions:** The fee is paid upfront and does not change the payment. This is an estimate using a fixed rate and regular payments. Lender fees, escrow, rate changes and approval criteria may produce different terms.
- **Source:** Amortizing loan payment plus upfront fee arithmetic
- **Route:** `/finance/personal-loan`

### B3 EMI Calculator

- **Calculator id:** `emi_calculator`
- **Formula id:** `finance.emi`
- **Expression:** `EMI = P i (1 + i)^n / ((1 + i)^n − 1)`
- **Assumptions:** Fixed rate and equal monthly payments. This is an estimate using a fixed rate and regular payments. Lender fees, escrow, rate changes and approval criteria may produce different terms.
- **Source:** Standard EMI / amortizing payment formula
- **Route:** `/finance/emi`

### B4 Auto Loan Calculator

- **Calculator id:** `auto_loan`
- **Formula id:** `finance.auto_loan`
- **Expression:** `amount financed = price + tax + fees − down − trade-in`
- **Assumptions:** Sales tax is applied to the price after trade-in and before down payment. Dealer fees are financed with the loan. This is an estimate using a fixed rate and regular payments. Lender fees, escrow, rate changes and approval criteria may produce different terms.
- **Source:** Amortizing loan arithmetic for vehicle finance
- **Route:** `/finance/auto-loan`

### B5 Student Loan Calculator

- **Calculator id:** `student_loan`
- **Formula id:** `finance.student_loan`
- **Expression:** `payment = amortized payment; compare with extra principal`
- **Assumptions:** Standard fixed-rate repayment. This is an estimate using a fixed rate and regular payments. Lender fees, escrow, rate changes and approval criteria may produce different terms.
- **Source:** Amortizing loan payment formula
- **Route:** `/finance/student-loan`

### B6 Business Loan Calculator

- **Calculator id:** `business_loan`
- **Formula id:** `finance.business_loan`
- **Expression:** `payment = amortized payment; net proceeds = principal − fee`
- **Assumptions:** Fixed rate; the fee is deducted from proceeds. This is an estimate using a fixed rate and regular payments. Lender fees, escrow, rate changes and approval criteria may produce different terms.
- **Source:** Amortizing loan arithmetic
- **Route:** `/finance/business-loan`

### B7 Loan Amortization Calculator

- **Calculator id:** `loan_amortization`
- **Formula id:** `finance.loan_amortization`
- **Expression:** `interest = balance × i; principal = payment + extra − interest`
- **Assumptions:** Payments are applied at the end of each period. Dates advance by calendar month from the optional start date. This is an estimate using a fixed rate and regular payments. Lender fees, escrow, rate changes and approval criteria may produce different terms.
- **Source:** Standard amortization recurrence
- **Route:** `/finance/loan-amortization`

### B8 Loan Interest Calculator

- **Calculator id:** `loan_interest`
- **Formula id:** `finance.loan_interest`
- **Expression:** `total interest = total payments − principal`
- **Assumptions:** Fixed rate, no fees. This is an estimate using a fixed rate and regular payments. Lender fees, escrow, rate changes and approval criteria may produce different terms.
- **Source:** Amortizing loan identity
- **Route:** `/finance/loan-interest`

### B9 Loan Affordability Calculator

- **Calculator id:** `loan_affordability`
- **Formula id:** `finance.loan_affordability`
- **Expression:** `max loan = PV(max payment, i, n)`
- **Assumptions:** Lenders use their own underwriting and may count debts differently. The DTI limit is a user choice, not an approval criterion.
- **Source:** Present value of an annuity
- **Route:** `/finance/loan-affordability`

### B10 Loan Comparison Calculator

- **Calculator id:** `loan_comparison`
- **Formula id:** `finance.loan_comparison`
- **Expression:** `compare amortized payments and total interest for offer A and B`
- **Assumptions:** Same principal; fees are not included. This is an estimate using a fixed rate and regular payments. Lender fees, escrow, rate changes and approval criteria may produce different terms.
- **Source:** Amortizing loan arithmetic
- **Route:** `/finance/loan-comparison`

### B11 Early Loan Repayment Calculator

- **Calculator id:** `early_loan_repayment`
- **Formula id:** `finance.early_repayment`
- **Expression:** `compare baseline amortization with extra principal`
- **Assumptions:** The extra amount is paid every period and applied to principal. No prepayment penalty. This is an estimate using a fixed rate and regular payments. Lender fees, escrow, rate changes and approval criteria may produce different terms.
- **Source:** Amortization with additional principal
- **Route:** `/finance/early-loan-repayment`

### B12 Loan Refinancing Calculator

- **Calculator id:** `loan_refinancing`
- **Formula id:** `finance.loan_refinancing`
- **Expression:** `break-even months = closing costs / monthly savings`
- **Assumptions:** The new loan replaces the remaining balance. Closing costs are paid upfront. This is an estimate using a fixed rate and regular payments. Lender fees, escrow, rate changes and approval criteria may produce different terms.
- **Source:** Amortizing loan comparison
- **Route:** `/finance/loan-refinancing`

### B13 Credit Card Payoff Calculator

- **Calculator id:** `credit_card_payoff`
- **Formula id:** `finance.credit_card_payoff`
- **Expression:** `payment = B i / (1 − (1 + i)^−n) for a target month count`
- **Assumptions:** No new charges are added. The APR is fixed and interest compounds monthly.
- **Source:** Standard credit-card amortization
- **Route:** `/finance/credit-card-payoff`

### B14 Debt Snowball Calculator

- **Calculator id:** `debt_snowball`
- **Formula id:** `finance.debt_snowball`
- **Expression:** `target the smallest balance; roll over each freed minimum`
- **Assumptions:** One line per debt: name, balance, APR, minimum payment. The extra budget is paid every month and no new borrowing is added.
- **Source:** Debt snowball allocation method
- **Route:** `/finance/debt-snowball`

### B15 Debt Avalanche Calculator

- **Calculator id:** `debt_avalanche`
- **Formula id:** `finance.debt_avalanche`
- **Expression:** `target the highest APR; roll over each freed minimum`
- **Assumptions:** One line per debt: name, balance, APR, minimum payment. The extra budget is paid every month and no new borrowing is added.
- **Source:** Debt avalanche allocation method
- **Route:** `/finance/debt-avalanche`

## C. Mortgages and real estate

### C1 Mortgage Calculator

- **Calculator id:** `mortgage_calculator`
- **Formula id:** `finance.mortgage`
- **Expression:** `M = P i / (1 − (1 + i)^−n) + tax + insurance + HOA + PMI`
- **Assumptions:** Fixed rate for the full term. Taxes and insurance are entered as annual amounts and divided by 12. This is an estimate using a fixed rate and regular payments. Lender fees, escrow, rate changes and approval criteria may produce different terms.
- **Source:** Amortizing mortgage payment
- **Route:** `/finance/mortgage`

### C2 Mortgage Affordability Calculator

- **Calculator id:** `mortgage_affordability`
- **Formula id:** `finance.mortgage_affordability`
- **Expression:** `max price = PV(max housing payment) + down payment`
- **Assumptions:** The DTI cap and ownership costs are user supplied. Lenders apply their own underwriting standards.
- **Source:** Present value of an annuity
- **Route:** `/finance/mortgage-affordability`

### C3 Mortgage Down Payment Calculator

- **Calculator id:** `mortgage_down_payment`
- **Formula id:** `finance.mortgage_down_payment`
- **Expression:** `down = price × percent; cash = down + closing costs`
- **Assumptions:** Closing costs are a percentage of price. This is an estimate using a fixed rate and regular payments. Lender fees, escrow, rate changes and approval criteria may produce different terms.
- **Source:** Percentage arithmetic plus amortizing payment
- **Route:** `/finance/mortgage-down-payment`

### C4 Mortgage Refinance Calculator

- **Calculator id:** `mortgage_refinance`
- **Formula id:** `finance.mortgage_refinance`
- **Expression:** `break-even = closing costs / monthly payment savings`
- **Assumptions:** The new mortgage replaces the remaining balance. This is an estimate using a fixed rate and regular payments. Lender fees, escrow, rate changes and approval criteria may produce different terms.
- **Source:** Amortizing mortgage comparison
- **Route:** `/finance/mortgage-refinance`

### C5 Mortgage Overpayment Calculator

- **Calculator id:** `mortgage_overpayment`
- **Formula id:** `finance.mortgage_overpayment`
- **Expression:** `compare baseline and accelerated amortization`
- **Assumptions:** Extra principal is paid every month. No prepayment penalty. This is an estimate using a fixed rate and regular payments. Lender fees, escrow, rate changes and approval criteria may produce different terms.
- **Source:** Amortization with additional principal
- **Route:** `/finance/mortgage-overpayment`

### C6 Rent vs Buy Calculator

- **Calculator id:** `rent_vs_buy`
- **Formula id:** `finance.rent_vs_buy`
- **Expression:** `net buy cost = cash out − net sale proceeds; compare with rent paid`
- **Assumptions:** Mortgage rate, rent growth, appreciation and maintenance are constant. The comparison is arithmetic over a chosen horizon, not a prediction or recommendation. This is an estimate using a fixed rate and regular payments. Lender fees, escrow, rate changes and approval criteria may produce different terms.
- **Source:** Net-cost rent-versus-buy model
- **Route:** `/finance/rent-vs-buy`

### C7 Rental Yield Calculator

- **Calculator id:** `rental_yield`
- **Formula id:** `finance.rental_yield`
- **Expression:** `net yield = (rent × 12 × (1 − vacancy) − expenses) / price`
- **Assumptions:** Expenses exclude mortgage principal and interest. No purchase costs are included unless entered as expenses.
- **Source:** Rental yield definition
- **Route:** `/finance/rental-yield`

### C8 Rental Property Cash Flow Calculator

- **Calculator id:** `rental_cash_flow`
- **Formula id:** `finance.rental_cash_flow`
- **Expression:** `cash flow = rent × (1 − vacancy) − mortgage − operating costs`
- **Assumptions:** The mortgage payment is the full principal-and-interest amount. Management is a percentage of effective rent.
- **Source:** Cash-flow arithmetic for rental property
- **Route:** `/finance/rental-cash-flow`

### C9 Real Estate ROI Calculator

- **Calculator id:** `real_estate_roi`
- **Formula id:** `finance.real_estate_roi`
- **Expression:** `ROI = (cash flow + appreciation − sale costs) / initial cash`
- **Assumptions:** Appreciation is entered as a total dollar gain for the holding period. Financing equity changes are not included beyond the entered appreciation.
- **Source:** Cash-on-cash style return definition
- **Route:** `/finance/real-estate-roi`

### C10 Capitalization Rate Calculator

- **Calculator id:** `capitalization_rate`
- **Formula id:** `finance.cap_rate`
- **Expression:** `cap rate = NOI / property value × 100`
- **Assumptions:** NOI excludes mortgage payments, income tax and capital improvements.
- **Source:** Capitalization rate definition
- **Route:** `/finance/capitalization-rate`

### C11 Cash-on-Cash Return Calculator

- **Calculator id:** `cash_on_cash_return`
- **Formula id:** `finance.cash_on_cash`
- **Expression:** `cash-on-cash = annual pre-tax cash flow / cash invested`
- **Assumptions:** Cash invested includes down payment and acquisition costs.
- **Source:** Cash-on-cash return definition
- **Route:** `/finance/cash-on-cash-return`

### C12 Property Appreciation Calculator

- **Calculator id:** `property_appreciation`
- **Formula id:** `finance.property_appreciation`
- **Expression:** `future value = value × (1 + rate)^years`
- **Assumptions:** The appreciation rate is constant and hypothetical.
- **Source:** Compound growth
- **Route:** `/finance/property-appreciation`

### C13 Property Flipping Profit Calculator

- **Calculator id:** `property_flipping_profit`
- **Formula id:** `finance.property_flip`
- **Expression:** `profit = sale − selling costs − purchase − rehab − holding − closing`
- **Assumptions:** Holding costs are the total for the project, not monthly. Taxes on the gain are not included.
- **Source:** Project profit and ROI arithmetic
- **Route:** `/finance/property-flipping-profit`

### C14 Loan-to-Value Ratio Calculator

- **Calculator id:** `loan_to_value`
- **Formula id:** `finance.ltv`
- **Expression:** `LTV = loan / property value × 100`
- **Assumptions:** Property value is the current appraised or purchase value.
- **Source:** Loan-to-value definition
- **Route:** `/finance/loan-to-value`

### C15 Property Investment Break-Even Calculator

- **Calculator id:** `property_investment_break_even`
- **Formula id:** `finance.property_break_even`
- **Expression:** `break-even occupancy = fixed costs / gross rent`
- **Assumptions:** Fixed costs include mortgage, taxes, insurance and maintenance. Break-even years assumes constant cash flow and ignores appreciation.
- **Source:** Rental break-even arithmetic
- **Route:** `/finance/property-investment-break-even`

## D. Savings and retirement

### D1 Savings Growth Calculator

- **Calculator id:** `savings_growth`
- **Formula id:** `finance.savings_growth`
- **Expression:** `FV = P(1+i)^n + C[((1+i)^n − 1)/i]`
- **Assumptions:** The rate and contributions are constant. Projections are hypothetical, assume a constant return, and are not guaranteed. Investments can lose value; actual returns vary.
- **Source:** Future value with regular contributions
- **Route:** `/finance/savings-growth`

### D2 Savings Goal Calculator

- **Calculator id:** `savings_goal`
- **Formula id:** `finance.savings_goal`
- **Expression:** `solve for months n where FV(n) ≥ goal`
- **Assumptions:** The return and contribution are constant. Contributions are monthly.
- **Source:** Iterative compound savings balance
- **Route:** `/finance/savings-goal`

### D3 Monthly Savings Requirement Calculator

- **Calculator id:** `monthly_savings_requirement`
- **Formula id:** `finance.monthly_savings_requirement`
- **Expression:** `C = (target − P(1+i)^n) / annuity factor`
- **Assumptions:** Contributions are monthly at the end of each period. The return is constant.
- **Source:** Future-value annuity solved for contribution
- **Route:** `/finance/monthly-savings-requirement`

### D4 Emergency Fund Calculator

- **Calculator id:** `emergency_fund`
- **Formula id:** `finance.emergency_fund`
- **Expression:** `target = monthly expenses × months of cover`
- **Assumptions:** The fund target is a multiple of essential monthly expenses. No investment return is assumed.
- **Source:** Months-of-expenses reserve model
- **Route:** `/finance/emergency-fund`

### D5 Retirement Savings Calculator

- **Calculator id:** `retirement_savings`
- **Formula id:** `finance.retirement_savings`
- **Expression:** `project monthly contributions to retirement age, then deflate to today's money`
- **Assumptions:** Contributions occur monthly and grow at a constant return. Retirement spending is modeled separately in the retirement income calculator. Projections are hypothetical, assume a constant return, and are not guaranteed. Investments can lose value; actual returns vary.
- **Source:** Future value with contributions and Fisher inflation adjustment
- **Route:** `/finance/retirement-savings`

### D6 Retirement Income Calculator

- **Calculator id:** `retirement_income`
- **Formula id:** `finance.retirement_income`
- **Expression:** `annual withdrawal = nest egg × withdrawal rate`
- **Assumptions:** The withdrawal rate is a planning assumption, not a guaranteed safe rate. Inflation-adjusted values are expressed in today's money at the end of the retirement period. Projections are hypothetical, assume a constant return, and are not guaranteed. Investments can lose value; actual returns vary.
- **Source:** Withdrawal-rate arithmetic and Fisher adjustment
- **Route:** `/finance/retirement-income`

### D7 Financial Independence Calculator

- **Calculator id:** `financial_independence`
- **Formula id:** `finance.financial_independence`
- **Expression:** `FI number = annual expenses / withdrawal rate; grow savings at the real return`
- **Assumptions:** Expenses and the real return are constant. The withdrawal rate is a planning choice, not a guarantee. Projections are hypothetical, assume a constant return, and are not guaranteed. Investments can lose value; actual returns vary.
- **Source:** Safe-withdrawal-rate planning identity
- **Route:** `/finance/financial-independence`

### D8 FIRE Calculator

- **Calculator id:** `fire_calculator`
- **Formula id:** `finance.fire`
- **Expression:** `FI target = expenses × style multiplier / withdrawal rate`
- **Assumptions:** Annual savings are income minus expenses and are contributed monthly. The style multiplier is 70% for lean, 100% for regular and 150% for fat. Projections are hypothetical, assume a constant return, and are not guaranteed. Investments can lose value; actual returns vary.
- **Source:** FIRE planning identity
- **Route:** `/finance/fire`

### D9 Retirement Withdrawal Calculator

- **Calculator id:** `retirement_withdrawal`
- **Formula id:** `finance.retirement_withdrawal`
- **Expression:** `each year: withdraw, then grow the remaining balance`
- **Assumptions:** Withdrawals occur at the start of each year and rise with inflation. The return is constant; sequence-of-returns risk is not modeled. Projections are hypothetical, assume a constant return, and are not guaranteed. Investments can lose value; actual returns vary.
- **Source:** Annual retirement drawdown recurrence
- **Route:** `/finance/retirement-withdrawal`

### D10 Savings Withdrawal Duration Calculator

- **Calculator id:** `savings_withdrawal_duration`
- **Formula id:** `finance.savings_withdrawal_duration`
- **Expression:** `monthly recurrence: withdraw, grow, raise withdrawal with inflation`
- **Assumptions:** Withdrawals occur monthly and are increased once a year with inflation. The return is constant; market sequence risk is not modeled. Projections are hypothetical, assume a constant return, and are not guaranteed. Investments can lose value; actual returns vary.
- **Source:** Monthly drawdown recurrence
- **Route:** `/finance/savings-withdrawal-duration`

## E. Stocks and portfolio analysis

### E1 Stock Profit Calculator

- **Calculator id:** `stock_profit`
- **Formula id:** `finance.stock_profit`
- **Expression:** `profit = (sell − buy) × shares − fees`
- **Assumptions:** Fees are subtracted from sale proceeds. Dividends and taxes are not included. Projections are hypothetical, assume a constant return, and are not guaranteed. Investments can lose value; actual returns vary.
- **Source:** Realized gain arithmetic
- **Route:** `/finance/stock-profit`

### E2 Stock Average Price Calculator

- **Calculator id:** `stock_average_price`
- **Formula id:** `finance.stock_average_price`
- **Expression:** `average = Σ(shares × price) / Σ shares`
- **Assumptions:** One lot per line: shares, price. Fees are excluded.
- **Source:** Weighted average
- **Route:** `/finance/stock-average-price`

### E3 Stock Return Calculator

- **Calculator id:** `stock_return`
- **Formula id:** `finance.stock_return`
- **Expression:** `return = (end − beginning + dividends) / beginning`
- **Assumptions:** Dividends are per share for the period. Taxes and fees are excluded. Projections are hypothetical, assume a constant return, and are not guaranteed. Investments can lose value; actual returns vary.
- **Source:** Total return definition
- **Route:** `/finance/stock-return`

### E4 Dividend Yield Calculator

- **Calculator id:** `dividend_yield`
- **Formula id:** `finance.dividend_yield`
- **Expression:** `yield = annual dividend per share / price`
- **Assumptions:** The dividend is annualized and does not change. Projections are hypothetical, assume a constant return, and are not guaranteed. Investments can lose value; actual returns vary.
- **Source:** Dividend yield definition
- **Route:** `/finance/dividend-yield`

### E5 Dividend Income Calculator

- **Calculator id:** `dividend_income`
- **Formula id:** `finance.dividend_income`
- **Expression:** `annual = shares × dividend per share × payments per year`
- **Assumptions:** The dividend per share is constant. Projections are hypothetical, assume a constant return, and are not guaranteed. Investments can lose value; actual returns vary.
- **Source:** Dividend income arithmetic
- **Route:** `/finance/dividend-income`

### E6 Dividend Reinvestment Calculator

- **Calculator id:** `dividend_reinvestment`
- **Formula id:** `finance.dividend_reinvestment`
- **Expression:** `new shares = shares + dividends / price, repeated annually`
- **Assumptions:** Dividends are reinvested once a year at the year-end price. Dividend and price growth are constant. Projections are hypothetical, assume a constant return, and are not guaranteed. Investments can lose value; actual returns vary.
- **Source:** Annual dividend reinvestment recurrence
- **Route:** `/finance/dividend-reinvestment`

### E7 Price-to-Earnings Ratio Calculator

- **Calculator id:** `price_to_earnings`
- **Formula id:** `finance.pe_ratio`
- **Expression:** `P/E = share price / earnings per share`
- **Assumptions:** EPS is positive for a meaningful P/E; negative earnings are flagged. Projections are hypothetical, assume a constant return, and are not guaranteed. Investments can lose value; actual returns vary.
- **Source:** Price-to-earnings definition
- **Route:** `/finance/price-to-earnings`

### E8 Earnings Per Share Calculator

- **Calculator id:** `earnings_per_share`
- **Formula id:** `finance.eps`
- **Expression:** `EPS = (net income − preferred dividends) / shares outstanding`
- **Assumptions:** Basic EPS only; dilution and buybacks are not modeled.
- **Source:** Basic earnings per share definition
- **Route:** `/finance/earnings-per-share`

### E9 Portfolio Return Calculator

- **Calculator id:** `portfolio_return`
- **Formula id:** `finance.portfolio_return`
- **Expression:** `portfolio return = Σ(weight × holding return) / 100`
- **Assumptions:** One holding per line: name, weight, return. Weights must add to 100%. Projections are hypothetical, assume a constant return, and are not guaranteed. Investments can lose value; actual returns vary.
- **Source:** Weighted average return
- **Route:** `/finance/portfolio-return`

### E10 Portfolio Rebalancing Calculator

- **Calculator id:** `portfolio_rebalancing`
- **Formula id:** `finance.portfolio_rebalancing`
- **Expression:** `trade = total × target percent − current value`
- **Assumptions:** One holding per line: name, current value, target percent. Trades ignore taxes, fees and lot sizes.
- **Source:** Allocation drift arithmetic
- **Route:** `/finance/portfolio-rebalancing`

## F. Salary, income and tax

### F1 Salary Calculator

- **Calculator id:** `salary_calculator`
- **Formula id:** `finance.salary`
- **Expression:** `hourly = annual / (hours per week × weeks per year)`
- **Assumptions:** Paid hours are the same every week. Gross pay before tax.
- **Source:** Pay-period arithmetic
- **Route:** `/finance/salary`

### F2 Hourly to Annual Salary Calculator

- **Calculator id:** `hourly_to_annual_salary`
- **Formula id:** `finance.hourly_to_annual`
- **Expression:** `annual = hourly × regular hours + overtime earnings`
- **Assumptions:** Overtime hours repeat each week. Gross pay before tax.
- **Source:** Pay-period arithmetic
- **Route:** `/finance/hourly-to-annual-salary`

### F3 Annual to Hourly Salary Calculator

- **Calculator id:** `annual_to_hourly_salary`
- **Formula id:** `finance.annual_to_hourly`
- **Expression:** `hourly = annual / (hours per week × weeks per year)`
- **Assumptions:** All annual pay is for paid hours. Gross pay before tax.
- **Source:** Pay-period arithmetic
- **Route:** `/finance/annual-to-hourly-salary`

### F4 Gross-to-Net Salary Calculator

- **Calculator id:** `gross_to_net_salary`
- **Formula id:** `finance.gross_to_net`
- **Expression:** `net = gross − pre-tax deductions − income tax − statutory contributions`
- **Assumptions:** Federal income tax and employee FICA are modeled for the built-in US jurisdiction. State and local taxes, credits and personal circumstances are not included. Tax results are estimates for the selected jurisdiction and tax year only. They are not tax advice and omit credits, state or local taxes and personal circumstances.
- **Source:** IRS Rev. Proc. 2025-32 and IRS self-employment tax guidance (2026); IRS Rev. Proc. 2024-40, Publication 17, IRB 2025-45 and SSA 2025 COLA data (2025)
- **Route:** `/finance/gross-to-net-salary`

### F5 Overtime Pay Calculator

- **Calculator id:** `overtime_pay`
- **Formula id:** `finance.overtime`
- **Expression:** `total = rate × regular hours + rate × multiplier × overtime hours`
- **Assumptions:** The same hourly rate applies to the period. Gross pay before tax.
- **Source:** Overtime wage arithmetic
- **Route:** `/finance/overtime-pay`

### F6 Salary Increase Calculator

- **Calculator id:** `salary_increase`
- **Formula id:** `finance.salary_increase`
- **Expression:** `new salary = current + raise`
- **Assumptions:** The raise is gross annual pay. No tax is applied.
- **Source:** Percentage and amount arithmetic
- **Route:** `/finance/salary-increase`

### F7 Bonus Calculator

- **Calculator id:** `bonus_calculator`
- **Formula id:** `finance.bonus`
- **Expression:** `bonus = salary × bonus percent; net = bonus − withholding`
- **Assumptions:** The supplemental withholding rate is user supplied and may not match your actual tax. Total compensation is gross, before regular payroll tax.
- **Source:** Percentage arithmetic with an explicit withholding assumption
- **Route:** `/finance/bonus`

### F8 Income Tax Calculator

- **Calculator id:** `income_tax`
- **Formula id:** `finance.income_tax`
- **Expression:** `tax = Σ(rate × income in each bracket)`
- **Assumptions:** Only the selected jurisdiction's documented rules are applied. Credits, dependents and state or local taxes are excluded. Tax results are estimates for the selected jurisdiction and tax year only. They are not tax advice and omit credits, state or local taxes and personal circumstances.
- **Source:** IRS Rev. Proc. 2025-32 and IRS self-employment tax guidance (2026); IRS Rev. Proc. 2024-40, Publication 17, IRB 2025-45 and SSA 2025 COLA data (2025)
- **Route:** `/finance/income-tax`

### F9 VAT Calculator

- **Calculator id:** `vat_calculator`
- **Formula id:** `finance.vat`
- **Expression:** `add: gross = net(1 + r); remove: net = gross / (1 + r)`
- **Assumptions:** One flat VAT rate; no exemptions or reduced-rate categories.
- **Source:** Standard VAT arithmetic
- **Route:** `/finance/vat`

### F10 Sales Tax Calculator

- **Calculator id:** `sales_tax`
- **Formula id:** `finance.sales_tax`
- **Expression:** `tax = price × quantity × rate`
- **Assumptions:** One taxable price and one flat rate. Exemptions and local rates are not included.
- **Source:** Sales tax arithmetic
- **Route:** `/finance/sales-tax`

## G. Business and profitability

### G1 Gross Profit Calculator

- **Calculator id:** `gross_profit`
- **Formula id:** `finance.gross_profit`
- **Expression:** `gross profit = revenue − cost of goods sold`
- **Assumptions:** COGS includes only direct costs of producing what was sold.
- **Source:** Gross profit definition
- **Route:** `/finance/gross-profit`

### G2 Net Profit Calculator

- **Calculator id:** `net_profit`
- **Formula id:** `finance.net_profit`
- **Expression:** `net = revenue − COGS − operating − interest − taxes`
- **Assumptions:** Values are for the same accounting period.
- **Source:** Income-statement arithmetic
- **Route:** `/finance/net-profit`

### G3 Profit Margin Calculator

- **Calculator id:** `profit_margin`
- **Formula id:** `finance.profit_margin`
- **Expression:** `margin = profit / revenue`
- **Assumptions:** Profit and revenue cover the same period.
- **Source:** Profit margin definition
- **Route:** `/finance/profit-margin`

### G4 Markup Calculator

- **Calculator id:** `markup`
- **Formula id:** `finance.markup`
- **Expression:** `markup = (price − cost) / cost; margin = profit / price`
- **Assumptions:** One unit price and cost; no taxes or fees.
- **Source:** Markup and margin definitions
- **Route:** `/finance/markup`

### G5 Break-Even Point Calculator

- **Calculator id:** `break_even_point`
- **Formula id:** `finance.break_even`
- **Expression:** `units = fixed costs / (price − variable cost)`
- **Assumptions:** Fixed costs and per-unit margin are constant. The chart shows profit at multiples of the break-even volume.
- **Source:** Cost-volume-profit break-even
- **Route:** `/finance/break-even`

### G6 Revenue Calculator

- **Calculator id:** `revenue_calculator`
- **Formula id:** `finance.revenue`
- **Expression:** `net = units × price × (1 − discount) × (1 − returns)`
- **Assumptions:** Discount and returns apply uniformly to all units.
- **Source:** Sales revenue arithmetic
- **Route:** `/finance/revenue`

### G7 Business Cash Flow Calculator

- **Calculator id:** `business_cash_flow`
- **Formula id:** `finance.business_cash_flow`
- **Expression:** `net = operating + investing + financing; ending = starting + net`
- **Assumptions:** Flows are totals for one period. The 12-point series spreads the net flow evenly as a simple visual guide.
- **Source:** Cash-flow statement arithmetic
- **Route:** `/finance/business-cash-flow`

### G8 Operating Margin Calculator

- **Calculator id:** `operating_margin`
- **Formula id:** `finance.operating_margin`
- **Expression:** `operating margin = operating income / revenue`
- **Assumptions:** Operating income is before interest and taxes.
- **Source:** Operating margin definition
- **Route:** `/finance/operating-margin`

### G9 EBITDA Calculator

- **Calculator id:** `ebitda`
- **Formula id:** `finance.ebitda`
- **Expression:** `EBITDA = net income + interest + taxes + depreciation + amortization`
- **Assumptions:** Net income and add-backs cover the same period.
- **Source:** EBITDA definition
- **Route:** `/finance/ebitda`

### G10 Customer Acquisition Cost Calculator

- **Calculator id:** `customer_acquisition_cost`
- **Formula id:** `finance.cac`
- **Expression:** `CAC = (marketing + sales spend) / new customers`
- **Assumptions:** Spend and new customers cover the same period.
- **Source:** Customer acquisition cost definition
- **Route:** `/finance/customer-acquisition-cost`

### G11 Customer Lifetime Value Calculator

- **Calculator id:** `customer_lifetime_value`
- **Formula id:** `finance.customer_ltv`
- **Expression:** `LTV = ARPU × gross margin × (100 / monthly churn percent)`
- **Assumptions:** Churn is constant, so average lifetime months = 100 / monthly churn percent. No discount rate is applied.
- **Source:** Simple subscription lifetime value
- **Route:** `/finance/customer-lifetime-value`

### G12 LTV-to-CAC Ratio Calculator

- **Calculator id:** `ltv_to_cac_ratio`
- **Formula id:** `finance.ltv_cac`
- **Expression:** `ratio = LTV / CAC`
- **Assumptions:** LTV and CAC use the same gross-margin conventions. A 3x ratio is a common benchmark, not a universal rule.
- **Source:** Unit-economics ratio
- **Route:** `/finance/ltv-to-cac`

### G13 Monthly Recurring Revenue Calculator

- **Calculator id:** `monthly_recurring_revenue`
- **Formula id:** `finance.mrr`
- **Expression:** `MRR = customers × ARPU + expansion − churned revenue`
- **Assumptions:** All values are monthly and in one currency.
- **Source:** Subscription MRR definition
- **Route:** `/finance/monthly-recurring-revenue`

### G14 Annual Recurring Revenue Calculator

- **Calculator id:** `annual_recurring_revenue`
- **Formula id:** `finance.arr`
- **Expression:** `ARR = MRR × 12`
- **Assumptions:** MRR represents one month and is held constant for the multiplication.
- **Source:** ARR definition
- **Route:** `/finance/annual-recurring-revenue`

### G15 Startup Cash Runway Calculator

- **Calculator id:** `startup_cash_runway`
- **Formula id:** `finance.startup_runway`
- **Expression:** `runway = cash / (monthly expenses − monthly revenue)`
- **Assumptions:** The headline runway uses current revenue and expenses. The cash path applies the revenue growth rate month by month and is bounded at 100 years.
- **Source:** Net-burn runway arithmetic
- **Route:** `/finance/startup-cash-runway`

## H. Personal finance and everyday money

### H1 Monthly Budget Calculator

- **Calculator id:** `monthly_budget`
- **Formula id:** `finance.monthly_budget`
- **Expression:** `surplus = income − expenses − debt − savings`
- **Assumptions:** All figures are monthly and in one currency. Categories are user supplied; no averages are assumed.
- **Source:** Cash-flow budget arithmetic
- **Route:** `/finance/monthly-budget`

### H2 Expense Allocation Calculator

- **Calculator id:** `expense_allocation`
- **Formula id:** `finance.expense_allocation`
- **Expression:** `amount = income × category percent / 100`
- **Assumptions:** Percentages must add to 100%. The split is user chosen, not a recommendation.
- **Source:** Percentage allocation arithmetic
- **Route:** `/finance/expense-allocation`

### H3 Discount Calculator

- **Calculator id:** `discount_calculator`
- **Formula id:** `finance.discount`
- **Expression:** `final = price × (1 − d1) × (1 − d2) × (1 + tax)`
- **Assumptions:** Discounts stack multiplicatively, not additively.
- **Source:** Successive percentage discounts
- **Route:** `/finance/discount`

### H4 Tip Calculator

- **Calculator id:** `tip_calculator`
- **Formula id:** `finance.tip`
- **Expression:** `tip = bill × tip percent; total = bill + tax + tip`
- **Assumptions:** Tip and tax are calculated on the pre-tax bill. The split is equal.
- **Source:** Percentage arithmetic
- **Route:** `/finance/tip`

### H5 Bill Split Calculator

- **Calculator id:** `bill_split`
- **Formula id:** `finance.bill_split`
- **Expression:** `per person = (bill + tax + tip + extras) / people`
- **Assumptions:** The split is equal. Tip and tax apply to the bill, not extras.
- **Source:** Bill arithmetic
- **Route:** `/finance/bill-split`

### H6 Inflation Calculator

- **Calculator id:** `inflation_calculator`
- **Formula id:** `finance.inflation`
- **Expression:** `future cost = amount × (1 + inflation)^years`
- **Assumptions:** Inflation is constant and compounds annually; it is user supplied, not a live index. Projections are hypothetical, assume a constant return, and are not guaranteed. Investments can lose value; actual returns vary.
- **Source:** Compound inflation
- **Route:** `/finance/inflation`

### H7 Purchasing Power Calculator

- **Calculator id:** `purchasing_power`
- **Formula id:** `finance.purchasing_power`
- **Expression:** `real value = amount / (1 + inflation)^years`
- **Assumptions:** Inflation is constant and user supplied. Projections are hypothetical, assume a constant return, and are not guaranteed. Investments can lose value; actual returns vary.
- **Source:** Fisher purchasing-power relationship
- **Route:** `/finance/purchasing-power`

### H8 Net Worth Calculator

- **Calculator id:** `net_worth`
- **Formula id:** `finance.net_worth`
- **Expression:** `net worth = total assets − total liabilities`
- **Assumptions:** One asset or liability per line: name, amount. Values are user supplied; no market prices are fetched.
- **Source:** Balance-sheet identity
- **Route:** `/finance/net-worth`

### H9 Debt-to-Income Ratio Calculator

- **Calculator id:** `debt_to_income_ratio`
- **Formula id:** `finance.dti`
- **Expression:** `DTI = monthly debt / gross monthly income`
- **Assumptions:** Monthly debt is the sum of required payments, not total balances. The bands are descriptive ranges, not approval decisions.
- **Source:** Debt-to-income definition
- **Route:** `/finance/debt-to-income-ratio`

### H10 Cost of Living Comparison Calculator

- **Calculator id:** `cost_of_living_comparison`
- **Formula id:** `finance.cost_of_living`
- **Expression:** `equivalent salary = salary × new index / current index`
- **Assumptions:** Indices must come from the same source and base year. No index data is bundled or invented; enter the figures you trust.
- **Source:** Index ratio arithmetic
- **Route:** `/finance/cost-of-living-comparison`

## I. Freelance, solar, insurance and software

### I1 Freelance Tax Calculator

- **Calculator id:** `freelance_tax`
- **Formula id:** `finance.freelance_tax`
- **Expression:** `SE tax = 12.4% × min(92.35% × profit, wage base − W-2 wages) + 2.9% × 92.35% × profit + 0.9% above the Medicare threshold; quarterly = total / 4`
- **Assumptions:** US federal rules only, for a sole proprietor or single-member LLC. No qualified business income (QBI) deduction or tax credits, so income tax can be overstated. State tax is a flat rate that you enter, applied to net profit. Income tax shown is only the extra tax caused by the freelance profit on top of W-2 wages. Four equal payments are shown; uneven income and safe-harbor rules are not modelled. Tax results are estimates for the selected jurisdiction and tax year only. They are not tax advice and omit credits, state or local taxes and personal circumstances.
- **Source:** IRS Tax Topic 554, Rev. Proc. 2025-32 (2026) and Rev. Proc. 2024-40 with IRB 2025-45 (2025)
- **Route:** `/finance/freelance-tax`

### I2 Solar Panel ROI Calculator

- **Calculator id:** `solar_panel_roi`
- **Formula id:** `finance.solar_panel_roi`
- **Expression:** `yearly saving = output × (self-use × price + export share × export price) − maintenance; ROI = (total savings − net cost) / net cost`
- **Assumptions:** Use the yearly output and cost from your installer's quote. Output falls by the degradation rate each year; the export price stays fixed. Enter only incentives you qualify for. No tax credit is assumed. Loan interest, inverter replacement and resale value are not modelled unless included in your costs. This calculator is educational and does not provide personalized financial advice.
- **Source:** Discounted cash flow of avoided and exported electricity
- **Route:** `/finance/solar-panel-roi`

### I3 Car Insurance Quote Comparison Calculator

- **Calculator id:** `car_insurance_comparison`
- **Formula id:** `finance.car_insurance_comparison`
- **Expression:** `expected yearly cost = premium + fees + claim chance × min(deductible, claim amount)`
- **Assumptions:** This compares quotes you enter. It does not produce or estimate an insurance quote. Quotes must have the same coverage limits and exclusions for the comparison to be fair. At most one claim a year, and premium changes after a claim are not modelled. Set the third premium to 0 to compare two quotes. This calculator is educational and does not provide personalized financial advice.
- **Source:** Expected value of premium and deductible
- **Route:** `/finance/car-insurance-comparison`

### I4 SaaS Pricing Comparison Calculator

- **Calculator id:** `saas_pricing_comparison`
- **Formula id:** `finance.saas_pricing_comparison`
- **Expression:** `total = setup + months × (base + max(0, seats − included) × seat price) × (1 − discount)`
- **Assumptions:** Enter prices from each vendor's current price list. No vendor data is built in. Seat count and prices stay the same for the whole term. Usage fees, taxes and price rises are not included. Untick the third plan to compare two. This calculator is educational and does not provide personalized financial advice.
- **Source:** Total cost of ownership arithmetic
- **Route:** `/finance/saas-pricing-comparison`
