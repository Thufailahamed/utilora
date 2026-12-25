import { inputNumber, inputString } from "../core/spec.ts";
import {
  amortization,
  creditCardPayoff,
  creditCardTargetPayment,
  debtStrategy,
  earlyRepayment,
  effectiveLoanRate,
  loanAffordability,
  loanComparison,
  loanInterest,
  parseDebtLines,
  refinance,
} from "../finance/index.ts";
import {
  LOAN_DISCLAIMER,
  currencyField,
  financeCalculator,
  integerOutput,
  moneyOutput,
  numberOutput,
  percentOutput,
  seriesOutput,
  textOutput,
  yearsField,
  listOutput,
} from "./finance-shared.ts";

function scheduleText(
  rows: ReturnType<typeof amortization>["rows"],
  startDate = "",
): string {
  const header = startDate
    ? "payment,date,total,interest,principal,balance"
    : "payment,total,interest,principal,balance";
  const lines = [header];
  for (const row of rows.slice(0, 600)) {
    const date = startDate ? addMonthsIso(startDate, row.period - 1) : "";
    lines.push(
      startDate
        ? `${row.period},${date},${row.payment.toFixed(2)},${row.interest.toFixed(2)},${row.principal.toFixed(2)},${row.balance.toFixed(2)}`
        : `${row.period},${row.payment.toFixed(2)},${row.interest.toFixed(2)},${row.principal.toFixed(2)},${row.balance.toFixed(2)}`,
    );
  }
  return lines.join("\n");
}

function addMonthsIso(iso: string, months: number): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso))
    throw new Error("Start date must use YYYY-MM-DD.");
  const [yearRaw, monthRaw, dayRaw] = iso.split("-").map(Number);
  const date = new Date(Date.UTC(yearRaw!, monthRaw! - 1, dayRaw!));
  if (Number.isNaN(date.getTime())) throw new Error("Invalid start date.");
  const target = new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + months, 1),
  );
  const lastDay = new Date(
    Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0),
  ).getUTCDate();
  target.setUTCDate(Math.min(date.getUTCDate(), lastDay));
  return target.toISOString().slice(0, 10);
}

