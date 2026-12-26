import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowRight, ChevronDown } from "lucide-react";
import * as engine from "@utilora/calculator-engine/finance";
import type {
  CategoryDefinition,
  RegisteredTool,
} from "@utilora/tool-registry";
import { DesignSky } from "@/components/design/home-motion";
import { WeightText } from "@/components/home/weight-text";
import { Breadcrumbs } from "@/components/ui/primitives";
import { exampleData, financeTool } from "@/lib/finance/examples";
import { FinanceArt } from "./art";
import { FinanceFinder } from "./finder";
import { LiveCalculator } from "./live";
import { MODES, money } from "./live-modes";
import { FinanceLight, TopicTiles } from "./look";
import { TopicIcon, tone } from "./rows";
import "@/app/design/home.css";
import "./finance.css";

/** Everyday questions, answered for the example each calculator opens with. */
const QUESTIONS: {
  id: string;
  topic: string;
  ask: string;
  given: (i: Record<string, number>) => string;
  answer: (o: Record<string, number>) => string;
  unit: string;
}[] = [
  {
    id: "mortgage_calculator",
    topic: "mortgages",
    ask: "What would a home cost each month?",
    given: (i) =>
      `A ${money(i.price!)} home with ${money(i.downPayment!)} down, ${i.annualRate}% over ${i.years} years`,
    answer: (o) => money(o.monthlyPayment!),
    unit: "a month, with tax and insurance",
  },
  {
    id: "compound_interest",
    topic: "investing",
    ask: "What does money grow to if I leave it alone?",
    given: (i) =>
      `${money(i.principal!)} at ${i.annualRate}% a year for ${i.years} years`,
    answer: (o) => money(o.totalBalance!),
    unit: "at the end",
  },
  {
    id: "credit_card_payoff",
    topic: "loans",
    ask: "When is my credit card paid off?",
    given: (i) =>
      `${money(i.balance!)} at ${i.annualRate}%, paying ${money(i.monthlyPayment!)} a month`,
    answer: (o) => `${o.months} months`,
    unit: "until it is clear",
  },
  {
    id: "retirement_savings",
    topic: "retirement",
    ask: "How much could I have when I retire?",
    given: (i) =>
      `${money(i.monthlyContribution!)} a month from age ${i.currentAge} to ${i.retirementAge}, at ${i.annualReturnPct}% a year`,
    answer: (o) => money(o.inflationAdjustedSavings!),
    unit: "in today’s money",
  },
];

const PATHS = [
  {
    topic: "mortgages",
    title: "Buying a home",
    text: "From what you can afford to whether renting is cheaper.",
    ids: [
      "mortgage_affordability",
      "mortgage_calculator",
      "mortgage_overpayment",
      "rent_vs_buy",
    ],
  },
  {
    topic: "investing",
    title: "Start investing",
    text: "Growth, compounding, what fees take, and how to spread it.",
    ids: [
      "investment_growth",
      "compound_interest",
      "investment_fee_impact",
      "portfolio_allocation",
    ],
  },
  {
    topic: "loans",
    title: "Get out of debt",
    text: "See the full schedule, then compare ways to pay faster.",
    ids: [
      "loan_amortization",
      "credit_card_payoff",
      "debt_snowball",
      "debt_avalanche",
    ],
  },
  {
    topic: "retirement",
    title: "Plan for retirement",
    text: "What you will have, what it pays, and how long it lasts.",
    ids: [
      "retirement_savings",
      "retirement_income",
      "fire_calculator",
      "retirement_withdrawal",
    ],
  },
  {
    topic: "business",
    title: "Run a business",
    text: "Margin, break-even, the worth of a customer, and runway.",
    ids: [
      "profit_margin",
      "break_even_point",
      "customer_lifetime_value",
      "startup_cash_runway",
    ],
  },
  {
    topic: "budgeting",
    title: "Freelance and household",
    text: "Freelance tax, solar payback, insurance and software costs.",
    ids: [
      "freelance_tax",
      "solar_panel_roi",
      "car_insurance_comparison",
      "saas_pricing_comparison",
    ],
  },
];

const LEARN = [
  {
    title: "Nominal rate and effective rate",
    body: "A nominal rate is quoted per year without accounting for how often interest compounds. The effective annual rate (EAR) includes compounding: 12% nominal compounded monthly is about 12.68% effective. Investment projections in ZappyKit report the effective rate alongside the nominal input.",
  },
  {
    title: "Why a loan starts with mostly interest",
    body: "A fixed loan payment is calculated from the balance, rate and term. Early payments are mostly interest because interest is charged on the larger remaining balance. As the balance falls, more of the same payment goes to principal. Extra principal payments accelerate that shift.",
  },
  {
    title: "Hypothetical returns are not promises",
    body: "Projection calculators assume a constant return. Real markets have volatility and sequence risk: a poor return early in retirement can matter more than the same return later. Use conservative, moderate and optimistic scenarios rather than treating one line as a forecast.",
  },
  {
    title: "Tax rules need a year and a source",
    body: "Brackets, deductions and contribution limits change. ZappyKit's tax calculators name the jurisdiction and tax year, cite the official source, and exclude state or local rules unless explicitly modeled. Custom brackets are user supplied, not official data.",
  },
];

