import { roundMoney } from "./money.ts";
import {
  amortization,
  earlyRepayment,
  loanAffordability,
  loanPayment,
  refinance,
  remainingBalance,
} from "./loans.ts";
import { assertBoundedYears, assertFiniteNumber, assertRate } from "./types.ts";

export function mortgagePayment(options: {
  price: number;
  downPayment: number;
  annualRatePct: number;
  years: number;
  annualPropertyTax?: number;
  annualInsurance?: number;
  monthlyHoa?: number;
  monthlyPmi?: number;
}) {
  assertFiniteNumber(options.price, "Property price");
  if (options.price <= 0)
    throw new Error("Property price must be greater than zero.");
  assertFiniteNumber(options.downPayment, "Down payment");
  if (options.downPayment < 0)
    throw new Error("Down payment must not be negative.");
  if (options.downPayment >= options.price)
    throw new Error("Down payment must be smaller than the property price.");
  const loanAmount = options.price - options.downPayment;
  const principalInterest = loanPayment(
    loanAmount,
    options.annualRatePct,
    options.years,
  );
  const tax = (options.annualPropertyTax ?? 0) / 12;
  const insurance = (options.annualInsurance ?? 0) / 12;
  const hoa = options.monthlyHoa ?? 0;
  const pmi = options.monthlyPmi ?? 0;
  for (const [label, value] of [
    ["Annual property tax", options.annualPropertyTax ?? 0],
    ["Annual insurance", options.annualInsurance ?? 0],
    ["Monthly HOA", hoa],
    ["Monthly PMI", pmi],
  ] as const) {
    assertFiniteNumber(value, label);
    if (value < 0) throw new Error(`${label} must not be negative.`);
  }
  const schedule = amortization({
    principal: loanAmount,
    annualRatePct: options.annualRatePct,
    years: options.years,
  });
  return {
    loanAmount: roundMoney(loanAmount),
    principalInterest: principalInterest,
    monthlyTax: roundMoney(tax),
    monthlyInsurance: roundMoney(insurance),
    monthlyHoa: roundMoney(hoa),
    monthlyPmi: roundMoney(pmi),
    monthlyPayment: roundMoney(principalInterest + tax + insurance + hoa + pmi),
    totalInterest: schedule.totalInterest,
    totalPaid: roundMoney(
      schedule.totalPaid + (tax + insurance + hoa + pmi) * 12 * options.years,
    ),
    ltvPct: (loanAmount / options.price) * 100,
    downPaymentPct: (options.downPayment / options.price) * 100,
    balanceSeries: schedule.balanceSeries,
    interestSeries: schedule.interestSeries,
  };
}

export function mortgageAffordability(options: {
  annualIncome: number;
  monthlyDebts: number;
  maxDtiPct: number;
  downPayment: number;
  annualRatePct: number;
  years: number;
  monthlyTaxInsuranceHoa: number;
}) {
  assertFiniteNumber(options.monthlyTaxInsuranceHoa, "Monthly ownership costs");
  if (options.monthlyTaxInsuranceHoa < 0)
    throw new Error("Monthly ownership costs must not be negative.");
  const base = loanAffordability({
    annualIncome: options.annualIncome,
    monthlyDebts: options.monthlyDebts + options.monthlyTaxInsuranceHoa,
    maxDtiPct: options.maxDtiPct,
    downPayment: options.downPayment,
    annualRatePct: options.annualRatePct,
    years: options.years,
  });
  return {
    maxMonthlyHousing: base.maxMonthlyPayment,
    maxLoan: base.maxLoan,
    maxPurchasePrice: base.maxPurchasePrice,
    maxPrincipalInterest: roundMoney(
      base.maxMonthlyPayment - options.monthlyTaxInsuranceHoa,
    ),
  };
}

export function mortgageDownPayment(options: {
  price: number;
  downPaymentPct: number;
  closingCostPct: number;
  annualRatePct: number;
  years: number;
}) {
  assertFiniteNumber(options.price, "Property price");
  if (options.price <= 0)
    throw new Error("Property price must be greater than zero.");
  assertRate(options.downPaymentPct, "Down payment");
  if (options.downPaymentPct < 0 || options.downPaymentPct >= 100)
    throw new Error("Down payment must be between 0 and 100%.");
  assertRate(options.closingCostPct, "Closing costs");
  if (options.closingCostPct < 0)
    throw new Error("Closing costs must not be negative.");
  const down = options.price * (options.downPaymentPct / 100);
  const loan = options.price - down;
  const closing = options.price * (options.closingCostPct / 100);
  const payment =
    loan > 0 ? loanPayment(loan, options.annualRatePct, options.years) : 0;
  return {
    downPayment: roundMoney(down),
    loanAmount: roundMoney(loan),
    closingCosts: roundMoney(closing),
    cashNeeded: roundMoney(down + closing),
    monthlyPrincipalInterest: payment,
    ltvPct: (loan / options.price) * 100,
  };
}

