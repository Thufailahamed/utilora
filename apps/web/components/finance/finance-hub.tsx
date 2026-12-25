"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  ArrowRight,
  BookOpen,
  Calculator,
  Clock3,
  Heart,
  Search,
  Sparkles,
} from "lucide-react";
import { readFavorites, readRecents } from "@/lib/local-store";

export type FinanceToolLink = {
  id: string;
  name: string;
  slug: string;
  description: string;
  topic: string;
  topicName: string;
};

type FinanceHubProps = {
  tools: FinanceToolLink[];
  groups: { id: string; name: string; description: string; count: number }[];
};

const POPULAR_IDS = [
  "compound_interest",
  "mortgage_calculator",
  "loan_amortization",
  "retirement_savings",
  "break_even_point",
  "dividend_yield",
  "monthly_budget",
  "credit_card_payoff",
];

const COLLECTIONS: {
  title: string;
  description: string;
  ids: string[];
}[] = [
  {
    title: "Start investing",
    description: "Growth, compounding, fees and allocation.",
    ids: [
      "investment_growth",
      "compound_interest",
      "investment_fee_impact",
      "portfolio_allocation",
    ],
  },
  {
    title: "Buying a home",
    description:
      "Affordability, mortgage payments, overpayment and rent vs buy.",
    ids: [
      "mortgage_affordability",
      "mortgage_calculator",
      "mortgage_overpayment",
      "rent_vs_buy",
    ],
  },
  {
    title: "Debt payoff",
    description: "Compare loans, cards and payoff strategies.",
    ids: [
      "loan_amortization",
      "credit_card_payoff",
      "debt_snowball",
      "debt_avalanche",
    ],
  },
  {
    title: "Retirement",
    description: "Project savings, income, FIRE and withdrawals.",
    ids: [
      "retirement_savings",
      "retirement_income",
      "fire_calculator",
      "retirement_withdrawal",
    ],
  },
  {
    title: "Run a business",
    description: "Margins, break-even, unit economics and runway.",
    ids: [
      "profit_margin",
      "break_even_point",
      "customer_lifetime_value",
      "startup_cash_runway",
    ],
  },
];

const LEARN = [
  {
    title: "Nominal rate vs effective rate",
    body: "A nominal rate is quoted per year without accounting for how often interest compounds. The effective annual rate (EAR) includes compounding: 12% nominal compounded monthly is about 12.68% effective. Investment projections in Utilora report the effective rate alongside the nominal input.",
  },
  {
    title: "Why amortization front-loads interest",
    body: "A fixed loan payment is calculated from the balance, rate and term. Early payments are mostly interest because interest is charged on the larger remaining balance. As the balance falls, more of the same payment goes to principal. Extra principal payments accelerate that shift.",
  },
  {
    title: "Hypothetical returns are not promises",
    body: "Projection calculators assume a constant return. Real markets have volatility and sequence risk: a poor return early in retirement can matter more than the same return later. Use conservative, moderate and optimistic scenarios rather than treating one line as a forecast.",
  },
  {
    title: "Tax rules need a year and a source",
    body: "Brackets, deductions and contribution limits change. Utilora's tax calculators name the jurisdiction and tax year, cite the official source, and exclude state or local rules unless explicitly modeled. Custom brackets are user supplied, not official data.",
  },
];

