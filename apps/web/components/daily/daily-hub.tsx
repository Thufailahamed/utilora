"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  ArrowRight,
  CalendarDays,
  Clock3,
  Flame,
  Heart,
  Search,
  ShoppingBasket,
  Sparkles,
  Timer,
} from "lucide-react";
import { readFavorites, readRecents } from "@/lib/local-store";
import { DAILY_EDUCATION, DAILY_COLLECTIONS } from "@/lib/daily-content";
import { cx } from "@/components/ui/primitives";

export type DailyToolLink = {
  id: string;
  name: string;
  slug: string;
  description: string;
  topic: string;
  topicName: string;
  href: string;
};

export type DailyGroupLink = {
  id: string;
  name: string;
  description: string;
  count: number;
};

type DailyHubProps = {
  tools: DailyToolLink[];
  groups: DailyGroupLink[];
  reused: { id: string; label: string; description: string; href: string }[];
};

const POPULAR_IDS = [
  "online_stopwatch",
  "countdown_timer",
  "pomodoro_timer",
  "todo_list",
  "shopping_list",
  "weekly_meal_planner",
  "travel_packing_checklist",
  "weighted_decision_matrix",
  "habit_tracker",
  "household_inventory_tracker",
];

const QUICK_TIMERS = [
  { label: "Stopwatch", href: "/daily/online-stopwatch" },
  { label: "5 min", href: "/daily/countdown-timer" },
  { label: "Pomodoro", href: "/daily/pomodoro-timer" },
  { label: "Intervals", href: "/daily/interval-timer" },
  { label: "Kitchen", href: "/daily/kitchen-timer" },
];

function useLiveClock() {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    setNow(new Date());
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);
  return now;
}

