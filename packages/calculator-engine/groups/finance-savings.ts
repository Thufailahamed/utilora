import { inputNumber, inputString } from "../core/spec.ts";
import {
  emergencyFund,
  fireCalculator,
  financialIndependence,
  growthProjection,
  monthlySavingsRequirement,
  retirementIncome,
  retirementProjection,
  retirementWithdrawal,
  savingsGoal,
  savingsWithdrawalDuration,
} from "../finance/index.ts";
import {
  INVESTMENT_DISCLAIMER,
  compoundingField,
  contributionFrequencyField,
  currencyField,
  financeCalculator,
  moneyOutput,
  numberOutput,
  percentOutput,
  selectField,
  seriesOutput,
  textOutput,
  yearsField,
} from "./finance-shared.ts";

export const financeSavingsSpecs = [
  financeCalculator({
    id: "savings_growth",
    name: "Savings Growth Calculator",
    slug: "savings-growth",
    topic: "savings",
    description:
      "Project a savings account or deposit with regular contributions and compound interest.",
    keywords: ["savings", "growth", "deposit", "interest"],
    formula: {
      id: "finance.savings_growth",
      expression: "FV = P(1+i)^n + C[((1+i)^n − 1)/i]",
      assumptions: [
        "The rate and contributions are constant.",
        INVESTMENT_DISCLAIMER,
      ],
      source: "Future value with regular contributions",
    },
    fields: [
      currencyField(),
      {
        key: "initialSavings",
        label: "Starting savings",
        kind: "number",
        default: 5000,
        min: 0,
        max: 1000000000,
      },
      {
        key: "contribution",
        label: "Regular contribution",
        kind: "number",
        default: 300,
        min: 0,
        max: 1000000,
      },
      {
        key: "annualRate",
        label: "Annual interest rate",
        kind: "number",
        default: 4,
        min: -100,
        max: 1000,
        step: 0.01,
      },
      yearsField(),
      contributionFrequencyField(),
      compoundingField("monthly"),
    ],
    outputs: [
      moneyOutput("futureValue", "Projected savings"),
      moneyOutput("totalContributions", "Total contributed"),
      moneyOutput("interestEarned", "Interest earned"),
      seriesOutput("balanceSeries", "Balance over time"),
      seriesOutput("contributionSeries", "Cumulative contributions"),
    ],
    example: {},
    compute: (input) => {
      const result = growthProjection({
        principal: inputNumber(input, "initialSavings"),
        annualRatePct: inputNumber(input, "annualRate"),
        years: inputNumber(input, "years"),
        compounding: inputString(input, "compounding") as never,
        contribution: inputNumber(input, "contribution"),
        contributionFrequency: inputString(
          input,
          "contributionFrequency",
        ) as never,
        timing: "end",
      });
      return {
        futureValue: result.futureValue,
        totalContributions: result.totalInvested,
        interestEarned: result.interestEarned,
        balanceSeries: result.balanceSeries,
        contributionSeries: result.contributionSeries,
      };
    },
  }),

  financeCalculator({
    id: "savings_goal",
    name: "Savings Goal Calculator",
    slug: "savings-goal",
    topic: "savings",
    description:
      "See how long it takes to reach a savings target with your current balance and monthly contribution.",
    keywords: ["savings goal", "time to goal", "save"],
    formula: {
      id: "finance.savings_goal",
      expression: "solve for months n where FV(n) ≥ goal",
      assumptions: [
        "The return and contribution are constant.",
        "Contributions are monthly.",
      ],
      source: "Iterative compound savings balance",
    },
    fields: [
      currencyField(),
      {
        key: "goal",
        label: "Savings goal",
        kind: "number",
        default: 25000,
        min: 0.01,
        max: 1000000000,
      },
      {
        key: "currentSavings",
        label: "Current savings",
        kind: "number",
        default: 5000,
        min: 0,
        max: 1000000000,
      },
      {
        key: "annualRatePct",
        label: "Annual return",
        kind: "number",
        default: 3,
        min: -100,
        max: 1000,
        step: 0.01,
      },
      {
        key: "monthlyContribution",
        label: "Monthly contribution",
        kind: "number",
        default: 400,
        min: 0,
        max: 1000000,
      },
    ],
    outputs: [
      integerOutputMonths(),
      numberOutput("years", "Years", "years"),
      moneyOutput("totalContributions", "Total contributions"),
      moneyOutput("finalBalance", "Balance at goal"),
      {
        key: "reached",
        label: "Goal reached within 100 years",
        kind: "boolean",
      },
    ],
    example: {},
    compute: (input) => {
      const result = savingsGoal({
        goal: inputNumber(input, "goal"),
        currentSavings: inputNumber(input, "currentSavings"),
        annualRatePct: inputNumber(input, "annualRatePct"),
        monthlyContribution: inputNumber(input, "monthlyContribution"),
      });
      return {
        months: result.months,
        years: result.years,
        totalContributions: result.totalContributions,
        finalBalance: result.finalBalance,
        reached: result.reached,
      };
    },
  }),

  financeCalculator({
    id: "monthly_savings_requirement",
    name: "Monthly Savings Requirement Calculator",
    slug: "monthly-savings-requirement",
    topic: "savings",
    description:
      "Find the monthly contribution needed to reach a target by a deadline.",
    keywords: ["savings requirement", "monthly saving", "goal"],
    formula: {
      id: "finance.monthly_savings_requirement",
      expression: "C = (target − P(1+i)^n) / annuity factor",
      assumptions: [
        "Contributions are monthly at the end of each period.",
        "The return is constant.",
      ],
      source: "Future-value annuity solved for contribution",
    },
    fields: [
      currencyField(),
      {
        key: "goal",
        label: "Target amount",
        kind: "number",
        default: 25000,
        min: 0.01,
        max: 1000000000,
      },
      {
        key: "currentSavings",
        label: "Current savings",
        kind: "number",
        default: 5000,
        min: 0,
        max: 1000000000,
      },
      {
        key: "annualRatePct",
        label: "Annual return",
        kind: "number",
        default: 3,
        min: -100,
        max: 1000,
        step: 0.01,
      },
      yearsField(),
    ],
    outputs: [
      moneyOutput("monthlyContribution", "Required monthly contribution"),
      moneyOutput("totalContributions", "Total contributions"),
      moneyOutput("gap", "Gap to target"),
      moneyOutput("projectedFromCurrent", "Current savings projected"),
    ],
    example: {},
    compute: (input) => {
      const goal = inputNumber(input, "goal");
      const current = inputNumber(input, "currentSavings");
      const rate = inputNumber(input, "annualRatePct");
      const years = inputNumber(input, "years");
      const required = monthlySavingsRequirement({
        goal,
        currentSavings: current,
        annualRatePct: rate,
        years,
      });
      const projected = growthProjection({
        principal: current,
        annualRatePct: rate,
        years,
        compounding: "monthly",
      });
      return {
        monthlyContribution: required,
        totalContributions: required * years * 12,
        gap: Math.max(0, goal - current),
        projectedFromCurrent: projected.futureValue,
      };
    },
  }),

  financeCalculator({
    id: "emergency_fund",
    name: "Emergency Fund Calculator",
    slug: "emergency-fund",
    topic: "savings",
    description:
      "Set an emergency-fund target from monthly expenses and see how long the gap takes to fill.",
    keywords: ["emergency fund", "rainy day", "months of expenses"],
    formula: {
      id: "finance.emergency_fund",
      expression: "target = monthly expenses × months of cover",
      assumptions: [
        "The fund target is a multiple of essential monthly expenses.",
        "No investment return is assumed.",
      ],
      source: "Months-of-expenses reserve model",
    },
    fields: [
      currencyField(),
      {
        key: "monthlyExpenses",
        label: "Essential monthly expenses",
        kind: "number",
        default: 3500,
        min: 0.01,
        max: 1000000,
      },
      {
        key: "monthsTarget",
        label: "Months of cover",
        kind: "number",
        default: 6,
        min: 1,
        max: 36,
        step: 1,
      },
      {
        key: "currentSavings",
        label: "Current emergency savings",
        kind: "number",
        default: 8000,
        min: 0,
        max: 1000000000,
      },
      {
        key: "monthlySavings",
        label: "Monthly amount available",
        kind: "number",
        default: 500,
        min: 0,
        max: 1000000,
      },
    ],
    outputs: [
      moneyOutput("target", "Emergency fund target"),
      moneyOutput("gap", "Remaining gap"),
      integerOutputMonthsToTarget(),
      percentOutput("fundedPct", "Funded percentage"),
      {
        key: "reachable",
        label: "Reachable with a contribution",
        kind: "boolean",
      },
    ],
    example: {},
    compute: (input) => {
      const result = emergencyFund({
        monthlyExpenses: inputNumber(input, "monthlyExpenses"),
        monthsTarget: inputNumber(input, "monthsTarget"),
        currentSavings: inputNumber(input, "currentSavings"),
        monthlySavings: inputNumber(input, "monthlySavings"),
      });
      return {
        target: result.target,
        gap: result.gap,
        monthsToTarget: result.monthsToTarget,
        fundedPct: result.fundedPct,
        reachable: result.reachable,
      };
    },
  }),

  financeCalculator({
    id: "retirement_savings",
    name: "Retirement Savings Calculator",
    slug: "retirement-savings",
    topic: "retirement",
    description:
      "Project retirement savings from your age, current balance, monthly contributions, return, fees and inflation.",
    keywords: ["retirement savings", "pension", "retirement projection"],
    formula: {
      id: "finance.retirement_savings",
      expression:
        "project monthly contributions to retirement age, then deflate to today's money",
      assumptions: [
        "Contributions occur monthly and grow at a constant return.",
        "Retirement spending is modeled separately in the retirement income calculator.",
        INVESTMENT_DISCLAIMER,
      ],
      source: "Future value with contributions and Fisher inflation adjustment",
    },
    fields: [
      currencyField(),
      {
        key: "currentAge",
        label: "Current age",
        kind: "number",
        default: 32,
        min: 0,
        max: 100,
        step: 1,
      },
      {
        key: "retirementAge",
        label: "Retirement age",
        kind: "number",
        default: 65,
        min: 1,
        max: 100,
        step: 1,
      },
      {
        key: "currentSavings",
        label: "Current retirement savings",
        kind: "number",
        default: 50000,
        min: 0,
        max: 1000000000,
      },
      {
        key: "monthlyContribution",
        label: "Monthly contribution",
        kind: "number",
        default: 600,
        min: 0,
        max: 1000000,
      },
      {
        key: "annualReturnPct",
        label: "Expected annual return",
        kind: "number",
        default: 7,
        min: -100,
        max: 1000,
        step: 0.1,
      },
      {
        key: "inflationPct",
        label: "Inflation",
        kind: "number",
        default: 2.5,
        min: -50,
        max: 100,
        step: 0.1,
      },
      {
        key: "annualFeePct",
        label: "Annual fee",
        kind: "number",
        default: 0.3,
        min: 0,
        max: 50,
        step: 0.05,
      },
    ],
    outputs: [
      moneyOutput("projectedSavings", "Projected savings at retirement"),
      moneyOutput("inflationAdjustedSavings", "In today's purchasing power"),
      moneyOutput("totalContributions", "Total contributions"),
      moneyOutput("investmentGrowth", "Investment growth"),
      integerOutputYearsToRetirement(),
      percentOutput("effectiveAnnualRatePct", "Effective annual return"),
      seriesOutput("savingsSeries", "Savings projection"),
      seriesOutput("contributionSeries", "Cumulative contributions"),
    ],
    example: {},
    compute: (input) => {
      const result = retirementProjection({
        currentAge: inputNumber(input, "currentAge"),
        retirementAge: inputNumber(input, "retirementAge"),
        currentSavings: inputNumber(input, "currentSavings"),
        monthlyContribution: inputNumber(input, "monthlyContribution"),
        annualReturnPct: inputNumber(input, "annualReturnPct"),
        inflationPct: inputNumber(input, "inflationPct"),
        annualFeePct: inputNumber(input, "annualFeePct"),
      });
      return {
        projectedSavings: result.projectedSavings,
        inflationAdjustedSavings: result.inflationAdjustedSavings,
        totalContributions: result.totalContributions,
        investmentGrowth: result.investmentGrowth,
        yearsToRetirement: result.years,
        effectiveAnnualRatePct: result.effectiveAnnualRatePct,
        savingsSeries: result.savingsSeries,
        contributionSeries: result.contributionSeries,
      };
    },
  }),

  financeCalculator({
    id: "retirement_income",
    name: "Retirement Income Calculator",
    slug: "retirement-income",
    topic: "retirement",
    description:
      "Estimate annual and monthly retirement withdrawals from a nest egg and a withdrawal rate.",
    keywords: ["retirement income", "withdrawal rate", "nest egg"],
    formula: {
      id: "finance.retirement_income",
      expression: "annual withdrawal = nest egg × withdrawal rate",
      assumptions: [
        "The withdrawal rate is a planning assumption, not a guaranteed safe rate.",
        "Inflation-adjusted values are expressed in today's money at the end of the retirement period.",
        INVESTMENT_DISCLAIMER,
      ],
      source: "Withdrawal-rate arithmetic and Fisher adjustment",
    },
    fields: [
      currencyField(),
      {
        key: "nestEgg",
        label: "Nest egg",
        kind: "number",
        default: 750000,
        min: 0.01,
        max: 1000000000,
      },
      {
        key: "withdrawalRatePct",
        label: "Withdrawal rate",
        kind: "number",
        default: 4,
        min: 0.1,
        max: 20,
        step: 0.1,
      },
      {
        key: "inflationPct",
        label: "Inflation",
        kind: "number",
        default: 2.5,
        min: -50,
        max: 100,
        step: 0.1,
      },
      yearsField("retirementYears", "Retirement length", 25),
    ],
    outputs: [
      moneyOutput("annualWithdrawal", "Annual withdrawal"),
      moneyOutput("monthlyWithdrawal", "Monthly withdrawal"),
      moneyOutput(
        "inflationAdjustedAnnual",
        "Inflation-adjusted annual income",
      ),
      moneyOutput(
        "inflationAdjustedMonthly",
        "Inflation-adjusted monthly income",
      ),
    ],
    example: {},
    compute: (input) =>
      retirementIncome({
        nestEgg: inputNumber(input, "nestEgg"),
        withdrawalRatePct: inputNumber(input, "withdrawalRatePct"),
        inflationPct: inputNumber(input, "inflationPct"),
        retirementYears: inputNumber(input, "retirementYears"),
      }),
  }),

  financeCalculator({
    id: "financial_independence",
    name: "Financial Independence Calculator",
    slug: "financial-independence",
    topic: "retirement",
    description:
      "Estimate your FI number and the years to reach it from savings, contributions and a real return.",
    keywords: ["financial independence", "FI number", "retire early"],
    formula: {
      id: "finance.financial_independence",
      expression:
        "FI number = annual expenses / withdrawal rate; grow savings at the real return",
      assumptions: [
        "Expenses and the real return are constant.",
        "The withdrawal rate is a planning choice, not a guarantee.",
        INVESTMENT_DISCLAIMER,
      ],
      source: "Safe-withdrawal-rate planning identity",
    },
    fields: [
      currencyField(),
      {
        key: "annualExpenses",
        label: "Annual expenses",
        kind: "number",
        default: 48000,
        min: 0.01,
        max: 1000000000,
      },
      {
        key: "withdrawalRatePct",
        label: "Withdrawal rate",
        kind: "number",
        default: 4,
        min: 0.1,
        max: 20,
        step: 0.1,
      },
      {
        key: "currentSavings",
        label: "Current savings",
        kind: "number",
        default: 100000,
        min: 0,
        max: 1000000000,
      },
      {
        key: "monthlyContribution",
        label: "Monthly contribution",
        kind: "number",
        default: 1500,
        min: 0,
        max: 1000000,
      },
      {
        key: "annualReturnPct",
        label: "Expected annual return",
        kind: "number",
        default: 7,
        min: -100,
        max: 1000,
        step: 0.1,
      },
      {
        key: "inflationPct",
        label: "Inflation",
        kind: "number",
        default: 2.5,
        min: -50,
        max: 100,
        step: 0.1,
      },
    ],
    outputs: [
      moneyOutput("fiNumber", "Financial independence number"),
      numberOutput("yearsToFi", "Years to FI", "years"),
      integerOutputMonthsToFi(),
      moneyOutput("projectedBalance", "Projected balance at FI"),
      percentOutput("realReturnPct", "Real return"),
      { key: "reached", label: "Reached within 100 years", kind: "boolean" },
      seriesOutput("balanceSeries", "Balance projection"),
    ],
    example: {},
    compute: (input) =>
      financialIndependence({
        annualExpenses: inputNumber(input, "annualExpenses"),
        withdrawalRatePct: inputNumber(input, "withdrawalRatePct"),
        currentSavings: inputNumber(input, "currentSavings"),
        monthlyContribution: inputNumber(input, "monthlyContribution"),
        annualReturnPct: inputNumber(input, "annualReturnPct"),
        inflationPct: inputNumber(input, "inflationPct"),
      }),
  }),

  financeCalculator({
    id: "fire_calculator",
    name: "FIRE Calculator",
    slug: "fire",
    topic: "retirement",
    description:
      "Estimate a FIRE target from income, expenses, savings rate and a chosen lean, regular or fat style.",
    keywords: ["FIRE", "financial independence retire early", "savings rate"],
    formula: {
      id: "finance.fire",
      expression: "FI target = expenses × style multiplier / withdrawal rate",
      assumptions: [
        "Annual savings are income minus expenses and are contributed monthly.",
        "The style multiplier is 70% for lean, 100% for regular and 150% for fat.",
        INVESTMENT_DISCLAIMER,
      ],
      source: "FIRE planning identity",
    },
    fields: [
      currencyField(),
      {
        key: "currentAge",
        label: "Current age",
        kind: "number",
        default: 30,
        min: 0,
        max: 100,
        step: 1,
      },
      {
        key: "annualIncome",
        label: "Annual income",
        kind: "number",
        default: 90000,
        min: 0.01,
        max: 1000000000,
      },
      {
        key: "annualExpenses",
        label: "Annual expenses",
        kind: "number",
        default: 45000,
        min: 0.01,
        max: 1000000000,
      },
      {
        key: "currentSavings",
        label: "Current savings",
        kind: "number",
        default: 80000,
        min: 0,
        max: 1000000000,
      },
      {
        key: "annualReturnPct",
        label: "Expected annual return",
        kind: "number",
        default: 7,
        min: -100,
        max: 1000,
        step: 0.1,
      },
      {
        key: "inflationPct",
        label: "Inflation",
        kind: "number",
        default: 2.5,
        min: -50,
        max: 100,
        step: 0.1,
      },
      {
        key: "withdrawalRatePct",
        label: "Withdrawal rate",
        kind: "number",
        default: 4,
        min: 0.1,
        max: 20,
        step: 0.1,
      },
      selectField("fireType", "FIRE style", "regular", [
        "lean",
        "regular",
        "fat",
      ]),
    ],
    outputs: [
      moneyOutput("fiNumber", "FIRE number"),
      numberOutput("yearsToFi", "Years to FIRE", "years"),
      numberOutput("fireAge", "Projected FIRE age", "years"),
      percentOutput("savingsRatePct", "Savings rate"),
      moneyOutput("annualSavings", "Annual savings"),
      moneyOutput("projectedBalance", "Projected balance"),
      percentOutput("realReturnPct", "Real return"),
      { key: "reached", label: "Reached within 100 years", kind: "boolean" },
      seriesOutput("balanceSeries", "Balance projection"),
    ],
    example: {},
    compute: (input) => {
      const result = fireCalculator({
        currentAge: inputNumber(input, "currentAge"),
        annualIncome: inputNumber(input, "annualIncome"),
        annualExpenses: inputNumber(input, "annualExpenses"),
        currentSavings: inputNumber(input, "currentSavings"),
        annualReturnPct: inputNumber(input, "annualReturnPct"),
        inflationPct: inputNumber(input, "inflationPct"),
        withdrawalRatePct: inputNumber(input, "withdrawalRatePct"),
        fireType: inputString(input, "fireType") as never,
      });
      return {
        fiNumber: result.fiNumber,
        yearsToFi: result.yearsToFi,
        fireAge: result.fireAge,
        savingsRatePct: result.savingsRatePct,
        annualSavings: result.annualSavings,
        projectedBalance: result.projectedBalance,
        realReturnPct: result.realReturnPct,
        reached: result.reached,
        balanceSeries: result.balanceSeries,
      };
    },
  }),

  financeCalculator({
    id: "retirement_withdrawal",
    name: "Retirement Withdrawal Calculator",
    slug: "retirement-withdrawal",
    topic: "retirement",
    description:
      "Test a retirement balance against annual withdrawals, returns and inflation.",
    keywords: ["retirement withdrawal", "drawdown", "inflation"],
    formula: {
      id: "finance.retirement_withdrawal",
      expression: "each year: withdraw, then grow the remaining balance",
      assumptions: [
        "Withdrawals occur at the start of each year and rise with inflation.",
        "The return is constant; sequence-of-returns risk is not modeled.",
        INVESTMENT_DISCLAIMER,
      ],
      source: "Annual retirement drawdown recurrence",
    },
    fields: [
      currencyField(),
      {
        key: "startingBalance",
        label: "Starting balance",
        kind: "number",
        default: 800000,
        min: 0.01,
        max: 1000000000,
      },
      {
        key: "annualWithdrawal",
        label: "First-year withdrawal",
        kind: "number",
        default: 32000,
        min: 0.01,
        max: 10000000,
      },
      {
        key: "annualReturnPct",
        label: "Annual return",
        kind: "number",
        default: 5,
        min: -100,
        max: 1000,
        step: 0.1,
      },
      {
        key: "inflationPct",
        label: "Inflation",
        kind: "number",
        default: 2.5,
        min: -50,
        max: 100,
        step: 0.1,
      },
      yearsField("years", "Retirement length", 30),
    ],
    outputs: [
      moneyOutput("endingBalance", "Ending balance"),
      moneyOutput("totalWithdrawn", "Total withdrawn"),
      integerOutputYearsLasted(),
      {
        key: "lastedAllYears",
        label: "Lasted the full period",
        kind: "boolean",
      },
      seriesOutput("balanceSeries", "Balance over time"),
    ],
    example: {},
    compute: (input) =>
      retirementWithdrawal({
        startingBalance: inputNumber(input, "startingBalance"),
        annualWithdrawal: inputNumber(input, "annualWithdrawal"),
        annualReturnPct: inputNumber(input, "annualReturnPct"),
        inflationPct: inputNumber(input, "inflationPct"),
        years: inputNumber(input, "years"),
      }),
  }),

  financeCalculator({
    id: "savings_withdrawal_duration",
    name: "Savings Withdrawal Duration Calculator",
    slug: "savings-withdrawal-duration",
    topic: "retirement",
    description:
      "Find how long savings last with monthly withdrawals, a return and inflation.",
    keywords: ["withdrawal duration", "savings depletion", "drawdown"],
    formula: {
      id: "finance.savings_withdrawal_duration",
      expression:
        "monthly recurrence: withdraw, grow, raise withdrawal with inflation",
      assumptions: [
        "Withdrawals occur monthly and are increased once a year with inflation.",
        "The return is constant; market sequence risk is not modeled.",
        INVESTMENT_DISCLAIMER,
      ],
      source: "Monthly drawdown recurrence",
    },
    fields: [
      currencyField(),
      {
        key: "startingBalance",
        label: "Starting balance",
        kind: "number",
        default: 500000,
        min: 0.01,
        max: 1000000000,
      },
      {
        key: "monthlyWithdrawal",
        label: "Monthly withdrawal",
        kind: "number",
        default: 2500,
        min: 0.01,
        max: 1000000,
      },
      {
        key: "annualReturnPct",
        label: "Annual return",
        kind: "number",
        default: 4,
        min: -100,
        max: 1000,
        step: 0.1,
      },
      {
        key: "inflationPct",
        label: "Inflation",
        kind: "number",
        default: 2.5,
        min: -50,
        max: 100,
        step: 0.1,
      },
    ],
    outputs: [
      integerOutputMonthsDuration(),
      numberOutput("years", "Years", "years"),
      { key: "depleted", label: "Depleted within 100 years", kind: "boolean" },
      moneyOutput("totalWithdrawn", "Total withdrawn"),
      moneyOutput("remainingBalance", "Remaining balance"),
      textOutput("durationLabel", "Duration"),
      seriesOutput("balanceSeries", "Balance over time"),
    ],
    example: {},
    compute: (input) =>
      savingsWithdrawalDuration({
        startingBalance: inputNumber(input, "startingBalance"),
        monthlyWithdrawal: inputNumber(input, "monthlyWithdrawal"),
        annualReturnPct: inputNumber(input, "annualReturnPct"),
        inflationPct: inputNumber(input, "inflationPct"),
      }),
  }),
];

function integerOutputMonths() {
  return {
    key: "months",
    label: "Months to goal",
    kind: "integer" as const,
    unit: "months",
  };
}
function integerOutputMonthsToTarget() {
  return {
    key: "monthsToTarget",
    label: "Months to target",
    kind: "integer" as const,
    unit: "months",
  };
}
function integerOutputYearsToRetirement() {
  return {
    key: "yearsToRetirement",
    label: "Years to retirement",
    kind: "integer" as const,
    unit: "years",
  };
}
function integerOutputMonthsToFi() {
  return {
    key: "monthsToFi",
    label: "Months to FI",
    kind: "integer" as const,
    unit: "months",
  };
}
function integerOutputYearsLasted() {
  return {
    key: "yearsLasted",
    label: "Years lasted",
    kind: "integer" as const,
    unit: "years",
  };
}
function integerOutputMonthsDuration() {
  return {
    key: "months",
    label: "Months of withdrawals",
    kind: "integer" as const,
    unit: "months",
  };
}
