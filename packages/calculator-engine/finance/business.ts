import { roundMoney } from "./money.ts";
import { assertFiniteNumber, sampleSeries } from "./types.ts";

export function grossProfit(revenue: number, costOfGoods: number) {
  assertFiniteNumber(revenue, "Revenue");
  assertFiniteNumber(costOfGoods, "Cost of goods sold");
  if (revenue < 0) throw new Error("Revenue must not be negative.");
  if (costOfGoods < 0)
    throw new Error("Cost of goods sold must not be negative.");
  const profit = revenue - costOfGoods;
  return {
    grossProfit: roundMoney(profit),
    grossMarginPct: revenue === 0 ? 0 : (profit / revenue) * 100,
  };
}

export function netProfit(options: {
  revenue: number;
  costOfGoods: number;
  operatingExpenses: number;
  interest: number;
  taxes: number;
}) {
  for (const [label, value] of [
    ["Revenue", options.revenue],
    ["Cost of goods sold", options.costOfGoods],
    ["Operating expenses", options.operatingExpenses],
    ["Interest", options.interest],
    ["Taxes", options.taxes],
  ] as const)
    assertFiniteNumber(value, label);
  if (options.revenue < 0) throw new Error("Revenue must not be negative.");
  if (options.costOfGoods < 0 || options.operatingExpenses < 0)
    throw new Error("Costs must not be negative.");
  const profit =
    options.revenue -
    options.costOfGoods -
    options.operatingExpenses -
    options.interest -
    options.taxes;
  return {
    netProfit: roundMoney(profit),
    netMarginPct: options.revenue === 0 ? 0 : (profit / options.revenue) * 100,
    grossProfit: roundMoney(options.revenue - options.costOfGoods),
  };
}

export function profitMargin(profit: number, revenue: number) {
  assertFiniteNumber(profit, "Profit");
  assertFiniteNumber(revenue, "Revenue");
  if (revenue <= 0) throw new Error("Revenue must be greater than zero.");
  return {
    marginPct: (profit / revenue) * 100,
    profitPer100: (profit / revenue) * 100,
  };
}

export function markup(cost: number, price: number) {
  assertFiniteNumber(cost, "Cost");
  assertFiniteNumber(price, "Selling price");
  if (cost <= 0) throw new Error("Cost must be greater than zero.");
  if (price < 0) throw new Error("Selling price must not be negative.");
  const profit = price - cost;
  return {
    profit: roundMoney(profit),
    markupPct: (profit / cost) * 100,
    marginPct: price === 0 ? 0 : (profit / price) * 100,
  };
}

export function breakEven(options: {
  fixedCosts: number;
  pricePerUnit: number;
  variableCostPerUnit: number;
}) {
  assertFiniteNumber(options.fixedCosts, "Fixed costs");
  assertFiniteNumber(options.pricePerUnit, "Price per unit");
  assertFiniteNumber(options.variableCostPerUnit, "Variable cost per unit");
  if (options.fixedCosts < 0)
    throw new Error("Fixed costs must not be negative.");
  if (options.pricePerUnit <= 0)
    throw new Error("Price per unit must be greater than zero.");
  if (options.variableCostPerUnit < 0)
    throw new Error("Variable cost per unit must not be negative.");
  const contribution = options.pricePerUnit - options.variableCostPerUnit;
  if (contribution <= 0)
    throw new Error("Price per unit must exceed variable cost per unit.");
  const units = options.fixedCosts / contribution;
  const unitSeries = [0, 0.25, 0.5, 0.75, 1, 1.25, 1.5].map((factor) =>
    Math.max(0, Math.round(units * factor)),
  );
  return {
    contributionMargin: roundMoney(contribution),
    contributionMarginPct: (contribution / options.pricePerUnit) * 100,
    breakEvenUnits: units,
    breakEvenRevenue: roundMoney(units * options.pricePerUnit),
    unitSeries,
    profitSeries: unitSeries.map((unit) =>
      roundMoney(unit * contribution - options.fixedCosts),
    ),
  };
}