export function mortgageRefinance(options: {
  balance: number;
  currentRatePct: number;
  remainingYears: number;
  newRatePct: number;
  newYears: number;
  closingCosts: number;
}) {
  return refinance(options);
}

export function mortgageOverpayment(options: {
  principal: number;
  annualRatePct: number;
  years: number;
  extraPayment: number;
}) {
  return earlyRepayment(options);
}

export function rentVsBuy(options: {
  monthlyRent: number;
  rentGrowthPct: number;
  homePrice: number;
  downPayment: number;
  mortgageRatePct: number;
  mortgageYears: number;
  annualPropertyTax: number;
  annualInsurance: number;
  annualMaintenance: number;
  appreciationPct: number;
  horizonYears: number;
  buyingClosingCosts: number;
  sellingCostsPct: number;
}) {
  assertFiniteNumber(options.monthlyRent, "Monthly rent");
  if (options.monthlyRent <= 0)
    throw new Error("Monthly rent must be positive.");
  assertRate(options.rentGrowthPct, "Rent growth");
  assertBoundedYears(options.horizonYears, "Comparison horizon");
  if (options.horizonYears > 50)
    throw new Error("Comparison horizon is limited to 50 years.");
  assertRate(options.appreciationPct, "Home appreciation");
  assertRate(options.sellingCostsPct, "Selling costs");
  if (options.sellingCostsPct < 0)
    throw new Error("Selling costs must not be negative.");
  const loan = options.homePrice - options.downPayment;
  if (loan <= 0) throw new Error("Down payment must be below the home price.");
  const payment = loanPayment(
    loan,
    options.mortgageRatePct,
    options.mortgageYears,
  );
  const years = options.horizonYears;
  const mortgageMonths = Math.min(
    Math.round(years * 12),
    Math.round(options.mortgageYears * 12),
  );
  const balance =
    mortgageMonths >= options.mortgageYears * 12
      ? 0
      : remainingBalance(
          loan,
          options.mortgageRatePct,
          options.mortgageYears,
          mortgageMonths,
        );
  const homeValue =
    options.homePrice * Math.pow(1 + options.appreciationPct / 100, years);
  const sellingCosts = homeValue * (options.sellingCostsPct / 100);
  const ownership =
    payment * mortgageMonths +
    options.annualPropertyTax * years +
    options.annualInsurance * years +
    options.annualMaintenance * years;
  const buyCash = options.downPayment + options.buyingClosingCosts + ownership;
  const netSale = homeValue - sellingCosts - balance;
  const netBuyCost = buyCash - netSale;
  let rentCost = 0;
  let rent = options.monthlyRent;
  for (let year = 0; year < Math.ceil(years); year++) {
    const months = Math.min(12, years * 12 - year * 12);
    rentCost += rent * months;
    rent = rent * (1 + options.rentGrowthPct / 100);
  }
  return {
    monthlyMortgage: payment,
    homeValueAtHorizon: roundMoney(homeValue),
    mortgageBalance: roundMoney(balance),
    equityAtHorizon: roundMoney(homeValue - sellingCosts - balance),
    totalBuyCost: roundMoney(netBuyCost),
    totalRentCost: roundMoney(rentCost),
    buyingAdvantage: roundMoney(rentCost - netBuyCost),
    lowerNetCost: netBuyCost < rentCost ? "buying" : "renting",
  };
}

export function rentalYield(options: {
  purchasePrice: number;
  monthlyRent: number;
  annualExpenses: number;
  vacancyPct: number;
}) {
  assertFiniteNumber(options.purchasePrice, "Purchase price");
  if (options.purchasePrice <= 0)
    throw new Error("Purchase price must be greater than zero.");
  assertFiniteNumber(options.monthlyRent, "Monthly rent");
  if (options.monthlyRent < 0)
    throw new Error("Monthly rent must not be negative.");
  assertFiniteNumber(options.annualExpenses, "Annual expenses");
  if (options.annualExpenses < 0)
    throw new Error("Annual expenses must not be negative.");
  assertRate(options.vacancyPct, "Vacancy rate");
  if (options.vacancyPct < 0 || options.vacancyPct > 100)
    throw new Error("Vacancy rate must be between 0 and 100%.");
  const grossAnnualRent = options.monthlyRent * 12;
  const effectiveIncome = grossAnnualRent * (1 - options.vacancyPct / 100);
  const noi = effectiveIncome - options.annualExpenses;
  return {
    grossAnnualRent: roundMoney(grossAnnualRent),
    effectiveIncome: roundMoney(effectiveIncome),
    netOperatingIncome: roundMoney(noi),
    grossYieldPct: (grossAnnualRent / options.purchasePrice) * 100,
    netYieldPct: (noi / options.purchasePrice) * 100,
  };
}

