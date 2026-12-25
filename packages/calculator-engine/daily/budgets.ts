/**
 * Budgets, expenses, subscriptions and group money.
 *
 * Money is summed with the finance engine's Decimal helpers to avoid binary
 * floating-point drift, and rounded half-even at the currency minor unit.
 */
import { round } from "./types.ts";
import { sumMoney, roundMoney } from "../finance/money.ts";
import type { CurrencyCode } from "../finance/types.ts";

export type BudgetCategory = { name: string; amount: number };

export function budgetSummary(options: {
  income: number;
  categories: readonly BudgetCategory[];
  savingsTarget: number;
  currency?: CurrencyCode;
}): {
  totalExpenses: number;
  surplus: number;
  savingsGap: number;
  savingsRate: number;
  topCategory: string;
  shares: { name: string; amount: number; pct: number }[];
} {
  if (!(options.income >= 0)) throw new Error("Income must not be negative.");
  const currency = options.currency ?? "USD";
  const totalExpenses = sumMoney(
    options.categories.map((category) => {
      if (!(category.amount >= 0))
        throw new Error(`“${category.name}” must not be negative.`);
      return category.amount;
    }),
  );
  const surplus = roundMoney(options.income - totalExpenses, currency);
  const savingsGap = roundMoney(options.savingsTarget - surplus, currency);
  const shares = options.categories
    .map((category) => ({
      name: category.name,
      amount: roundMoney(category.amount, currency),
      pct:
        totalExpenses > 0
          ? round((category.amount / totalExpenses) * 100, 1)
          : 0,
    }))
    .sort((a, b) => b.amount - a.amount);
  return {
    totalExpenses,
    surplus,
    savingsGap,
    savingsRate:
      options.income > 0 ? round((surplus / options.income) * 100, 1) : 0,
    topCategory: shares[0]?.name ?? "None",
    shares,
  };
}

export function expenseRollup(
  expenses: readonly { category: string; amount: number }[],
): {
  total: number;
  byCategory: { category: string; amount: number; pct: number }[];
  average: number;
  largest: number;
} {
  if (expenses.length === 0) throw new Error("Add at least one expense.");
  const map = new Map<string, number>();
  for (const expense of expenses) {
    const category = expense.category.trim() || "Other";
    if (!(expense.amount >= 0))
      throw new Error("Expense amounts must not be negative.");
    map.set(category, (map.get(category) ?? 0) + expense.amount);
  }
  const total = sumMoney([...map.values()]);
  return {
    total,
    byCategory: [...map.entries()]
      .map(([category, amount]) => ({
        category,
        amount: roundMoney(amount),
        pct: total > 0 ? round((amount / total) * 100, 1) : 0,
      }))
      .sort((a, b) => b.amount - a.amount),
    average: roundMoney(total / expenses.length),
    largest: Math.max(...expenses.map((expense) => expense.amount)),
  };
}

/**
 * Split group expenses and suggest the fewest transfers.
 * Each expense lists who paid and who shared it.
 */
export function groupSettlement(options: {
  participants: readonly string[];
  expenses: readonly {
    payer: string;
    amount: number;
    sharedBy: readonly string[];
  }[];
}): {
  balances: { name: string; paid: number; share: number; balance: number }[];
  transfers: { from: string; to: string; amount: number }[];
  total: number;
} {
  const people = options.participants
    .map((name) => name.trim())
    .filter(Boolean);
  if (people.length < 2) throw new Error("Add at least two participants.");
  if (new Set(people).size !== people.length)
    throw new Error("Participant names must be unique.");
  if (options.expenses.length === 0)
    throw new Error("Add at least one expense.");
  const paid = new Map(people.map((name) => [name, 0]));
  const share = new Map(people.map((name) => [name, 0]));
  for (const expense of options.expenses) {
    if (!people.includes(expense.payer))
      throw new Error(`Payer “${expense.payer}” is not a participant.`);
    if (!(expense.amount > 0))
      throw new Error("Expense amounts must be positive.");
    if (expense.sharedBy.length === 0)
      throw new Error("Every expense needs at least one person sharing it.");
    for (const name of expense.sharedBy)
      if (!people.includes(name))
        throw new Error(`“${name}” is not a participant.`);
    paid.set(expense.payer, paid.get(expense.payer)! + expense.amount);
    const per = expense.amount / expense.sharedBy.length;
    for (const name of expense.sharedBy)
      share.set(name, share.get(name)! + per);
  }
  const balances = people.map((name) => ({
    name,
    paid: roundMoney(paid.get(name)!),
    share: roundMoney(share.get(name)!),
    balance: roundMoney(paid.get(name)! - share.get(name)!),
  }));
  const creditors = balances
    .filter((entry) => entry.balance > 0.004)
    .map((entry) => ({ name: entry.name, amount: entry.balance }))
    .sort((a, b) => b.amount - a.amount);
  const debtors = balances
    .filter((entry) => entry.balance < -0.004)
    .map((entry) => ({ name: entry.name, amount: -entry.balance }))
    .sort((a, b) => b.amount - a.amount);
  const transfers: { from: string; to: string; amount: number }[] = [];
  let creditorIndex = 0;
  let debtorIndex = 0;
  let guard = 0;
  while (
    creditorIndex < creditors.length &&
    debtorIndex < debtors.length &&
    guard < 1000
  ) {
    guard += 1;
    const creditor = creditors[creditorIndex]!;
    const debtor = debtors[debtorIndex]!;
    const amount = roundMoney(Math.min(creditor.amount, debtor.amount));
    if (amount > 0.004)
      transfers.push({ from: debtor.name, to: creditor.name, amount });
    creditor.amount = roundMoney(creditor.amount - amount);
    debtor.amount = roundMoney(debtor.amount - amount);
    if (creditor.amount < 0.005) creditorIndex += 1;
    if (debtor.amount < 0.005) debtorIndex += 1;
  }
  return {
    balances,
    transfers,
    total: sumMoney(options.expenses.map((expense) => expense.amount)),
  };
}