export function revenueCalculator(options: {
  units: number;
  pricePerUnit: number;
  discountPct: number;
  returnsPct: number;
}) {
  assertFiniteNumber(options.units, "Units");
  assertFiniteNumber(options.pricePerUnit, "Price per unit");
  assertFiniteNumber(options.discountPct, "Discount");
  assertFiniteNumber(options.returnsPct, "Returns");
  if (options.units < 0) throw new Error("Units must not be negative.");
  if (options.pricePerUnit < 0)
    throw new Error("Price per unit must not be negative.");
  if (options.discountPct < 0 || options.discountPct > 100)
    throw new Error("Discount must be between 0 and 100%.");
  if (options.returnsPct < 0 || options.returnsPct > 100)
    throw new Error("Returns must be between 0 and 100%.");
  const gross = options.units * options.pricePerUnit;
  const afterDiscount = gross * (1 - options.discountPct / 100);
  const net = afterDiscount * (1 - options.returnsPct / 100);
  return {
    grossRevenue: roundMoney(gross),
    discounts: roundMoney(gross - afterDiscount),
    returns: roundMoney(afterDiscount - net),
    netRevenue: roundMoney(net),
    averagePrice: options.units === 0 ? 0 : net / options.units,
  };
}

export function businessCashFlow(options: {
  startingCash: number;
  operatingInflows: number;
  operatingOutflows: number;
  investingOutflows: number;
  financingInflows: number;
  financingOutflows: number;
}) {
  for (const [label, value] of Object.entries(options))
    assertFiniteNumber(value, label);
  const operating = options.operatingInflows - options.operatingOutflows;
  const investing = -options.investingOutflows;
  const financing = options.financingInflows - options.financingOutflows;
  const net = operating + investing + financing;
  const ending = options.startingCash + net;
  const series = Array.from({ length: 12 }, (_, index) =>
    roundMoney(options.startingCash + (net / 12) * (index + 1)),
  );
  return {
    operatingCashFlow: roundMoney(operating),
    investingCashFlow: roundMoney(investing),
    financingCashFlow: roundMoney(financing),
    netCashFlow: roundMoney(net),
    endingCash: roundMoney(ending),
    cashFlowSeries: sampleSeries(series),
  };
}

export function operatingMargin(operatingIncome: number, revenue: number) {
  assertFiniteNumber(operatingIncome, "Operating income");
  assertFiniteNumber(revenue, "Revenue");
  if (revenue <= 0) throw new Error("Revenue must be greater than zero.");
  return {
    operatingMarginPct: (operatingIncome / revenue) * 100,
    operatingIncomePer100: (operatingIncome / revenue) * 100,
  };
}

export function ebitda(options: {
  netIncome: number;
  interest: number;
  taxes: number;
  depreciation: number;
  amortization: number;
}) {
  for (const [label, value] of Object.entries(options))
    assertFiniteNumber(value, label);
  const value =
    options.netIncome +
    options.interest +
    options.taxes +
    options.depreciation +
    options.amortization;
  return {
    ebitda: roundMoney(value),
    nonOperatingAddBacks: roundMoney(
      options.interest +
        options.taxes +
        options.depreciation +
        options.amortization,
    ),
  };
}

export function customerAcquisitionCost(options: {
  marketingSpend: number;
  salesSpend: number;
  newCustomers: number;
}) {
  assertFiniteNumber(options.marketingSpend, "Marketing spend");
  assertFiniteNumber(options.salesSpend, "Sales spend");
  assertFiniteNumber(options.newCustomers, "New customers");
  if (options.marketingSpend < 0 || options.salesSpend < 0)
    throw new Error("Spend must not be negative.");
  if (options.newCustomers <= 0)
    throw new Error("New customers must be greater than zero.");
  return {
    totalSpend: roundMoney(options.marketingSpend + options.salesSpend),
    cac: roundMoney(
      (options.marketingSpend + options.salesSpend) / options.newCustomers,
    ),
  };
}

export function customerLifetimeValue(options: {
  monthlyArpu: number;
  grossMarginPct: number;
  monthlyChurnPct: number;
}) {
  assertFiniteNumber(options.monthlyArpu, "Monthly ARPU");
  assertFiniteNumber(options.grossMarginPct, "Gross margin");
  assertFiniteNumber(options.monthlyChurnPct, "Monthly churn");
  if (options.monthlyArpu < 0)
    throw new Error("Monthly ARPU must not be negative.");
  if (options.grossMarginPct < 0 || options.grossMarginPct > 100)
    throw new Error("Gross margin must be between 0 and 100%.");
  if (options.monthlyChurnPct <= 0 || options.monthlyChurnPct > 100)
    throw new Error("Monthly churn must be between 0 and 100%.");
  const lifetimeMonths = 100 / options.monthlyChurnPct;
  const ltv =
    options.monthlyArpu * (options.grossMarginPct / 100) * lifetimeMonths;
  return {
    lifetimeMonths,
    ltv: roundMoney(ltv),
    marginArpu: roundMoney(
      options.monthlyArpu * (options.grossMarginPct / 100),
    ),
  };
}

