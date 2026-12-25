import { roundMoney, sumMoney } from "./money.ts";
import { inflationAdjustment } from "./tvm.ts";
import { assertFiniteNumber, assertRate } from "./types.ts";

export function monthlyBudget(options: {
  monthlyIncome: number;
  housing: number;
  food: number;
  transport: number;
  utilities: number;
  insurance: number;
  debtPayments: number;
  otherExpenses: number;
  savings: number;
}) {
  for (const [label, value] of Object.entries(options))
    assertFiniteNumber(value, label);
  if (options.monthlyIncome <= 0)
    throw new Error("Monthly income must be greater than zero.");
  for (const key of [
    "housing",
    "food",
    "transport",
    "utilities",
    "insurance",
    "debtPayments",
    "otherExpenses",
    "savings",
  ] as const) {
    if (options[key] < 0) throw new Error(`${key} must not be negative.`);
  }
  const spending =
    options.housing +
    options.food +
    options.transport +
    options.utilities +
    options.insurance +
    options.debtPayments +
    options.otherExpenses;
  const totalOutflow = spending + options.savings;
  const surplus = options.monthlyIncome - totalOutflow;
  const labels = [
    "Housing",
    "Food",
    "Transport",
    "Utilities",
    "Insurance",
    "Debt",
    "Other",
    "Savings",
  ];
  const values = [
    options.housing,
    options.food,
    options.transport,
    options.utilities,
    options.insurance,
    options.debtPayments,
    options.otherExpenses,
    options.savings,
  ];
  return {
    totalExpenses: roundMoney(spending),
    totalOutflow: roundMoney(totalOutflow),
    surplus: roundMoney(surplus),
    savingsRatePct: (options.savings / options.monthlyIncome) * 100,
    surplusRatePct: (surplus / options.monthlyIncome) * 100,
    expenseLabels: labels,
    expenseValues: values.map((value) => roundMoney(value)),
  };
}

export function expenseAllocation(options: {
  monthlyIncome: number;
  needsPct: number;
  wantsPct: number;
  savingsPct: number;
}) {
  assertFiniteNumber(options.monthlyIncome, "Monthly income");
  if (options.monthlyIncome <= 0)
    throw new Error("Monthly income must be greater than zero.");
  const total = options.needsPct + options.wantsPct + options.savingsPct;
  if (Math.abs(total - 100) > 0.01)
    throw new Error("Allocation percentages must add up to 100%.");
  for (const [label, value] of [
    ["Needs", options.needsPct],
    ["Wants", options.wantsPct],
    ["Savings", options.savingsPct],
  ] as const) {
    if (value < 0 || value > 100)
      throw new Error(`${label} allocation must be between 0 and 100%.`);
  }
  return {
    needs: roundMoney(options.monthlyIncome * (options.needsPct / 100)),
    wants: roundMoney(options.monthlyIncome * (options.wantsPct / 100)),
    savings: roundMoney(options.monthlyIncome * (options.savingsPct / 100)),
    allocationLabels: ["Needs", "Wants", "Savings"],
    allocationValues: [
      roundMoney(options.monthlyIncome * (options.needsPct / 100)),
      roundMoney(options.monthlyIncome * (options.wantsPct / 100)),
      roundMoney(options.monthlyIncome * (options.savingsPct / 100)),
    ],
  };
}

export function discountCalculator(options: {
  originalPrice: number;
  discountPct: number;
  additionalDiscountPct: number;
  taxPct: number;
}) {
  assertFiniteNumber(options.originalPrice, "Original price");
  if (options.originalPrice < 0)
    throw new Error("Original price must not be negative.");
  for (const [label, value] of [
    ["Discount", options.discountPct],
    ["Additional discount", options.additionalDiscountPct],
    ["Tax", options.taxPct],
  ] as const) {
    assertRate(value, label);
    if (value < 0 || value > 100)
      throw new Error(`${label} must be between 0 and 100%.`);
  }
  const firstDiscount = options.originalPrice * (options.discountPct / 100);
  const afterFirst = options.originalPrice - firstDiscount;
  const secondDiscount = afterFirst * (options.additionalDiscountPct / 100);
  const subtotal = afterFirst - secondDiscount;
  const tax = subtotal * (options.taxPct / 100);
  return {
    firstDiscount: roundMoney(firstDiscount),
    secondDiscount: roundMoney(secondDiscount),
    subtotal: roundMoney(subtotal),
    tax: roundMoney(tax),
    finalPrice: roundMoney(subtotal + tax),
    totalSavings: roundMoney(firstDiscount + secondDiscount),
    effectiveDiscountPct:
      options.originalPrice === 0
        ? 0
        : ((firstDiscount + secondDiscount) / options.originalPrice) * 100,
  };
}

export function tipCalculator(options: {
  bill: number;
  tipPct: number;
  taxPct: number;
  people: number;
}) {
  assertFiniteNumber(options.bill, "Bill");
  assertFiniteNumber(options.people, "People");
  assertRate(options.tipPct, "Tip");
  assertRate(options.taxPct, "Tax");
  if (options.bill < 0) throw new Error("Bill must not be negative.");
  if (options.people < 1 || !Number.isInteger(options.people))
    throw new Error("People must be a positive whole number.");
  if (options.tipPct < 0) throw new Error("Tip must not be negative.");
  if (options.taxPct < 0) throw new Error("Tax must not be negative.");
  const tax = options.bill * (options.taxPct / 100);
  const tip = options.bill * (options.tipPct / 100);
  const total = options.bill + tax + tip;
  return {
    tax: roundMoney(tax),
    tip: roundMoney(tip),
    total: roundMoney(total),
    perPerson: roundMoney(total / options.people),
    tipPerPerson: roundMoney(tip / options.people),
  };
}

