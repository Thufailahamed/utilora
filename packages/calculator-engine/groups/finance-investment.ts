import { inputNumber, inputString } from "../core/spec.ts";
import {
  dollarCostAveraging,
  inflationAdjustment,
  growthProjection,
  portfolioAllocation,
  presentValue,
  futureValue,
  simpleInterest,
  compoundInterest,
  cagr,
  doublingTime,
  ruleOf72,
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
  seriesOutput,
  timingField,
  yearsField,
  labelsOutput,
} from "./finance-shared.ts";

export const financeInvestmentSpecs = [
  financeCalculator({
    id: "investment_growth",
    name: "Investment Growth Calculator",
    slug: "investment-growth",
    topic: "investing",
    description:
      "Project an investment with regular contributions, fees and inflation so you can see nominal and real growth.",
    keywords: ["investment", "growth", "compound", "contributions"],
    formula: {
      id: "finance.investment_growth",
      expression: "FV = P(1+i)^n + C[((1+i)^n − 1)/i](1+i if due)",
      variables:
        "P = starting investment, C = contribution, i = periodic net return, n = periods.",
      assumptions: [
        "The annual return and fee are constant for the whole projection.",
        "Contributions are made at the selected frequency.",
        INVESTMENT_DISCLAIMER,
      ],
      source: "Standard future-value annuity formula",
    },
    fields: [
      currencyField(),
      {
        key: "initialInvestment",
        label: "Starting investment",
        kind: "number",
        default: 10000,
        min: 0,
        max: 1000000000,
      },
      {
        key: "monthlyContribution",
        label: "Regular contribution",
        kind: "number",
        default: 500,
        min: 0,
        max: 1000000,
      },
      {
        key: "annualReturn",
        label: "Expected annual return",
        kind: "number",
        default: 7,
        min: -100,
        max: 1000,
        step: 0.1,
        hint: "Percent (%)",
      },
      yearsField(),
      {
        key: "inflation",
        label: "Inflation",
        kind: "number",
        default: 2.5,
        min: -50,
        max: 100,
        step: 0.1,
        hint: "Percent (%)",
      },
      {
        key: "annualFee",
        label: "Annual fee",
        kind: "number",
        default: 0.25,
        min: 0,
        max: 50,
        step: 0.05,
        hint: "Percent of assets per year",
      },
      compoundingField(),
    ],
    outputs: [
      moneyOutput("futureValue", "Projected future value"),
      moneyOutput("totalContributions", "Total contributions"),
      moneyOutput("investmentGrowth", "Investment growth"),
      moneyOutput("inflationAdjustedValue", "Inflation-adjusted value"),
      percentOutput("effectiveAnnualRatePct", "Effective annual return"),
      seriesOutput("balanceSeries", "Projected balance"),
      seriesOutput("contributionSeries", "Cumulative contributions"),
    ],
    example: {},
    compute: (input) => {
      const years = inputNumber(input, "years");
      const inflation = inputNumber(input, "inflation");
      const projection = growthProjection({
        principal: inputNumber(input, "initialInvestment"),
        annualRatePct: inputNumber(input, "annualReturn"),
        annualFeePct: inputNumber(input, "annualFee"),
        years,
        compounding: inputString(input, "compounding") as never,
        contribution: inputNumber(input, "monthlyContribution"),
        contributionFrequency: "monthly",
        timing: "end",
      });
      return {
        futureValue: projection.futureValue,
        totalContributions: projection.totalInvested,
        investmentGrowth: projection.interestEarned,
        inflationAdjustedValue: inflationAdjustment(
          projection.futureValue,
          inflation,
          years,
        ).realValue,
        effectiveAnnualRatePct: projection.effectiveAnnualRatePct,
        balanceSeries: projection.balanceSeries,
        contributionSeries: projection.contributionSeries,
      };
    },
  }),

  financeCalculator({
    id: "compound_interest",
    name: "Compound Interest Calculator",
    slug: "compound-interest",
    topic: "investing",
    description:
      "See how a lump sum grows when interest is compounded annually, monthly, daily or continuously.",
    keywords: ["compound interest", "compounding", "savings", "interest"],
    formula: {
      id: "finance.compound_interest",
      expression:
        "A = P(1 + r/n)^(nt), or A = Pe^(rt) for continuous compounding",
      variables:
        "P = principal, r = nominal annual rate, n = periods per year, t = years.",
      assumptions: [
        "No contributions or withdrawals are made.",
        "The nominal annual rate is converted to an effective annual rate for the projection.",
        INVESTMENT_DISCLAIMER,
      ],
      source: "Standard compound-interest formula",
    },
    fields: [
      currencyField(),
      {
        key: "principal",
        label: "Principal",
        kind: "number",
        default: 10000,
        min: 0,
        max: 1000000000,
      },
      {
        key: "annualRate",
        label: "Annual interest rate",
        kind: "number",
        default: 5,
        min: -100,
        max: 1000,
        step: 0.01,
        hint: "Nominal annual percent",
      },
      yearsField(),
      compoundingField("monthly"),
    ],
    outputs: [
      moneyOutput("totalBalance", "Final balance"),
      moneyOutput("interestEarned", "Interest earned"),
      percentOutput("effectiveAnnualRatePct", "Effective annual rate"),
      numberOutput("periods", "Compounding periods"),
      seriesOutput("balanceSeries", "Balance over time"),
    ],
    example: {},
    compute: (input) => {
      const principal = inputNumber(input, "principal");
      const rate = inputNumber(input, "annualRate");
      const years = inputNumber(input, "years");
      const compounding = inputString(input, "compounding") as never;
      const result = compoundInterest(principal, rate, years, compounding);
      const projection = growthProjection({
        principal,
        annualRatePct: rate,
        years,
        compounding,
      });
      return {
        totalBalance: result.total,
        interestEarned: result.interest,
        effectiveAnnualRatePct: result.effectiveAnnualRatePct,
        periods: result.periods,
        balanceSeries: projection.balanceSeries,
      };
    },
  }),

  financeCalculator({
    id: "simple_interest",
    name: "Simple Interest Calculator",
    slug: "simple-interest",
    topic: "investing",
    description: "Calculate flat interest on a principal without compounding.",
    keywords: ["simple interest", "principal", "interest"],
    formula: {
      id: "finance.simple_interest",
      expression: "I = P × r × t; A = P + I",
      variables: "P = principal, r = annual rate as a decimal, t = years.",
      assumptions: ["Interest is not reinvested."],
      source: "Standard simple-interest formula",
    },
    fields: [
      currencyField(),
      {
        key: "principal",
        label: "Principal",
        kind: "number",
        default: 10000,
        min: 0,
        max: 1000000000,
      },
      {
        key: "annualRate",
        label: "Annual interest rate",
        kind: "number",
        default: 5,
        min: -100,
        max: 1000,
        step: 0.01,
        hint: "Percent (%)",
      },
      yearsField(),
    ],
    outputs: [
      moneyOutput("interest", "Interest"),
      moneyOutput("total", "Total amount"),
      moneyOutput("interestPerYear", "Average interest per year"),
    ],
    example: {},
    compute: (input) => {
      const result = simpleInterest(
        inputNumber(input, "principal"),
        inputNumber(input, "annualRate"),
        inputNumber(input, "years"),
      );
      return {
        interest: result.interest,
        total: result.total,
        interestPerYear: result.interest / inputNumber(input, "years"),
      };
    },
  }),

  financeCalculator({
    id: "future_value",
    name: "Future Value Calculator",
    slug: "future-value",
    topic: "investing",
    description:
      "Find what a present amount will be worth after a given number of years at a selected compounding frequency.",
    keywords: ["future value", "present value", "time value"],
    formula: {
      id: "finance.future_value",
      expression: "FV = PV(1 + i)^n",
      variables: "PV = present value, i = periodic rate, n = periods.",
      assumptions: ["No additional contributions.", INVESTMENT_DISCLAIMER],
      source: "Time-value-of-money future value",
    },
    fields: [
      currencyField(),
      {
        key: "presentAmount",
        label: "Present value",
        kind: "number",
        default: 10000,
        min: 0,
        max: 1000000000,
      },
      {
        key: "annualRate",
        label: "Annual rate",
        kind: "number",
        default: 6,
        min: -100,
        max: 1000,
        step: 0.01,
      },
      yearsField(),
      compoundingField("monthly"),
    ],
    outputs: [
      moneyOutput("futureValue", "Future value"),
      moneyOutput("growth", "Total growth"),
      percentOutput("effectiveAnnualRatePct", "Effective annual rate"),
    ],
    example: {},
    compute: (input) => {
      const present = inputNumber(input, "presentAmount");
      const rate = inputNumber(input, "annualRate");
      const years = inputNumber(input, "years");
      const compounding = inputString(input, "compounding") as never;
      const value = futureValue(present, rate, years, compounding);
      const projection = growthProjection({
        principal: present,
        annualRatePct: rate,
        years,
        compounding,
      });
      return {
        futureValue: value,
        growth: value - present,
        effectiveAnnualRatePct: projection.effectiveAnnualRatePct,
      };
    },
  }),

  financeCalculator({
    id: "present_value",
    name: "Present Value Calculator",
    slug: "present-value",
    topic: "investing",
    description:
      "Discount a future amount back to today using a nominal rate and compounding frequency.",
    keywords: ["present value", "discount", "time value"],
    formula: {
      id: "finance.present_value",
      expression: "PV = FV / (1 + i)^n",
      variables: "FV = future value, i = periodic rate, n = periods.",
      assumptions: [
        "The discount rate is constant.",
        "The future amount is certain only for the arithmetic; real returns are uncertain.",
      ],
      source: "Time-value-of-money present value",
    },
    fields: [
      currencyField(),
      {
        key: "futureAmount",
        label: "Future amount",
        kind: "number",
        default: 20000,
        min: 0,
        max: 1000000000,
      },
      {
        key: "annualRate",
        label: "Discount rate",
        kind: "number",
        default: 6,
        min: -100,
        max: 1000,
        step: 0.01,
      },
      yearsField(),
      compoundingField("annually"),
    ],
    outputs: [
      moneyOutput("presentValue", "Present value"),
      moneyOutput("discount", "Discount from future amount"),
      percentOutput("effectiveAnnualRatePct", "Effective annual rate"),
    ],
    example: {},
    compute: (input) => {
      const future = inputNumber(input, "futureAmount");
      const rate = inputNumber(input, "annualRate");
      const years = inputNumber(input, "years");
      const compounding = inputString(input, "compounding") as never;
      const value = presentValue(future, rate, years, compounding);
      const projection = growthProjection({
        principal: 1,
        annualRatePct: rate,
        years,
        compounding,
      });
      return {
        presentValue: value,
        discount: future - value,
        effectiveAnnualRatePct: projection.effectiveAnnualRatePct,
      };
    },
  }),

  financeCalculator({
    id: "return_on_investment",
    name: "Return on Investment Calculator",
    slug: "return-on-investment",
    topic: "investing",
    description:
      "Calculate net profit, ROI and annualized ROI from an initial investment, final value and additional costs.",
    keywords: ["ROI", "return", "profit"],
    formula: {
      id: "finance.roi",
      expression: "ROI = (final − initial − costs) / (initial + costs) × 100",
      assumptions: [
        "Final value is before any taxes not entered as costs.",
        "Annualized ROI assumes the gain is distributed evenly over the holding period.",
      ],
      source: "Standard return-on-investment definition",
    },
    fields: [
      currencyField(),
      {
        key: "initialInvestment",
        label: "Initial investment",
        kind: "number",
        default: 10000,
        min: 0.01,
        max: 1000000000,
      },
      {
        key: "finalValue",
        label: "Final value",
        kind: "number",
        default: 15000,
        min: 0,
        max: 1000000000,
      },
      {
        key: "additionalCosts",
        label: "Additional costs",
        kind: "number",
        default: 500,
        min: 0,
        max: 1000000000,
      },
      yearsField("holdingYears", "Holding period", 2),
    ],
    outputs: [
      percentOutput("roiPct", "Return on investment"),
      moneyOutput("netProfit", "Net profit"),
      percentOutput("annualizedRoiPct", "Annualized ROI"),
      moneyOutput("totalCost", "Total cost"),
    ],
    example: {},
    compute: (input) => {
      const initial = inputNumber(input, "initialInvestment");
      const final = inputNumber(input, "finalValue");
      const costs = inputNumber(input, "additionalCosts");
      const years = inputNumber(input, "holdingYears");
      if (years <= 0)
        throw new Error("Holding period must be greater than zero.");
      const totalCost = initial + costs;
      const profit = final - totalCost;
      return {
        roiPct: (profit / totalCost) * 100,
        netProfit: profit,
        annualizedRoiPct:
          (Math.pow(1 + profit / totalCost, 1 / years) - 1) * 100,
        totalCost,
      };
    },
  }),

  financeCalculator({
    id: "cagr_calculator",
    name: "Compound Annual Growth Rate Calculator",
    slug: "compound-annual-growth-rate",
    topic: "investing",
    description:
      "Find the constant annual rate that turns a beginning value into an ending value over a period.",
    keywords: ["CAGR", "growth rate", "annualized return"],
    formula: {
      id: "finance.cagr",
      expression: "CAGR = (ending / beginning)^(1/years) − 1",
      assumptions: [
        "The beginning value must be positive.",
        "The ending value must not be negative.",
      ],
      source: "Standard compound annual growth rate",
    },
    fields: [
      currencyField(),
      {
        key: "beginningValue",
        label: "Beginning value",
        kind: "number",
        default: 10000,
        min: 0.01,
        max: 1000000000,
      },
      {
        key: "endingValue",
        label: "Ending value",
        kind: "number",
        default: 20000,
        min: 0,
        max: 1000000000,
      },
      yearsField(),
    ],
    outputs: [
      percentOutput("cagrPct", "Compound annual growth rate"),
      moneyOutput("totalGain", "Total gain"),
      numberOutput("multiple", "Growth multiple", "×"),
    ],
    example: {},
    compute: (input) => {
      const beginning = inputNumber(input, "beginningValue");
      const ending = inputNumber(input, "endingValue");
      const years = inputNumber(input, "years");
      return {
        cagrPct: cagr(beginning, ending, years),
        totalGain: ending - beginning,
        multiple: ending / beginning,
      };
    },
  }),

  financeCalculator({
    id: "doubling_time",
    name: "Investment Doubling Time Calculator",
    slug: "doubling-time",
    topic: "investing",
    description:
      "Estimate how long an investment takes to double using exact compound math and the Rule of 72.",
    keywords: ["doubling time", "rule of 72", "compound"],
    formula: {
      id: "finance.doubling_time",
      expression: "t = ln(2) / ln(1 + r)",
      assumptions: [
        "The return is positive and constant.",
        INVESTMENT_DISCLAIMER,
      ],
      source: "Compound growth with a constant rate",
    },
    fields: [
      {
        key: "annualRate",
        label: "Annual return",
        kind: "number",
        default: 8,
        min: 0.01,
        max: 1000,
        step: 0.1,
      },
    ],
    outputs: [
      numberOutput("exactYears", "Exact doubling time", "years"),
      numberOutput("ruleOf72Years", "Rule of 72 estimate", "years"),
      numberOutput("ruleOf69Years", "Rule of 69 estimate", "years"),
    ],
    example: {},
    compute: (input) => doublingTime(inputNumber(input, "annualRate")),
  }),

  financeCalculator({
    id: "rule_of_72",
    name: "Rule of 72 Calculator",
    slug: "rule-of-72",
    topic: "investing",
    description:
      "Quickly estimate doubling time by dividing 72 by an annual return.",
    keywords: ["rule of 72", "doubling", "estimate"],
    formula: {
      id: "finance.rule_of_72",
      expression: "approximate years = 72 / annual return percent",
      assumptions: [
        "A mental-math approximation; accuracy varies with the rate.",
      ],
      source: "Rule of 72 approximation",
    },
    fields: [
      {
        key: "annualRate",
        label: "Annual return",
        kind: "number",
        default: 8,
        min: 0.01,
        max: 1000,
        step: 0.1,
      },
    ],
    outputs: [
      numberOutput("years", "Rule of 72 years", "years"),
      numberOutput("exactYears", "Exact compound years", "years"),
      numberOutput("difference", "Approximation difference", "years"),
    ],
    example: {},
    compute: (input) => {
      const rate = inputNumber(input, "annualRate");
      const years = ruleOf72(rate);
      const exact = doublingTime(rate).exactYears;
      return { years, exactYears: exact, difference: years - exact };
    },
  }),

  financeCalculator({
    id: "regular_investment_contribution",
    name: "Regular Investment Contribution Calculator",
    slug: "regular-investment-contribution",
    topic: "investing",
    description:
      "Project the value of recurring contributions at monthly, quarterly or annual intervals.",
    keywords: ["recurring investment", "annuity", "contributions"],
    formula: {
      id: "finance.regular_contribution",
      expression: "FV = C[((1+i)^n − 1)/i](1+i if beginning)",
      assumptions: [
        "The contribution and return stay constant.",
        INVESTMENT_DISCLAIMER,
      ],
      source: "Future value of an ordinary annuity / annuity due",
    },
    fields: [
      currencyField(),
      {
        key: "contribution",
        label: "Contribution each period",
        kind: "number",
        default: 500,
        min: 0,
        max: 1000000,
      },
      {
        key: "annualReturn",
        label: "Annual return",
        kind: "number",
        default: 7,
        min: -100,
        max: 1000,
        step: 0.1,
      },
      yearsField(),
      contributionFrequencyField(),
      timingField(),
      compoundingField("annually"),
    ],
    outputs: [
      moneyOutput("futureValue", "Projected value"),
      moneyOutput("totalContributions", "Total contributions"),
      moneyOutput("growth", "Investment growth"),
      seriesOutput("balanceSeries", "Balance over time"),
      seriesOutput("contributionSeries", "Cumulative contributions"),
    ],
    example: {},
    compute: (input) => {
      const projection = growthProjection({
        principal: 0,
        annualRatePct: inputNumber(input, "annualReturn"),
        years: inputNumber(input, "years"),
        compounding: inputString(input, "compounding") as never,
        contribution: inputNumber(input, "contribution"),
        contributionFrequency: inputString(
          input,
          "contributionFrequency",
        ) as never,
        timing: inputString(input, "timing") as never,
      });
      return {
        futureValue: projection.futureValue,
        totalContributions: projection.contributionsTotal,
        growth: projection.interestEarned,
        balanceSeries: projection.balanceSeries,
        contributionSeries: projection.contributionSeries,
      };
    },
  }),

  financeCalculator({
    id: "lump_sum_investment",
    name: "Lump Sum Investment Calculator",
    slug: "lump-sum-investment",
    topic: "investing",
    description:
      "Grow a single invested amount over time with a chosen compounding frequency.",
    keywords: ["lump sum", "investment", "compound"],
    formula: {
      id: "finance.lump_sum",
      expression: "FV = P(1 + i)^n",
      assumptions: ["No contributions or withdrawals.", INVESTMENT_DISCLAIMER],
      source: "Compound growth of a lump sum",
    },
    fields: [
      currencyField(),
      {
        key: "principal",
        label: "Lump sum",
        kind: "number",
        default: 25000,
        min: 0,
        max: 1000000000,
      },
      {
        key: "annualReturn",
        label: "Annual return",
        kind: "number",
        default: 6,
        min: -100,
        max: 1000,
        step: 0.1,
      },
      yearsField(),
      compoundingField("annually"),
    ],
    outputs: [
      moneyOutput("futureValue", "Projected value"),
      moneyOutput("growth", "Investment growth"),
      percentOutput("effectiveAnnualRatePct", "Effective annual return"),
      seriesOutput("balanceSeries", "Balance over time"),
    ],
    example: {},
    compute: (input) => {
      const projection = growthProjection({
        principal: inputNumber(input, "principal"),
        annualRatePct: inputNumber(input, "annualReturn"),
        years: inputNumber(input, "years"),
        compounding: inputString(input, "compounding") as never,
      });
      return {
        futureValue: projection.futureValue,
        growth: projection.interestEarned,
        effectiveAnnualRatePct: projection.effectiveAnnualRatePct,
        balanceSeries: projection.balanceSeries,
      };
    },
  }),

  financeCalculator({
    id: "dollar_cost_averaging",
    name: "Dollar-Cost Averaging Calculator",
    slug: "dollar-cost-averaging",
    topic: "investing",
    description:
      "Enter a series of purchase prices and see shares accumulated, average cost and final value from fixed periodic investments.",
    keywords: ["DCA", "dollar cost averaging", "average cost"],
    formula: {
      id: "finance.dca",
      expression:
        "shares = Σ(amount / price); average cost = invested / shares",
      assumptions: [
        "The same amount is invested each period.",
        "Prices are user supplied; the last price values the final holding.",
        INVESTMENT_DISCLAIMER,
      ],
      source: "Arithmetic mean cost of periodic purchases",
    },
    fields: [
      currencyField(),
      {
        key: "amountPerPeriod",
        label: "Amount each period",
        kind: "number",
        default: 500,
        min: 0.01,
        max: 1000000,
      },
      {
        key: "prices",
        label: "Purchase prices",
        kind: "text",
        default: "100, 90, 110, 120",
        rows: 3,
        hint: "Comma, space or newline separated, one price per period.",
      },
    ],
    outputs: [
      moneyOutput("finalValue", "Final value"),
      moneyOutput("invested", "Total invested"),
      numberOutput("shares", "Shares accumulated"),
      moneyOutput("averageCost", "Average cost per share"),
      moneyOutput("profit", "Profit"),
      percentOutput("returnPct", "Return"),
      moneyOutput("lumpSumValue", "Lump-sum comparison"),
      seriesOutput("valueSeries", "Portfolio value"),
    ],
    example: {},
    compute: (input) => {
      const prices = inputString(input, "prices")
        .split(/[\s,;]+/)
        .filter(Boolean)
        .map(Number);
      const result = dollarCostAveraging(
        prices,
        inputNumber(input, "amountPerPeriod"),
      );
      return {
        finalValue: result.finalValue,
        invested: result.invested,
        shares: result.shares,
        averageCost: result.averageCost,
        profit: result.profit,
        returnPct: result.returnPct,
        lumpSumValue: result.lumpSumValue,
        valueSeries: result.valueSeries,
      };
    },
  }),

  financeCalculator({
    id: "inflation_adjusted_investment",
    name: "Inflation-Adjusted Investment Calculator",
    slug: "inflation-adjusted-investment",
    topic: "investing",
    description:
      "Compare nominal investment growth with its real purchasing power after inflation.",
    keywords: ["inflation", "real return", "investment"],
    formula: {
      id: "finance.inflation_adjusted_investment",
      expression: "real value = nominal value / (1 + inflation)^years",
      assumptions: [
        "Inflation is constant and compounds annually.",
        "The nominal projection uses a constant return.",
        INVESTMENT_DISCLAIMER,
      ],
      source: "Fisher purchasing-power relationship",
    },
    fields: [
      currencyField(),
      {
        key: "initialInvestment",
        label: "Starting investment",
        kind: "number",
        default: 10000,
        min: 0,
        max: 1000000000,
      },
      {
        key: "annualReturn",
        label: "Annual return",
        kind: "number",
        default: 7,
        min: -100,
        max: 1000,
        step: 0.1,
      },
      {
        key: "inflation",
        label: "Inflation",
        kind: "number",
        default: 3,
        min: -50,
        max: 100,
        step: 0.1,
      },
      yearsField(),
      compoundingField("annually"),
    ],
    outputs: [
      moneyOutput("nominalValue", "Nominal value"),
      moneyOutput("realValue", "Inflation-adjusted value"),
      moneyOutput("inflationLoss", "Purchasing-power loss"),
      percentOutput("realReturnPct", "Real annual return"),
    ],
    example: {},
    compute: (input) => {
      const principal = inputNumber(input, "initialInvestment");
      const rate = inputNumber(input, "annualReturn");
      const inflation = inputNumber(input, "inflation");
      const years = inputNumber(input, "years");
      const compounding = inputString(input, "compounding") as never;
      const nominal = futureValue(principal, rate, years, compounding);
      const adjusted = inflationAdjustment(nominal, inflation, years);
      const realReturn = ((1 + rate / 100) / (1 + inflation / 100) - 1) * 100;
      return {
        nominalValue: nominal,
        realValue: adjusted.realValue,
        inflationLoss: nominal - adjusted.realValue,
        realReturnPct: realReturn,
      };
    },
  }),

  financeCalculator({
    id: "investment_fee_impact",
    name: "Investment Fee Impact Calculator",
    slug: "investment-fee-impact",
    topic: "investing",
    description:
      "See how an annual advisory or fund fee reduces a projected balance over time.",
    keywords: ["fees", "expense ratio", "investment cost"],
    formula: {
      id: "finance.fee_impact",
      expression: "net return = (1 + gross)/(1 + fee) − 1",
      assumptions: [
        "The fee is charged as a percentage of assets every year.",
        "Returns before fees are constant.",
        INVESTMENT_DISCLAIMER,
      ],
      source: "Multiplicative net-of-fee return",
    },
    fields: [
      currencyField(),
      {
        key: "initialInvestment",
        label: "Starting investment",
        kind: "number",
        default: 50000,
        min: 0,
        max: 1000000000,
      },
      {
        key: "grossReturn",
        label: "Gross annual return",
        kind: "number",
        default: 8,
        min: -100,
        max: 1000,
        step: 0.1,
      },
      {
        key: "annualFee",
        label: "Annual fee",
        kind: "number",
        default: 1,
        min: 0,
        max: 50,
        step: 0.05,
      },
      yearsField(),
      compoundingField("annually"),
    ],
    outputs: [
      moneyOutput("withoutFee", "Value without fee"),
      moneyOutput("withFee", "Value with fee"),
      moneyOutput("feeDrag", "Cost of the fee"),
      percentOutput("feeDragPct", "Share of growth lost"),
      percentOutput("netReturnPct", "Net annual return"),
    ],
    example: {},
    compute: (input) => {
      const principal = inputNumber(input, "initialInvestment");
      const gross = inputNumber(input, "grossReturn");
      const fee = inputNumber(input, "annualFee");
      const years = inputNumber(input, "years");
      const compounding = inputString(input, "compounding") as never;
      const without = growthProjection({
        principal,
        annualRatePct: gross,
        years,
        compounding,
      });
      const withFee = growthProjection({
        principal,
        annualRatePct: gross,
        annualFeePct: fee,
        years,
        compounding,
      });
      const grossGrowth = without.futureValue - principal;
      return {
        withoutFee: without.futureValue,
        withFee: withFee.futureValue,
        feeDrag: without.futureValue - withFee.futureValue,
        feeDragPct:
          grossGrowth === 0
            ? 0
            : ((without.futureValue - withFee.futureValue) / grossGrowth) * 100,
        netReturnPct: ((1 + gross / 100) / (1 + fee / 100) - 1) * 100,
      };
    },
  }),

  financeCalculator({
    id: "portfolio_allocation",
    name: "Portfolio Allocation Calculator",
    slug: "portfolio-allocation",
    topic: "investing",
    description:
      "Turn a portfolio value and target percentages into dollar amounts for each asset class.",
    keywords: ["portfolio", "allocation", "asset mix"],
    formula: {
      id: "finance.portfolio_allocation",
      expression: "asset value = portfolio × target percent / 100",
      assumptions: [
        "Targets are user chosen and must add to 100%.",
        "This is arithmetic, not a recommendation of any asset mix.",
      ],
      source: "Percentage allocation arithmetic",
    },
    fields: [
      currencyField(),
      {
        key: "portfolioValue",
        label: "Portfolio value",
        kind: "number",
        default: 100000,
        min: 0,
        max: 1000000000,
      },
      {
        key: "stocksPct",
        label: "Stocks",
        kind: "number",
        default: 60,
        min: 0,
        max: 100,
        step: 1,
      },
      {
        key: "bondsPct",
        label: "Bonds",
        kind: "number",
        default: 30,
        min: 0,
        max: 100,
        step: 1,
      },
      {
        key: "cashPct",
        label: "Cash",
        kind: "number",
        default: 10,
        min: 0,
        max: 100,
        step: 1,
      },
      {
        key: "alternativesPct",
        label: "Alternatives",
        kind: "number",
        default: 0,
        min: 0,
        max: 100,
        step: 1,
      },
    ],
    outputs: [
      moneyOutput("stockValue", "Stocks"),
      moneyOutput("bondValue", "Bonds"),
      moneyOutput("cashValue", "Cash"),
      moneyOutput("alternativesValue", "Alternatives"),
      percentOutput("allocatedPct", "Allocated total"),
      labelsOutput("allocationLabels", "Allocation labels"),
      seriesOutput("allocationValues", "Allocation values"),
    ],
    example: {},
    compute: (input) => {
      const total = inputNumber(input, "portfolioValue");
      const allocations = [
        { label: "Stocks", percent: inputNumber(input, "stocksPct") },
        { label: "Bonds", percent: inputNumber(input, "bondsPct") },
        { label: "Cash", percent: inputNumber(input, "cashPct") },
        {
          label: "Alternatives",
          percent: inputNumber(input, "alternativesPct"),
        },
      ];
      const result = portfolioAllocation(total, allocations);
      return {
        stockValue: result.values[0]!,
        bondValue: result.values[1]!,
        cashValue: result.values[2]!,
        alternativesValue: result.values[3]!,
        allocatedPct: result.totalPercent,
        allocationLabels: result.labels,
        allocationValues: result.values,
      };
    },
  }),
];
