import { roundMoney } from "./money.ts";
import {
  assertBoundedYears,
  assertFiniteNumber,
  assertRate,
  sampleSeries,
  type AmortizationResult,
  type AmortizationRow,
  type DebtEntry,
} from "./types.ts";

const MAX_PERIODS = 1_200;

function loanPeriods(years: number, paymentsPerYear: number): number {
  assertBoundedYears(years);
  if (!Number.isInteger(paymentsPerYear) || paymentsPerYear < 1)
    throw new Error("Payments per year must be a positive whole number.");
  const periods = Math.round(years * paymentsPerYear);
  if (periods < 1) throw new Error("The loan term is too short.");
  if (periods > MAX_PERIODS)
    throw new Error(`The loan term is limited to ${MAX_PERIODS} payments.`);
  return periods;
}

/** Fixed-rate payment using the nominal APR per payment period. */
export function loanPayment(
  principal: number,
  annualRatePct: number,
  years: number,
  paymentsPerYear = 12,
): number {
  assertFiniteNumber(principal, "Loan amount");
  if (principal <= 0) throw new Error("Loan amount must be greater than zero.");
  assertRate(annualRatePct, "Annual interest rate");
  const periods = loanPeriods(years, paymentsPerYear);
  const rate = annualRatePct / 100 / paymentsPerYear;
  if (rate === 0) return roundMoney(principal / periods);
  return roundMoney((principal * rate) / (1 - Math.pow(1 + rate, -periods)));
}

export function effectiveLoanRate(
  annualRatePct: number,
  paymentsPerYear = 12,
): number {
  assertRate(annualRatePct, "Annual interest rate");
  return (
    (Math.pow(1 + annualRatePct / 100 / paymentsPerYear, paymentsPerYear) - 1) *
    100
  );
}

/** Balance of a loan after a number of payments. */
export function remainingBalance(
  principal: number,
  annualRatePct: number,
  years: number,
  paidPeriods: number,
  paymentsPerYear = 12,
): number {
  const payment = loanPayment(principal, annualRatePct, years, paymentsPerYear);
  const periods = loanPeriods(years, paymentsPerYear);
  if (!Number.isInteger(paidPeriods) || paidPeriods < 0)
    throw new Error("Paid periods must be a non-negative whole number.");
  const rate = annualRatePct / 100 / paymentsPerYear;
  if (rate === 0)
    return roundMoney(
      Math.max(0, principal - payment * Math.min(paidPeriods, periods)),
    );
  const balance =
    principal * Math.pow(1 + rate, paidPeriods) -
    payment * ((Math.pow(1 + rate, paidPeriods) - 1) / rate);
  return roundMoney(Math.max(0, balance));
}

export function amortization(options: {
  principal: number;
  annualRatePct: number;
  years: number;
  paymentsPerYear?: number;
  extraPayment?: number;
}): AmortizationResult {
  const paymentsPerYear = options.paymentsPerYear ?? 12;
  const basePayment = loanPayment(
    options.principal,
    options.annualRatePct,
    options.years,
    paymentsPerYear,
  );
  const extra = options.extraPayment ?? 0;
  assertFiniteNumber(extra, "Extra payment");
  if (extra < 0) throw new Error("Extra payment must not be negative.");
  const rate = options.annualRatePct / 100 / paymentsPerYear;
  let balance = options.principal;
  let totalInterest = 0;
  let totalPaid = 0;
  const rows: AmortizationRow[] = [];
  const balances: number[] = [balance];
  const cumulativeInterest: number[] = [0];
  const cumulativePrincipal: number[] = [0];

  for (let period = 1; period <= MAX_PERIODS && balance > 0.005; period++) {
    const interest = balance * rate;
    let payment = basePayment + extra;
    let principal = payment - interest;
    if (principal <= 0)
      throw new Error(
        "The payment does not cover the interest, so this loan never pays off.",
      );
    if (principal > balance) {
      principal = balance;
      payment = principal + interest;
    }
    balance = Math.max(0, balance - principal);
    totalInterest += interest;
    totalPaid += payment;
    rows.push({
      period,
      payment: roundMoney(payment),
      interest: roundMoney(interest),
      principal: roundMoney(principal),
      balance: roundMoney(balance),
    });
    balances.push(balance);
    cumulativeInterest.push(totalInterest);
    cumulativePrincipal.push(options.principal - balance);
  }

  if (balance > 0.005)
    throw new Error(
      "The loan did not pay off within 1,200 payments. Check the rate and payment.",
    );

  return {
    payment: basePayment,
    rows,
    totalInterest: roundMoney(totalInterest),
    totalPaid: roundMoney(totalPaid),
    periods: rows.length,
    balanceSeries: sampleSeries(balances),
    interestSeries: sampleSeries(cumulativeInterest),
    principalSeries: sampleSeries(cumulativePrincipal),
  };
}