export const SUBSCRIPTION_CYCLES = [
  "weekly",
  "monthly",
  "quarterly",
  "yearly",
] as const;
export type SubscriptionCycle = (typeof SUBSCRIPTION_CYCLES)[number];

const MONTHS_PER_CYCLE: Record<SubscriptionCycle, number> = {
  weekly: 12 / 52,
  monthly: 1,
  quarterly: 3,
  yearly: 12,
};

export function subscriptionSummary(
  subscriptions: readonly {
    name: string;
    cost: number;
    cycle: SubscriptionCycle;
  }[],
): {
  monthly: number;
  yearly: number;
  weekly: number;
  daily: number;
  top: string;
  lines: { name: string; monthly: number; yearly: number }[];
} {
  if (subscriptions.length === 0)
    throw new Error("Add at least one subscription.");
  const lines = subscriptions.map((subscription) => {
    if (!subscription.name.trim())
      throw new Error("Every subscription needs a name.");
    if (!(subscription.cost >= 0))
      throw new Error("Subscription cost must not be negative.");
    const monthly = subscription.cost / MONTHS_PER_CYCLE[subscription.cycle];
    return {
      name: subscription.name,
      monthly: round(monthly, 2),
      yearly: round(monthly * 12, 2),
    };
  });
  const monthly = round(
    lines.reduce((sum, line) => sum + line.monthly, 0),
    2,
  );
  const top = [...lines].sort((a, b) => b.monthly - a.monthly)[0]!;
  return {
    monthly,
    yearly: round(monthly * 12, 2),
    weekly: round((monthly * 12) / 52, 2),
    daily: round((monthly * 12) / 365, 2),
    top: `${top.name} (${top.monthly}/month)`,
    lines,
  };
}

export function budgetProgress(options: { budget: number; spent: number }): {
  remaining: number;
  pctUsed: number;
  overBudget: boolean;
  perDayNote: string;
} {
  if (!(options.budget > 0)) throw new Error("Budget must be positive.");
  if (options.spent < 0) throw new Error("Spent amount must not be negative.");
  const remaining = roundMoney(options.budget - options.spent);
  return {
    remaining,
    pctUsed: round((options.spent / options.budget) * 100, 1),
    overBudget: options.spent > options.budget,
    perDayNote:
      remaining >= 0
        ? `${remaining} left in the budget`
        : `${Math.abs(remaining)} over budget`,
  };
}

export function giftBudget(options: {
  totalBudget: number;
  people: readonly { name: string; allocation?: number; spent: number }[];
}): {
  allocated: number;
  spent: number;
  remaining: number;
  unallocated: number;
  perPerson: {
    name: string;
    allocation: number;
    spent: number;
    remaining: number;
  }[];
} {
  if (!(options.totalBudget > 0))
    throw new Error("Total gift budget must be positive.");
  if (options.people.length === 0) throw new Error("Add at least one person.");
  const explicit = options.people.reduce(
    (sum, person) => sum + (person.allocation ?? 0),
    0,
  );
  if (explicit > options.totalBudget)
    throw new Error("Allocations exceed the total budget.");
  const unallocated = options.totalBudget - explicit;
  const unassigned = options.people.filter(
    (person) => person.allocation === undefined,
  ).length;
  const auto = unassigned > 0 ? unallocated / unassigned : 0;
  const perPerson = options.people.map((person) => {
    const allocation = roundMoney(person.allocation ?? auto);
    return {
      name: person.name,
      allocation,
      spent: roundMoney(person.spent),
      remaining: roundMoney(allocation - person.spent),
    };
  });
  const spent = sumMoney(perPerson.map((person) => person.spent));
  return {
    allocated: sumMoney(perPerson.map((person) => person.allocation)),
    spent,
    remaining: roundMoney(options.totalBudget - spent),
    unallocated: roundMoney(unallocated),
    perPerson,
  };
}