export function billSplit(options: {
  bill: number;
  taxPct: number;
  tipPct: number;
  people: number;
  extraCharges: number;
}) {
  assertFiniteNumber(options.bill, "Bill");
  assertFiniteNumber(options.people, "People");
  assertFiniteNumber(options.extraCharges, "Extra charges");
  assertRate(options.taxPct, "Tax");
  assertRate(options.tipPct, "Tip");
  if (options.bill < 0) throw new Error("Bill must not be negative.");
  if (options.extraCharges < 0)
    throw new Error("Extra charges must not be negative.");
  if (options.people < 1 || !Number.isInteger(options.people))
    throw new Error("People must be a positive whole number.");
  if (options.taxPct < 0 || options.tipPct < 0)
    throw new Error("Tax and tip must not be negative.");
  const tax = options.bill * (options.taxPct / 100);
  const tip = options.bill * (options.tipPct / 100);
  const total = options.bill + tax + tip + options.extraCharges;
  return {
    tax: roundMoney(tax),
    tip: roundMoney(tip),
    total: roundMoney(total),
    perPerson: roundMoney(total / options.people),
  };
}

export function inflationCalculator(options: {
  amount: number;
  inflationPct: number;
  years: number;
}) {
  const result = inflationAdjustment(
    options.amount,
    options.inflationPct,
    options.years,
  );
  return {
    futureCost: result.futureCost,
    increase: roundMoney(result.futureCost - options.amount),
    purchasingPower: result.realValue,
    cumulativeInflationPct: (result.factor - 1) * 100,
  };
}

export function purchasingPower(options: {
  amount: number;
  inflationPct: number;
  years: number;
}) {
  const result = inflationAdjustment(
    options.amount,
    options.inflationPct,
    options.years,
  );
  return {
    realValue: result.realValue,
    loss: roundMoney(options.amount - result.realValue),
    lossPct: (1 - 1 / result.factor) * 100,
  };
}

function parseNamedAmounts(raw: string, label: string) {
  const lines = raw
    .split(/\n+/)
    .map((line) => line.trim())
    .filter(Boolean);
  if (lines.length > 50) throw new Error(`${label} are limited to 50 lines.`);
  return lines.map((line, index) => {
    const parts = line.split(/[,;|]/).map((part) => part.trim());
    if (parts.length !== 2)
      throw new Error(`${label} line ${index + 1} must be: name, amount.`);
    const amount = Number(parts[1]);
    if (!parts[0]) throw new Error(`${label} line ${index + 1} needs a name.`);
    if (!Number.isFinite(amount) || amount < 0)
      throw new Error(
        `${label} line ${index + 1} amount must be zero or greater.`,
      );
    return { name: parts[0], amount };
  });
}

export function netWorth(options: { assets: string; liabilities: string }) {
  const assets = parseNamedAmounts(options.assets, "Assets");
  const liabilities = parseNamedAmounts(options.liabilities, "Liabilities");
  const totalAssets = sumMoney(assets.map((item) => item.amount));
  const totalLiabilities = sumMoney(liabilities.map((item) => item.amount));
  return {
    totalAssets: roundMoney(totalAssets),
    totalLiabilities: roundMoney(totalLiabilities),
    netWorth: roundMoney(totalAssets - totalLiabilities),
    assetLabels: assets.map((item) => item.name),
    assetValues: assets.map((item) => roundMoney(item.amount)),
    liabilityLabels: liabilities.map((item) => item.name),
    liabilityValues: liabilities.map((item) => roundMoney(item.amount)),
    debtToAssetPct:
      totalAssets === 0 ? 0 : (totalLiabilities / totalAssets) * 100,
  };
}

export function debtToIncome(monthlyDebt: number, monthlyIncome: number) {
  assertFiniteNumber(monthlyDebt, "Monthly debt");
  assertFiniteNumber(monthlyIncome, "Monthly income");
  if (monthlyDebt < 0) throw new Error("Monthly debt must not be negative.");
  if (monthlyIncome <= 0)
    throw new Error("Monthly income must be greater than zero.");
  const ratio = (monthlyDebt / monthlyIncome) * 100;
  return {
    dtiPct: ratio,
    band:
      ratio <= 36
        ? "at or below 36%"
        : ratio <= 43
          ? "between 36% and 43%"
          : ratio <= 50
            ? "between 43% and 50%"
            : "above 50%",
    remainingIncome: roundMoney(monthlyIncome - monthlyDebt),
  };
}

export function costOfLivingComparison(options: {
  currentSalary: number;
  currentIndex: number;
  newIndex: number;
}) {
  assertFiniteNumber(options.currentSalary, "Current salary");
  assertFiniteNumber(options.currentIndex, "Current index");
  assertFiniteNumber(options.newIndex, "New index");
  if (options.currentSalary < 0)
    throw new Error("Current salary must not be negative.");
  if (options.currentIndex <= 0 || options.newIndex <= 0)
    throw new Error("Cost-of-living indices must be greater than zero.");
  const equivalent =
    options.currentSalary * (options.newIndex / options.currentIndex);
  return {
    equivalentSalary: roundMoney(equivalent),
    difference: roundMoney(equivalent - options.currentSalary),
    differencePct:
      ((options.newIndex - options.currentIndex) / options.currentIndex) * 100,
    indexRatio: options.newIndex / options.currentIndex,
  };
}