/** Compare a baseline loan with a plan that adds extra principal payments. */
export function earlyRepayment(options: {
  principal: number;
  annualRatePct: number;
  years: number;
  extraPayment: number;
  paymentsPerYear?: number;
}) {
  const baseline = amortization({
    principal: options.principal,
    annualRatePct: options.annualRatePct,
    years: options.years,
    paymentsPerYear: options.paymentsPerYear,
  });
  const accelerated = amortization({
    principal: options.principal,
    annualRatePct: options.annualRatePct,
    years: options.years,
    paymentsPerYear: options.paymentsPerYear,
    extraPayment: options.extraPayment,
  });
  return {
    baseline,
    accelerated,
    interestSaved: roundMoney(
      baseline.totalInterest - accelerated.totalInterest,
    ),
    monthsSaved: baseline.periods - accelerated.periods,
    extraPaid: roundMoney(options.extraPayment * accelerated.periods),
  };
}

export function refinance(options: {
  balance: number;
  currentRatePct: number;
  remainingYears: number;
  newRatePct: number;
  newYears: number;
  closingCosts: number;
}) {
  assertFiniteNumber(options.balance, "Remaining balance");
  if (options.balance <= 0)
    throw new Error("Remaining balance must be greater than zero.");
  assertFiniteNumber(options.closingCosts, "Closing costs");
  if (options.closingCosts < 0)
    throw new Error("Closing costs must not be negative.");
  const current = amortization({
    principal: options.balance,
    annualRatePct: options.currentRatePct,
    years: options.remainingYears,
  });
  const next = amortization({
    principal: options.balance,
    annualRatePct: options.newRatePct,
    years: options.newYears,
  });
  const monthlySavings = roundMoney(current.payment - next.payment);
  const lifetimeSavings = roundMoney(
    current.totalInterest - next.totalInterest - options.closingCosts,
  );
  return {
    currentPayment: current.payment,
    newPayment: next.payment,
    monthlySavings,
    lifetimeSavings,
    breakEvenMonths:
      monthlySavings > 0 ? options.closingCosts / monthlySavings : 0,
    currentInterest: current.totalInterest,
    newInterest: next.totalInterest,
  };
}

export function creditCardPayoff(options: {
  balance: number;
  annualRatePct: number;
  monthlyPayment: number;
}) {
  assertFiniteNumber(options.balance, "Card balance");
  if (options.balance <= 0)
    throw new Error("Card balance must be greater than zero.");
  assertRate(options.annualRatePct, "Card APR");
  assertFiniteNumber(options.monthlyPayment, "Monthly payment");
  if (options.monthlyPayment <= 0)
    throw new Error("Monthly payment must be greater than zero.");
  const monthlyRate = options.annualRatePct / 100 / 12;
  if (
    monthlyRate > 0 &&
    options.monthlyPayment <= options.balance * monthlyRate
  )
    throw new Error(
      "That payment is too small to cover the monthly interest. Increase it.",
    );
  let balance = options.balance;
  let interest = 0;
  let paid = 0;
  let months = 0;
  while (balance > 0.005 && months < MAX_PERIODS) {
    const charge = balance * monthlyRate;
    const principal = Math.min(balance, options.monthlyPayment - charge);
    balance -= principal;
    interest += charge;
    paid += principal + charge;
    months += 1;
  }
  if (balance > 0.005)
    throw new Error("The card balance did not pay off within 1,200 months.");
  return {
    months,
    years: months / 12,
    totalInterest: roundMoney(interest),
    totalPaid: roundMoney(paid),
  };
}

