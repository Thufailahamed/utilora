import { roundMoney } from "./money.ts";
import {
  growthProjection,
  inflationAdjustment,
  requiredContribution,
} from "./tvm.ts";
import { realRate } from "./rates.ts";
import {
  assertBoundedYears,
  assertFiniteNumber,
  assertRate,
  sampleSeries,
} from "./types.ts";

const MAX_MONTHS = 1_200;

export function retirementProjection(options: {
  currentAge: number;
  retirementAge: number;
  currentSavings: number;
  monthlyContribution: number;
  annualReturnPct: number;
  inflationPct: number;
  annualFeePct: number;
}) {
  assertFiniteNumber(options.currentAge, "Current age");
  assertFiniteNumber(options.retirementAge, "Retirement age");
  if (options.currentAge < 0 || options.currentAge > 100)
    throw new Error("Current age must be between 0 and 100.");
  if (options.retirementAge <= options.currentAge)
    throw new Error("Retirement age must be greater than current age.");
  if (options.retirementAge > 100)
    throw new Error("Retirement age must be 100 or less.");
  assertRate(options.inflationPct, "Inflation");
  const years = options.retirementAge - options.currentAge;
  const projection = growthProjection({
    principal: options.currentSavings,
    annualRatePct: options.annualReturnPct,
    annualFeePct: options.annualFeePct,
    years,
    compounding: "annually",
    contribution: options.monthlyContribution,
    contributionFrequency: "monthly",
    timing: "end",
  });
  const realValue = inflationAdjustment(
    projection.futureValue,
    options.inflationPct,
    years,
  ).realValue;
  return {
    years,
    projectedSavings: projection.futureValue,
    inflationAdjustedSavings: realValue,
    totalContributions: roundMoney(
      options.currentSavings + projection.contributionsTotal,
    ),
    investmentGrowth: projection.interestEarned,
    effectiveAnnualRatePct: projection.effectiveAnnualRatePct,
    savingsSeries: projection.balanceSeries,
    contributionSeries: projection.contributionSeries,
  };
}

export function retirementIncome(options: {
  nestEgg: number;
  withdrawalRatePct: number;
  inflationPct: number;
  retirementYears: number;
}) {
  assertFiniteNumber(options.nestEgg, "Nest egg");
  if (options.nestEgg <= 0) throw new Error("Nest egg must be positive.");
  assertRate(options.withdrawalRatePct, "Withdrawal rate");
  if (options.withdrawalRatePct <= 0 || options.withdrawalRatePct > 20)
    throw new Error("Withdrawal rate must be between 0 and 20%.");
  assertRate(options.inflationPct, "Inflation");
  assertBoundedYears(options.retirementYears, "Retirement length");
  const annual = options.nestEgg * (options.withdrawalRatePct / 100);
  const realAnnual = inflationAdjustment(
    annual,
    options.inflationPct,
    options.retirementYears,
  ).realValue;
  return {
    annualWithdrawal: roundMoney(annual),
    monthlyWithdrawal: roundMoney(annual / 12),
    inflationAdjustedAnnual: realAnnual,
    inflationAdjustedMonthly: roundMoney(realAnnual / 12),
  };
}

export function financialIndependence(options: {
  annualExpenses: number;
  withdrawalRatePct: number;
  currentSavings: number;
  monthlyContribution: number;
  annualReturnPct: number;
  inflationPct: number;
}) {
  assertFiniteNumber(options.annualExpenses, "Annual expenses");
  if (options.annualExpenses <= 0)
    throw new Error("Annual expenses must be greater than zero.");
  assertRate(options.withdrawalRatePct, "Withdrawal rate");
  if (options.withdrawalRatePct <= 0 || options.withdrawalRatePct > 20)
    throw new Error("Withdrawal rate must be between 0 and 20%.");
  assertFiniteNumber(options.currentSavings, "Current savings");
  if (options.currentSavings < 0)
    throw new Error("Current savings must not be negative.");
  assertFiniteNumber(options.monthlyContribution, "Monthly contribution");
  if (options.monthlyContribution < 0)
    throw new Error("Monthly contribution must not be negative.");
  assertRate(options.annualReturnPct, "Annual return");
  assertRate(options.inflationPct, "Inflation");
  const target = options.annualExpenses / (options.withdrawalRatePct / 100);
  const realReturn = realRate(options.annualReturnPct, options.inflationPct);
  let balance = options.currentSavings;
  const series = [balance];
  let months = 0;
  while (balance < target && months < MAX_MONTHS) {
    months += 1;
    balance =
      balance * (1 + realReturn / 100 / 12) + options.monthlyContribution;
    series.push(balance);
  }
  const reached = balance >= target;
  return {
    fiNumber: roundMoney(target),
    yearsToFi: reached ? months / 12 : 120,
    monthsToFi: reached ? months : MAX_MONTHS,
    reached,
    projectedBalance: roundMoney(balance),
    realReturnPct: realReturn,
    balanceSeries: sampleSeries(series),
  };
}