export function rentalCashFlow(options: {
  monthlyRent: number;
  vacancyPct: number;
  mortgagePayment: number;
  monthlyTaxes: number;
  monthlyInsurance: number;
  monthlyMaintenance: number;
  managementPct: number;
  otherMonthly: number;
}) {
  for (const [label, value] of [
    ["Monthly rent", options.monthlyRent],
    ["Mortgage payment", options.mortgagePayment],
    ["Monthly taxes", options.monthlyTaxes],
    ["Monthly insurance", options.monthlyInsurance],
    ["Monthly maintenance", options.monthlyMaintenance],
    ["Management percentage", options.managementPct],
    ["Other monthly costs", options.otherMonthly],
  ] as const)
    assertFiniteNumber(value, label);
  if (options.monthlyRent <= 0)
    throw new Error("Monthly rent must be positive.");
  if (options.vacancyPct < 0 || options.vacancyPct > 100)
    throw new Error("Vacancy rate must be between 0 and 100%.");
  if (options.managementPct < 0 || options.managementPct > 100)
    throw new Error("Management rate must be between 0 and 100%.");
  for (const label of [
    "Mortgage payment",
    "Monthly taxes",
    "Monthly insurance",
    "Monthly maintenance",
    "Other monthly costs",
  ] as const) {
    const value =
      label === "Mortgage payment"
        ? options.mortgagePayment
        : label === "Monthly taxes"
          ? options.monthlyTaxes
          : label === "Monthly insurance"
            ? options.monthlyInsurance
            : label === "Monthly maintenance"
              ? options.monthlyMaintenance
              : options.otherMonthly;
    if (value < 0) throw new Error(`${label} must not be negative.`);
  }
  const effectiveRent = options.monthlyRent * (1 - options.vacancyPct / 100);
  const management = effectiveRent * (options.managementPct / 100);
  const expenses =
    options.mortgagePayment +
    options.monthlyTaxes +
    options.monthlyInsurance +
    options.monthlyMaintenance +
    management +
    options.otherMonthly;
  const cashFlow = effectiveRent - expenses;
  return {
    effectiveRent: roundMoney(effectiveRent),
    totalExpenses: roundMoney(expenses),
    monthlyCashFlow: roundMoney(cashFlow),
    annualCashFlow: roundMoney(cashFlow * 12),
    cashFlowMarginPct:
      effectiveRent === 0 ? 0 : (cashFlow / effectiveRent) * 100,
  };
}

export function realEstateRoi(options: {
  initialCash: number;
  annualCashFlow: number;
  propertyAppreciation: number;
  years: number;
  saleCosts: number;
}) {
  assertFiniteNumber(options.initialCash, "Initial cash");
  if (options.initialCash <= 0)
    throw new Error("Initial cash must be greater than zero.");
  assertFiniteNumber(options.annualCashFlow, "Annual cash flow");
  assertFiniteNumber(options.propertyAppreciation, "Appreciation");
  assertBoundedYears(options.years);
  assertFiniteNumber(options.saleCosts, "Sale costs");
  if (options.saleCosts < 0)
    throw new Error("Sale costs must not be negative.");
  const cashFlow = options.annualCashFlow * options.years;
  const totalProfit =
    cashFlow + options.propertyAppreciation - options.saleCosts;
  const multiple = Math.max(0, 1 + totalProfit / options.initialCash);
  return {
    totalCashFlow: roundMoney(cashFlow),
    totalProfit: roundMoney(totalProfit),
    roiPct: (totalProfit / options.initialCash) * 100,
    annualizedRoiPct: (Math.pow(multiple, 1 / options.years) - 1) * 100,
  };
}

export function capRate(noi: number, propertyValue: number) {
  assertFiniteNumber(noi, "Net operating income");
  assertFiniteNumber(propertyValue, "Property value");
  if (propertyValue <= 0)
    throw new Error("Property value must be greater than zero.");
  return {
    capRatePct: (noi / propertyValue) * 100,
    noiPer100k: (noi / propertyValue) * 100_000,
  };
}

