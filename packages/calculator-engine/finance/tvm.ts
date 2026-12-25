import {
  COMPOUNDING_PER_YEAR,
  CONTRIBUTIONS_PER_YEAR,
  assertBoundedYears,
  assertFiniteNumber,
  assertRate,
  sampleSeries,
  type CompoundingFrequency,
  type ContributionFrequency,
  type PaymentTiming,
} from "./types.ts";
import {
  effectiveAnnualRate,
  netOfFeeRate,
  periodicRateFromEffective,
  realRate,
} from "./rates.ts";
import { roundMoney } from "./money.ts";

export type GrowthOptions = {
  principal: number;
  annualRatePct: number;
  years: number;
  compounding: CompoundingFrequency;
  contribution?: number;
  contributionFrequency?: ContributionFrequency;
  timing?: PaymentTiming;
  annualFeePct?: number;
};

export type GrowthProjection = {
  futureValue: number;
  principalGrowth: number;
  contributionsTotal: number;
  totalInvested: number;
  interestEarned: number;
  effectiveAnnualRatePct: number;
  periodicRatePct: number;
  periods: number;
  balanceSeries: number[];
  contributionSeries: number[];
};

function validateGrowth(options: GrowthOptions) {
  assertFiniteNumber(options.principal, "Starting amount");
  assertRate(options.annualRatePct, "Annual return");
  assertBoundedYears(options.years);
  assertRate(options.annualFeePct ?? 0, "Annual fee");
  const contribution = options.contribution ?? 0;
  assertFiniteNumber(contribution, "Contribution");
  if (contribution < 0) throw new Error("Contribution must not be negative.");
  return contribution;
}

/**
 * Future value of a lump sum plus regular contributions.
 *
 * Contributions use the effective annual rate converted to their own payment
 * frequency, so monthly deposits and quarterly compounding compose correctly.
 */
export function growthProjection(options: GrowthOptions): GrowthProjection {
  const contribution = validateGrowth(options);
  const years = options.years;
  const netRate =
    (options.annualFeePct ?? 0) === 0
      ? options.annualRatePct
      : netOfFeeRate(options.annualRatePct, options.annualFeePct ?? 0);
  const ear = effectiveAnnualRate(netRate, options.compounding);
  const frequency = options.contributionFrequency ?? "monthly";
  const periodsPerYear = CONTRIBUTIONS_PER_YEAR[frequency];
  const timing = options.timing ?? "end";
  const periodic = periodicRateFromEffective(ear, periodsPerYear);
  const periods = years * periodsPerYear;
  const growthFactor = Math.pow(1 + periodic, periods);
  const annuity = periodic === 0 ? periods : (growthFactor - 1) / periodic;
  const timingFactor = timing === "begin" ? 1 + periodic : 1;
  const futureValue =
    options.principal * growthFactor + contribution * annuity * timingFactor;
  const contributionsTotal = contribution * periods;
  const totalInvested = options.principal + contributionsTotal;

  const pointCount = Math.min(121, Math.max(2, Math.floor(years) + 1));
  const step = years / (pointCount - 1);
  const balances: number[] = [];
  const invested: number[] = [];
  for (let index = 0; index < pointCount; index++) {
    const t = index === pointCount - 1 ? years : index * step;
    const n = t * periodsPerYear;
    const factor = Math.pow(1 + periodic, n);
    const annuityAt = periodic === 0 ? n : (factor - 1) / periodic;
    balances.push(
      roundMoney(
        options.principal * factor + contribution * annuityAt * timingFactor,
      ),
    );
    invested.push(roundMoney(options.principal + contribution * n));
  }

  return {
    futureValue: roundMoney(futureValue),
    principalGrowth: roundMoney(
      options.principal * growthFactor - options.principal,
    ),
    contributionsTotal: roundMoney(contributionsTotal),
    totalInvested: roundMoney(totalInvested),
    interestEarned: roundMoney(futureValue - totalInvested),
    effectiveAnnualRatePct: ear * 100,
    periodicRatePct: periodic * 100,
    periods,
    balanceSeries: sampleSeries(balances),
    contributionSeries: sampleSeries(invested),
  };
}

export function futureValue(
  present: number,
  annualRatePct: number,
  years: number,
  compounding: CompoundingFrequency,
): number {
  assertFiniteNumber(present, "Present value");
  assertRate(annualRatePct, "Rate");
  assertBoundedYears(years);
  const ear = effectiveAnnualRate(annualRatePct, compounding);
  return roundMoney(present * Math.pow(1 + ear, years));
}

export function presentValue(
  future: number,
  annualRatePct: number,
  years: number,
  compounding: CompoundingFrequency,
): number {
  assertFiniteNumber(future, "Future value");
  assertRate(annualRatePct, "Rate");
  assertBoundedYears(years);
  const ear = effectiveAnnualRate(annualRatePct, compounding);
  if (1 + ear <= 0) throw new Error("The discount rate is out of range.");
  return roundMoney(future / Math.pow(1 + ear, years));
}

/** Regular contribution needed to reach a future target. */
export function requiredContribution(
  options: Omit<GrowthOptions, "contribution"> & { target: number },
): number {
  validateGrowth({ ...options, contribution: 0 });
  assertFiniteNumber(options.target, "Target amount");
  if (options.target < 0)
    throw new Error("Target amount must not be negative.");
  const netRate =
    (options.annualFeePct ?? 0) === 0
      ? options.annualRatePct
      : netOfFeeRate(options.annualRatePct, options.annualFeePct ?? 0);
  const ear = effectiveAnnualRate(netRate, options.compounding);
  const frequency = options.contributionFrequency ?? "monthly";
  const k = CONTRIBUTIONS_PER_YEAR[frequency];
  const periodic = periodicRateFromEffective(ear, k);
  const periods = options.years * k;
  const growthFactor = Math.pow(1 + periodic, periods);
  const annuity = periodic === 0 ? periods : (growthFactor - 1) / periodic;
  const timingFactor = (options.timing ?? "end") === "begin" ? 1 + periodic : 1;
  const remaining = options.target - options.principal * growthFactor;
  if (remaining <= 0) return 0;
  if (annuity <= 0) throw new Error("The contribution schedule is invalid.");
  return roundMoney(remaining / (annuity * timingFactor));
}

