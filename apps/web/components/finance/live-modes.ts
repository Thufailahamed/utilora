// The calculators in the Finance hero. The engine does the maths; this file only
// says which inputs to show. Used on the server for the first result.
export type Engine = typeof import("@utilora/calculator-engine/finance");
type Values = Record<string, number>;
export type LiveResult = {
  label: string;
  value: number;
  note: string;
  /** Two lines over the same years: the balance, and what it is compared with. */
  main: number[];
  other: number[];
  names: [string, string];
};

export const money = (n: number) =>
  n.toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  });
export const POINTS = 48;
/** One value for each step from the start to the last year. */
const spread = (list: number[], end = list.length - 1) =>
  Array.from({ length: POINTS }, (_, i) => {
    const at = (i / (POINTS - 1)) * end;
    const low = Math.floor(at);
    const a = list[Math.min(low, list.length - 1)]!;
    const b = list[Math.min(low + 1, list.length - 1)]!;
    return a + (b - a) * (at - low);
  });

export type Mode = {
  id: "grow" | "repay";
  tab: string;
  href: string;
  start: Values;
  fields: {
    key: string;
    label: string;
    min: number;
    max: number;
    step: number;
    text: (n: number) => string;
  }[];
  run: (
    engine: Pick<Engine, "growthProjection" | "amortization">,
    v: Values,
  ) => LiveResult;
};
const percent = (n: number) => `${n}%`;
const years = (n: number) => `${n} ${n === 1 ? "year" : "years"}`;

export const MODES: Mode[] = [
  {
    id: "grow",
    tab: "Grow savings",
    href: "/finance/investment-growth",
    start: { principal: 5000, monthly: 300, rate: 6, years: 20 },
    fields: [
      {
        key: "principal",
        label: "Start with",
        min: 0,
        max: 100000,
        step: 1000,
        text: money,
      },
      {
        key: "monthly",
        label: "Add each month",
        min: 0,
        max: 3000,
        step: 50,
        text: money,
      },
      {
        key: "rate",
        label: "Yearly return",
        min: 0,
        max: 12,
        step: 0.5,
        text: percent,
      },
      {
        key: "years",
        label: "Keep it for",
        min: 2,
        max: 40,
        step: 1,
        text: years,
      },
    ],
    run: ({ growthProjection }, v) => {
      const r = growthProjection({
        principal: v.principal!,
        contribution: v.monthly!,
        annualRatePct: v.rate!,
        years: v.years!,
        compounding: "monthly",
      });
      return {
        label: `After ${years(v.years!)}`,
        value: r.futureValue,
        note: `You put in ${money(r.totalInvested)}. Growth adds ${money(r.interestEarned)}.`,
        main: spread(r.balanceSeries),
        other: spread(r.contributionSeries),
        names: ["Balance", "Paid in"],
      };
    },
  },
  {
    id: "repay",
    tab: "Pay off a loan",
    href: "/finance/loan-amortization",
    start: { principal: 25000, rate: 8, years: 6, extra: 100 },
    fields: [
      {
        key: "principal",
        label: "Borrow",
        min: 1000,
        max: 500000,
        step: 1000,
        text: money,
      },
      {
        key: "rate",
        label: "Yearly rate",
        min: 0,
        max: 25,
        step: 0.5,
        text: percent,
      },
      {
        key: "years",
        label: "Repay over",
        min: 1,
        max: 30,
        step: 1,
        text: years,
      },
      {
        key: "extra",
        label: "Extra each month",
        min: 0,
        max: 2000,
        step: 25,
        text: money,
      },
    ],
    run: ({ amortization }, v) => {
      const loan = {
        principal: v.principal!,
        annualRatePct: v.rate!,
        years: v.years!,
      };
      const plain = amortization(loan);
      const fast = amortization({ ...loan, extraPayment: v.extra! });
      const months = plain.periods - fast.periods;
      const balances = (r: typeof plain) => [
        v.principal!,
        ...r.rows.map((row) => row.balance),
      ];
      return {
        label: "Monthly payment",
        value: plain.payment,
        note: v.extra
          ? `${money(v.extra)} extra saves ${money(plain.totalInterest - fast.totalInterest)} in interest and ${months} ${months === 1 ? "month" : "months"}.`
          : `The loan costs ${money(plain.totalInterest)} in interest.`,
        main: spread(balances(plain)),
        other: spread(balances(fast), plain.periods),
        names: ["Balance", "With the extra"],
      };
    },
  },
];
