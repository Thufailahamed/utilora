import { roundMoney } from "./money.ts";
import {
  assertBoundedYears,
  assertFiniteNumber,
  assertRate,
  sampleSeries,
} from "./types.ts";

export function stockProfit(options: {
  buyPrice: number;
  sellPrice: number;
  shares: number;
  fees: number;
}) {
  for (const [label, value] of [
    ["Buy price", options.buyPrice],
    ["Sell price", options.sellPrice],
    ["Shares", options.shares],
    ["Fees", options.fees],
  ] as const)
    assertFiniteNumber(value, label);
  if (options.buyPrice <= 0 || options.sellPrice <= 0)
    throw new Error("Buy and sell prices must be greater than zero.");
  if (options.shares <= 0) throw new Error("Shares must be greater than zero.");
  if (options.fees < 0) throw new Error("Fees must not be negative.");
  const cost = options.buyPrice * options.shares;
  const proceeds = options.sellPrice * options.shares - options.fees;
  const profit = proceeds - cost;
  return {
    costBasis: roundMoney(cost),
    proceeds: roundMoney(proceeds),
    profit: roundMoney(profit),
    returnPct: (profit / cost) * 100,
    perShareProfit: options.sellPrice - options.buyPrice,
  };
}

export function parseLots(raw: string): { shares: number; price: number }[] {
  const lines = raw
    .split(/\n+/)
    .map((line) => line.trim())
    .filter(Boolean);
  if (lines.length === 0) throw new Error("Enter at least one lot.");
  if (lines.length > 100) throw new Error("Enter at most 100 lots.");
  return lines.map((line, index) => {
    const parts = line.split(/[,;\s]+/).filter(Boolean);
    if (parts.length !== 2)
      throw new Error(`Lot ${index + 1} must be: shares, price.`);
    const shares = Number(parts[0]);
    const price = Number(parts[1]);
    if (!Number.isFinite(shares) || shares <= 0)
      throw new Error(`Lot ${index + 1} shares must be greater than zero.`);
    if (!Number.isFinite(price) || price <= 0)
      throw new Error(`Lot ${index + 1} price must be greater than zero.`);
    return { shares, price };
  });
}

export function averageSharePrice(raw: string) {
  const lots = parseLots(raw);
  const shares = lots.reduce((sum, lot) => sum + lot.shares, 0);
  const cost = lots.reduce((sum, lot) => sum + lot.shares * lot.price, 0);
  return {
    totalShares: shares,
    totalCost: roundMoney(cost),
    averagePrice: cost / shares,
    lotCount: lots.length,
  };
}

export function stockReturn(options: {
  beginningPrice: number;
  endingPrice: number;
  dividends: number;
}) {
  assertFiniteNumber(options.beginningPrice, "Beginning price");
  assertFiniteNumber(options.endingPrice, "Ending price");
  assertFiniteNumber(options.dividends, "Dividends");
  if (options.beginningPrice <= 0)
    throw new Error("Beginning price must be greater than zero.");
  if (options.endingPrice < 0)
    throw new Error("Ending price must not be negative.");
  if (options.dividends < 0) throw new Error("Dividends must not be negative.");
  const gain = options.endingPrice - options.beginningPrice + options.dividends;
  return {
    capitalGain: roundMoney(options.endingPrice - options.beginningPrice),
    totalGain: roundMoney(gain),
    totalReturnPct: (gain / options.beginningPrice) * 100,
    priceReturnPct:
      ((options.endingPrice - options.beginningPrice) /
        options.beginningPrice) *
      100,
  };
}

export function dividendYield(annualDividendPerShare: number, price: number) {
  assertFiniteNumber(annualDividendPerShare, "Annual dividend");
  assertFiniteNumber(price, "Share price");
  if (annualDividendPerShare < 0)
    throw new Error("Annual dividend must not be negative.");
  if (price <= 0) throw new Error("Share price must be greater than zero.");
  return {
    yieldPct: (annualDividendPerShare / price) * 100,
    payoutPer100Shares: annualDividendPerShare * 100,
  };
}