export function FinanceHub({ tools, groups }: FinanceHubProps) {
  const [query, setQuery] = useState("");
  const [topic, setTopic] = useState("all");
  const [favorites, setFavorites] = useState<string[]>([]);
  const [recents, setRecents] = useState<string[]>([]);

  useEffect(() => {
    setFavorites(readFavorites());
    setRecents(readRecents());
  }, []);

  const byId = useMemo(
    () => new Map(tools.map((tool) => [tool.id, tool])),
    [tools],
  );
  const favoriteTools = favorites
    .map((id) => byId.get(id))
    .filter((tool): tool is FinanceToolLink => Boolean(tool))
    .slice(0, 6);
  const recentTools = recents
    .map((id) => byId.get(id))
    .filter((tool): tool is FinanceToolLink => Boolean(tool))
    .slice(0, 6);
  const popularTools = POPULAR_IDS.map((id) => byId.get(id)).filter(
    (tool): tool is FinanceToolLink => Boolean(tool),
  );
  const filtered = tools.filter((tool) => {
    const matchesTopic = topic === "all" || tool.topic === topic;
    const needle = query.trim().toLowerCase();
    const matchesQuery =
      !needle ||
      tool.name.toLowerCase().includes(needle) ||
      tool.description.toLowerCase().includes(needle) ||
      tool.topicName.toLowerCase().includes(needle);
    return matchesTopic && matchesQuery;
  });

  return (
    <div className="finance-hub">
      <section
        className="category-section"
        aria-labelledby="finance-search-heading"
      >
        <div className="finance-search-panel">
          <div>
            <p className="eyebrow">100 financial calculators</p>
            <h2 id="finance-search-heading">What are you planning?</h2>
            <p>
              Search by goal, like “mortgage”, “retirement” or “break even”.
              Every calculator runs locally in this browser.
            </p>
          </div>
          <div className="finance-search-controls">
            <label className="finance-search-input">
              <Search size={17} aria-hidden="true" />
              <span className="sr-only">Search finance calculators</span>
              <input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search 100 finance calculators…"
              />
            </label>
            <div className="chip-row" aria-label="Filter by finance category">
              <button
                type="button"
                className={topic === "all" ? "chip is-active" : "chip"}
                onClick={() => setTopic("all")}
                aria-pressed={topic === "all"}
              >
                All {tools.length}
              </button>
              {groups.map((group) => (
                <button
                  key={group.id}
                  type="button"
                  className={topic === group.id ? "chip is-active" : "chip"}
                  onClick={() => setTopic(group.id)}
                  aria-pressed={topic === group.id}
                >
                  {group.name} {group.count}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section
        className="category-section"
        aria-labelledby="popular-finance-heading"
      >
        <div className="finance-section-head">
          <div>
            <p className="eyebrow">Popular starting points</p>
            <h2 id="popular-finance-heading">Common money questions</h2>
          </div>
          <Sparkles size={19} aria-hidden="true" />
        </div>
        <div className="finance-mini-grid">
          {popularTools.map((tool) => (
            <FinanceMiniCard key={tool.id} tool={tool} icon="popular" />
          ))}
        </div>
      </section>

      {(favoriteTools.length > 0 || recentTools.length > 0) && (
        <section
          className="category-section"
          aria-labelledby="personal-finance-heading"
        >
          <div className="finance-section-head">
            <div>
              <p className="eyebrow">On this device</p>
              <h2 id="personal-finance-heading">
                Favorites and recent calculators
              </h2>
            </div>
          </div>
          <div className="finance-personal-grid">
            <div>
              <h3>
                <Heart size={16} aria-hidden="true" /> Favorites
              </h3>
              {favoriteTools.length > 0 ? (
                <div className="finance-mini-grid">
                  {favoriteTools.map((tool) => (
                    <FinanceMiniCard
                      key={tool.id}
                      tool={tool}
                      icon="favorite"
                    />
                  ))}
                </div>
              ) : (
                <p className="muted small">
                  No finance calculators favorited yet.
                </p>
              )}
            </div>
            <div>
              <h3>
                <Clock3 size={16} aria-hidden="true" /> Recently used
              </h3>
              {recentTools.length > 0 ? (
                <div className="finance-mini-grid">
                  {recentTools.map((tool) => (
                    <FinanceMiniCard key={tool.id} tool={tool} icon="recent" />
                  ))}
                </div>
              ) : (
                <p className="muted small">
                  Open a calculator and it will appear here.
                </p>
              )}
            </div>
          </div>
        </section>
      )}

      <section
        className="category-section"
        aria-labelledby="finance-collections-heading"
      >
        <div className="finance-section-head">
          <div>
            <p className="eyebrow">Collections</p>
            <h2 id="finance-collections-heading">Work through a money topic</h2>
          </div>
        </div>
        <div className="finance-collection-grid">
          {COLLECTIONS.map((collection) => {
            const items = collection.ids
              .map((id) => byId.get(id))
              .filter((tool): tool is FinanceToolLink => Boolean(tool));
            if (items.length === 0) return null;
            return (
              <article
                className="panel panel-flat finance-collection"
                key={collection.title}
              >
                <h3>{collection.title}</h3>
                <p>{collection.description}</p>
                <ul>
                  {items.map((tool) => (
                    <li key={tool.id}>
                      <Link href={`/finance/${tool.slug}`}>
                        {tool.name}
                        <ArrowRight size={13} aria-hidden="true" />
                      </Link>
                    </li>
                  ))}
                </ul>
              </article>
            );
          })}
        </div>
      </section>

      <section
        className="category-section"
        aria-labelledby="finance-tools-heading"
      >
        <div className="finance-section-head">
          <div>
            <p className="eyebrow">All calculators</p>
            <h2 id="finance-tools-heading">
              {query || topic !== "all"
                ? `${filtered.length} matching calculators`
                : "Browse the full finance toolkit"}
            </h2>
          </div>
        </div>
        {filtered.length > 0 ? (
          <div className="finance-tool-grid">
            {filtered.map((tool) => (
              <Link
                href={`/finance/${tool.slug}`}
                className="finance-tool-card"
                key={tool.id}
              >
                <span className="finance-tool-card-icon" aria-hidden="true">
                  <Calculator size={18} />
                </span>
                <span>
                  <strong>{tool.name}</strong>
                  <small>{tool.topicName}</small>
                  <span>{tool.description}</span>
                </span>
                <ArrowRight size={16} aria-hidden="true" />
              </Link>
            ))}
          </div>
        ) : (
          <div className="panel panel-flat">
            <p>
              No finance calculator matches “{query}” in this category. Try a
              broader term or clear the filters.
            </p>
          </div>
        )}
      </section>

      <section
        className="category-section"
        aria-labelledby="finance-learn-heading"
      >
        <div className="finance-section-head">
          <div>
            <p className="eyebrow">Related education</p>
            <h2 id="finance-learn-heading">Read before you rely on a number</h2>
          </div>
          <BookOpen size={19} aria-hidden="true" />
        </div>
        <div className="finance-learn-grid">
          {LEARN.map((item) => (
            <details
              className="panel panel-flat finance-learn"
              key={item.title}
            >
              <summary>{item.title}</summary>
              <p>{item.body}</p>
            </details>
          ))}
        </div>
      </section>
    </div>
  );
}

function FinanceMiniCard({
  tool,
  icon,
}: {
  tool: FinanceToolLink;
  icon: "popular" | "favorite" | "recent";
}) {
  return (
    <Link href={`/finance/${tool.slug}`} className="finance-mini-card">
      {icon === "favorite" ? (
        <Heart size={15} aria-hidden="true" />
      ) : icon === "recent" ? (
        <Clock3 size={15} aria-hidden="true" />
      ) : (
        <Calculator size={15} aria-hidden="true" />
      )}
      <span>{tool.name}</span>
      <ArrowRight size={14} aria-hidden="true" />
    </Link>
  );
}
