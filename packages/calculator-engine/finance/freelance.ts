import { roundMoney } from "./money.ts";
import {
  FILING_STATUSES,
  getTaxJurisdiction,
  progressiveTax,
  type FilingStatus,
} from "./tax.ts";

/** Schedule SE rules (IRS Tax Topic 554). */
const SE_EARNINGS_FACTOR = 0.9235;
const SE_MINIMUM_EARNINGS = 400;

export type FreelanceTaxOptions = {
  jurisdiction: string;
  filingStatus: FilingStatus;
  revenue: number;
  expenses: number;
  w2Wages: number;
  preTaxDeductions: number;
  itemizedDeductions: number;
  stateTaxRatePct: number;
  paymentsMade: number;
};

function assertAmount(value: number, label: string) {
  if (!Number.isFinite(value) || value < 0)
    throw new Error(`${label} must be zero or more.`);
}

export function freelanceTax(options: FreelanceTaxOptions) {
  assertAmount(options.revenue, "Business income");
  assertAmount(options.expenses, "Business expenses");
  assertAmount(options.w2Wages, "W-2 wages");
  assertAmount(options.preTaxDeductions, "Other adjustments");
  assertAmount(options.itemizedDeductions, "Itemized deductions");
  assertAmount(options.stateTaxRatePct, "State tax rate");
  assertAmount(options.paymentsMade, "Payments already made");
  if (options.stateTaxRatePct > 100)
    throw new Error("State tax rate must not be more than 100%.");
  if (!FILING_STATUSES.includes(options.filingStatus))
    throw new Error("Choose a valid filing status.");
  const rules = getTaxJurisdiction(options.jurisdiction);
  if (!rules?.socialSecurity || !rules.medicare)
    throw new Error("Choose a supported tax year.");

  const netProfit = Math.max(0, options.revenue - options.expenses);
  const earnings = netProfit * SE_EARNINGS_FACTOR;
  const seEarnings = earnings >= SE_MINIMUM_EARNINGS ? earnings : 0;
  // Wages use up the Social Security wage base before self-employment income.
  const socialSecurity =
    Math.min(
      seEarnings,
      Math.max(0, rules.socialSecurity.wageBase - options.w2Wages),
    ) *
    ((rules.socialSecurity.ratePct * 2) / 100);
  const medicare = seEarnings * ((rules.medicare.ratePct * 2) / 100);
  // Employers withhold on wages, so only the self-employment share is counted.
  const threshold = rules.medicare.additionalThreshold[options.filingStatus];
  const additionalMedicare =
    Math.max(0, seEarnings - Math.max(0, threshold - options.w2Wages)) *
    (rules.medicare.additionalRatePct / 100);
  const seTax = socialSecurity + medicare + additionalMedicare;
  const halfSeDeduction = (socialSecurity + medicare) / 2;

  const deduction = Math.max(
    rules.standardDeduction[options.filingStatus],
    options.itemizedDeductions,
  );
  const brackets = rules.brackets[options.filingStatus];
  const taxableIncome = Math.max(
    0,
    options.w2Wages +
      netProfit -
      halfSeDeduction -
      options.preTaxDeductions -
      deduction,
  );
  const withBusiness = progressiveTax(taxableIncome, brackets);
  const wagesOnly = progressiveTax(
    Math.max(0, options.w2Wages - options.preTaxDeductions - deduction),
    brackets,
  );
  const businessIncomeTax = Math.max(0, withBusiness.tax - wagesOnly.tax);
  const stateTax = netProfit * (options.stateTaxRatePct / 100);
  const total = seTax + businessIncomeTax + stateTax;
  const remaining = Math.max(0, total - options.paymentsMade);
  return {
    netProfit: roundMoney(netProfit),
    selfEmploymentTax: roundMoney(seTax),
    halfSeDeduction: roundMoney(halfSeDeduction),
    taxableIncome: roundMoney(taxableIncome),
    incomeTax: roundMoney(businessIncomeTax),
    stateTax: roundMoney(stateTax),
    totalTax: roundMoney(total),
    quarterlyPayment: roundMoney(total / 4),
    remainingDue: roundMoney(remaining),
    takeHome: roundMoney(netProfit - total),
    setAsidePct: netProfit === 0 ? 0 : (total / netProfit) * 100,
    marginalRatePct: withBusiness.marginalRate,
    source: rules.source,
  };
}
