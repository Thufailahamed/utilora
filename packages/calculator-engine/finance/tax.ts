import { roundMoney } from "./money.ts";
import { assertFiniteNumber, assertRate } from "./types.ts";

export const FILING_STATUSES = [
  "single",
  "married_jointly",
  "married_separately",
  "head_of_household",
] as const;
export type FilingStatus = (typeof FILING_STATUSES)[number];

export type TaxBracket = { upTo: number | null; ratePct: number };

export type TaxJurisdiction = {
  id: string;
  name: string;
  country: string;
  taxYear: number;
  effectiveDate: string;
  verifiedAt: string;
  source: string;
  supportedDeductions: string[];
  assumptions: string[];
  standardDeduction: Record<FilingStatus, number>;
  brackets: Record<FilingStatus, TaxBracket[]>;
  socialSecurity?: {
    ratePct: number;
    wageBase: number;
  };
  medicare?: {
    ratePct: number;
    additionalRatePct: number;
    additionalThreshold: Record<FilingStatus, number>;
  };
};

/**
 * Versioned jurisdiction registry.
 *
 * Only rules with an official source are listed here. The custom entry is not
 * a country: it asks the user for their own brackets and rates.
 */
export const TAX_JURISDICTIONS: TaxJurisdiction[] = [
  {
    id: "us-federal-2025",
    name: "United States federal, tax year 2025",
    country: "United States",
    taxYear: 2025,
    effectiveDate: "2025-01-01",
    verifiedAt: "2026-12-22",
    source:
      "IRS Revenue Procedure 2024-40 (brackets); IRS Publication 17 (2025) and Internal Revenue Bulletin 2025-45 (standard deduction after OBBBA); SSA 2025 COLA fact sheet (FICA wage base).",
    supportedDeductions: [
      "Pre-tax deductions (for example traditional retirement contributions)",
      "Standard deduction or user-entered itemized deductions",
    ],
    assumptions: [
      "Federal income tax and employee FICA only: no state or local tax, credits, dependents, self-employment tax, or alternative minimum tax.",
      "Pre-tax deductions reduce income tax but not Social Security or Medicare wages.",
      "The additional 0.9% Medicare tax threshold is based on filing status.",
    ],
    standardDeduction: {
      single: 15_750,
      married_jointly: 31_500,
      married_separately: 15_750,
      head_of_household: 23_625,
    },
    brackets: {
      single: [
        { upTo: 11_925, ratePct: 10 },
        { upTo: 48_475, ratePct: 12 },
        { upTo: 103_350, ratePct: 22 },
        { upTo: 197_300, ratePct: 24 },
        { upTo: 250_525, ratePct: 32 },
        { upTo: 626_350, ratePct: 35 },
        { upTo: null, ratePct: 37 },
      ],
      married_jointly: [
        { upTo: 23_850, ratePct: 10 },
        { upTo: 96_950, ratePct: 12 },
        { upTo: 206_700, ratePct: 22 },
        { upTo: 394_600, ratePct: 24 },
        { upTo: 501_050, ratePct: 32 },
        { upTo: 751_600, ratePct: 35 },
        { upTo: null, ratePct: 37 },
      ],
      married_separately: [
        { upTo: 11_925, ratePct: 10 },
        { upTo: 48_475, ratePct: 12 },
        { upTo: 103_350, ratePct: 22 },
        { upTo: 197_300, ratePct: 24 },
        { upTo: 250_525, ratePct: 32 },
        { upTo: 375_800, ratePct: 35 },
        { upTo: null, ratePct: 37 },
      ],
      head_of_household: [
        { upTo: 17_000, ratePct: 10 },
        { upTo: 64_850, ratePct: 12 },
        { upTo: 103_350, ratePct: 22 },
        { upTo: 197_300, ratePct: 24 },
        { upTo: 250_500, ratePct: 32 },
        { upTo: 626_350, ratePct: 35 },
        { upTo: null, ratePct: 37 },
      ],
    },
    socialSecurity: { ratePct: 6.2, wageBase: 176_100 },
    medicare: {
      ratePct: 1.45,
      additionalRatePct: 0.9,
      additionalThreshold: {
        single: 200_000,
        married_jointly: 250_000,
        married_separately: 125_000,
        head_of_household: 200_000,
      },
    },
  },
  {
    id: "us-federal-2026",
    name: "United States federal, tax year 2026",
    country: "United States",
    taxYear: 2026,
    effectiveDate: "2026-01-01",
    verifiedAt: "2026-12-25",
    source:
      "IRS Revenue Procedure 2025-32 (brackets and standard deduction); IRS self-employment tax guidance (2026 Social Security wage base and Medicare thresholds).",
    supportedDeductions: [
      "Pre-tax deductions (for example traditional retirement contributions)",
      "Standard deduction or user-entered itemized deductions",
    ],
    assumptions: [
      "Federal income tax and employee FICA only: no state or local tax, credits, dependents or alternative minimum tax.",
      "Pre-tax deductions reduce income tax but not Social Security or Medicare wages.",
      "The additional 0.9% Medicare tax threshold is based on filing status.",
    ],
    standardDeduction: {
      single: 16_100,
      married_jointly: 32_200,
      married_separately: 16_100,
      head_of_household: 24_150,
    },
    brackets: {
      single: [
        { upTo: 12_400, ratePct: 10 },
        { upTo: 50_400, ratePct: 12 },
        { upTo: 105_700, ratePct: 22 },
        { upTo: 201_775, ratePct: 24 },
        { upTo: 256_225, ratePct: 32 },
        { upTo: 640_600, ratePct: 35 },
        { upTo: null, ratePct: 37 },
      ],
      married_jointly: [
        { upTo: 24_800, ratePct: 10 },
        { upTo: 100_800, ratePct: 12 },
        { upTo: 211_400, ratePct: 22 },
        { upTo: 403_550, ratePct: 24 },
        { upTo: 512_450, ratePct: 32 },
        { upTo: 768_700, ratePct: 35 },
        { upTo: null, ratePct: 37 },
      ],
      married_separately: [
        { upTo: 12_400, ratePct: 10 },
        { upTo: 50_400, ratePct: 12 },
        { upTo: 105_700, ratePct: 22 },
        { upTo: 201_775, ratePct: 24 },
        { upTo: 256_225, ratePct: 32 },
        { upTo: 384_350, ratePct: 35 },
        { upTo: null, ratePct: 37 },
      ],
      head_of_household: [
        { upTo: 17_700, ratePct: 10 },
        { upTo: 67_450, ratePct: 12 },
        { upTo: 105_700, ratePct: 22 },
        { upTo: 201_750, ratePct: 24 },
        { upTo: 256_200, ratePct: 32 },
        { upTo: 640_600, ratePct: 35 },
        { upTo: null, ratePct: 37 },
      ],
    },
    socialSecurity: { ratePct: 6.2, wageBase: 184_500 },
    medicare: {
      ratePct: 1.45,
      additionalRatePct: 0.9,
      additionalThreshold: {
        single: 200_000,
        married_jointly: 250_000,
        married_separately: 125_000,
        head_of_household: 200_000,
      },
    },
  },
];