export function cashOnCash(annualCashFlow: number, cashInvested: number) {
  assertFiniteNumber(annualCashFlow, "Annual cash flow");
  assertFiniteNumber(cashInvested, "Cash invested");
  if (cashInvested <= 0)
    throw new Error("Cash invested must be greater than zero.");
  return {
    ratioPct: (annualCashFlow / cashInvested) * 100,
    paybackYears: annualCashFlow > 0 ? cashInvested / annualCashFlow : 0,
  };
}

export function propertyAppreciation(
  value: number,
  appreciationPct: number,
  years: number,
) {
  assertFiniteNumber(value, "Property value");
  if (value <= 0) throw new Error("Property value must be greater than zero.");
  assertRate(appreciationPct, "Appreciation");
  assertBoundedYears(years);
  const future = value * Math.pow(1 + appreciationPct / 100, years);
  return {
    futureValue: roundMoney(future),
    gain: roundMoney(future - value),
    totalGrowthPct: (future / value - 1) * 100,
  };
}

export function flipProfit(options: {
  purchasePrice: number;
  rehabCost: number;
  holdingCosts: number;
  purchaseClosingCosts: number;
  salePrice: number;
  sellingCostPct: number;
  holdingMonths: number;
}) {
  for (const [label, value] of [
    ["Purchase price", options.purchasePrice],
    ["Rehab cost", options.rehabCost],
    ["Holding costs", options.holdingCosts],
    ["Purchase closing costs", options.purchaseClosingCosts],
    ["Sale price", options.salePrice],
    ["Selling cost percentage", options.sellingCostPct],
    ["Holding months", options.holdingMonths],
  ] as const)
    assertFiniteNumber(value, label);
  if (options.purchasePrice <= 0)
    throw new Error("Purchase price must be greater than zero.");
  if (options.salePrice <= 0)
    throw new Error("Sale price must be greater than zero.");
  if (options.sellingCostPct < 0)
    throw new Error("Selling cost percentage must not be negative.");
  if (options.holdingMonths <= 0)
    throw new Error("Holding months must be greater than zero.");
  const totalInvested =
    options.purchasePrice +
    options.rehabCost +
    options.holdingCosts +
    options.purchaseClosingCosts;
  const sellingCosts = options.salePrice * (options.sellingCostPct / 100);
  const profit = options.salePrice - sellingCosts - totalInvested;
  const roi = (profit / totalInvested) * 100;
  const annualized =
    (Math.pow(1 + roi / 100, 12 / options.holdingMonths) - 1) * 100;
  return {
    totalInvested: roundMoney(totalInvested),
    sellingCosts: roundMoney(sellingCosts),
    profit: roundMoney(profit),
    roiPct: roi,
    annualizedRoiPct: annualized,
  };
}

export function loanToValue(loanAmount: number, propertyValue: number) {
  assertFiniteNumber(loanAmount, "Loan amount");
  assertFiniteNumber(propertyValue, "Property value");
  if (propertyValue <= 0)
    throw new Error("Property value must be greater than zero.");
  if (loanAmount < 0) throw new Error("Loan amount must not be negative.");
  const ltv = (loanAmount / propertyValue) * 100;
  return {
    ltvPct: ltv,
    equity: roundMoney(propertyValue - loanAmount),
    equityPct: 100 - ltv,
    pmiLikely: ltv > 80,
  };
}

export function propertyBreakEven(options: {
  monthlyRent: number;
  mortgagePayment: number;
  monthlyTaxes: number;
  monthlyInsurance: number;
  monthlyMaintenance: number;
  vacancyPct: number;
  initialCash: number;
}) {
  if (options.monthlyRent <= 0)
    throw new Error("Monthly rent must be positive.");
  if (options.vacancyPct < 0 || options.vacancyPct > 100)
    throw new Error("Vacancy rate must be between 0 and 100%.");
  const gross = options.monthlyRent;
  const effective = gross * (1 - options.vacancyPct / 100);
  const fixed =
    options.mortgagePayment +
    options.monthlyTaxes +
    options.monthlyInsurance +
    options.monthlyMaintenance;
  const cashFlow = effective - fixed;
  return {
    monthlyFixedCosts: roundMoney(fixed),
    monthlyCashFlow: roundMoney(cashFlow),
    breakEvenOccupancyPct:
      gross > 0 ? Math.min(100, (fixed / gross) * 100) : 100,
    breakEvenYears:
      cashFlow > 0 && options.initialCash > 0
        ? options.initialCash / (cashFlow * 12)
        : 0,
  };
}
