"use client";

import { useState } from "react";
import { Sparkles, ThumbsUp, ThumbsDown } from "lucide-react";
import type { RecommendedTitle } from "@utilora/watch-core";
import { PosterCard } from "@/components/watch/PosterCard";

const MOODS = [
  "happy",
  "relaxed",
  "romantic",
  "emotional",
  "excited",
  "adventurous",
  "thought-provoking",
  "inspirational",
  "nostalgic",
  "suspenseful",
  "comforting",
  "mind-bending",
  "funny",
  "scary",
  "motivational",
  "family-friendly",
];

const PROVIDERS = [
  { slug: "netflix", label: "Netflix" },
  { slug: "amazon-prime", label: "Prime Video" },
  { slug: "disney-plus", label: "Disney+" },
  { slug: "apple-tv", label: "Apple TV" },
  { slug: "max", label: "Max" },
  { slug: "hulu", label: "Hulu" },
  { slug: "crunchyroll", label: "Crunchyroll" },
];

export default function MoodDiscoveryPage() {
  const [selectedMoods, setSelectedMoods] = useState<string[]>([
    "thought-provoking",
  ]);
  const [maxMinutes, setMaxMinutes] = useState<number>(150);
  const [company, setCompany] = useState<"alone" | "friends" | "family">(
    "alone",
  );
  const [languages, setLanguages] = useState<string[]>([]);
  const [providers, setProviders] = useState<string[]>([]);
  const [results, setResults] = useState<RecommendedTitle[]>([]);
  const [loading, setLoading] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [excluded, setExcluded] = useState<string[]>([]);

  function toggleItem(
    list: string[],
    setList: (v: string[]) => void,
    item: string,
  ) {
    setList(
      list.includes(item) ? list.filter((x) => x !== item) : [...list, item],
    );
  }

  async function findMatches(extraExcluded: string[] = excluded) {
    setLoading(true);
    setHasSearched(true);
    try {
      const res = await fetch("/api/watch/mood", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          moods: selectedMoods,
          maxMinutes,
          company,
          languages,
          providers,
          excludeTitleIds: extraExcluded,
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as { items: RecommendedTitle[] };
        setResults(data.items);
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-10">
      <div className="rounded-2xl border border-white/10 bg-gradient-to-br from-zinc-900 to-zinc-950 p-6 sm:p-10">
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-widest text-amber-400">
          <Sparkles className="h-3.5 w-3.5" /> Deterministic Mood Engine
        </span>
        <h1 className="mt-2 font-serif text-3xl font-bold text-white sm:text-4xl">
          Find Your Next Watch
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-zinc-400">
          Tell us how you&apos;re feeling, how much time you have, and
          who&apos;s watching. Zero paid LLM latency — instant, explainable
          recommendations.
        </p>

        <div className="mt-8 space-y-6">
          <div>
            <h2 className="mb-2.5 text-sm font-semibold text-white">
              1. How are you feeling today?
            </h2>
            <div className="flex flex-wrap gap-2">
              {MOODS.map((m) => {
                const active = selectedMoods.includes(m);
                return (
                  <button
                    key={m}
                    type="button"
                    onClick={() =>
                      toggleItem(selectedMoods, setSelectedMoods, m)
                    }
                    className={`rounded-full px-3.5 py-1.5 text-xs font-medium capitalize transition ${
                      active
                        ? "bg-amber-400 text-zinc-950"
                        : "border border-white/10 bg-white/5 text-zinc-300 hover:bg-white/10"
                    }`}
                  >
                    {m.replace(/-/g, " ")}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid gap-6 sm:grid-cols-3">
            <div>
              <h2 className="mb-2 text-sm font-semibold text-white">
                2. How much time do you have?
              </h2>
              <select
                value={maxMinutes}
                onChange={(e) => setMaxMinutes(Number(e.target.value))}
                className="w-full rounded-lg border border-white/10 bg-zinc-950 px-3 py-2 text-xs text-white"
              >
                <option value={30}>Quick watch (under 30 min)</option>
                <option value={90}>Under 90 minutes</option>
                <option value={120}>Under 2 hours</option>
                <option value={150}>Feature length (2.5 hours)</option>
                <option value={300}>No time limit</option>
              </select>
            </div>

            <div>
              <h2 className="mb-2 text-sm font-semibold text-white">
                3. Who are you watching with?
              </h2>
              <div className="flex gap-2">
                {(["alone", "friends", "family"] as const).map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setCompany(c)}
                    className={`flex-1 rounded-lg px-3 py-2 text-xs font-medium capitalize transition ${
                      company === c
                        ? "bg-amber-400 text-zinc-950"
                        : "border border-white/10 bg-zinc-950 text-zinc-300"
                    }`}
                  >
                    {c}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <h2 className="mb-2 text-sm font-semibold text-white">
                4. Preferred languages
              </h2>
              <div className="flex flex-wrap gap-1.5">
                {["en", "ko", "ja", "ta", "ml", "fr"].map((lang) => (
                  <button
                    key={lang}
                    type="button"
                    onClick={() => toggleItem(languages, setLanguages, lang)}
                    className={`rounded-md px-2.5 py-1.5 text-xs uppercase ${
                      languages.includes(lang)
                        ? "bg-amber-400 text-zinc-950 font-semibold"
                        : "border border-white/10 bg-zinc-950 text-zinc-300"
                    }`}
                  >
                    {lang}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div>
            <h2 className="mb-2 text-sm font-semibold text-white">
              5. Your streaming subscriptions (optional)
            </h2>
            <div className="flex flex-wrap gap-2">
              {PROVIDERS.map((p) => (
                <button
                  key={p.slug}
                  type="button"
                  onClick={() => toggleItem(providers, setProviders, p.slug)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium ${
                    providers.includes(p.slug)
                      ? "bg-emerald-400/20 border border-emerald-400/50 text-emerald-300"
                      : "border border-white/10 bg-white/5 text-zinc-300"
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={() => findMatches()}
            disabled={loading}
            className="rounded-lg bg-amber-400 px-6 py-3 text-sm font-semibold text-zinc-950 transition hover:bg-amber-300 disabled:opacity-50"
          >
            {loading ? "Scoring catalog..." : "Find My Next Watch"}
          </button>
        </div>
      </div>

      {hasSearched ? (
        <section className="space-y-4">
          <h2 className="text-xl font-semibold text-white">
            Recommended For You
          </h2>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {results.map((item) => (
              <div
                key={item.id}
                className="flex gap-4 rounded-xl border border-white/10 bg-zinc-900/60 p-4"
              >
                <div className="w-28 shrink-0">
                  <PosterCard item={item} />
                </div>
                <div className="flex flex-1 flex-col justify-between">
                  <div className="space-y-2">
                    <span className="inline-block rounded bg-amber-400/15 px-2 py-0.5 text-[11px] font-semibold text-amber-300">
                      Match Score: {item.matchScore}
                    </span>
                    <ul className="space-y-1 text-xs text-zinc-300">
                      {item.reasons.map((r) => (
                        <li key={r}>• {r}</li>
                      ))}
                    </ul>
                  </div>

                  <div className="flex items-center gap-2 pt-3">
                    <button
                      type="button"
                      title="More like this"
                      onClick={() => findMatches(excluded)}
                      className="inline-flex items-center gap-1 rounded border border-white/10 bg-white/5 px-2.5 py-1 text-[11px] text-zinc-300 hover:text-emerald-300"
                    >
                      <ThumbsUp className="h-3 w-3" /> Like
                    </button>
                    <button
                      type="button"
                      title="Not interested"
                      onClick={() => {
                        const next = [...excluded, item.id];
                        setExcluded(next);
                        findMatches(next);
                      }}
                      className="inline-flex items-center gap-1 rounded border border-white/10 bg-white/5 px-2.5 py-1 text-[11px] text-zinc-300 hover:text-rose-300"
                    >
                      <ThumbsDown className="h-3 w-3" /> Hide
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}