export function getTaxJurisdiction(id: string): TaxJurisdiction | undefined {
  return TAX_JURISDICTIONS.find((item) => item.id === id);
}

export function parseCustomBrackets(raw: string): TaxBracket[] {
  const parts = raw
    .split(/[,;\n]+/)
    .map((part) => part.trim())
    .filter(Boolean);
  if (parts.length === 0) throw new Error("Enter at least one tax bracket.");
  if (parts.length > 30) throw new Error("Enter at most 30 tax brackets.");
  const brackets: TaxBracket[] = [];
  let previous = 0;
  for (const [index, part] of parts.entries()) {
    const [limitRaw, rateRaw] = part.split(":").map((item) => item.trim());
    if (!limitRaw || !rateRaw)
      throw new Error(
        `Bracket ${index + 1} must look like 50000:22 or inf:37.`,
      );
    const rate = Number(rateRaw);
    if (!Number.isFinite(rate) || rate < 0 || rate > 100)
      throw new Error(`Bracket ${index + 1} rate must be between 0 and 100.`);
    if (limitRaw.toLowerCase() === "inf" || limitRaw === "∞") {
      brackets.push({ upTo: null, ratePct: rate });
      continue;
    }
    const upTo = Number(limitRaw);
    if (!Number.isFinite(upTo) || upTo <= previous)
      throw new Error(
        `Bracket ${index + 1} upper limit must be greater than the previous one.`,
      );
    previous = upTo;
    brackets.push({ upTo, ratePct: rate });
  }
  if (brackets[brackets.length - 1]!.upTo !== null)
    throw new Error("The final bracket must be inf:rate.");
  return brackets;
}