const DIVIDEND_FREQUENCY: Record<string, number> = {
  monthly: 12,
  quarterly: 4,
  semiannually: 2,
  annually: 1,
};

export function dividendIncome(options: {
  shares: number;
  dividendPerShare: number;
  frequency: string;
}) {
  assertFiniteNumber(options.shares, "Shares");
  assertFiniteNumber(options.dividendPerShare, "Dividend per share");
  if (options.shares <= 0) throw new Error("Shares must be greater than zero.");
  if (options.dividendPerShare < 0)
    throw new Error("Dividend per share must not be negative.");
  const frequency = DIVIDEND_FREQUENCY[options.frequency];
  if (!frequency)
    throw new Error("Choose monthly, quarterly, semiannually or annually.");
  const perPayment = options.shares * options.dividendPerShare;
  const annual = perPayment * frequency;
  return {
    perPayment: roundMoney(perPayment),
    annualIncome: roundMoney(annual),
    monthlyAverage: roundMoney(annual / 12),
    paymentsPerYear: frequency,
    shares: options.shares,
  };
}

export function dividendReinvestment(options: {
  startingShares: number;
  sharePrice: number;
  annualDividendPerShare: number;
  years: number;
  dividendGrowthPct: number;
  priceGrowthPct: number;
}) {
  assertFiniteNumber(options.startingShares, "Starting shares");
  assertFiniteNumber(options.sharePrice, "Share price");
  assertFiniteNumber(options.annualDividendPerShare, "Annual dividend");
  if (options.startingShares <= 0)
    throw new Error("Starting shares must be greater than zero.");
  if (options.sharePrice <= 0)
    throw new Error("Share price must be greater than zero.");
  if (options.annualDividendPerShare < 0)
    throw new Error("Annual dividend must not be negative.");
  assertBoundedYears(options.years);
  if (options.years > 80) throw new Error("Years are limited to 80.");
  assertRate(options.dividendGrowthPct, "Dividend growth");
  assertRate(options.priceGrowthPct, "Price growth");
  let shares = options.startingShares;
  let price = options.sharePrice;
  let dividend = options.annualDividendPerShare;
  let totalDividends = 0;
  const values = [shares * price];
  for (let year = 1; year <= Math.round(options.years); year++) {
    const cash = shares * dividend;
    totalDividends += cash;
    shares += cash / price;
    values.push(shares * price);
    dividend *= 1 + options.dividendGrowthPct / 100;
    price *= 1 + options.priceGrowthPct / 100;
    if (price <= 0) throw new Error("The price path reached zero.");
  }
  const finalValue = shares * price;
  const invested = options.startingShares * options.sharePrice;
  return {
    finalShares: shares,
    finalSharePrice: roundMoney(price),
    finalValue: roundMoney(finalValue),
    totalDividends: roundMoney(totalDividends),
    yieldOnCostPct: invested > 0 ? ((shares * dividend) / invested) * 100 : 0,
    totalReturnPct: ((finalValue + totalDividends - invested) / invested) * 100,
    valueSeries: sampleSeries(values),
  };
}

export function priceEarningsRatio(price: number, earningsPerShare: number) {
  assertFiniteNumber(price, "Share price");
  assertFiniteNumber(earningsPerShare, "Earnings per share");
  if (price <= 0) throw new Error("Share price must be greater than zero.");
  if (earningsPerShare === 0)
    throw new Error("Earnings per share must not be zero.");
  return {
    peRatio: price / earningsPerShare,
    earningsYieldPct: (earningsPerShare / price) * 100,
    negativeEarnings: earningsPerShare < 0,
  };
}

export function earningsPerShare(options: {
  netIncome: number;
  preferredDividends: number;
  sharesOutstanding: number;
}) {
  assertFiniteNumber(options.netIncome, "Net income");
  assertFiniteNumber(options.preferredDividends, "Preferred dividends");
  assertFiniteNumber(options.sharesOutstanding, "Shares outstanding");
  if (options.preferredDividends < 0)
    throw new Error("Preferred dividends must not be negative.");
  if (options.sharesOutstanding <= 0)
    throw new Error("Shares outstanding must be greater than zero.");
  const available = options.netIncome - options.preferredDividends;
  return {
    earningsAvailable: roundMoney(available),
    eps: available / options.sharesOutstanding,
  };
}