export function ltvToCac(ltv: number, cac: number) {
  assertFiniteNumber(ltv, "LTV");
  assertFiniteNumber(cac, "CAC");
  if (ltv < 0) throw new Error("LTV must not be negative.");
  if (cac <= 0) throw new Error("CAC must be greater than zero.");
  return {
    ratio: ltv / cac,
    health:
      ltv / cac >= 3
        ? "strong (3x or more)"
        : ltv / cac >= 1
          ? "positive but below the common 3x benchmark"
          : "below 1x: acquisition may cost more than the customer value",
  };
}

export function monthlyRecurringRevenue(options: {
  activeCustomers: number;
  monthlyArpu: number;
  expansionRevenue: number;
  churnedRevenue: number;
}) {
  for (const [label, value] of Object.entries(options))
    assertFiniteNumber(value, label);
  if (options.activeCustomers < 0)
    throw new Error("Active customers must not be negative.");
  if (options.monthlyArpu < 0)
    throw new Error("Monthly ARPU must not be negative.");
  if (options.expansionRevenue < 0 || options.churnedRevenue < 0)
    throw new Error("Expansion and churn revenue must not be negative.");
  const mrr =
    options.activeCustomers * options.monthlyArpu +
    options.expansionRevenue -
    options.churnedRevenue;
  if (mrr < 0) throw new Error("Churn exceeds recurring revenue.");
  return {
    mrr: roundMoney(mrr),
    arpuRevenue: roundMoney(options.activeCustomers * options.monthlyArpu),
    netNewRevenue: roundMoney(
      options.expansionRevenue - options.churnedRevenue,
    ),
  };
}

export function annualRecurringRevenue(mrr: number, growthPct = 0) {
  assertFiniteNumber(mrr, "MRR");
  assertFiniteNumber(growthPct, "Growth");
  if (mrr < 0) throw new Error("MRR must not be negative.");
  if (growthPct <= -100) throw new Error("Growth must exceed -100%.");
  return {
    arr: roundMoney(mrr * 12),
    projectedArr: roundMoney(mrr * 12 * (1 + growthPct / 100)),
    monthlyGrowthAmount: roundMoney(mrr * (growthPct / 100)),
  };
}

export function startupRunway(options: {
  cashBalance: number;
  monthlyRevenue: number;
  monthlyExpenses: number;
  revenueGrowthPct: number;
}) {
  assertFiniteNumber(options.cashBalance, "Cash balance");
  assertFiniteNumber(options.monthlyRevenue, "Monthly revenue");
  assertFiniteNumber(options.monthlyExpenses, "Monthly expenses");
  assertFiniteNumber(options.revenueGrowthPct, "Revenue growth");
  if (options.cashBalance < 0)
    throw new Error("Cash balance must not be negative.");
  if (options.monthlyRevenue < 0)
    throw new Error("Monthly revenue must not be negative.");
  if (options.monthlyExpenses < 0)
    throw new Error("Monthly expenses must not be negative.");
  let cash = options.cashBalance;
  let revenue = options.monthlyRevenue;
  let months = 0;
  const series = [cash];
  while (cash > 0 && months < 1_200) {
    const burn = options.monthlyExpenses - revenue;
    if (burn <= 0) {
      cash += -burn;
      series.push(cash);
      months = 1_200;
      break;
    }
    cash -= burn;
    if (cash < 0) cash = 0;
    months += 1;
    series.push(cash);
    revenue *= 1 + options.revenueGrowthPct / 100;
  }
  const netBurn = options.monthlyExpenses - options.monthlyRevenue;
  const runwayMonths = netBurn > 0 ? options.cashBalance / netBurn : 0;
  return {
    netBurn: roundMoney(netBurn),
    runwayMonths,
    runwayLabel:
      netBurn > 0
        ? `${runwayMonths.toFixed(1)} months at the current burn`
        : "Cash-flow positive at current revenue and expenses",
    cashSeries: sampleSeries(series.slice(0, 121)),
  };
}