export function FinanceHome({
  category,
  tools: registered,
  breadcrumbs,
  children,
}: {
  category: CategoryDefinition;
  tools: RegisteredTool[];
  breadcrumbs: { label: string; href?: string }[];
  /** The parts every category page ends with. */
  children: ReactNode;
}) {
  const tools = registered.map((tool) => financeTool(tool, category));
  const byId = new Map(tools.map((t) => [t.id, t]));
  const topics = category.subcategories
    .map((s) => ({
      id: s.id,
      name: s.name,
      description: s.description,
      count: tools.filter((t) => t.topic === s.id).length,
    }))
    .filter((t) => t.count > 0);
  return (
    <div className="fin fin-home dsn-home">
      <FinanceLight />
      <Breadcrumbs items={breadcrumbs} />
      <header className="dsn-hero fin-hero">
        <div className="fin-hero-text">
          <h1>
            <WeightText rest={540}>Finance,</WeightText>{" "}
            <WeightText rest={540}>worked out</WeightText>
          </h1>
          <p>
            {tools.length} calculators for loans, homes, pay, savings and
            business. They run in your browser, so your numbers stay with you.
          </p>
          <a className="fin-cta" href="#find">
            Find a calculator <ArrowRight size={18} aria-hidden="true" />
          </a>
        </div>
        <LiveCalculator
          first={Object.fromEntries(
            MODES.map((m) => [m.id, m.run(engine, m.start)]),
          )}
        />
      </header>
      <DesignSky />

      <FinanceFinder
        tools={tools}
        category="finance"
        noun="finance calculators"
        label="Search finance calculators"
        tryWords="loan, pay or profit"
        topics={topics.map(({ id, name, count }) => ({ id, name, count }))}
      >
        <section className="fin-part" aria-labelledby="fin-topics">
          <div className="fin-head">
            <div>
              <h2 id="fin-topics">Pick a topic</h2>
              <p>Each drawing is the example result of a calculator inside.</p>
            </div>
          </div>
          <TopicTiles topics={topics} />
        </section>

        <section className="fin-part" aria-labelledby="fin-asks">
          <div className="fin-head">
            <h2 id="fin-asks">Questions people bring</h2>
          </div>
          <ul className="fin-asks">
            {QUESTIONS.map((q) => {
              const tool = byId.get(q.id);
              const data = exampleData(q.id);
              if (!tool || !data) return null;
              return (
                <li key={q.id}>
                  <Link href={`/finance/${tool.slug}`} style={tone(q.topic)}>
                    <h3>{q.ask}</h3>
                    <p>{q.given(data.input as Record<string, number>)}</p>
                    <p className="fin-ask-answer">
                      <strong>
                        {q.answer(data.output as Record<string, number>)}
                      </strong>{" "}
                      {q.unit}
                    </p>
                    <span className="fin-more">
                      Use your numbers <ArrowRight size={16} aria-hidden />
                    </span>
                    <FinanceArt of={q.id} />
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>

        <section className="fin-part" aria-labelledby="fin-paths">
          <div className="fin-head">
            <div>
              <h2 id="fin-paths">Bigger decisions, step by step</h2>
              <p>Four calculators for each, in the order they help.</p>
            </div>
            <Link className="fin-link" href="/collections">
              All collections <ArrowRight size={16} aria-hidden="true" />
            </Link>
          </div>
          <ul className="fin-paths">
            {PATHS.map((path) => (
              <li key={path.title} style={tone(path.topic)}>
                <TopicIcon topic={path.topic} size={22} />
                <h3>{path.title}</h3>
                <p>{path.text}</p>
                <ol>
                  {path.ids.map((id) => {
                    const tool = byId.get(id);
                    return (
                      tool && (
                        <li key={id}>
                          <Link href={`/finance/${tool.slug}`}>
                            {tool.name}
                            <ArrowRight size={15} aria-hidden="true" />
                          </Link>
                        </li>
                      )
                    );
                  })}
                </ol>
              </li>
            ))}
          </ul>
        </section>
      </FinanceFinder>

      <section className="fin-part fin-learn" aria-labelledby="fin-learn">
        <h2 id="fin-learn">Read before you rely on a number</h2>
        <div>
          {LEARN.map((item, i) => (
            <details key={item.title} open={i === 0} name="fin-learn">
              <summary>
                {item.title} <ChevronDown size={20} aria-hidden="true" />
              </summary>
              <p>{item.body}</p>
            </details>
          ))}
        </div>
      </section>
      <div className="fin-tail">{children}</div>
    </div>
  );
}