export function progressiveTax(
  taxableIncome: number,
  brackets: readonly TaxBracket[],
) {
  assertFiniteNumber(taxableIncome, "Taxable income");
  if (taxableIncome < 0)
    throw new Error("Taxable income must not be negative.");
  if (brackets.length === 0) throw new Error("No tax brackets were provided.");
  let tax = 0;
  let lower = 0;
  let marginalRate = brackets[0]!.ratePct;
  const rows: string[] = [];
  for (const bracket of brackets) {
    const upper = bracket.upTo ?? Infinity;
    if (taxableIncome <= lower) break;
    const slice = Math.min(taxableIncome, upper) - lower;
    if (slice > 0) {
      const amount = slice * (bracket.ratePct / 100);
      tax += amount;
      rows.push(
        `${bracket.ratePct}% on ${slice.toFixed(2)} = ${amount.toFixed(2)}`,
      );
    }
    marginalRate = bracket.ratePct;
    lower = upper;
    if (!Number.isFinite(upper)) break;
  }
  return { tax, marginalRate, rows };
}

export type IncomeTaxOptions = {
  jurisdiction: string;
  filingStatus: FilingStatus;
  grossIncome: number;
  preTaxDeductions: number;
  deductionMode: "standard" | "itemized";
  itemizedDeductions: number;
  customBrackets: string;
  customStandardDeduction: number;
};

export function calculateIncomeTax(options: IncomeTaxOptions) {
  assertFiniteNumber(options.grossIncome, "Gross income");
  if (options.grossIncome < 0)
    throw new Error("Gross income must not be negative.");
  assertFiniteNumber(options.preTaxDeductions, "Pre-tax deductions");
  if (options.preTaxDeductions < 0)
    throw new Error("Pre-tax deductions must not be negative.");
  assertFiniteNumber(options.itemizedDeductions, "Itemized deductions");
  if (options.itemizedDeductions < 0)
    throw new Error("Itemized deductions must not be negative.");
  if (!FILING_STATUSES.includes(options.filingStatus))
    throw new Error("Choose a valid filing status.");

  const jurisdiction = getTaxJurisdiction(options.jurisdiction);
  const custom = options.jurisdiction === "custom";
  if (!jurisdiction && !custom)
    throw new Error("Choose a supported tax jurisdiction.");

  const standardDeduction = custom
    ? options.customStandardDeduction
    : jurisdiction!.standardDeduction[options.filingStatus];
  assertFiniteNumber(standardDeduction, "Standard deduction");
  if (standardDeduction < 0)
    throw new Error("Standard deduction must not be negative.");
  const deduction =
    options.deductionMode === "itemized"
      ? Math.max(standardDeduction, options.itemizedDeductions)
      : standardDeduction;
  const taxableIncome = Math.max(
    0,
    options.grossIncome - options.preTaxDeductions - deduction,
  );
  const brackets = custom
    ? parseCustomBrackets(options.customBrackets)
    : jurisdiction!.brackets[options.filingStatus];
  const taxResult = progressiveTax(taxableIncome, brackets);

  let socialSecurity = 0;
  let medicare = 0;
  if (jurisdiction) {
    const social = jurisdiction.socialSecurity;
    if (social)
      socialSecurity =
        Math.min(options.grossIncome, social.wageBase) * (social.ratePct / 100);
    const medicareInfo = jurisdiction.medicare;
    if (medicareInfo) {
      medicare =
        options.grossIncome * (medicareInfo.ratePct / 100) +
        Math.max(
          0,
          options.grossIncome -
            medicareInfo.additionalThreshold[options.filingStatus],
        ) *
          (medicareInfo.additionalRatePct / 100);
    }
  }
  const totalTax = taxResult.tax + socialSecurity + medicare;
  const netAnnual = options.grossIncome - options.preTaxDeductions - totalTax;
  return {
    jurisdictionName: custom
      ? "Custom brackets (user supplied)"
      : jurisdiction!.name,
    taxYear: custom ? "custom" : String(jurisdiction!.taxYear),
    grossIncome: roundMoney(options.grossIncome),
    deduction: roundMoney(deduction),
    taxableIncome: roundMoney(taxableIncome),
    incomeTax: roundMoney(taxResult.tax),
    socialSecurity: roundMoney(socialSecurity),
    medicare: roundMoney(medicare),
    totalTax: roundMoney(totalTax),
    netAnnual: roundMoney(netAnnual),
    netMonthly: roundMoney(netAnnual / 12),
    netBiweekly: roundMoney(netAnnual / 26),
    marginalRatePct: taxResult.marginalRate,
    effectiveRatePct:
      options.grossIncome === 0 ? 0 : (totalTax / options.grossIncome) * 100,
    bracketBreakdown: taxResult.rows,
    source: custom
      ? "User-supplied brackets. Not an official jurisdiction."
      : jurisdiction!.source,
  };
}

