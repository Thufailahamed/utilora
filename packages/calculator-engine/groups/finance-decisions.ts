import { inputNumber, inputString } from "../core/spec.ts";
import {
  FILING_STATUSES,
  compareInsuranceQuotes,
  compareSaasPlans,
  freelanceTax,
  roundMoney,
  solarRoi,
} from "../finance/index.ts";
import {
  GENERAL_DISCLAIMER,
  TAX_DISCLAIMER,
  currencyField,
  financeCalculator,
  labelsOutput,
  listOutput,
  moneyOutput,
  numberField,
  percentOutput,
  selectField,
  seriesOutput,
  textOutput,
} from "./finance-shared.ts";

const money = (key: string, label: string, value: number) =>
  numberField(key, label, value, { min: 0, max: 1_000_000_000 });

const percent = (
  key: string,
  label: string,
  value: number,
  max = 100,
  min = 0,
) => numberField(key, label, value, { min, max, step: 0.1 });

const PLANS = ["A", "B", "C"] as const;

export const financeDecisionSpecs = [
  financeCalculator({
    id: "freelance_tax",
    name: "Freelance Tax Calculator",
    slug: "freelance-tax",
    topic: "income-tax",
    description:
      "Estimate US self-employment tax, federal income tax on freelance profit and the amount to set aside each quarter.",
    keywords: [
      "freelance tax",
      "self-employment tax",
      "quarterly estimated tax",
      "1099",
    ],
    formula: {
      id: "finance.freelance_tax",
      expression:
        "SE tax = 12.4% × min(92.35% × profit, wage base − W-2 wages) + 2.9% × 92.35% × profit + 0.9% above the Medicare threshold; quarterly = total / 4",
      assumptions: [
        "US federal rules only, for a sole proprietor or single-member LLC.",
        "No qualified business income (QBI) deduction or tax credits, so income tax can be overstated.",
        "State tax is a flat rate that you enter, applied to net profit.",
        "Income tax shown is only the extra tax caused by the freelance profit on top of W-2 wages.",
        "Four equal payments are shown; uneven income and safe-harbor rules are not modelled.",
        TAX_DISCLAIMER,
      ],
      source:
        "IRS Tax Topic 554, Rev. Proc. 2025-32 (2026) and Rev. Proc. 2024-40 with IRB 2025-45 (2025)",
    },
    fields: [
      currencyField(),
      selectField("jurisdiction", "Tax year", "us-federal-2026", [
        "us-federal-2026",
        "us-federal-2025",
      ]),
      selectField("filingStatus", "Filing status", "single", FILING_STATUSES),
      money("revenue", "Freelance income per year", 90000),
      money("expenses", "Business expenses per year", 10000),
      money("w2Wages", "W-2 wages from a job", 0),
      money("preTaxDeductions", "Retirement and health adjustments", 0),
      money("itemizedDeductions", "Itemized deductions (if higher)", 0),
      percent("stateTaxRatePct", "State tax rate (%)", 0),
      money("paymentsMade", "Estimated tax already paid", 0),
    ],
    outputs: [
      moneyOutput("quarterlyPayment", "Each quarterly payment"),
      moneyOutput("netProfit", "Net profit"),
      moneyOutput("selfEmploymentTax", "Self-employment tax"),
      moneyOutput("incomeTax", "Extra federal income tax"),
      moneyOutput("stateTax", "State tax"),
      moneyOutput("totalTax", "Total tax on freelance profit"),
      moneyOutput("remainingDue", "Still to pay this year"),
      moneyOutput("takeHome", "Profit after tax"),
      percentOutput("setAsidePct", "Set aside from profit"),
      percentOutput("marginalRatePct", "Marginal income tax rate"),
      moneyOutput("halfSeDeduction", "Deductible half of SE tax"),
      moneyOutput("taxableIncome", "Taxable income"),
      textOutput("source", "Rules used"),
    ],
    example: {},
    compute: (input) =>
      freelanceTax({
        jurisdiction: inputString(input, "jurisdiction"),
        filingStatus: inputString(input, "filingStatus") as never,
        revenue: inputNumber(input, "revenue"),
        expenses: inputNumber(input, "expenses"),
        w2Wages: inputNumber(input, "w2Wages"),
        preTaxDeductions: inputNumber(input, "preTaxDeductions"),
        itemizedDeductions: inputNumber(input, "itemizedDeductions"),
        stateTaxRatePct: inputNumber(input, "stateTaxRatePct"),
        paymentsMade: inputNumber(input, "paymentsMade"),
      }),
  }),

  financeCalculator({
    id: "solar_panel_roi",
    name: "Solar Panel ROI Calculator",
    slug: "solar-panel-roi",
    topic: "investing",
    description:
      "Work out the payback, return on investment and net present value of a solar panel system from your own quote.",
    keywords: ["solar panel ROI", "solar payback", "solar savings"],
    formula: {
      id: "finance.solar_panel_roi",
      expression:
        "yearly saving = output × (self-use × price + export share × export price) − maintenance; ROI = (total savings − net cost) / net cost",
      assumptions: [
        "Use the yearly output and cost from your installer's quote.",
        "Output falls by the degradation rate each year; the export price stays fixed.",
        "Enter only incentives you qualify for. No tax credit is assumed.",
        "Loan interest, inverter replacement and resale value are not modelled unless included in your costs.",
        GENERAL_DISCLAIMER,
      ],
      source: "Discounted cash flow of avoided and exported electricity",
    },
    fields: [
      currencyField(),
      money("systemCost", "Installed system cost", 18000),
      money("incentives", "Rebates and tax credits", 0),
      money("annualProductionKwh", "Output in year one (kWh)", 9000),
      percent("selfUsePct", "Share you use yourself (%)", 60),
      numberField("electricityPrice", "Electricity price per kWh", 0.18, {
        min: 0,
        max: 100,
        step: 0.01,
      }),
      numberField("exportPrice", "Export price per kWh", 0.06, {
        min: 0,
        max: 100,
        step: 0.01,
      }),
      percent("priceIncreasePct", "Yearly price rise (%)", 3, 50, -20),
      percent("degradationPct", "Yearly panel degradation (%)", 0.5, 10),
      money("annualMaintenance", "Maintenance per year", 150),
      numberField("years", "Years to analyse", 25, {
        min: 1,
        max: 40,
        step: 1,
      }),
      percent("discountRatePct", "Discount rate (%)", 5, 50),
    ],
    outputs: [
      textOutput("payback", "Payback time"),
      percentOutput("roiPct", "Return on investment"),
      moneyOutput("netProfit", "Net gain"),
      moneyOutput("npv", "Net present value"),
      moneyOutput("netCost", "Net cost"),
      moneyOutput("firstYearSavings", "First-year saving"),
      moneyOutput("lifetimeSavings", "Total savings"),
      seriesOutput("cumulativeSeries", "Cumulative cash position"),
      labelsOutput("labels", "Year"),
    ],
    example: {},
    compute: (input) =>
      solarRoi({
        systemCost: inputNumber(input, "systemCost"),
        incentives: inputNumber(input, "incentives"),
        annualProductionKwh: inputNumber(input, "annualProductionKwh"),
        selfUsePct: inputNumber(input, "selfUsePct"),
        electricityPrice: inputNumber(input, "electricityPrice"),
        exportPrice: inputNumber(input, "exportPrice"),
        priceIncreasePct: inputNumber(input, "priceIncreasePct"),
        degradationPct: inputNumber(input, "degradationPct"),
        annualMaintenance: inputNumber(input, "annualMaintenance"),
        years: inputNumber(input, "years"),
        discountRatePct: inputNumber(input, "discountRatePct"),
      }),
  }),

  financeCalculator({
    id: "car_insurance_comparison",
    name: "Car Insurance Quote Comparison Calculator",
    slug: "car-insurance-comparison",
    topic: "budgeting",
    description:
      "Compare car insurance quotes you already have by premium, deductible, fees and the chance of a claim.",
    keywords: [
      "car insurance comparison",
      "auto insurance quotes",
      "deductible calculator",
    ],
    formula: {
      id: "finance.car_insurance_comparison",
      expression:
        "expected yearly cost = premium + fees + claim chance × min(deductible, claim amount)",
      assumptions: [
        "This compares quotes you enter. It does not produce or estimate an insurance quote.",
        "Quotes must have the same coverage limits and exclusions for the comparison to be fair.",
        "At most one claim a year, and premium changes after a claim are not modelled.",
        "Set the third premium to 0 to compare two quotes.",
        GENERAL_DISCLAIMER,
      ],
      source: "Expected value of premium and deductible",
    },
    fields: [
      currencyField(),
      money("premiumA", "Quote A yearly premium", 1500),
      money("deductibleA", "Quote A deductible", 500),
      money("feesA", "Quote A yearly fees", 0),
      money("premiumB", "Quote B yearly premium", 1250),
      money("deductibleB", "Quote B deductible", 1500),
      money("feesB", "Quote B yearly fees", 0),
      money("premiumC", "Quote C yearly premium", 0),
      money("deductibleC", "Quote C deductible", 0),
      money("feesC", "Quote C yearly fees", 0),
      percent("claimChancePct", "Chance of a claim each year (%)", 10),
      money("claimAmount", "Typical claim cost", 4000),
    ],
    outputs: [
      textOutput("cheapest", "Lowest expected cost"),
      moneyOutput("expectedSaving", "Saving over the next best"),
      textOutput("breakEven", "Break-even claim chance"),
      listOutput("comparison", "Quote by quote"),
      seriesOutput("expectedCosts", "Expected yearly cost"),
      labelsOutput("labels", "Quote"),
    ],
    example: {},
    compute: (input) => {
      const quotes = PLANS.map((letter) => ({
        name: `Quote ${letter}`,
        annualPremium: inputNumber(input, `premium${letter}`),
        deductible: inputNumber(input, `deductible${letter}`),
        annualFees: inputNumber(input, `fees${letter}`),
      })).filter((quote, index) => index < 2 || quote.annualPremium > 0);
      const result = compareInsuranceQuotes({
        quotes,
        claimChancePct: inputNumber(input, "claimChancePct"),
        claimAmount: inputNumber(input, "claimAmount"),
      });
      return {
        cheapest: result.cheapest,
        expectedSaving: result.expectedSaving,
        breakEven: result.breakEven,
        comparison: result.rows.map(
          (row) =>
            `${row.name}: ${roundMoney(row.expected).toFixed(2)} expected, ${roundMoney(row.withClaim).toFixed(2)} in a year with a claim`,
        ),
        expectedCosts: result.rows.map((row) => roundMoney(row.expected)),
        labels: result.rows.map((row) => row.name),
      };
    },
  }),

  financeCalculator({
    id: "saas_pricing_comparison",
    name: "SaaS Pricing Comparison Calculator",
    slug: "saas-pricing-comparison",
    topic: "business",
    description:
      "Compare the total cost of up to three software plans by team size, term, discounts and setup fees.",
    keywords: ["SaaS pricing", "software cost comparison", "per seat pricing"],
    formula: {
      id: "finance.saas_pricing_comparison",
      expression:
        "total = setup + months × (base + max(0, seats − included) × seat price) × (1 − discount)",
      assumptions: [
        "Enter prices from each vendor's current price list. No vendor data is built in.",
        "Seat count and prices stay the same for the whole term.",
        "Usage fees, taxes and price rises are not included.",
        "Untick the third plan to compare two.",
        GENERAL_DISCLAIMER,
      ],
      source: "Total cost of ownership arithmetic",
    },
    fields: [
      currencyField(),
      numberField("seats", "Team size (seats)", 12, {
        min: 1,
        max: 100_000,
        step: 1,
      }),
      numberField("months", "Term (months)", 12, {
        min: 1,
        max: 120,
        step: 1,
      }),
      money("baseA", "Plan A monthly base price", 0),
      money("seatA", "Plan A price per extra seat", 15),
      money("includedA", "Plan A seats included", 0),
      percent("discountA", "Plan A discount (%)", 0),
      money("setupA", "Plan A setup fee", 0),
      money("baseB", "Plan B monthly base price", 99),
      money("seatB", "Plan B price per extra seat", 8),
      money("includedB", "Plan B seats included", 5),
      percent("discountB", "Plan B discount (%)", 0),
      money("setupB", "Plan B setup fee", 0),
      {
        key: "includePlanC",
        label: "Include plan C",
        kind: "boolean",
        default: true,
      },
      money("baseC", "Plan C monthly base price", 299),
      money("seatC", "Plan C price per extra seat", 0),
      money("includedC", "Plan C seats included", 0),
      percent("discountC", "Plan C discount (%)", 0),
      money("setupC", "Plan C setup fee", 0),
    ],
    outputs: [
      textOutput("cheapest", "Cheapest plan"),
      moneyOutput("saving", "Saving against the most expensive"),
      listOutput("comparison", "Plan by plan"),
      listOutput("bands", "Cheapest plan by team size (up to 500 seats)"),
      seriesOutput("totals", "Total cost"),
      labelsOutput("labels", "Plan"),
    ],
    example: {},
    compute: (input) => {
      const plans = PLANS.filter(
        (letter) => letter !== "C" || input.includePlanC === true,
      ).map((letter) => ({
        name: `Plan ${letter}`,
        monthlyBase: inputNumber(input, `base${letter}`),
        pricePerSeat: inputNumber(input, `seat${letter}`),
        includedSeats: inputNumber(input, `included${letter}`),
        discountPct: inputNumber(input, `discount${letter}`),
        setupFee: inputNumber(input, `setup${letter}`),
      }));
      const result = compareSaasPlans({
        plans,
        seats: inputNumber(input, "seats"),
        months: inputNumber(input, "months"),
      });
      return {
        cheapest: result.cheapest,
        saving: result.saving,
        comparison: result.rows.map(
          (row) =>
            `${row.name}: ${roundMoney(row.total).toFixed(2)} total, ${roundMoney(row.perSeatMonth).toFixed(2)} per seat per month`,
        ),
        bands: result.bands,
        totals: result.rows.map((row) => roundMoney(row.total)),
        labels: result.rows.map((row) => row.name),
      };
    },
  }),
];