export function fireCalculator(options: {
  currentAge: number;
  annualIncome: number;
  annualExpenses: number;
  currentSavings: number;
  annualReturnPct: number;
  inflationPct: number;
  withdrawalRatePct: number;
  fireType: "lean" | "regular" | "fat";
}) {
  assertFiniteNumber(options.currentAge, "Current age");
  assertFiniteNumber(options.annualIncome, "Annual income");
  assertFiniteNumber(options.annualExpenses, "Annual expenses");
  if (options.annualIncome <= 0)
    throw new Error("Annual income must be positive.");
  if (options.annualExpenses <= 0)
    throw new Error("Annual expenses must be greater than zero.");
  const multiplier =
    options.fireType === "lean" ? 0.7 : options.fireType === "fat" ? 1.5 : 1;
  const targetExpenses = options.annualExpenses * multiplier;
  const savings = Math.max(0, options.annualIncome - options.annualExpenses);
  const result = financialIndependence({
    annualExpenses: targetExpenses,
    withdrawalRatePct: options.withdrawalRatePct,
    currentSavings: options.currentSavings,
    monthlyContribution: savings / 12,
    annualReturnPct: options.annualReturnPct,
    inflationPct: options.inflationPct,
  });
  return {
    ...result,
    savingsRatePct:
      options.annualIncome > 0 ? (savings / options.annualIncome) * 100 : 0,
    annualSavings: roundMoney(savings),
    fireAge: result.reached
      ? options.currentAge + result.yearsToFi
      : options.currentAge + 100,
  };
}

export function retirementWithdrawal(options: {
  startingBalance: number;
  annualWithdrawal: number;
  annualReturnPct: number;
  inflationPct: number;
  years: number;
}) {
  assertFiniteNumber(options.startingBalance, "Starting balance");
  if (options.startingBalance <= 0)
    throw new Error("Starting balance must be greater than zero.");
  assertFiniteNumber(options.annualWithdrawal, "Annual withdrawal");
  if (options.annualWithdrawal <= 0)
    throw new Error("Annual withdrawal must be greater than zero.");
  assertRate(options.annualReturnPct, "Annual return");
  assertRate(options.inflationPct, "Inflation");
  assertBoundedYears(options.years, "Retirement length");
  if (options.years > 80)
    throw new Error("Retirement length is limited to 80 years.");
  let balance = options.startingBalance;
  let withdrawal = options.annualWithdrawal;
  let totalWithdrawn = 0;
  const series = [balance];
  let yearsLasted = 0;
  for (let year = 1; year <= Math.round(options.years); year++) {
    if (balance <= 0) break;
    const taken = Math.min(balance, withdrawal);
    balance -= taken;
    totalWithdrawn += taken;
    balance *= 1 + options.annualReturnPct / 100;
    withdrawal *= 1 + options.inflationPct / 100;
    yearsLasted = year;
    series.push(Math.max(0, balance));
  }
  return {
    endingBalance: roundMoney(balance),
    totalWithdrawn: roundMoney(totalWithdrawn),
    lastedAllYears: yearsLasted >= Math.round(options.years),
    yearsLasted,
    balanceSeries: sampleSeries(series),
  };
}

