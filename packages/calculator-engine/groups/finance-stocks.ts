import { inputNumber, inputString } from "../core/spec.ts";
import {
  averageSharePrice,
  dividendIncome,
  dividendReinvestment,
  dividendYield,
  earningsPerShare,
  portfolioRebalance,
  portfolioReturn,
  priceEarningsRatio,
  stockProfit,
  stockReturn,
} from "../finance/index.ts";
import {
  INVESTMENT_DISCLAIMER,
  currencyField,
  financeCalculator,
  integerOutput,
  listOutput,
  moneyOutput,
  numberOutput,
  percentOutput,
  selectField,
  seriesOutput,
  textOutput,
} from "./finance-shared.ts";

export const financeStockSpecs = [
  financeCalculator({
    id: "stock_profit",
    name: "Stock Profit Calculator",
    slug: "stock-profit",
    topic: "stocks",
    description:
      "Calculate realized profit, proceeds and return from a share purchase and sale after fees.",
    keywords: ["stock profit", "capital gain", "shares"],
    formula: {
      id: "finance.stock_profit",
      expression: "profit = (sell − buy) × shares − fees",
      assumptions: [
        "Fees are subtracted from sale proceeds.",
        "Dividends and taxes are not included.",
        INVESTMENT_DISCLAIMER,
      ],
      source: "Realized gain arithmetic",
    },
    fields: [
      currencyField(),
      {
        key: "buyPrice",
        label: "Buy price per share",
        kind: "number",
        default: 100,
        min: 0.01,
        max: 1000000,
      },
      {
        key: "sellPrice",
        label: "Sell price per share",
        kind: "number",
        default: 125,
        min: 0.01,
        max: 1000000,
      },
      {
        key: "shares",
        label: "Shares",
        kind: "number",
        default: 50,
        min: 0.0001,
        max: 100000000,
      },
      {
        key: "fees",
        label: "Fees",
        kind: "number",
        default: 10,
        min: 0,
        max: 1000000,
      },
    ],
    outputs: [
      moneyOutput("profit", "Profit"),
      moneyOutput("costBasis", "Cost basis"),
      moneyOutput("proceeds", "Net proceeds"),
      percentOutput("returnPct", "Return"),
      moneyOutput("perShareProfit", "Profit per share"),
    ],
    example: {},
    compute: (input) =>
      stockProfit({
        buyPrice: inputNumber(input, "buyPrice"),
        sellPrice: inputNumber(input, "sellPrice"),
        shares: inputNumber(input, "shares"),
        fees: inputNumber(input, "fees"),
      }),
  }),

  financeCalculator({
    id: "stock_average_price",
    name: "Stock Average Price Calculator",
    slug: "stock-average-price",
    topic: "stocks",
    description: "Calculate the weighted average cost of multiple share lots.",
    keywords: ["average price", "cost basis", "share lots"],
    formula: {
      id: "finance.stock_average_price",
      expression: "average = Σ(shares × price) / Σ shares",
      assumptions: ["One lot per line: shares, price.", "Fees are excluded."],
      source: "Weighted average",
    },
    fields: [
      currencyField(),
      {
        key: "lots",
        label: "Share lots",
        kind: "text",
        default: "50, 100\n25, 120\n30, 95",
        rows: 4,
        hint: "shares, price",
      },
    ],
    outputs: [
      moneyOutput("averagePrice", "Average price"),
      numberOutput("totalShares", "Total shares"),
      moneyOutput("totalCost", "Total cost"),
      integerOutput("lotCount", "Lots"),
    ],
    example: {},
    compute: (input) => averageSharePrice(inputString(input, "lots")),
  }),

  financeCalculator({
    id: "stock_return",
    name: "Stock Return Calculator",
    slug: "stock-return",
    topic: "stocks",
    description:
      "Calculate total return from a beginning price, ending price and dividends.",
    keywords: ["stock return", "total return", "dividends"],
    formula: {
      id: "finance.stock_return",
      expression: "return = (end − beginning + dividends) / beginning",
      assumptions: [
        "Dividends are per share for the period.",
        "Taxes and fees are excluded.",
        INVESTMENT_DISCLAIMER,
      ],
      source: "Total return definition",
    },
    fields: [
      currencyField(),
      {
        key: "beginningPrice",
        label: "Beginning price",
        kind: "number",
        default: 100,
        min: 0.01,
        max: 1000000,
      },
      {
        key: "endingPrice",
        label: "Ending price",
        kind: "number",
        default: 110,
        min: 0,
        max: 1000000,
      },
      {
        key: "dividends",
        label: "Dividends per share",
        kind: "number",
        default: 2,
        min: 0,
        max: 1000000,
      },
    ],
    outputs: [
      percentOutput("totalReturnPct", "Total return"),
      moneyOutput("capitalGain", "Price change"),
      moneyOutput("totalGain", "Total gain"),
      percentOutput("priceReturnPct", "Price return"),
    ],
    example: {},
    compute: (input) =>
      stockReturn({
        beginningPrice: inputNumber(input, "beginningPrice"),
        endingPrice: inputNumber(input, "endingPrice"),
        dividends: inputNumber(input, "dividends"),
      }),
  }),

  financeCalculator({
    id: "dividend_yield",
    name: "Dividend Yield Calculator",
    slug: "dividend-yield",
    topic: "stocks",
    description:
      "Calculate dividend yield from annual dividend per share and the share price.",
    keywords: ["dividend yield", "income", "stock"],
    formula: {
      id: "finance.dividend_yield",
      expression: "yield = annual dividend per share / price",
      assumptions: [
        "The dividend is annualized and does not change.",
        INVESTMENT_DISCLAIMER,
      ],
      source: "Dividend yield definition",
    },
    fields: [
      currencyField(),
      {
        key: "annualDividendPerShare",
        label: "Annual dividend per share",
        kind: "number",
        default: 2.4,
        min: 0,
        max: 1000000,
      },
      {
        key: "price",
        label: "Share price",
        kind: "number",
        default: 60,
        min: 0.01,
        max: 1000000,
      },
    ],
    outputs: [
      percentOutput("yieldPct", "Dividend yield"),
      moneyOutput("payoutPer100Shares", "Dividend on 100 shares"),
    ],
    example: {},
    compute: (input) =>
      dividendYield(
        inputNumber(input, "annualDividendPerShare"),
        inputNumber(input, "price"),
      ),
  }),

  financeCalculator({
    id: "dividend_income",
    name: "Dividend Income Calculator",
    slug: "dividend-income",
    topic: "stocks",
    description:
      "Estimate dividend cash flow per payment, annually and on average per month.",
    keywords: ["dividend income", "cash flow", "shares"],
    formula: {
      id: "finance.dividend_income",
      expression: "annual = shares × dividend per share × payments per year",
      assumptions: [
        "The dividend per share is constant.",
        INVESTMENT_DISCLAIMER,
      ],
      source: "Dividend income arithmetic",
    },
    fields: [
      currencyField(),
      {
        key: "shares",
        label: "Shares",
        kind: "number",
        default: 500,
        min: 0.0001,
        max: 100000000,
      },
      {
        key: "dividendPerShare",
        label: "Dividend per share",
        kind: "number",
        default: 0.5,
        min: 0,
        max: 1000000,
      },
      selectField("frequency", "Payment frequency", "quarterly", [
        "monthly",
        "quarterly",
        "semiannually",
        "annually",
      ]),
    ],
    outputs: [
      moneyOutput("annualIncome", "Annual dividend income"),
      moneyOutput("perPayment", "Income per payment"),
      moneyOutput("monthlyAverage", "Monthly average"),
      integerOutput("paymentsPerYear", "Payments per year"),
      numberOutput("shares", "Shares"),
    ],
    example: {},
    compute: (input) =>
      dividendIncome({
        shares: inputNumber(input, "shares"),
        dividendPerShare: inputNumber(input, "dividendPerShare"),
        frequency: inputString(input, "frequency"),
      }),
  }),

  financeCalculator({
    id: "dividend_reinvestment",
    name: "Dividend Reinvestment Calculator",
    slug: "dividend-reinvestment",
    topic: "stocks",
    description:
      "Project share growth when dividends are reinvested and both the dividend and price grow.",
    keywords: ["DRIP", "dividend reinvestment", "compound dividends"],
    formula: {
      id: "finance.dividend_reinvestment",
      expression: "new shares = shares + dividends / price, repeated annually",
      assumptions: [
        "Dividends are reinvested once a year at the year-end price.",
        "Dividend and price growth are constant.",
        INVESTMENT_DISCLAIMER,
      ],
      source: "Annual dividend reinvestment recurrence",
    },
    fields: [
      currencyField(),
      {
        key: "startingShares",
        label: "Starting shares",
        kind: "number",
        default: 100,
        min: 0.0001,
        max: 100000000,
      },
      {
        key: "sharePrice",
        label: "Starting share price",
        kind: "number",
        default: 50,
        min: 0.01,
        max: 1000000,
      },
      {
        key: "annualDividendPerShare",
        label: "Annual dividend per share",
        kind: "number",
        default: 2,
        min: 0,
        max: 1000000,
      },
      {
        key: "years",
        label: "Years",
        kind: "number",
        default: 10,
        min: 1,
        max: 80,
        step: 1,
      },
      {
        key: "dividendGrowthPct",
        label: "Dividend growth",
        kind: "number",
        default: 3,
        min: -100,
        max: 1000,
        step: 0.1,
      },
      {
        key: "priceGrowthPct",
        label: "Price growth",
        kind: "number",
        default: 4,
        min: -100,
        max: 1000,
        step: 0.1,
      },
    ],
    outputs: [
      moneyOutput("finalValue", "Final value"),
      numberOutput("finalShares", "Final shares"),
      moneyOutput("finalSharePrice", "Final share price"),
      moneyOutput("totalDividends", "Total dividends received"),
      percentOutput("yieldOnCostPct", "Yield on cost"),
      percentOutput("totalReturnPct", "Total return"),
      seriesOutput("valueSeries", "Value over time"),
    ],
    example: {},
    compute: (input) =>
      dividendReinvestment({
        startingShares: inputNumber(input, "startingShares"),
        sharePrice: inputNumber(input, "sharePrice"),
        annualDividendPerShare: inputNumber(input, "annualDividendPerShare"),
        years: inputNumber(input, "years"),
        dividendGrowthPct: inputNumber(input, "dividendGrowthPct"),
        priceGrowthPct: inputNumber(input, "priceGrowthPct"),
      }),
  }),

  financeCalculator({
    id: "price_to_earnings",
    name: "Price-to-Earnings Ratio Calculator",
    slug: "price-to-earnings",
    topic: "stocks",
    description:
      "Calculate the P/E ratio and earnings yield from share price and earnings per share.",
    keywords: ["P/E", "price earnings", "valuation"],
    formula: {
      id: "finance.pe_ratio",
      expression: "P/E = share price / earnings per share",
      assumptions: [
        "EPS is positive for a meaningful P/E; negative earnings are flagged.",
        INVESTMENT_DISCLAIMER,
      ],
      source: "Price-to-earnings definition",
    },
    fields: [
      currencyField(),
      {
        key: "price",
        label: "Share price",
        kind: "number",
        default: 100,
        min: 0.01,
        max: 1000000,
      },
      {
        key: "earningsPerShare",
        label: "Earnings per share",
        kind: "number",
        default: 5,
        min: -1000000,
        max: 1000000,
      },
    ],
    outputs: [
      numberOutput("peRatio", "P/E ratio", "×"),
      percentOutput("earningsYieldPct", "Earnings yield"),
      { key: "negativeEarnings", label: "Negative earnings", kind: "boolean" },
    ],
    example: {},
    compute: (input) =>
      priceEarningsRatio(
        inputNumber(input, "price"),
        inputNumber(input, "earningsPerShare"),
      ),
  }),

  financeCalculator({
    id: "earnings_per_share",
    name: "Earnings Per Share Calculator",
    slug: "earnings-per-share",
    topic: "stocks",
    description:
      "Calculate EPS from net income, preferred dividends and shares outstanding.",
    keywords: ["EPS", "earnings per share", "net income"],
    formula: {
      id: "finance.eps",
      expression:
        "EPS = (net income − preferred dividends) / shares outstanding",
      assumptions: ["Basic EPS only; dilution and buybacks are not modeled."],
      source: "Basic earnings per share definition",
    },
    fields: [
      currencyField(),
      {
        key: "netIncome",
        label: "Net income",
        kind: "number",
        default: 5000000,
        min: -1000000000,
        max: 1000000000,
      },
      {
        key: "preferredDividends",
        label: "Preferred dividends",
        kind: "number",
        default: 0,
        min: 0,
        max: 1000000000,
      },
      {
        key: "sharesOutstanding",
        label: "Shares outstanding",
        kind: "number",
        default: 1000000,
        min: 0.0001,
        max: 100000000000,
      },
    ],
    outputs: [
      moneyOutput("eps", "Earnings per share"),
      moneyOutput("earningsAvailable", "Earnings available to common shares"),
    ],
    example: {},
    compute: (input) =>
      earningsPerShare({
        netIncome: inputNumber(input, "netIncome"),
        preferredDividends: inputNumber(input, "preferredDividends"),
        sharesOutstanding: inputNumber(input, "sharesOutstanding"),
      }),
  }),

  financeCalculator({
    id: "portfolio_return",
    name: "Portfolio Return Calculator",
    slug: "portfolio-return",
    topic: "stocks",
    description:
      "Calculate a weighted portfolio return from holdings and identify the best and worst performer.",
    keywords: ["portfolio return", "weighted return", "holdings"],
    formula: {
      id: "finance.portfolio_return",
      expression: "portfolio return = Σ(weight × holding return) / 100",
      assumptions: [
        "One holding per line: name, weight, return.",
        "Weights must add to 100%.",
        INVESTMENT_DISCLAIMER,
      ],
      source: "Weighted average return",
    },
    fields: [
      currencyField(),
      {
        key: "holdings",
        label: "Holdings",
        kind: "text",
        default: "Equity fund, 60, 8\nBond fund, 30, 3\nCash, 10, 1.5",
        rows: 4,
        hint: "name, weight %, return %",
      },
    ],
    outputs: [
      percentOutput("portfolioReturnPct", "Portfolio return"),
      percentOutput("weightTotal", "Total weight"),
      textOutput("bestHolding", "Best holding"),
      percentOutput("bestReturnPct", "Best return"),
      textOutput("worstHolding", "Worst holding"),
      percentOutput("worstReturnPct", "Worst return"),
    ],
    example: {},
    compute: (input) => portfolioReturn(inputString(input, "holdings")),
  }),

  financeCalculator({
    id: "portfolio_rebalancing",
    name: "Portfolio Rebalancing Calculator",
    slug: "portfolio-rebalancing",
    topic: "stocks",
    description:
      "Turn current holding values and target percentages into buy and sell trades.",
    keywords: ["rebalance", "asset allocation", "trades"],
    formula: {
      id: "finance.portfolio_rebalancing",
      expression: "trade = total × target percent − current value",
      assumptions: [
        "One holding per line: name, current value, target percent.",
        "Trades ignore taxes, fees and lot sizes.",
      ],
      source: "Allocation drift arithmetic",
    },
    fields: [
      currencyField(),
      {
        key: "holdings",
        label: "Holdings",
        kind: "text",
        default: "Stocks, 70000, 70\nBonds, 25000, 20\nCash, 5000, 10",
        rows: 4,
        hint: "name, current value, target %",
      },
    ],
    outputs: [
      moneyOutput("totalValue", "Total portfolio value"),
      percentOutput("maxDriftPct", "Maximum drift"),
      integerOutput("tradeCount", "Trades"),
      listOutput("trades", "Suggested trades"),
    ],
    example: {},
    compute: (input) => portfolioRebalance(inputString(input, "holdings")),
  }),
];