export function vatCalculator(options: {
  amount: number;
  ratePct: number;
  mode: "add" | "remove";
}) {
  assertFiniteNumber(options.amount, "Amount");
  if (options.amount < 0) throw new Error("Amount must not be negative.");
  assertRate(options.ratePct, "VAT rate");
  if (options.ratePct < 0) throw new Error("VAT rate must not be negative.");
  if (options.mode !== "add" && options.mode !== "remove")
    throw new Error("Choose add VAT or remove VAT.");
  if (options.mode === "add") {
    const vat = options.amount * (options.ratePct / 100);
    return {
      net: roundMoney(options.amount),
      vat: roundMoney(vat),
      gross: roundMoney(options.amount + vat),
    };
  }
  const net = options.amount / (1 + options.ratePct / 100);
  return {
    net: roundMoney(net),
    vat: roundMoney(options.amount - net),
    gross: roundMoney(options.amount),
  };
}

export function salesTax(options: {
  price: number;
  quantity: number;
  ratePct: number;
}) {
  assertFiniteNumber(options.price, "Price");
  assertFiniteNumber(options.quantity, "Quantity");
  assertRate(options.ratePct, "Sales tax rate");
  if (options.price < 0) throw new Error("Price must not be negative.");
  if (options.quantity <= 0) throw new Error("Quantity must be positive.");
  if (options.ratePct < 0)
    throw new Error("Sales tax rate must not be negative.");
  const subtotal = options.price * options.quantity;
  const tax = subtotal * (options.ratePct / 100);
  return {
    subtotal: roundMoney(subtotal),
    tax: roundMoney(tax),
    total: roundMoney(subtotal + tax),
  };
}

export function salaryBreakdown(options: {
  annualSalary: number;
  hoursPerWeek: number;
  weeksPerYear: number;
}) {
  assertFiniteNumber(options.annualSalary, "Annual salary");
  assertFiniteNumber(options.hoursPerWeek, "Hours per week");
  assertFiniteNumber(options.weeksPerYear, "Weeks per year");
  if (options.annualSalary < 0)
    throw new Error("Annual salary must not be negative.");
  if (options.hoursPerWeek <= 0 || options.hoursPerWeek > 168)
    throw new Error("Hours per week must be between 0 and 168.");
  if (options.weeksPerYear <= 0 || options.weeksPerYear > 52.5)
    throw new Error("Weeks per year must be between 0 and 52.5.");
  const annualHours = options.hoursPerWeek * options.weeksPerYear;
  return {
    hourly: options.annualSalary / annualHours,
    monthly: options.annualSalary / 12,
    biweekly: options.annualSalary / 26,
    weekly: options.annualSalary / options.weeksPerYear,
    daily: options.annualSalary / (options.weeksPerYear * 5),
    annualHours,
  };
}

