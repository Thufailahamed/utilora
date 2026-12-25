"use client";

import { useDeferredValue, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Search, X } from "lucide-react";
import { WeightText } from "@/components/home/weight-text";
import { Glyph, type Tone } from "./glyph";

export type HubItem = {
  id: string;
  label: string;
  href: string;
  /** Extra words the filter looks at. */
  words?: string;
  mark?: string;
};
export type HubGroup = {
  id: string;
  title: string;
  description: string;
  tone: Tone;
  items: HubItem[];
};

/** Everything a category offers, in groups, with a filter that narrows it. */
export function HubIndex({
  title,
  description,
  placeholder,
  noun,
  groups,
}: {
  title: string;
  description: string;
  placeholder: string;
  /** Plural, for the count and the empty state. */
  noun: string;
  groups: HubGroup[];
}) {
  const [query, setQuery] = useState("");
  const wanted = useDeferredValue(query);
  const shown = useMemo(() => {
    const words = wanted.toLowerCase().split(/\s+/).filter(Boolean);
    if (!words.length) return groups;
    return groups
      .map((group) => ({
        ...group,
        items: group.items.filter((item) => {
          const text =
            `${item.label} ${item.words ?? ""} ${group.title}`.toLowerCase();
          return words.every((word) => text.includes(word));
        }),
      }))
      .filter((group) => group.items.length);
  }, [groups, wanted]);
  const count = shown.reduce((sum, group) => sum + group.items.length, 0);

  return (
    <section className="im-catalog hb-index" aria-labelledby="hub-index">
      <div className="ut-head">
        <h2 id="hub-index">
          <WeightText>{title}</WeightText>
        </h2>
        <p>{description}</p>
      </div>
      <div className="hb-find">
        <Search aria-hidden="true" />
        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={placeholder}
          aria-label={`Filter ${noun}`}
          autoComplete="off"
          spellCheck={false}
        />
        <span role="status">
          {count} {noun}
        </span>
        {query && (
          <button
            type="button"
            aria-label="Clear filter"
            onClick={() => setQuery("")}
          >
            <X aria-hidden="true" />
          </button>
        )}
      </div>
      {shown.map((group) => (
        <section
          key={group.id}
          className="im-group"
          aria-labelledby={`group-${group.id}`}
        >
          <div className="im-group-head">
            <h3 id={`group-${group.id}`}>
              {group.title} <span>{group.items.length}</span>
            </h3>
            <p>{group.description}</p>
          </div>
          <ul data-plain={group.items[0]?.mark ? undefined : ""}>
            {group.items.map((item) => (
              <li key={item.id}>
                <Link href={item.href} className="im-tool" prefetch={false}>
                  {item.mark && <Glyph mark={item.mark} tone={group.tone} />}
                  <span>{item.label}</span>
                  <ArrowUpRight className="im-out" aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
      {!count && (
        <p className="hb-none">
          Nothing here matches that. Try a shorter word, or{" "}
          <Link href={`/search?q=${encodeURIComponent(wanted.slice(0, 80))}`}>
            search every tool
          </Link>
          .
        </p>
      )}
    </section>
  );
}