export function simpleInterest(
  principal: number,
  annualRatePct: number,
  years: number,
) {
  assertFiniteNumber(principal, "Principal");
  assertRate(annualRatePct, "Rate");
  assertBoundedYears(years);
  const interest = principal * (annualRatePct / 100) * years;
  return {
    interest: roundMoney(interest),
    total: roundMoney(principal + interest),
  };
}

export function compoundInterest(
  principal: number,
  annualRatePct: number,
  years: number,
  compounding: CompoundingFrequency,
) {
  const total = futureValue(principal, annualRatePct, years, compounding);
  return {
    total,
    interest: roundMoney(total - principal),
    effectiveAnnualRatePct:
      effectiveAnnualRate(annualRatePct, compounding) * 100,
    periods:
      years *
      (COMPOUNDING_PER_YEAR[compounding] === 0
        ? 1
        : COMPOUNDING_PER_YEAR[compounding]),
  };
}

export function cagr(
  beginningValue: number,
  endingValue: number,
  years: number,
): number {
  assertFiniteNumber(beginningValue, "Beginning value");
  assertFiniteNumber(endingValue, "Ending value");
  assertBoundedYears(years);
  if (beginningValue <= 0)
    throw new Error("Beginning value must be greater than zero.");
  if (endingValue < 0) throw new Error("Ending value must not be negative.");
  return (Math.pow(endingValue / beginningValue, 1 / years) - 1) * 100;
}

export function doublingTime(annualRatePct: number) {
  assertRate(annualRatePct, "Annual return");
  if (annualRatePct <= 0)
    throw new Error("Doubling time needs a positive annual return.");
  const rate = annualRatePct / 100;
  return {
    exactYears: Math.log(2) / Math.log(1 + rate),
    ruleOf72Years: 72 / annualRatePct,
    ruleOf69Years: 69 / annualRatePct,
  };
}

export function ruleOf72(annualRatePct: number) {
  assertRate(annualRatePct, "Annual return");
  if (annualRatePct <= 0)
    throw new Error("The Rule of 72 needs a positive annual return.");
  return 72 / annualRatePct;
}

/** Convert a nominal amount to today's purchasing power. */
export function inflationAdjustment(
  nominal: number,
  inflationPct: number,
  years: number,
) {
  assertFiniteNumber(nominal, "Amount");
  assertRate(inflationPct, "Inflation");
  assertBoundedYears(years);
  if (inflationPct <= -100) throw new Error("Inflation must exceed -100%.");
  const factor = Math.pow(1 + inflationPct / 100, years);
  return {
    realValue: roundMoney(nominal / factor),
    futureCost: roundMoney(nominal * factor),
    factor,
    realRatePct: realRate(0, inflationPct),
  };
}

export function dollarCostAveraging(
  prices: readonly number[],
  amountPerPeriod: number,
) {
  if (prices.length === 0)
    throw new Error("Enter at least one purchase price.");
  if (prices.length > 240)
    throw new Error("Dollar-cost averaging supports up to 240 periods.");
  for (const price of prices) {
    assertFiniteNumber(price, "Price");
    if (price <= 0) throw new Error("Every price must be greater than zero.");
  }
  assertFiniteNumber(amountPerPeriod, "Amount per period");
  if (amountPerPeriod <= 0)
    throw new Error("Amount per period must be greater than zero.");
  let shares = 0;
  let invested = 0;
  const values: number[] = [];
  for (const price of prices) {
    shares += amountPerPeriod / price;
    invested += amountPerPeriod;
    values.push(roundMoney(shares * price));
  }
  const finalPrice = prices[prices.length - 1]!;
  const finalValue = roundMoney(shares * finalPrice);
  const averageCost = invested / shares;
  const lumpShares = invested / prices[0]!;
  const lumpValue = roundMoney(lumpShares * finalPrice);
  return {
    shares,
    invested: roundMoney(invested),
    averageCost: roundMoney(averageCost),
    finalValue,
    profit: roundMoney(finalValue - invested),
    returnPct: ((finalValue - invested) / invested) * 100,
    lumpSumValue: lumpValue,
    lumpSumProfit: roundMoney(lumpValue - invested),
    valueSeries: sampleSeries(values),
  };
}

export function portfolioAllocation(
  amount: number,
  allocations: readonly { label: string; percent: number }[],
) {
  assertFiniteNumber(amount, "Portfolio value");
  if (amount < 0) throw new Error("Portfolio value must not be negative.");
  if (allocations.length === 0) throw new Error("Add at least one asset.");
  let total = 0;
  for (const item of allocations) {
    assertFiniteNumber(item.percent, `${item.label} allocation`);
    if (item.percent < 0)
      throw new Error(`${item.label} allocation must not be negative.`);
    total += item.percent;
  }
  if (Math.abs(total - 100) > 0.01)
    throw new Error("Portfolio allocations must add up to 100%.");
  const values = allocations.map((item) =>
    roundMoney((amount * item.percent) / 100),
  );
  return {
    totalPercent: total,
    values,
    labels: allocations.map((item) => item.label),
  };
}
