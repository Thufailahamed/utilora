"use client";

import { useEffect, useState } from "react";
import { Scale } from "lucide-react";
import type { TitleCard } from "@utilora/watch-core";

export default function ComparePage() {
  const [titles, setTitles] = useState<TitleCard[]>([]);
  const [leftSlug, setLeftSlug] = useState("");
  const [rightSlug, setRightSlug] = useState("");

  useEffect(() => {
    fetch("/api/watch/discover?limit=24")
      .then((r) => r.json())
      .then((d: { items: TitleCard[] }) => {
        setTitles(d.items);
        if (d.items[0]) setLeftSlug(d.items[0].slug);
        if (d.items[1]) setRightSlug(d.items[1].slug);
      });
  }, []);

  const left = titles.find((t) => t.slug === leftSlug);
  const right = titles.find((t) => t.slug === rightSlug);

  return (
    <div className="space-y-8">
      <div>
        <h1 className="flex items-center gap-2 font-serif text-3xl font-bold text-white">
          <Scale className="h-7 w-7 text-amber-400" /> Movie & Series Comparison
        </h1>
        <p className="mt-1 text-sm text-zinc-400">
          Compare two titles side-by-side on ratings, runtime, language, and
          format.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <select
          value={leftSlug}
          onChange={(e) => setLeftSlug(e.target.value)}
          className="rounded-lg border border-white/10 bg-zinc-950 px-3 py-2.5 text-sm text-white"
        >
          {titles.map((t) => (
            <option key={t.id} value={t.slug}>
              {t.title}
            </option>
          ))}
        </select>
        <select
          value={rightSlug}
          onChange={(e) => setRightSlug(e.target.value)}
          className="rounded-lg border border-white/10 bg-zinc-950 px-3 py-2.5 text-sm text-white"
        >
          {titles.map((t) => (
            <option key={t.id} value={t.slug}>
              {t.title}
            </option>
          ))}
        </select>
      </div>

      {left && right ? (
        <div className="overflow-hidden rounded-xl border border-white/10 bg-zinc-900/60">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-white/10 bg-white/[0.03] text-xs uppercase text-zinc-400">
              <tr>
                <th className="p-4">Metric</th>
                <th className="p-4 text-white">{left.title}</th>
                <th className="p-4 text-white">{right.title}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10 text-zinc-300">
              <tr>
                <td className="p-4 text-zinc-400">Format</td>
                <td className="p-4 uppercase">{left.media_type}</td>
                <td className="p-4 uppercase">{right.media_type}</td>
              </tr>
              <tr>
                <td className="p-4 text-zinc-400">Release Year</td>
                <td className="p-4">{left.release_year ?? "TBA"}</td>
                <td className="p-4">{right.release_year ?? "TBA"}</td>
              </tr>
              <tr>
                <td className="p-4 text-zinc-400">Rating</td>
                <td className="p-4 text-amber-400 font-semibold">
                  {left.vote_average.toFixed(1)}/10
                </td>
                <td className="p-4 text-amber-400 font-semibold">
                  {right.vote_average.toFixed(1)}/10
                </td>
              </tr>
              <tr>
                <td className="p-4 text-zinc-400">Runtime</td>
                <td className="p-4">
                  {left.runtime_minutes ? `${left.runtime_minutes} min` : "—"}
                </td>
                <td className="p-4">
                  {right.runtime_minutes ? `${right.runtime_minutes} min` : "—"}
                </td>
              </tr>
              <tr>
                <td className="p-4 text-zinc-400">Language</td>
                <td className="p-4 uppercase">{left.original_language}</td>
                <td className="p-4 uppercase">{right.original_language}</td>
              </tr>
            </tbody>
          </table>
        </div>
      ) : null}
    </div>
  );
}