export function DailyHub({ tools, groups, reused }: DailyHubProps) {
  const [query, setQuery] = useState("");
  const [topic, setTopic] = useState("all");
  const [favorites, setFavorites] = useState<string[]>([]);
  const [recents, setRecents] = useState<string[]>([]);
  const now = useLiveClock();

  useEffect(() => {
    setFavorites(readFavorites());
    setRecents(readRecents());
  }, []);

  const all = useMemo(
    () => [
      ...tools,
      ...reused.map((entry) => ({
        id: entry.id,
        name: entry.label,
        slug: entry.href.split("/").pop() ?? entry.id,
        description: entry.description,
        topic: "travel",
        topicName: "Travel",
        href: entry.href,
      })),
    ],
    [tools, reused],
  );
  const byId = useMemo(
    () => new Map(all.map((tool) => [tool.id, tool])),
    [all],
  );

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return all.filter((tool) => {
      if (topic !== "all" && tool.topic !== topic) return false;
      if (!needle) return true;
      return `${tool.name} ${tool.description} ${tool.topicName}`
        .toLowerCase()
        .includes(needle);
    });
  }, [all, query, topic]);

  const grouped = useMemo(() => {
    const map = new Map<string, DailyToolLink[]>();
    for (const tool of filtered)
      map.set(tool.topic, [...(map.get(tool.topic) ?? []), tool]);
    return [...map.entries()];
  }, [filtered]);

  const favoriteTools = favorites
    .map((id) => byId.get(id))
    .filter((tool): tool is DailyToolLink => Boolean(tool));
  const recentTools = recents
    .map((id) => byId.get(id))
    .filter((tool): tool is DailyToolLink => Boolean(tool));
  const popular = POPULAR_IDS.map((id) => byId.get(id)).filter(
    (tool): tool is DailyToolLink => Boolean(tool),
  );

  return (
    <div className="daily-hub">
      <section className="daily-hub-hero" aria-labelledby="daily-hero-title">
        <div>
          <p className="eyebrow">ZappyKit Daily</p>
          <h2 id="daily-hero-title">Everything for today, in one place</h2>
          <p className="muted">
            {all.length} everyday utilities for time, plans, lists, travel,
            home, cooking and family. Everything runs locally and saves on your
            device.
          </p>
          <div className="daily-hub-clock" aria-live="off">
            <Clock3 size={18} aria-hidden="true" />
            <strong>
              {now
                ? now.toLocaleTimeString(undefined, {
                    hour: "2-digit",
                    minute: "2-digit",
                    second: "2-digit",
                  })
                : "—"}
            </strong>
            <span>
              {now
                ? now.toLocaleDateString(undefined, {
                    weekday: "long",
                    year: "numeric",
                    month: "long",
                    day: "numeric",
                  })
                : "Today"}
            </span>
          </div>
        </div>
        <div className="daily-hub-quick" aria-label="Quick timers">
          <h3>
            <Timer size={16} aria-hidden="true" /> Quick timers
          </h3>
          <div className="daily-chips">
            {QUICK_TIMERS.map((timer) => (
              <Link key={timer.href} href={timer.href} className="chip">
                {timer.label}
              </Link>
            ))}
          </div>
          <Link
            href="/daily/dashboard"
            className="button button-primary button-small"
          >
            Open your daily dashboard{" "}
            <ArrowRight size={14} aria-hidden="true" />
          </Link>
        </div>
      </section>

      <div className="daily-hub-search">
        <label className="daily-search">
          <Search size={16} aria-hidden="true" />
          <span className="sr-only">Search everyday utilities</span>
          <input
            type="search"
            placeholder="Search timers, planners, lists, calculators…"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </label>
        <div className="daily-chips" role="group" aria-label="Filter by group">
          <button
            type="button"
            className={cx("chip", topic === "all" && "chip-active")}
            onClick={() => setTopic("all")}
            aria-pressed={topic === "all"}
          >
            All
          </button>
          {groups.map((group) => (
            <button
              key={group.id}
              type="button"
              className={cx("chip", topic === group.id && "chip-active")}
              onClick={() => setTopic(group.id)}
              aria-pressed={topic === group.id}
            >
              {group.name} <span className="chip-count">{group.count}</span>
            </button>
          ))}
        </div>
      </div>

      {(favoriteTools.length > 0 || recentTools.length > 0) && (
        <div className="daily-hub-personal">
          {favoriteTools.length > 0 && (
            <section>
              <h3>
                <Heart size={15} aria-hidden="true" /> Favorites
              </h3>
              <div className="daily-chips">
                {favoriteTools.slice(0, 8).map((tool) => (
                  <Link key={tool.id} href={tool.href} className="chip">
                    {tool.name}
                  </Link>
                ))}
              </div>
            </section>
          )}
          {recentTools.length > 0 && (
            <section>
              <h3>
                <Clock3 size={15} aria-hidden="true" /> Recently used
              </h3>
              <div className="daily-chips">
                {recentTools.slice(0, 8).map((tool) => (
                  <Link key={tool.id} href={tool.href} className="chip">
                    {tool.name}
                  </Link>
                ))}
              </div>
            </section>
          )}
        </div>
      )}

      {!query && topic === "all" && (
        <>
          <section
            className="daily-hub-section"
            aria-labelledby="daily-popular"
          >
            <h3 id="daily-popular">
              <Flame size={16} aria-hidden="true" /> Popular right now
            </h3>
            <div className="daily-popular-grid">
              {popular.map((tool) => (
                <Link
                  key={tool.id}
                  href={tool.href}
                  className="daily-popular-card"
                >
                  <strong>{tool.name}</strong>
                  <span className="muted">{tool.description}</span>
                </Link>
              ))}
            </div>
          </section>

          <section
            className="daily-hub-section"
            aria-labelledby="daily-collections-title"
          >
            <h3 id="daily-collections-title">
              <Sparkles size={16} aria-hidden="true" /> Collections
            </h3>
            <div className="daily-collection-grid">
              {DAILY_COLLECTIONS.map((collection) => (
                <article key={collection.id} className="daily-collection-card">
                  <h4>{collection.label}</h4>
                  <p className="muted">{collection.description}</p>
                  <ul>
                    {collection.toolIds.map((toolId) => {
                      const tool = byId.get(toolId);
                      return tool ? (
                        <li key={toolId}>
                          <Link href={tool.href}>{tool.name}</Link>
                        </li>
                      ) : null;
                    })}
                  </ul>
                </article>
              ))}
            </div>
          </section>
        </>
      )}

      <section
        className="daily-hub-section"
        aria-labelledby="daily-all-tools"
        aria-live="polite"
      >
        <h3 id="daily-all-tools">
          {query || topic !== "all"
            ? `Matching utilities (${filtered.length})`
            : "Browse every utility"}
        </h3>
        {grouped.length === 0 ? (
          <p className="daily-empty">
            Nothing matches “{query}”. Try a shorter word like “timer” or
            “list”.
          </p>
        ) : (
          grouped.map(([topicId, entries]) => {
            const group = groups.find((item) => item.id === topicId);
            return (
              <div key={topicId} className="daily-hub-group">
                <h4>
                  {group?.name ?? topicId}{" "}
                  <span className="muted">({entries.length})</span>
                </h4>
                {group?.description && (
                  <p className="muted">{group.description}</p>
                )}
                <div className="daily-tool-grid">
                  {entries.map((tool) => (
                    <Link
                      key={tool.id}
                      href={tool.href}
                      className="daily-tool-card"
                    >
                      <strong>{tool.name}</strong>
                      <span>{tool.description}</span>
                      <span className="daily-tool-open">
                        Open <ArrowRight size={13} aria-hidden="true" />
                      </span>
                    </Link>
                  ))}
                </div>
              </div>
            );
          })
        )}
      </section>

      <section
        className="daily-hub-section daily-education"
        aria-labelledby="daily-education-title"
      >
        <h3 id="daily-education-title">
          <CalendarDays size={16} aria-hidden="true" /> Small ideas that make
          daily tools work better
        </h3>
        <div className="daily-education-grid">
          {DAILY_EDUCATION.map((article) => (
            <details key={article.title} className="daily-education-card">
              <summary>
                <strong>{article.title}</strong>
                <span className="muted">{article.minutes} min read</span>
              </summary>
              <p>{article.body}</p>
            </details>
          ))}
        </div>
      </section>

      <section
        className="daily-hub-section"
        aria-labelledby="daily-planning-collections"
      >
        <h3 id="daily-planning-collections">
          <ShoppingBasket size={16} aria-hidden="true" /> Planning collections
        </h3>
        <p className="muted">
          Personal collections are saved on this device. Open a tool and use its
          workspace to keep your own planning lists, or start from one of these:
        </p>
        <div className="daily-chips">
          <Link className="chip" href="/daily/weekly-planner">
            Weekly planning
          </Link>
          <Link className="chip" href="/daily/travel-packing-checklist">
            Travel packing
          </Link>
          <Link className="chip" href="/daily/household-inventory-tracker">
            Household inventory
          </Link>
          <Link className="chip" href="/daily/weekly-meal-planner">
            Meal planning
          </Link>
          <Link className="chip" href="/daily/wedding-planning-checklist">
            Wedding planning
          </Link>
          <Link className="chip" href="/daily/shopping-list">
            Shopping
          </Link>
        </div>
      </section>
    </div>
  );
}
