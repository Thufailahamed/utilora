"use client";

import { useEffect, useState } from "react";
import { CalendarClock } from "lucide-react";
import type { TitleCard } from "@utilora/watch-core";

export default function MarathonPlannerPage() {
  const [titles, setTitles] = useState<TitleCard[]>([]);
  const [selected, setSelected] = useState<string[]>([]);
  const [breakMinutes, setBreakMinutes] = useState(15);

  useEffect(() => {
    fetch("/api/watch/discover?mediaType=movie&limit=12")
      .then((r) => r.json())
      .then((d: { items: TitleCard[] }) => setTitles(d.items));
  }, []);

  function toggle(id: string) {
    setSelected((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  }

  const chosen = titles.filter((t) => selected.includes(t.id));
  const totalRuntime = chosen.reduce(
    (s, t) => s + (t.runtime_minutes ?? 120),
    0,
  );
  const totalBreaks = Math.max(0, chosen.length - 1) * breakMinutes;
  const totalAll = totalRuntime + totalBreaks;

  return (
    <div className="space-y-8">
      <div>
        <h1 className="flex items-center gap-2 font-serif text-3xl font-bold text-white">
          <CalendarClock className="h-7 w-7 text-amber-400" /> Movie Marathon
          Planner
        </h1>
        <p className="mt-1 text-sm text-zinc-400">
          Select films and intermission length to calculate your marathon
          schedule.
        </p>
      </div>

      <div className="flex items-center gap-3 text-sm">
        <label className="text-zinc-300">
          Intermission between films (minutes):
        </label>
        <input
          type="number"
          min={0}
          max={60}
          value={breakMinutes}
          onChange={(e) => setBreakMinutes(Number(e.target.value))}
          className="w-20 rounded-lg border border-white/10 bg-zinc-950 px-3 py-1.5 text-white"
        />
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {titles.map((t) => {
          const active = selected.includes(t.id);
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => toggle(t.id)}
              className={`rounded-xl border p-4 text-left transition ${
                active
                  ? "border-amber-400 bg-amber-400/10"
                  : "border-white/10 bg-zinc-900/60 hover:bg-zinc-900"
              }`}
            >
              <p className="font-semibold text-white">{t.title}</p>
              <p className="text-xs text-zinc-400">
                {t.runtime_minutes ?? 120} min
              </p>
            </button>
          );
        })}
      </div>

      <div className="rounded-xl border border-amber-400/30 bg-zinc-900/80 p-6">
        <p className="text-sm text-zinc-300">
          Selected <strong>{chosen.length}</strong> films · Total runtime:{" "}
          <strong>{(totalAll / 60).toFixed(1)} hours</strong> ({totalAll}{" "}
          minutes including {totalBreaks}m breaks)
        </p>
      </div>
    </div>
  );
}