export function weddingBudget(options: {
  totalBudget: number;
  guestCount: number;
  categories: readonly { category: string; actual: number }[];
}): {
  recommended: { category: string; pct: number; amount: number }[];
  actual: { category: string; amount: number; variance: number }[];
  totalActual: number;
  remaining: number;
  perGuest: number;
  overBudget: boolean;
} {
  if (!(options.totalBudget > 0))
    throw new Error("Wedding budget must be positive.");
  const guests = Math.round(options.guestCount);
  if (guests < 1 || guests > 2000)
    throw new Error("Guest count must be 1–2,000.");
  const recommendedSplit: [string, number][] = [
    ["Venue and catering", 45],
    ["Photography", 12],
    ["Attire and beauty", 8],
    ["Flowers and decor", 8],
    ["Music and entertainment", 7],
    ["Rings", 5],
    ["Stationery", 3],
    ["Transport", 3],
    ["Cake and desserts", 3],
    ["Favors and gifts", 2],
    ["Buffer", 4],
  ];
  const actualTotal = sumMoney(
    options.categories.map((category) => {
      if (category.actual < 0)
        throw new Error("Category amounts must not be negative.");
      return category.actual;
    }),
  );
  return {
    recommended: recommendedSplit.map(([category, pct]) => ({
      category,
      pct,
      amount: roundMoney((options.totalBudget * pct) / 100),
    })),
    actual: options.categories.map((category) => ({
      category: category.category,
      amount: roundMoney(category.actual),
      variance: roundMoney(
        category.actual -
          (options.totalBudget *
            (recommendedSplit.find(
              ([name]) => name === category.category,
            )?.[1] ?? 0)) /
            100,
      ),
    })),
    totalActual: actualTotal,
    remaining: roundMoney(options.totalBudget - actualTotal),
    perGuest: roundMoney(actualTotal / guests),
    overBudget: actualTotal > options.totalBudget,
  };
}

/** Subscription renewal dates within a horizon. */
export function renewalDates(options: {
  today: string;
  subscriptions: readonly {
    name: string;
    cost: number;
    cycle: SubscriptionCycle;
    nextDate: string;
  }[];
  horizonDays: number;
}): {
  renewals: { name: string; date: string; cost: number; daysUntil: number }[];
  total: number;
} {
  const horizon = Math.round(options.horizonDays);
  if (horizon < 1 || horizon > 365)
    throw new Error("Horizon must be 1–365 days.");
  const today = Date.parse(`${options.today}T00:00:00Z`);
  if (Number.isNaN(today)) throw new Error("Enter today as YYYY-MM-DD.");
  const renewals: {
    name: string;
    date: string;
    cost: number;
    daysUntil: number;
  }[] = [];
  for (const subscription of options.subscriptions) {
    let cursor = subscription.nextDate;
    let guard = 0;
    while (guard < 60) {
      guard += 1;
      const epoch = Date.parse(`${cursor}T00:00:00Z`);
      if (Number.isNaN(epoch))
        throw new Error(`“${subscription.name}” has an invalid next date.`);
      const daysUntil = Math.round((epoch - today) / 86_400_000);
      if (daysUntil > horizon) break;
      if (daysUntil >= 0)
        renewals.push({
          name: subscription.name,
          date: cursor,
          cost: subscription.cost,
          daysUntil,
        });
      cursor =
        subscription.cycle === "weekly"
          ? shiftDate(cursor, 7)
          : subscription.cycle === "monthly"
            ? shiftMonth(cursor, 1)
            : subscription.cycle === "quarterly"
              ? shiftMonth(cursor, 3)
              : shiftMonth(cursor, 12);
    }
  }
  renewals.sort((a, b) => a.daysUntil - b.daysUntil);
  return {
    renewals,
    total: sumMoney(renewals.map((renewal) => renewal.cost)),
  };
}

function shiftDate(iso: string, days: number): string {
  const epoch = Date.parse(`${iso}T00:00:00Z`) + days * 86_400_000;
  return new Date(epoch).toISOString().slice(0, 10);
}

function shiftMonth(iso: string, months: number): string {
  const [year, month, day] = iso.split("-").map(Number);
  const index = month! - 1 + months;
  const nextYear = year! + Math.floor(index / 12);
  const nextMonth = ((index % 12) + 12) % 12;
  const days = new Date(Date.UTC(nextYear, nextMonth + 1, 0)).getUTCDate();
  return `${nextYear}-${String(nextMonth + 1).padStart(2, "0")}-${String(Math.min(day!, days)).padStart(2, "0")}`;
}