export function portfolioReturn(raw: string) {
  const lines = raw
    .split(/\n+/)
    .map((line) => line.trim())
    .filter(Boolean);
  if (lines.length === 0) throw new Error("Enter at least one holding.");
  if (lines.length > 100) throw new Error("Enter at most 100 holdings.");
  let weightTotal = 0;
  let weighted = 0;
  let best = { name: "", value: -Infinity };
  let worst = { name: "", value: Infinity };
  for (const [index, line] of lines.entries()) {
    const parts = line.split(/[,;|]/).map((part) => part.trim());
    if (parts.length !== 3)
      throw new Error(`Holding ${index + 1} must be: name, weight, return.`);
    const [name, weightRaw, returnRaw] = parts;
    const weight = Number(weightRaw);
    const value = Number(returnRaw);
    if (!name) throw new Error(`Holding ${index + 1} needs a name.`);
    if (!Number.isFinite(weight) || weight < 0)
      throw new Error(`Holding ${index + 1} weight must be non-negative.`);
    if (!Number.isFinite(value))
      throw new Error(`Holding ${index + 1} return must be numeric.`);
    weightTotal += weight;
    weighted += weight * value;
    if (value > best.value) best = { name, value };
    if (value < worst.value) worst = { name, value };
  }
  if (Math.abs(weightTotal - 100) > 0.05)
    throw new Error("Holding weights must add up to 100%.");
  return {
    portfolioReturnPct: weighted / 100,
    weightTotal,
    bestHolding: best.name,
    bestReturnPct: best.value,
    worstHolding: worst.name,
    worstReturnPct: worst.value,
  };
}

export function portfolioRebalance(raw: string) {
  const lines = raw
    .split(/\n+/)
    .map((line) => line.trim())
    .filter(Boolean);
  if (lines.length === 0) throw new Error("Enter at least one holding.");
  if (lines.length > 50) throw new Error("Enter at most 50 holdings.");
  const rows = lines.map((line, index) => {
    const parts = line.split(/[,;|]/).map((part) => part.trim());
    if (parts.length !== 3)
      throw new Error(
        `Holding ${index + 1} must be: name, current value, target percent.`,
      );
    const [name, valueRaw, targetRaw] = parts;
    const value = Number(valueRaw);
    const target = Number(targetRaw);
    if (!name) throw new Error(`Holding ${index + 1} needs a name.`);
    if (!Number.isFinite(value) || value < 0)
      throw new Error(`Holding ${index + 1} value must be non-negative.`);
    if (!Number.isFinite(target) || target < 0)
      throw new Error(`Holding ${index + 1} target must be non-negative.`);
    return { name, value, target };
  });
  const targetTotal = rows.reduce((sum, row) => sum + row.target, 0);
  if (Math.abs(targetTotal - 100) > 0.05)
    throw new Error("Target allocations must add up to 100%.");
  const total = rows.reduce((sum, row) => sum + row.value, 0);
  if (total <= 0) throw new Error("Portfolio value must be greater than zero.");
  const trades: string[] = [];
  let maxDrift = 0;
  for (const row of rows) {
    const targetValue = total * (row.target / 100);
    const difference = targetValue - row.value;
    const drift = (row.value / total) * 100 - row.target;
    maxDrift = Math.max(maxDrift, Math.abs(drift));
    trades.push(
      `${row.name}: ${difference >= 0 ? "buy" : "sell"} ${Math.abs(difference).toFixed(2)} (target ${targetValue.toFixed(2)})`,
    );
  }
  return {
    totalValue: roundMoney(total),
    maxDriftPct: maxDrift,
    trades,
    tradeCount: trades.length,
  };
}