export const financeLoanSpecs = [
  financeCalculator({
    id: "universal_loan",
    name: "Universal Loan Calculator",
    slug: "universal-loan",
    topic: "loans",
    description:
      "Calculate a fixed-rate loan payment, total interest and payoff with optional extra principal.",
    keywords: ["loan", "payment", "amortization"],
    formula: {
      id: "finance.universal_loan",
      expression: "M = P i / (1 − (1 + i)^−n)",
      variables: "P = principal, i = periodic rate, n = number of payments.",
      assumptions: ["Fixed rate for the whole term.", LOAN_DISCLAIMER],
      source: "Standard amortizing loan payment formula",
    },
    fields: [
      currencyField(),
      {
        key: "principal",
        label: "Loan amount",
        kind: "number",
        default: 25000,
        min: 0.01,
        max: 1000000000,
      },
      {
        key: "annualRate",
        label: "Annual interest rate",
        kind: "number",
        default: 6.5,
        min: 0,
        max: 100,
        step: 0.01,
      },
      yearsField(),
      {
        key: "paymentsPerYear",
        label: "Payments per year",
        kind: "number",
        default: 12,
        min: 1,
        max: 52,
        step: 1,
      },
      {
        key: "extraPayment",
        label: "Extra payment",
        kind: "number",
        default: 0,
        min: 0,
        max: 1000000,
      },
    ],
    outputs: [
      moneyOutput("monthlyPayment", "Regular payment"),
      moneyOutput("totalInterest", "Total interest"),
      moneyOutput("totalPaid", "Total paid"),
      integerOutput("payoffPayments", "Payments to payoff"),
      seriesOutput("balanceSeries", "Balance"),
      seriesOutput("interestSeries", "Cumulative interest"),
    ],
    example: {},
    compute: (input) => {
      const result = amortization({
        principal: inputNumber(input, "principal"),
        annualRatePct: inputNumber(input, "annualRate"),
        years: inputNumber(input, "years"),
        paymentsPerYear: inputNumber(input, "paymentsPerYear"),
        extraPayment: inputNumber(input, "extraPayment"),
      });
      return {
        monthlyPayment: result.payment,
        totalInterest: result.totalInterest,
        totalPaid: result.totalPaid,
        payoffPayments: result.periods,
        balanceSeries: result.balanceSeries,
        interestSeries: result.interestSeries,
      };
    },
  }),

  financeCalculator({
    id: "personal_loan",
    name: "Personal Loan Calculator",
    slug: "personal-loan",
    topic: "loans",
    description:
      "Estimate a personal loan payment and the true cost after an origination fee.",
    keywords: ["personal loan", "origination fee", "installment"],
    formula: {
      id: "finance.personal_loan",
      expression: "payment = amortized payment; total cost = payments + fee",
      assumptions: [
        "The fee is paid upfront and does not change the payment.",
        LOAN_DISCLAIMER,
      ],
      source: "Amortizing loan payment plus upfront fee arithmetic",
    },
    fields: [
      currencyField(),
      {
        key: "loanAmount",
        label: "Loan amount",
        kind: "number",
        default: 15000,
        min: 0.01,
        max: 1000000000,
      },
      {
        key: "annualRate",
        label: "Annual interest rate",
        kind: "number",
        default: 9.5,
        min: 0,
        max: 100,
        step: 0.01,
      },
      yearsField(),
      {
        key: "originationFee",
        label: "Origination fee",
        kind: "number",
        default: 300,
        min: 0,
        max: 1000000,
      },
    ],
    outputs: [
      moneyOutput("monthlyPayment", "Monthly payment"),
      moneyOutput("totalInterest", "Total interest"),
      moneyOutput("totalCost", "Total cost including fee"),
      moneyOutput("netProceeds", "Cash received"),
      percentOutput(
        "effectiveAnnualRatePct",
        "Effective annual rate on nominal APR",
      ),
    ],
    example: {},
    compute: (input) => {
      const principal = inputNumber(input, "loanAmount");
      const rate = inputNumber(input, "annualRate");
      const years = inputNumber(input, "years");
      const fee = inputNumber(input, "originationFee");
      const result = amortization({
        principal,
        annualRatePct: rate,
        years,
      });
      return {
        monthlyPayment: result.payment,
        totalInterest: result.totalInterest,
        totalCost: result.totalPaid + fee,
        netProceeds: principal - fee,
        effectiveAnnualRatePct: effectiveLoanRate(rate, 12),
      };
    },
  }),

  financeCalculator({
    id: "emi_calculator",
    name: "EMI Calculator",
    slug: "emi",
    topic: "loans",
    description:
      "Calculate the equated monthly installment for a loan given in months, with total interest and payment.",
    keywords: ["EMI", "equated monthly installment", "loan"],
    formula: {
      id: "finance.emi",
      expression: "EMI = P i (1 + i)^n / ((1 + i)^n − 1)",
      assumptions: ["Fixed rate and equal monthly payments.", LOAN_DISCLAIMER],
      source: "Standard EMI / amortizing payment formula",
    },
    fields: [
      currencyField(),
      {
        key: "principal",
        label: "Loan amount",
        kind: "number",
        default: 500000,
        min: 0.01,
        max: 1000000000,
      },
      {
        key: "annualRate",
        label: "Annual interest rate",
        kind: "number",
        default: 8.5,
        min: 0,
        max: 100,
        step: 0.01,
      },
      {
        key: "tenureMonths",
        label: "Tenure",
        kind: "number",
        default: 60,
        min: 1,
        max: 600,
        step: 1,
        hint: "Months",
      },
    ],
    outputs: [
      moneyOutput("emi", "Monthly EMI"),
      moneyOutput("totalInterest", "Total interest"),
      moneyOutput("totalPayment", "Total payment"),
      percentOutput("interestSharePct", "Interest share of payments"),
    ],
    example: {},
    compute: (input) => {
      const months = inputNumber(input, "tenureMonths");
      const result = amortization({
        principal: inputNumber(input, "principal"),
        annualRatePct: inputNumber(input, "annualRate"),
        years: months / 12,
      });
      return {
        emi: result.payment,
        totalInterest: result.totalInterest,
        totalPayment: result.totalPaid,
        interestSharePct:
          result.totalPaid === 0
            ? 0
            : (result.totalInterest / result.totalPaid) * 100,
      };
    },
  }),

  financeCalculator({
    id: "auto_loan",
    name: "Auto Loan Calculator",
    slug: "auto-loan",
    topic: "loans",
    description:
      "Calculate a vehicle payment with a down payment, trade-in, sales tax and dealer fees.",
    keywords: ["auto loan", "car payment", "vehicle"],
    formula: {
      id: "finance.auto_loan",
      expression: "amount financed = price + tax + fees − down − trade-in",
      assumptions: [
        "Sales tax is applied to the price after trade-in and before down payment.",
        "Dealer fees are financed with the loan.",
        LOAN_DISCLAIMER,
      ],
      source: "Amortizing loan arithmetic for vehicle finance",
    },
    fields: [
      currencyField(),
      {
        key: "vehiclePrice",
        label: "Vehicle price",
        kind: "number",
        default: 32000,
        min: 0,
        max: 1000000000,
      },
      {
        key: "downPayment",
        label: "Down payment",
        kind: "number",
        default: 5000,
        min: 0,
        max: 1000000000,
      },
      {
        key: "tradeIn",
        label: "Trade-in value",
        kind: "number",
        default: 0,
        min: 0,
        max: 1000000000,
      },
      {
        key: "salesTaxPct",
        label: "Sales tax",
        kind: "number",
        default: 7,
        min: 0,
        max: 50,
        step: 0.1,
      },
      {
        key: "dealerFees",
        label: "Dealer fees",
        kind: "number",
        default: 500,
        min: 0,
        max: 1000000,
      },
      {
        key: "annualRate",
        label: "Annual interest rate",
        kind: "number",
        default: 7,
        min: 0,
        max: 100,
        step: 0.01,
      },
      yearsField("years", "Loan term", 5),
    ],
    outputs: [
      moneyOutput("loanAmount", "Amount financed"),
      moneyOutput("salesTax", "Sales tax"),
      moneyOutput("monthlyPayment", "Monthly payment"),
      moneyOutput("totalInterest", "Total interest"),
      moneyOutput("totalCost", "Total paid including down payment"),
    ],
    example: {},
    compute: (input) => {
      const price = inputNumber(input, "vehiclePrice");
      const down = inputNumber(input, "downPayment");
      const trade = inputNumber(input, "tradeIn");
      const taxPct = inputNumber(input, "salesTaxPct");
      const fees = inputNumber(input, "dealerFees");
      const taxable = Math.max(0, price - trade);
      const tax = taxable * (taxPct / 100);
      const loan = price + tax + fees - down - trade;
      if (loan <= 0)
        throw new Error("The down payment and trade-in cover the vehicle.");
      const result = amortization({
        principal: loan,
        annualRatePct: inputNumber(input, "annualRate"),
        years: inputNumber(input, "years"),
      });
      return {
        loanAmount: loan,
        salesTax: tax,
        monthlyPayment: result.payment,
        totalInterest: result.totalInterest,
        totalCost: result.totalPaid + down,
      };
    },
  }),

  financeCalculator({
    id: "student_loan",
    name: "Student Loan Calculator",
    slug: "student-loan",
    topic: "loans",
    description:
      "Estimate student loan payments and see how an extra payment reduces interest and time.",
    keywords: ["student loan", "education loan", "repayment"],
    formula: {
      id: "finance.student_loan",
      expression: "payment = amortized payment; compare with extra principal",
      assumptions: ["Standard fixed-rate repayment.", LOAN_DISCLAIMER],
      source: "Amortizing loan payment formula",
    },
    fields: [
      currencyField(),
      {
        key: "balance",
        label: "Loan balance",
        kind: "number",
        default: 30000,
        min: 0.01,
        max: 1000000000,
      },
      {
        key: "annualRate",
        label: "Annual interest rate",
        kind: "number",
        default: 5.5,
        min: 0,
        max: 100,
        step: 0.01,
      },
      yearsField("years", "Repayment term", 10),
      {
        key: "extraPayment",
        label: "Extra monthly payment",
        kind: "number",
        default: 100,
        min: 0,
        max: 1000000,
      },
    ],
    outputs: [
      moneyOutput("standardPayment", "Standard payment"),
      moneyOutput("paymentWithExtra", "Payment with extra"),
      moneyOutput("interestSaved", "Interest saved"),
      integerOutput("monthsSaved", "Payments saved"),
      moneyOutput("totalInterest", "Interest with extra"),
    ],
    example: {},
    compute: (input) => {
      const result = earlyRepayment({
        principal: inputNumber(input, "balance"),
        annualRatePct: inputNumber(input, "annualRate"),
        years: inputNumber(input, "years"),
        extraPayment: inputNumber(input, "extraPayment"),
      });
      return {
        standardPayment: result.baseline.payment,
        paymentWithExtra:
          result.baseline.payment + inputNumber(input, "extraPayment"),
        interestSaved: result.interestSaved,
        monthsSaved: result.monthsSaved,
        totalInterest: result.accelerated.totalInterest,
      };
    },
  }),

  financeCalculator({
    id: "business_loan",
    name: "Business Loan Calculator",
    slug: "business-loan",
    topic: "loans",
    description:
      "Estimate a business loan payment, origination fee, net proceeds and total financing cost.",
    keywords: ["business loan", "commercial loan", "origination"],
    formula: {
      id: "finance.business_loan",
      expression: "payment = amortized payment; net proceeds = principal − fee",
      assumptions: [
        "Fixed rate; the fee is deducted from proceeds.",
        LOAN_DISCLAIMER,
      ],
      source: "Amortizing loan arithmetic",
    },
    fields: [
      currencyField(),
      {
        key: "loanAmount",
        label: "Loan amount",
        kind: "number",
        default: 100000,
        min: 0.01,
        max: 1000000000,
      },
      {
        key: "annualRate",
        label: "Annual interest rate",
        kind: "number",
        default: 8,
        min: 0,
        max: 100,
        step: 0.01,
      },
      yearsField("years", "Loan term", 7),
      {
        key: "originationFeePct",
        label: "Origination fee",
        kind: "number",
        default: 1.5,
        min: 0,
        max: 20,
        step: 0.1,
      },
    ],
    outputs: [
      moneyOutput("monthlyPayment", "Monthly payment"),
      moneyOutput("originationFee", "Origination fee"),
      moneyOutput("netProceeds", "Net proceeds"),
      moneyOutput("totalInterest", "Total interest"),
      moneyOutput("totalCost", "Total financing cost"),
    ],
    example: {},
    compute: (input) => {
      const principal = inputNumber(input, "loanAmount");
      const fee = principal * (inputNumber(input, "originationFeePct") / 100);
      const result = amortization({
        principal,
        annualRatePct: inputNumber(input, "annualRate"),
        years: inputNumber(input, "years"),
      });
      return {
        monthlyPayment: result.payment,
        originationFee: fee,
        netProceeds: principal - fee,
        totalInterest: result.totalInterest,
        totalCost: result.totalPaid + fee,
      };
    },
  }),

  financeCalculator({
    id: "loan_amortization",
    name: "Loan Amortization Calculator",
    slug: "loan-amortization",
    topic: "loans",
    description:
      "Build a complete amortization schedule with optional extra payments and a date-based payment table.",
    keywords: ["amortization", "schedule", "loan balance"],
    formula: {
      id: "finance.loan_amortization",
      expression:
        "interest = balance × i; principal = payment + extra − interest",
      assumptions: [
        "Payments are applied at the end of each period.",
        "Dates advance by calendar month from the optional start date.",
        LOAN_DISCLAIMER,
      ],
      source: "Standard amortization recurrence",
    },
    fields: [
      currencyField(),
      {
        key: "principal",
        label: "Loan amount",
        kind: "number",
        default: 200000,
        min: 0.01,
        max: 1000000000,
      },
      {
        key: "annualRate",
        label: "Annual interest rate",
        kind: "number",
        default: 5,
        min: 0,
        max: 100,
        step: 0.01,
      },
      yearsField("years", "Loan term", 20),
      {
        key: "extraPayment",
        label: "Extra payment",
        kind: "number",
        default: 0,
        min: 0,
        max: 1000000,
      },
      {
        key: "startDate",
        label: "First payment date",
        kind: "text",
        default: "",
        rows: 1,
        hint: "Optional YYYY-MM-DD. Leave blank for payment numbers only.",
      },
    ],
    outputs: [
      moneyOutput("monthlyPayment", "Monthly payment"),
      moneyOutput("totalInterest", "Total interest"),
      moneyOutput("totalPaid", "Total paid"),
      integerOutput("payments", "Number of payments"),
      textOutput("schedule", "Amortization schedule (CSV)"),
      seriesOutput("balanceSeries", "Balance"),
      seriesOutput("interestSeries", "Cumulative interest"),
      seriesOutput("principalSeries", "Principal paid"),
    ],
    example: {},
    compute: (input) => {
      const startDate = inputString(input, "startDate").trim();
      const result = amortization({
        principal: inputNumber(input, "principal"),
        annualRatePct: inputNumber(input, "annualRate"),
        years: inputNumber(input, "years"),
        extraPayment: inputNumber(input, "extraPayment"),
      });
      const schedule = scheduleText(result.rows, startDate);
      if (schedule.length > 20000)
        throw new Error(
          "The schedule is too long to display; shorten the term.",
        );
      return {
        monthlyPayment: result.payment,
        totalInterest: result.totalInterest,
        totalPaid: result.totalPaid,
        payments: result.periods,
        schedule,
        balanceSeries: result.balanceSeries,
        interestSeries: result.interestSeries,
        principalSeries: result.principalSeries,
      };
    },
  }),

  financeCalculator({
    id: "loan_interest",
    name: "Loan Interest Calculator",
    slug: "loan-interest",
    topic: "loans",
    description:
      "Find total interest and total repayment for a fixed-rate loan.",
    keywords: ["loan interest", "total interest", "repayment"],
    formula: {
      id: "finance.loan_interest",
      expression: "total interest = total payments − principal",
      assumptions: ["Fixed rate, no fees.", LOAN_DISCLAIMER],
      source: "Amortizing loan identity",
    },
    fields: [
      currencyField(),
      {
        key: "principal",
        label: "Loan amount",
        kind: "number",
        default: 20000,
        min: 0.01,
        max: 1000000000,
      },
      {
        key: "annualRate",
        label: "Annual interest rate",
        kind: "number",
        default: 7,
        min: 0,
        max: 100,
        step: 0.01,
      },
      yearsField(),
      {
        key: "paymentsPerYear",
        label: "Payments per year",
        kind: "number",
        default: 12,
        min: 1,
        max: 52,
        step: 1,
      },
    ],
    outputs: [
      moneyOutput("payment", "Payment"),
      moneyOutput("totalInterest", "Total interest"),
      moneyOutput("totalPaid", "Total paid"),
      percentOutput(
        "interestToPrincipalPct",
        "Interest as a share of principal",
      ),
    ],
    example: {},
    compute: (input) => {
      const principal = inputNumber(input, "principal");
      const result = loanInterest(
        principal,
        inputNumber(input, "annualRate"),
        inputNumber(input, "years"),
        inputNumber(input, "paymentsPerYear"),
      );
      return {
        payment: result.payment,
        totalInterest: result.totalInterest,
        totalPaid: result.totalPaid,
        interestToPrincipalPct: (result.totalInterest / principal) * 100,
      };
    },
  }),

  financeCalculator({
    id: "loan_affordability",
    name: "Loan Affordability Calculator",
    slug: "loan-affordability",
    topic: "loans",
    description:
      "Estimate the maximum loan and purchase price from income, debts and a debt-to-income limit.",
    keywords: ["affordability", "DTI", "borrowing"],
    formula: {
      id: "finance.loan_affordability",
      expression: "max loan = PV(max payment, i, n)",
      assumptions: [
        "Lenders use their own underwriting and may count debts differently.",
        "The DTI limit is a user choice, not an approval criterion.",
      ],
      source: "Present value of an annuity",
    },
    fields: [
      currencyField(),
      {
        key: "annualIncome",
        label: "Annual income",
        kind: "number",
        default: 90000,
        min: 0.01,
        max: 1000000000,
      },
      {
        key: "monthlyDebts",
        label: "Monthly debt payments",
        kind: "number",
        default: 500,
        min: 0,
        max: 1000000,
      },
      {
        key: "maxDtiPct",
        label: "Maximum DTI",
        kind: "number",
        default: 43,
        min: 1,
        max: 100,
        step: 1,
      },
      {
        key: "downPayment",
        label: "Down payment",
        kind: "number",
        default: 20000,
        min: 0,
        max: 1000000000,
      },
      {
        key: "annualRate",
        label: "Annual interest rate",
        kind: "number",
        default: 6,
        min: 0,
        max: 100,
        step: 0.01,
      },
      yearsField("years", "Loan term", 30),
    ],
    outputs: [
      moneyOutput("maxMonthlyPayment", "Maximum monthly payment"),
      moneyOutput("maxLoan", "Maximum loan"),
      moneyOutput("maxPurchasePrice", "Maximum purchase price"),
    ],
    example: {},
    compute: (input) =>
      loanAffordability({
        annualIncome: inputNumber(input, "annualIncome"),
        monthlyDebts: inputNumber(input, "monthlyDebts"),
        maxDtiPct: inputNumber(input, "maxDtiPct"),
        downPayment: inputNumber(input, "downPayment"),
        annualRatePct: inputNumber(input, "annualRate"),
        years: inputNumber(input, "years"),
      }),
  }),

  financeCalculator({
    id: "loan_comparison",
    name: "Loan Comparison Calculator",
    slug: "loan-comparison",
    topic: "loans",
    description:
      "Compare two loan offers side by side by payment and total interest.",
    keywords: ["compare loans", "loan offers", "interest"],
    formula: {
      id: "finance.loan_comparison",
      expression:
        "compare amortized payments and total interest for offer A and B",
      assumptions: ["Same principal; fees are not included.", LOAN_DISCLAIMER],
      source: "Amortizing loan arithmetic",
    },
    fields: [
      currencyField(),
      {
        key: "principal",
        label: "Loan amount",
        kind: "number",
        default: 200000,
        min: 0.01,
        max: 1000000000,
      },
      {
        key: "rateAPct",
        label: "Offer A rate",
        kind: "number",
        default: 5.5,
        min: 0,
        max: 100,
        step: 0.01,
      },
      yearsField("yearsA", "Offer A term", 30),
      {
        key: "rateBPct",
        label: "Offer B rate",
        kind: "number",
        default: 6.25,
        min: 0,
        max: 100,
        step: 0.01,
      },
      yearsField("yearsB", "Offer B term", 30),
    ],
    outputs: [
      moneyOutput("paymentA", "Offer A payment"),
      moneyOutput("paymentB", "Offer B payment"),
      moneyOutput("interestA", "Offer A interest"),
      moneyOutput("interestB", "Offer B interest"),
      moneyOutput("paymentDifference", "Payment difference (A − B)"),
      moneyOutput("interestDifference", "Interest difference (A − B)"),
      textOutput("betterOption", "Lower total interest"),
    ],
    example: {},
    compute: (input) =>
      loanComparison({
        principal: inputNumber(input, "principal"),
        rateAPct: inputNumber(input, "rateAPct"),
        yearsA: inputNumber(input, "yearsA"),
        rateBPct: inputNumber(input, "rateBPct"),
        yearsB: inputNumber(input, "yearsB"),
      }),
  }),

  financeCalculator({
    id: "early_loan_repayment",
    name: "Early Loan Repayment Calculator",
    slug: "early-loan-repayment",
    topic: "loans",
    description:
      "Measure the interest and time saved by adding extra principal to every payment.",
    keywords: ["early repayment", "extra payment", "interest saved"],
    formula: {
      id: "finance.early_repayment",
      expression: "compare baseline amortization with extra principal",
      assumptions: [
        "The extra amount is paid every period and applied to principal.",
        "No prepayment penalty.",
        LOAN_DISCLAIMER,
      ],
      source: "Amortization with additional principal",
    },
    fields: [
      currencyField(),
      {
        key: "principal",
        label: "Loan amount",
        kind: "number",
        default: 250000,
        min: 0.01,
        max: 1000000000,
      },
      {
        key: "annualRate",
        label: "Annual interest rate",
        kind: "number",
        default: 6,
        min: 0,
        max: 100,
        step: 0.01,
      },
      yearsField("years", "Loan term", 30),
      {
        key: "extraPayment",
        label: "Extra monthly payment",
        kind: "number",
        default: 250,
        min: 0.01,
        max: 1000000,
      },
    ],
    outputs: [
      moneyOutput("baselinePayment", "Baseline payment"),
      moneyOutput("interestSaved", "Interest saved"),
      integerOutput("monthsSaved", "Payments saved"),
      moneyOutput("extraPaid", "Total extra paid"),
      seriesOutput("baselineBalanceSeries", "Baseline balance"),
      seriesOutput("acceleratedBalanceSeries", "Accelerated balance"),
    ],
    example: {},
    compute: (input) => {
      const result = earlyRepayment({
        principal: inputNumber(input, "principal"),
        annualRatePct: inputNumber(input, "annualRate"),
        years: inputNumber(input, "years"),
        extraPayment: inputNumber(input, "extraPayment"),
      });
      return {
        baselinePayment: result.baseline.payment,
        interestSaved: result.interestSaved,
        monthsSaved: result.monthsSaved,
        extraPaid: result.extraPaid,
        baselineBalanceSeries: result.baseline.balanceSeries,
        acceleratedBalanceSeries: result.accelerated.balanceSeries,
      };
    },
  }),

  financeCalculator({
    id: "loan_refinancing",
    name: "Loan Refinancing Calculator",
    slug: "loan-refinancing",
    topic: "loans",
    description:
      "Compare your current loan with a refinance offer, including closing costs and break-even time.",
    keywords: ["refinance", "break-even", "closing costs"],
    formula: {
      id: "finance.loan_refinancing",
      expression: "break-even months = closing costs / monthly savings",
      assumptions: [
        "The new loan replaces the remaining balance.",
        "Closing costs are paid upfront.",
        LOAN_DISCLAIMER,
      ],
      source: "Amortizing loan comparison",
    },
    fields: [
      currencyField(),
      {
        key: "balance",
        label: "Remaining balance",
        kind: "number",
        default: 220000,
        min: 0.01,
        max: 1000000000,
      },
      {
        key: "currentRatePct",
        label: "Current rate",
        kind: "number",
        default: 6.5,
        min: 0,
        max: 100,
        step: 0.01,
      },
      yearsField("remainingYears", "Remaining term", 25),
      {
        key: "newRatePct",
        label: "New rate",
        kind: "number",
        default: 5.25,
        min: 0,
        max: 100,
        step: 0.01,
      },
      yearsField("newYears", "New term", 25),
      {
        key: "closingCosts",
        label: "Closing costs",
        kind: "number",
        default: 3500,
        min: 0,
        max: 1000000,
      },
    ],
    outputs: [
      moneyOutput("currentPayment", "Current payment"),
      moneyOutput("newPayment", "New payment"),
      moneyOutput("monthlySavings", "Monthly savings"),
      moneyOutput("lifetimeSavings", "Lifetime savings after costs"),
      numberOutput("breakEvenMonths", "Break-even", "months"),
    ],
    example: {},
    compute: (input) => {
      const result = refinance({
        balance: inputNumber(input, "balance"),
        currentRatePct: inputNumber(input, "currentRatePct"),
        remainingYears: inputNumber(input, "remainingYears"),
        newRatePct: inputNumber(input, "newRatePct"),
        newYears: inputNumber(input, "newYears"),
        closingCosts: inputNumber(input, "closingCosts"),
      });
      return {
        currentPayment: result.currentPayment,
        newPayment: result.newPayment,
        monthlySavings: result.monthlySavings,
        lifetimeSavings: result.lifetimeSavings,
        breakEvenMonths: result.breakEvenMonths,
      };
    },
  }),

  financeCalculator({
    id: "credit_card_payoff",
    name: "Credit Card Payoff Calculator",
    slug: "credit-card-payoff",
    topic: "loans",
    description:
      "See how long a card balance takes to clear, or the payment needed to clear it by a target month.",
    keywords: ["credit card", "payoff", "APR"],
    formula: {
      id: "finance.credit_card_payoff",
      expression: "payment = B i / (1 − (1 + i)^−n) for a target month count",
      assumptions: [
        "No new charges are added.",
        "The APR is fixed and interest compounds monthly.",
      ],
      source: "Standard credit-card amortization",
    },
    fields: [
      currencyField(),
      {
        key: "balance",
        label: "Card balance",
        kind: "number",
        default: 5000,
        min: 0.01,
        max: 1000000000,
      },
      {
        key: "annualRate",
        label: "Card APR",
        kind: "number",
        default: 22.9,
        min: 0,
        max: 100,
        step: 0.01,
      },
      {
        key: "mode",
        label: "Solve for",
        kind: "select",
        default: "payment",
        options: ["payment", "months"],
      },
      {
        key: "monthlyPayment",
        label: "Monthly payment",
        kind: "number",
        default: 250,
        min: 1,
        max: 1000000,
        hint: "Used when solving for months.",
      },
      {
        key: "targetMonths",
        label: "Target months",
        kind: "number",
        default: 24,
        min: 1,
        max: 600,
        step: 1,
        hint: "Used when solving for payment.",
      },
    ],
    outputs: [
      integerOutput("months", "Months to payoff"),
      moneyOutput("paymentUsed", "Payment"),
      moneyOutput("totalInterest", "Total interest"),
      moneyOutput("totalPaid", "Total paid"),
    ],
    example: {},
    compute: (input) => {
      const balance = inputNumber(input, "balance");
      const rate = inputNumber(input, "annualRate");
      const mode = inputString(input, "mode");
      if (mode === "months") {
        const payment = creditCardTargetPayment({
          balance,
          annualRatePct: rate,
          months: inputNumber(input, "targetMonths"),
        });
        const result = creditCardPayoff({
          balance,
          annualRatePct: rate,
          monthlyPayment: payment,
        });
        return {
          months: result.months,
          paymentUsed: payment,
          totalInterest: result.totalInterest,
          totalPaid: result.totalPaid,
        };
      }
      const payment = inputNumber(input, "monthlyPayment");
      const result = creditCardPayoff({
        balance,
        annualRatePct: rate,
        monthlyPayment: payment,
      });
      return {
        months: result.months,
        paymentUsed: payment,
        totalInterest: result.totalInterest,
        totalPaid: result.totalPaid,
      };
    },
  }),

  financeCalculator({
    id: "debt_snowball",
    name: "Debt Snowball Calculator",
    slug: "debt-snowball",
    topic: "loans",
    description:
      "Pay the smallest balance first, roll each minimum into the next debt and see the payoff order and interest.",
    keywords: ["debt snowball", "debt payoff", "smallest balance"],
    formula: {
      id: "finance.debt_snowball",
      expression: "target the smallest balance; roll over each freed minimum",
      assumptions: [
        "One line per debt: name, balance, APR, minimum payment.",
        "The extra budget is paid every month and no new borrowing is added.",
      ],
      source: "Debt snowball allocation method",
    },
    fields: [
      currencyField(),
      {
        key: "debts",
        label: "Debts",
        kind: "text",
        default:
          "Card A, 1800, 24, 60\nCard B, 5200, 18, 140\nCar, 9000, 7, 260",
        rows: 4,
        hint: "name, balance, APR, minimum payment",
      },
      {
        key: "extraBudget",
        label: "Extra monthly budget",
        kind: "number",
        default: 200,
        min: 0,
        max: 1000000,
      },
    ],
    outputs: [
      integerOutput("months", "Months to debt-free"),
      moneyOutput("totalInterest", "Total interest"),
      moneyOutput("totalPaid", "Total paid"),
      listOutput("payoffOrder", "Payoff order"),
      moneyOutput("avalancheInterest", "Avalanche comparison interest"),
      moneyOutput("interestDifference", "Interest difference vs avalanche"),
    ],
    example: {},
    compute: (input) => {
      const debts = parseDebtLines(inputString(input, "debts"));
      const extraBudget = inputNumber(input, "extraBudget");
      const snowball = debtStrategy({ debts, extraBudget, mode: "snowball" });
      const avalanche = debtStrategy({ debts, extraBudget, mode: "avalanche" });
      return {
        months: snowball.months,
        totalInterest: snowball.totalInterest,
        totalPaid: snowball.totalPaid,
        payoffOrder: snowball.payoffOrder,
        avalancheInterest: avalanche.totalInterest,
        interestDifference: snowball.totalInterest - avalanche.totalInterest,
      };
    },
  }),

  financeCalculator({
    id: "debt_avalanche",
    name: "Debt Avalanche Calculator",
    slug: "debt-avalanche",
    topic: "loans",
    description:
      "Pay the highest interest rate first, roll each minimum into the next debt and compare with snowball.",
    keywords: ["debt avalanche", "highest interest", "debt payoff"],
    formula: {
      id: "finance.debt_avalanche",
      expression: "target the highest APR; roll over each freed minimum",
      assumptions: [
        "One line per debt: name, balance, APR, minimum payment.",
        "The extra budget is paid every month and no new borrowing is added.",
      ],
      source: "Debt avalanche allocation method",
    },
    fields: [
      currencyField(),
      {
        key: "debts",
        label: "Debts",
        kind: "text",
        default:
          "Card A, 1800, 24, 60\nCard B, 5200, 18, 140\nCar, 9000, 7, 260",
        rows: 4,
        hint: "name, balance, APR, minimum payment",
      },
      {
        key: "extraBudget",
        label: "Extra monthly budget",
        kind: "number",
        default: 200,
        min: 0,
        max: 1000000,
      },
    ],
    outputs: [
      integerOutput("months", "Months to debt-free"),
      moneyOutput("totalInterest", "Total interest"),
      moneyOutput("totalPaid", "Total paid"),
      listOutput("payoffOrder", "Payoff order"),
      moneyOutput("snowballInterest", "Snowball comparison interest"),
      moneyOutput("interestDifference", "Interest difference vs snowball"),
    ],
    example: {},
    compute: (input) => {
      const debts = parseDebtLines(inputString(input, "debts"));
      const extraBudget = inputNumber(input, "extraBudget");
      const avalanche = debtStrategy({ debts, extraBudget, mode: "avalanche" });
      const snowball = debtStrategy({ debts, extraBudget, mode: "snowball" });
      return {
        months: avalanche.months,
        totalInterest: avalanche.totalInterest,
        totalPaid: avalanche.totalPaid,
        payoffOrder: avalanche.payoffOrder,
        snowballInterest: snowball.totalInterest,
        interestDifference: avalanche.totalInterest - snowball.totalInterest,
      };
    },
  }),
];
