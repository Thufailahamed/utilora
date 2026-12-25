"use client";

import Link from "next/link";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { ArrowRight, Clock3, Heart, Search, X } from "lucide-react";
import { readFavorites, readRecents } from "@/lib/local-store";
import { TopicIcon, ToolRows, tone, type RowTool } from "./rows";

const hit = (name: string, words: string[]) =>
  words.every((word) => name.toLowerCase().includes(word));

/** Calculators listed per topic; the topic page has the rest. */
const SHOWN = 6;

/**
 * Search and topic filter for the whole Finance or Calculators home. Matches replace the page
 * below; without a filter the page (children) and the full list are shown.
 */
export function FinanceFinder({
  tools,
  topics,
  category,
  noun,
  label,
  tryWords,
  children,
}: {
  tools: RowTool[];
  topics: { id: string; name: string; count: number }[];
  /** Slug of the category the topics belong to. */
  category: string;
  /** Follows the number of calculators, as in "104 finance calculators". */
  noun: string;
  label: string;
  /** Words to try when nothing matches. */
  tryWords: string;
  children: ReactNode;
}) {
  const [query, setQuery] = useState("");
  const [topic, setTopic] = useState("all");
  const [mine, setMine] = useState<{ saved: string[]; used: string[] }>({
    saved: [],
    used: [],
  });
  useEffect(() => {
    setMine({ saved: readFavorites(), used: readRecents() });
  }, []);
  const byId = useMemo(() => new Map(tools.map((t) => [t.id, t])), [tools]);
  const pick = (ids: string[]) =>
    ids.flatMap((id) => byId.get(id) ?? []).slice(0, 6);
  const saved = pick(mine.saved);
  const used = pick(mine.used);

  const needle = query.trim().toLowerCase();
  const filtered = needle !== "" || topic !== "all";
  const words = needle.split(/\s+/);
  const matches = tools
    .filter((t) => {
      if (topic !== "all" && t.topic !== topic) return false;
      const text =
        `${t.name} ${t.description} ${t.topicName} ${t.group ?? ""}`.toLowerCase();
      return words.every((word) => text.includes(word));
    })
    // Names that hold the words come before descriptions that do.
    .sort((a, b) => Number(hit(b.name, words)) - Number(hit(a.name, words)));
  const clear = () => {
    setQuery("");
    setTopic("all");
  };

  return (
    <>
      <section className="fin-find" aria-label="Find a calculator" id="find">
        <label className="fin-search">
          <Search size={20} aria-hidden="true" />
          <span className="sr-only">{label}</span>
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={`Search ${tools.length} ${noun}…`}
          />
        </label>
        <div className="fin-chips" role="group" aria-label="Filter by topic">
          <button
            type="button"
            aria-pressed={topic === "all"}
            onClick={() => setTopic("all")}
          >
            All
          </button>
          {topics.map((t) => (
            <button
              key={t.id}
              type="button"
              style={tone(t.id)}
              aria-pressed={topic === t.id}
              onClick={() => setTopic(topic === t.id ? "all" : t.id)}
            >
              {t.name}
            </button>
          ))}
        </div>
        {!filtered && (saved.length > 0 || used.length > 0) && (
          <div className="fin-mine">
            {[
              { name: "Your favorites", Icon: Heart, list: saved },
              { name: "Recently used", Icon: Clock3, list: used },
            ].map(
              ({ name, Icon, list }) =>
                list.length > 0 && (
                  <div key={name}>
                    <h2>
                      <Icon size={15} aria-hidden="true" /> {name}
                    </h2>
                    <ul>
                      {list.map((t) => (
                        <li key={t.id}>
                          <Link
                            href={`/${category}/${t.slug}`}
                            style={tone(t.topic)}
                          >
                            {t.name}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </div>
                ),
            )}
          </div>
        )}
      </section>

      {filtered ? (
        <section className="fin-part fin-found" aria-labelledby="fin-found">
          <div className="fin-head">
            <h2 id="fin-found" aria-live="polite">
              {matches.length === 1
                ? "1 calculator"
                : `${matches.length} calculators`}
              {topic !== "all" &&
                ` in ${topics.find((t) => t.id === topic)?.name}`}
            </h2>
            <button type="button" className="fin-link" onClick={clear}>
              <X size={16} aria-hidden="true" /> Show everything
            </button>
          </div>
          {matches.length > 0 ? (
            <ToolRows tools={matches} />
          ) : (
            <p className="fin-none">
              No calculator matches “{query}”
              {topic !== "all" && " in this topic"}. Try a broader word, such as
              {" " + tryWords}.
            </p>
          )}
        </section>
      ) : (
        <>
          {children}
          <section className="fin-part" aria-labelledby="fin-all">
            <div className="fin-head">
              <div>
                <h2 id="fin-all">
                  {tools.length}{" "}
                  {category === "finance" ? "financial calculators" : noun}
                </h2>
                <p>
                  The figure on each line is the answer to the example that the
                  calculator opens with.
                </p>
              </div>
            </div>
            {topics.map((t) => (
              <section
                key={t.id}
                className="fin-group"
                aria-labelledby={`fin-${t.id}`}
              >
                <h3 id={`fin-${t.id}`}>
                  <TopicIcon topic={t.id} />
                  <Link href={`/topics/${category}/${t.id}`}>
                    {t.name} <ArrowRight size={16} aria-hidden="true" />
                  </Link>
                </h3>
                <div>
                  <ToolRows
                    tools={tools
                      .filter((x) => x.topic === t.id)
                      .slice(0, SHOWN)}
                  />
                  {t.count > SHOWN && (
                    <Link
                      href={`/topics/${category}/${t.id}`}
                      className="fin-link"
                    >
                      {t.count - SHOWN} more in {t.name}
                      <ArrowRight size={16} aria-hidden="true" />
                    </Link>
                  )}
                </div>
              </section>
            ))}
          </section>
        </>
      )}
    </>
  );
}