/** Required payment to clear a card balance in a chosen number of months. */
export function creditCardTargetPayment(options: {
  balance: number;
  annualRatePct: number;
  months: number;
}) {
  assertFiniteNumber(options.balance, "Card balance");
  if (options.balance <= 0)
    throw new Error("Card balance must be greater than zero.");
  assertRate(options.annualRatePct, "Card APR");
  if (!Number.isInteger(options.months) || options.months < 1)
    throw new Error("Months must be a positive whole number.");
  const rate = options.annualRatePct / 100 / 12;
  if (rate === 0) return roundMoney(options.balance / options.months);
  return roundMoney(
    (options.balance * rate) / (1 - Math.pow(1 + rate, -options.months)),
  );
}

export function parseDebtLines(raw: string): DebtEntry[] {
  const lines = raw
    .split(/\n+/)
    .map((line) => line.trim())
    .filter(Boolean);
  if (lines.length === 0) throw new Error("Enter at least one debt.");
  if (lines.length > 20) throw new Error("Enter at most 20 debts.");
  return lines.map((line, index) => {
    const parts = line.split(/[,;|]/).map((part) => part.trim());
    if (parts.length !== 4)
      throw new Error(
        `Debt ${index + 1} must be: name, balance, APR, minimum payment.`,
      );
    const [name, balanceRaw, rateRaw, minimumRaw] = parts;
    const balance = Number(balanceRaw);
    const rate = Number(rateRaw);
    const minimum = Number(minimumRaw);
    if (!name) throw new Error(`Debt ${index + 1} needs a name.`);
    if (!Number.isFinite(balance) || balance <= 0)
      throw new Error(`Debt ${index + 1} balance must be greater than zero.`);
    if (!Number.isFinite(rate) || rate < 0 || rate > 100)
      throw new Error(`Debt ${index + 1} APR must be between 0 and 100.`);
    if (!Number.isFinite(minimum) || minimum <= 0)
      throw new Error(
        `Debt ${index + 1} minimum payment must be greater than zero.`,
      );
    return { name, balance, rate, minimum };
  });
}

export function debtStrategy(options: {
  debts: readonly DebtEntry[];
  extraBudget: number;
  mode: "snowball" | "avalanche";
}) {
  if (options.debts.length === 0) throw new Error("Enter at least one debt.");
  if (options.debts.length > 20) throw new Error("Enter at most 20 debts.");
  assertFiniteNumber(options.extraBudget, "Extra budget");
  if (options.extraBudget < 0)
    throw new Error("Extra budget must not be negative.");
  if (options.mode !== "snowball" && options.mode !== "avalanche")
    throw new Error("Choose snowball or avalanche.");
  const debts = options.debts.map((debt) => ({ ...debt }));
  const startingMinimum = debts.reduce((sum, debt) => sum + debt.minimum, 0);
  let budget = startingMinimum + options.extraBudget;
  let totalInterest = 0;
  let totalPaid = 0;
  let months = 0;
  const payoffOrder: string[] = [];

  while (debts.some((debt) => debt.balance > 0.005) && months < MAX_PERIODS) {
    months += 1;
    for (const debt of debts) {
      if (debt.balance <= 0.005) continue;
      const interest = debt.balance * (debt.rate / 100 / 12);
      debt.balance += interest;
      totalInterest += interest;
    }
    let available = budget;
    for (const debt of debts) {
      if (debt.balance <= 0.005) continue;
      const pay = Math.min(debt.balance, debt.minimum, available);
      debt.balance -= pay;
      available -= pay;
      totalPaid += pay;
    }
    const order = [...debts].sort((a, b) =>
      options.mode === "snowball" ? a.balance - b.balance : b.rate - a.rate,
    );
    for (const debt of order) {
      if (available <= 0) break;
      if (debt.balance <= 0.005) continue;
      const pay = Math.min(debt.balance, available);
      debt.balance -= pay;
      available -= pay;
      totalPaid += pay;
    }
    for (const debt of debts) {
      if (debt.balance <= 0.005 && !payoffOrder.includes(debt.name)) {
        payoffOrder.push(debt.name);
        budget += debt.minimum;
        debt.minimum = 0;
      }
    }
    if (available > 0.01 && debts.every((debt) => debt.minimum > 0))
      throw new Error("The debt payments do not reduce the balances.");
  }

  if (debts.some((debt) => debt.balance > 0.005))
    throw new Error("The debts did not pay off within 1,200 months.");

  return {
    months,
    years: months / 12,
    totalInterest: roundMoney(totalInterest),
    totalPaid: roundMoney(totalPaid),
    payoffOrder,
  };
}