export function savingsWithdrawalDuration(options: {
  startingBalance: number;
  monthlyWithdrawal: number;
  annualReturnPct: number;
  inflationPct: number;
}) {
  assertFiniteNumber(options.startingBalance, "Starting balance");
  if (options.startingBalance <= 0)
    throw new Error("Starting balance must be greater than zero.");
  assertFiniteNumber(options.monthlyWithdrawal, "Monthly withdrawal");
  if (options.monthlyWithdrawal <= 0)
    throw new Error("Monthly withdrawal must be greater than zero.");
  assertRate(options.annualReturnPct, "Annual return");
  assertRate(options.inflationPct, "Inflation");
  let balance = options.startingBalance;
  let withdrawal = options.monthlyWithdrawal;
  let months = 0;
  let total = 0;
  const series = [balance];
  while (balance > 0.005 && months < MAX_MONTHS) {
    months += 1;
    const taken = Math.min(balance, withdrawal);
    balance -= taken;
    total += taken;
    balance *= 1 + options.annualReturnPct / 100 / 12;
    if (months % 12 === 0) withdrawal *= 1 + options.inflationPct / 100;
    if (months <= 120) series.push(Math.max(0, balance));
  }
  const depleted = balance <= 0.005;
  return {
    months,
    years: months / 12,
    depleted,
    totalWithdrawn: roundMoney(total),
    remainingBalance: roundMoney(balance),
    durationLabel: depleted ? `${months} months` : "Over 100 years",
    balanceSeries: sampleSeries(series),
  };
}

export function savingsGoal(options: {
  goal: number;
  currentSavings: number;
  annualRatePct: number;
  monthlyContribution: number;
}) {
  assertFiniteNumber(options.goal, "Savings goal");
  if (options.goal <= 0) throw new Error("Savings goal must be positive.");
  assertFiniteNumber(options.currentSavings, "Current savings");
  if (options.currentSavings < 0)
    throw new Error("Current savings must not be negative.");
  assertRate(options.annualRatePct, "Annual return");
  assertFiniteNumber(options.monthlyContribution, "Monthly contribution");
  if (options.monthlyContribution < 0)
    throw new Error("Monthly contribution must not be negative.");
  if (options.currentSavings >= options.goal)
    return {
      months: 0,
      years: 0,
      reached: true,
      totalContributions: 0,
      finalBalance: roundMoney(options.currentSavings),
    };
  if (options.monthlyContribution === 0 && options.annualRatePct <= 0)
    throw new Error(
      "Add a contribution or a positive return to reach the goal.",
    );
  let balance = options.currentSavings;
  let months = 0;
  let contributed = 0;
  while (balance < options.goal && months < MAX_MONTHS) {
    months += 1;
    balance =
      balance * (1 + options.annualRatePct / 100 / 12) +
      options.monthlyContribution;
    contributed += options.monthlyContribution;
  }
  return {
    months,
    years: months / 12,
    reached: balance >= options.goal,
    totalContributions: roundMoney(contributed),
    finalBalance: roundMoney(balance),
  };
}

export function monthlySavingsRequirement(options: {
  goal: number;
  currentSavings: number;
  annualRatePct: number;
  years: number;
}) {
  return requiredContribution({
    target: options.goal,
    principal: options.currentSavings,
    annualRatePct: options.annualRatePct,
    years: options.years,
    compounding: "monthly",
    contributionFrequency: "monthly",
    timing: "end",
  });
}

export function emergencyFund(options: {
  monthlyExpenses: number;
  monthsTarget: number;
  currentSavings: number;
  monthlySavings: number;
}) {
  assertFiniteNumber(options.monthlyExpenses, "Monthly expenses");
  if (options.monthlyExpenses <= 0)
    throw new Error("Monthly expenses must be greater than zero.");
  assertFiniteNumber(options.monthsTarget, "Months of cover");
  if (options.monthsTarget <= 0 || options.monthsTarget > 36)
    throw new Error("Months of cover must be between 1 and 36.");
  assertFiniteNumber(options.currentSavings, "Current savings");
  if (options.currentSavings < 0)
    throw new Error("Current savings must not be negative.");
  assertFiniteNumber(options.monthlySavings, "Monthly savings");
  if (options.monthlySavings < 0)
    throw new Error("Monthly savings must not be negative.");
  const target = options.monthlyExpenses * options.monthsTarget;
  const gap = Math.max(0, target - options.currentSavings);
  const months =
    gap === 0
      ? 0
      : options.monthlySavings > 0
        ? Math.ceil(gap / options.monthlySavings)
        : Infinity;
  return {
    target: roundMoney(target),
    gap: roundMoney(gap),
    monthsToTarget: Number.isFinite(months) ? months : 0,
    reachable: Number.isFinite(months),
    fundedPct: Math.min(100, (options.currentSavings / target) * 100),
  };
}
