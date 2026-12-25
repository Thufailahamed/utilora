import { roundMoney } from "./money.ts";

export type SolarRoiOptions = {
  systemCost: number;
  incentives: number;
  annualProductionKwh: number;
  selfUsePct: number;
  electricityPrice: number;
  exportPrice: number;
  priceIncreasePct: number;
  degradationPct: number;
  annualMaintenance: number;
  years: number;
  discountRatePct: number;
};

export function solarRoi(options: SolarRoiOptions) {
  for (const [label, value] of Object.entries(options))
    if (!Number.isFinite(value)) throw new Error(`${label} must be a number.`);
  if (
    options.systemCost < 0 ||
    options.incentives < 0 ||
    options.annualProductionKwh < 0 ||
    options.electricityPrice < 0 ||
    options.exportPrice < 0 ||
    options.annualMaintenance < 0
  )
    throw new Error("Costs, prices and production must not be negative.");
  if (
    !Number.isInteger(options.years) ||
    options.years < 1 ||
    options.years > 40
  )
    throw new Error("Years must be a whole number from 1 to 40.");
  if (options.selfUsePct < 0 || options.selfUsePct > 100)
    throw new Error("Self-use must be between 0 and 100%.");
  if (options.degradationPct < 0 || options.degradationPct > 10)
    throw new Error("Panel degradation must be between 0 and 10% a year.");
  if (options.priceIncreasePct <= -100 || options.discountRatePct <= -100)
    throw new Error("Rates must be above -100%.");
  const netCost = options.systemCost - options.incentives;
  if (netCost <= 0)
    throw new Error("System cost must be greater than the incentives.");

  const selfUse = options.selfUsePct / 100;
  let cumulative = -netCost;
  let npv = -netCost;
  let lifetimeSavings = 0;
  let firstYearSavings = 0;
  let paybackYears: number | null = null;
  const cumulativeSeries: number[] = [];
  const labels: string[] = [];
  for (let year = 1; year <= options.years; year += 1) {
    const output =
      options.annualProductionKwh *
      (1 - options.degradationPct / 100) ** (year - 1);
    const price =
      options.electricityPrice *
      (1 + options.priceIncreasePct / 100) ** (year - 1);
    const saving =
      output * selfUse * price +
      output * (1 - selfUse) * options.exportPrice -
      options.annualMaintenance;
    if (year === 1) firstYearSavings = saving;
    // Linear interpolation inside the year the cost is recovered.
    if (paybackYears === null && saving > 0 && cumulative + saving >= 0)
      paybackYears = year - 1 + -cumulative / saving;
    cumulative += saving;
    lifetimeSavings += saving;
    npv += saving / (1 + options.discountRatePct / 100) ** year;
    cumulativeSeries.push(roundMoney(cumulative));
    labels.push(`Year ${year}`);
  }
  const netProfit = lifetimeSavings - netCost;
  return {
    netCost: roundMoney(netCost),
    firstYearSavings: roundMoney(firstYearSavings),
    lifetimeSavings: roundMoney(lifetimeSavings),
    netProfit: roundMoney(netProfit),
    roiPct: (netProfit / netCost) * 100,
    npv: roundMoney(npv),
    payback:
      paybackYears === null
        ? `Not within ${options.years} years`
        : `${paybackYears.toFixed(1)} years`,
    cumulativeSeries,
    labels,
  };
}