export function loanAffordability(options: {
  annualIncome: number;
  monthlyDebts: number;
  maxDtiPct: number;
  downPayment: number;
  annualRatePct: number;
  years: number;
}) {
  assertFiniteNumber(options.annualIncome, "Annual income");
  if (options.annualIncome <= 0)
    throw new Error("Annual income must be greater than zero.");
  assertFiniteNumber(options.monthlyDebts, "Monthly debts");
  if (options.monthlyDebts < 0)
    throw new Error("Monthly debts must not be negative.");
  assertRate(options.maxDtiPct, "Debt-to-income limit");
  if (options.maxDtiPct <= 0 || options.maxDtiPct > 100)
    throw new Error("Debt-to-income limit must be between 0 and 100.");
  assertFiniteNumber(options.downPayment, "Down payment");
  if (options.downPayment < 0)
    throw new Error("Down payment must not be negative.");
  const maxPayment =
    (options.annualIncome / 12) * (options.maxDtiPct / 100) -
    options.monthlyDebts;
  if (maxPayment <= 0)
    throw new Error("Debts already exceed the chosen debt-to-income limit.");
  const rate = options.annualRatePct / 100 / 12;
  const periods = loanPeriods(options.years, 12);
  const maxLoan =
    rate === 0
      ? maxPayment * periods
      : (maxPayment * (1 - Math.pow(1 + rate, -periods))) / rate;
  return {
    maxMonthlyPayment: roundMoney(maxPayment),
    maxLoan: roundMoney(maxLoan),
    maxPurchasePrice: roundMoney(maxLoan + options.downPayment),
  };
}

export function loanComparison(options: {
  principal: number;
  rateAPct: number;
  yearsA: number;
  rateBPct: number;
  yearsB: number;
}) {
  const a = amortization({
    principal: options.principal,
    annualRatePct: options.rateAPct,
    years: options.yearsA,
  });
  const b = amortization({
    principal: options.principal,
    annualRatePct: options.rateBPct,
    years: options.yearsB,
  });
  return {
    paymentA: a.payment,
    paymentB: b.payment,
    interestA: a.totalInterest,
    interestB: b.totalInterest,
    paymentDifference: roundMoney(a.payment - b.payment),
    interestDifference: roundMoney(a.totalInterest - b.totalInterest),
    betterOption:
      a.totalInterest === b.totalInterest
        ? "tie"
        : a.totalInterest < b.totalInterest
          ? "A"
          : "B",
  };
}

export function loanInterest(
  principal: number,
  annualRatePct: number,
  years: number,
  paymentsPerYear = 12,
) {
  const result = amortization({
    principal,
    annualRatePct,
    years,
    paymentsPerYear,
  });
  return {
    payment: result.payment,
    totalInterest: result.totalInterest,
    totalPaid: result.totalPaid,
    periods: result.periods,
  };
}
