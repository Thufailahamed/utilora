// Small charts drawn from the example results of the calculators.
import { exampleData, exampleSeries } from "@/lib/finance/examples";

const W = 320;
const H = 150;

function Lines({ series }: { series: number[][] }) {
  const all = series.flat();
  const low = Math.min(0, ...all);
  const span = Math.max(...all) - low || 1;
  const y = (v: number) => H - 6 - ((v - low) / span) * (H - 16);
  const path = (list: number[]) =>
    list
      .map(
        (v, i) =>
          `${i ? "L" : "M"}${((i / (list.length - 1)) * W).toFixed(1)} ${y(v).toFixed(1)}`,
      )
      .join("");
  return (
    <>
      {low < 0 && <path className="fa-zero" d={`M0 ${y(0).toFixed(1)}H${W}`} />}
      {series.map((list, i) => (
        <g key={i} className={i ? "fa-second" : "fa-first"}>
          <path
            className="fa-fill"
            d={`${path(list)}L${W} ${y(0).toFixed(1)}L0 ${y(0).toFixed(1)}Z`}
          />
          <path className="fa-line" d={path(list)} />
        </g>
      ))}
    </>
  );
}

function Bars({ series }: { series: number[][] }) {
  const [top, base] = series as [number[], number[] | undefined];
  const most = Math.max(...top);
  const step = W / top.length;
  return top.map((v, i) => {
    const full = (v / most) * (H - 8);
    const under = ((base?.[i] ?? 0) / most) * (H - 8);
    return (
      <g key={i} className="fa-bar">
        <rect
          x={i * step + 2.5}
          y={H - full}
          width={step - 5}
          height={full}
          rx={5}
        />
        {base && (
          <rect
            className="is-base"
            x={i * step + 2.5}
            y={H - under}
            width={step - 5}
            height={under}
            rx={5}
          />
        )}
      </g>
    );
  });
}

function Ring({ values }: { values: number[] }) {
  const total = values.reduce((a, b) => a + b, 0);
  let at = 0;
  return values.map((v, i) => {
    const from = at;
    at += v / total;
    return (
      <circle
        key={i}
        className="fa-ring"
        cx={W / 2}
        cy={H / 2}
        r={52}
        pathLength={1}
        strokeDasharray={`${Math.max(0.004, v / total - 0.012)} 1`}
        strokeDashoffset={-from}
        style={{ opacity: 1 - (i / values.length) * 0.8 }}
      />
    );
  });
}

/** Parts of one amount, side by side. */
function Split({ values }: { values: number[] }) {
  const total = values.reduce((a, b) => a + b, 0);
  let at = 0;
  return values.map((v, i) => {
    const x = (at / total) * W;
    at += v;
    return (
      <rect
        key={i}
        className="fa-part"
        x={x + 2}
        y={H - 74}
        width={Math.max(4, (v / total) * W - 4)}
        height={70}
        rx={12}
        style={{ opacity: 1 - (i / values.length) * 0.8 }}
      />
    );
  });
}

type Drawing =
  | { kind: "lines" | "bars"; id: string; keys: string[] }
  | { kind: "ring"; id: string; keys: string[] }
  | { kind: "split"; id: string; keys: string[] };

const DRAWINGS: Record<string, Drawing> = {
  investing: {
    kind: "lines",
    id: "investment_growth",
    keys: ["balanceSeries", "contributionSeries"],
  },
  loans: {
    kind: "lines",
    id: "loan_amortization",
    keys: ["balanceSeries", "interestSeries"],
  },
  mortgages: {
    kind: "lines",
    id: "mortgage_overpayment",
    keys: ["baselineBalanceSeries", "acceleratedBalanceSeries"],
  },
  savings: {
    kind: "bars",
    id: "savings_growth",
    keys: ["balanceSeries", "contributionSeries"],
  },
  retirement: {
    kind: "bars",
    id: "retirement_withdrawal",
    keys: ["balanceSeries"],
  },
  stocks: { kind: "bars", id: "dividend_reinvestment", keys: ["valueSeries"] },
  "income-tax": {
    kind: "split",
    id: "gross_to_net_salary",
    keys: ["netAnnual", "incomeTax", "socialSecurity", "medicare"],
  },
  business: { kind: "lines", id: "break_even_point", keys: ["profitSeries"] },
  budgeting: { kind: "ring", id: "monthly_budget", keys: ["expenseValues"] },
  percentages: {
    kind: "split",
    id: "discount_calculator",
    keys: ["subtotal", "firstDiscount", "secondDiscount"],
  },
  // Popular questions with a curve of their own.
  compound_interest: {
    kind: "bars",
    id: "compound_interest",
    keys: ["balanceSeries"],
  },
  mortgage_calculator: {
    kind: "lines",
    id: "mortgage_calculator",
    keys: ["balanceSeries", "interestSeries"],
  },
  retirement_savings: {
    kind: "lines",
    id: "retirement_savings",
    keys: ["savingsSeries", "contributionSeries"],
  },
  credit_card_payoff: {
    kind: "split",
    id: "credit_card_payoff",
    keys: ["balance", "totalInterest"],
  },
};
export const topicExample = (topic: string) => DRAWINGS[topic]?.id;

export function FinanceArt({ of }: { of: string }) {
  const drawing = DRAWINGS[of];
  if (!drawing) return null;
  const { kind, id, keys } = drawing;
  const example = exampleData(id);
  const data = { ...example?.input, ...example?.output };
  const series = exampleSeries(id, keys);
  return (
    <svg
      className={`fa is-${kind}`}
      viewBox={`0 0 ${W} ${H}`}
      aria-hidden="true"
      preserveAspectRatio={kind === "ring" ? "xMidYMid meet" : "none"}
    >
      {kind === "lines" && <Lines series={series} />}
      {kind === "bars" && <Bars series={series} />}
      {kind === "ring" && <Ring values={series[0] ?? []} />}
      {kind === "split" && (
        <Split values={keys.map((key) => Number(data[key]) || 0)} />
      )}
    </svg>
  );
}
