import type { GeneratorWorkflowUi } from "./generator-workflow-ui";

/**
 * Finance workflow UI metadata. Inputs omitted here keep the defaults from
 * the canonical workflow definition, so the runner stays small while the
 * engine contract remains complete.
 */
export const FINANCE_WORKFLOW_UI: Record<string, GeneratorWorkflowUi> = {
  "finance-budget-invest-retire": {
    title: "Budget → invest → retirement",
    description:
      "See how a monthly surplus compounds, then how the resulting balance looks at retirement.",
    runLabel: "Project my plan",
    inputs: [
      {
        key: "monthlyIncome",
        label: "Monthly income",
        kind: "number",
        defaultValue: 6000,
      },
      {
        key: "savings",
        label: "Monthly savings already budgeted",
        kind: "number",
        defaultValue: 800,
      },
      {
        key: "annualReturn",
        label: "Annual return",
        kind: "number",
        defaultValue: 7,
        hint: "Percent; a hypothetical constant return.",
      },
      {
        key: "years",
        label: "Investment years",
        kind: "number",
        defaultValue: 20,
      },
      {
        key: "currentAge",
        label: "Current age",
        kind: "number",
        defaultValue: 32,
      },
      {
        key: "retirementAge",
        label: "Retirement age",
        kind: "number",
        defaultValue: 65,
      },
    ],
    outputs: [
      { key: "monthlySurplus", label: "Monthly surplus", kind: "text" },
      { key: "investedValue", label: "Investment value", kind: "text" },
      { key: "retirementSavings", label: "Retirement savings", kind: "text" },
      { key: "inflationAdjusted", label: "In today's money", kind: "text" },
    ],
  },
  "finance-property-investment": {
    title: "Property → mortgage → cash flow → ROI",
    description:
      "Size the cash needed, calculate the mortgage, subtract rental costs and measure the return.",
    runLabel: "Analyze property",
    inputs: [
      {
        key: "price",
        label: "Property price",
        kind: "number",
        defaultValue: 400000,
      },
      {
        key: "downPaymentPct",
        label: "Down payment",
        kind: "number",
        defaultValue: 20,
        hint: "Percent",
      },
      {
        key: "mortgageRate",
        label: "Mortgage rate",
        kind: "number",
        defaultValue: 6.5,
      },
      {
        key: "monthlyRent",
        label: "Monthly rent",
        kind: "number",
        defaultValue: 2400,
      },
      { key: "vacancyPct", label: "Vacancy", kind: "number", defaultValue: 5 },
      {
        key: "appreciationAmount",
        label: "Appreciation over horizon",
        kind: "number",
        defaultValue: 30000,
      },
    ],
    outputs: [
      { key: "cashNeeded", label: "Cash needed", kind: "text" },
      { key: "monthlyMortgage", label: "Monthly mortgage", kind: "text" },
      { key: "monthlyCashFlow", label: "Monthly cash flow", kind: "text" },
      { key: "annualCashFlow", label: "Annual cash flow", kind: "text" },
      { key: "roiPct", label: "ROI", kind: "text" },
    ],
  },
  "finance-loan-repayment-plan": {
    title: "Amortization → early repayment",
    description:
      "Build the baseline schedule, then compare it with extra principal payments.",
    runLabel: "Compare repayment",
    inputs: [
      {
        key: "principal",
        label: "Loan amount",
        kind: "number",
        defaultValue: 250000,
      },
      {
        key: "annualRate",
        label: "Annual rate",
        kind: "number",
        defaultValue: 6,
      },
      { key: "years", label: "Term (years)", kind: "number", defaultValue: 30 },
      {
        key: "extraPayment",
        label: "Extra monthly payment",
        kind: "number",
        defaultValue: 250,
      },
    ],
    outputs: [
      { key: "baselinePayment", label: "Baseline payment", kind: "text" },
      { key: "baselineInterest", label: "Baseline interest", kind: "text" },
      { key: "interestSaved", label: "Interest saved", kind: "text" },
      { key: "monthsSaved", label: "Payments saved", kind: "text" },
    ],
  },
  "finance-salary-emergency-fund": {
    title: "Salary → allocation → emergency fund",
    description:
      "Convert salary to monthly pay, split it by your chosen percentages and fund an emergency reserve.",
    runLabel: "Build the plan",
    inputs: [
      {
        key: "annualSalary",
        label: "Annual salary",
        kind: "number",
        defaultValue: 75000,
      },
      { key: "needsPct", label: "Needs", kind: "number", defaultValue: 50 },
      { key: "savingsPct", label: "Savings", kind: "number", defaultValue: 20 },
      {
        key: "monthlyExpenses",
        label: "Essential monthly expenses",
        kind: "number",
        defaultValue: 3500,
      },
      {
        key: "currentSavings",
        label: "Current reserve",
        kind: "number",
        defaultValue: 8000,
      },
    ],
    outputs: [
      { key: "monthlyGross", label: "Monthly gross", kind: "text" },
      { key: "needs", label: "Needs", kind: "text" },
      { key: "savings", label: "Savings", kind: "text" },
      { key: "emergencyTarget", label: "Emergency target", kind: "text" },
      { key: "monthsToTarget", label: "Months to target", kind: "text" },
    ],
  },
  "finance-business-plan": {
    title: "Revenue → margin → break-even → runway",
    description:
      "Measure net revenue and margin, find break-even volume and project cash runway.",
    runLabel: "Run business model",
    inputs: [
      { key: "units", label: "Units", kind: "number", defaultValue: 1000 },
      {
        key: "pricePerUnit",
        label: "Price per unit",
        kind: "number",
        defaultValue: 50,
      },
      { key: "profit", label: "Profit", kind: "number", defaultValue: 20000 },
      {
        key: "fixedCosts",
        label: "Fixed costs",
        kind: "number",
        defaultValue: 50000,
      },
      {
        key: "cashBalance",
        label: "Cash balance",
        kind: "number",
        defaultValue: 500000,
      },
      {
        key: "monthlyExpenses",
        label: "Monthly expenses",
        kind: "number",
        defaultValue: 80000,
      },
    ],
    outputs: [
      { key: "netRevenue", label: "Net revenue", kind: "text" },
      { key: "marginPct", label: "Profit margin", kind: "text" },
      { key: "breakEvenUnits", label: "Break-even units", kind: "text" },
      { key: "runwayMonths", label: "Runway months", kind: "text" },
    ],
  },
  "finance-unit-economics": {
    title: "CAC → LTV → ratio",
    description:
      "Calculate acquisition cost and lifetime value, then compare them.",
    runLabel: "Calculate unit economics",
    inputs: [
      {
        key: "marketingSpend",
        label: "Marketing spend",
        kind: "number",
        defaultValue: 20000,
      },
      {
        key: "salesSpend",
        label: "Sales spend",
        kind: "number",
        defaultValue: 15000,
      },
      {
        key: "newCustomers",
        label: "New customers",
        kind: "number",
        defaultValue: 100,
      },
      {
        key: "monthlyArpu",
        label: "Monthly ARPU",
        kind: "number",
        defaultValue: 50,
      },
      {
        key: "monthlyChurnPct",
        label: "Monthly churn",
        kind: "number",
        defaultValue: 3,
      },
    ],
    outputs: [
      { key: "cac", label: "CAC", kind: "text" },
      { key: "ltv", label: "LTV", kind: "text" },
      { key: "ratio", label: "LTV-to-CAC", kind: "text" },
      { key: "health", label: "Interpretation", kind: "text" },
    ],
  },
  "finance-dividend-reinvestment": {
    title: "Dividend income → reinvestment → inflation",
    description:
      "Calculate dividend income, reinvest it with growth and see the inflation-adjusted value.",
    runLabel: "Project dividends",
    inputs: [
      { key: "shares", label: "Shares", kind: "number", defaultValue: 500 },
      {
        key: "dividendPerShare",
        label: "Dividend per share",
        kind: "number",
        defaultValue: 0.5,
      },
      {
        key: "sharePrice",
        label: "Share price",
        kind: "number",
        defaultValue: 60,
      },
      { key: "years", label: "Years", kind: "number", defaultValue: 10 },
      {
        key: "inflationPct",
        label: "Inflation",
        kind: "number",
        defaultValue: 2.5,
      },
    ],
    outputs: [
      { key: "annualIncome", label: "Annual dividend income", kind: "text" },
      { key: "reinvestedValue", label: "Reinvested value", kind: "text" },
      { key: "inflatedValue", label: "Future cost equivalent", kind: "text" },
      { key: "purchasingPower", label: "Purchasing power", kind: "text" },
    ],
  },
};