export function hourlyToAnnual(options: {
  hourlyRate: number;
  hoursPerWeek: number;
  weeksPerYear: number;
  overtimeHoursPerWeek: number;
  overtimeMultiplier: number;
}) {
  assertFiniteNumber(options.hourlyRate, "Hourly rate");
  if (options.hourlyRate < 0)
    throw new Error("Hourly rate must not be negative.");
  const regular = options.hoursPerWeek * options.weeksPerYear;
  if (regular < 0) throw new Error("Hours must not be negative.");
  if (options.overtimeHoursPerWeek < 0)
    throw new Error("Overtime hours must not be negative.");
  if (options.overtimeMultiplier < 1)
    throw new Error("Overtime multiplier must be at least 1.");
  const overtime =
    options.overtimeHoursPerWeek *
    options.weeksPerYear *
    options.hourlyRate *
    options.overtimeMultiplier;
  const base = regular * options.hourlyRate;
  return {
    basePay: roundMoney(base),
    overtimePay: roundMoney(overtime),
    annual: roundMoney(base + overtime),
    monthly: roundMoney((base + overtime) / 12),
  };
}

export function annualToHourly(options: {
  annualSalary: number;
  hoursPerWeek: number;
  weeksPerYear: number;
}) {
  const result = salaryBreakdown(options);
  return {
    hourly: result.hourly,
    daily: result.daily,
    weekly: result.weekly,
    monthly: result.monthly,
  };
}

export function overtimePay(options: {
  hourlyRate: number;
  regularHours: number;
  overtimeHours: number;
  overtimeMultiplier: number;
}) {
  assertFiniteNumber(options.hourlyRate, "Hourly rate");
  if (options.hourlyRate < 0)
    throw new Error("Hourly rate must not be negative.");
  if (options.regularHours < 0 || options.overtimeHours < 0)
    throw new Error("Hours must not be negative.");
  if (options.overtimeMultiplier < 1)
    throw new Error("Overtime multiplier must be at least 1.");
  const regular = options.hourlyRate * options.regularHours;
  const overtime =
    options.hourlyRate * options.overtimeMultiplier * options.overtimeHours;
  return {
    regularPay: roundMoney(regular),
    overtimePay: roundMoney(overtime),
    totalPay: roundMoney(regular + overtime),
    overtimeRate: options.hourlyRate * options.overtimeMultiplier,
  };
}

export function salaryIncrease(options: {
  currentSalary: number;
  increaseMode: "percent" | "amount";
  increaseValue: number;
}) {
  assertFiniteNumber(options.currentSalary, "Current salary");
  assertFiniteNumber(options.increaseValue, "Increase");
  if (options.currentSalary <= 0)
    throw new Error("Current salary must be greater than zero.");
  if (options.increaseValue < 0)
    throw new Error("Increase must not be negative.");
  const amount =
    options.increaseMode === "percent"
      ? options.currentSalary * (options.increaseValue / 100)
      : options.increaseValue;
  return {
    increaseAmount: roundMoney(amount),
    newSalary: roundMoney(options.currentSalary + amount),
    increasePct: (amount / options.currentSalary) * 100,
    monthlyIncrease: roundMoney(amount / 12),
  };
}

export function bonusCalculator(options: {
  annualSalary: number;
  bonusPct: number;
  supplementalWithholdingPct: number;
}) {
  assertFiniteNumber(options.annualSalary, "Annual salary");
  assertRate(options.bonusPct, "Bonus");
  assertRate(options.supplementalWithholdingPct, "Supplemental withholding");
  if (options.annualSalary < 0)
    throw new Error("Annual salary must not be negative.");
  if (options.bonusPct < 0) throw new Error("Bonus must not be negative.");
  if (
    options.supplementalWithholdingPct < 0 ||
    options.supplementalWithholdingPct > 100
  )
    throw new Error("Supplemental withholding must be between 0 and 100%.");
  const bonus = options.annualSalary * (options.bonusPct / 100);
  const withheld = bonus * (options.supplementalWithholdingPct / 100);
  return {
    bonus: roundMoney(bonus),
    estimatedWithholding: roundMoney(withheld),
    estimatedNetBonus: roundMoney(bonus - withheld),
    totalCompensation: roundMoney(options.annualSalary + bonus),
  };
}
