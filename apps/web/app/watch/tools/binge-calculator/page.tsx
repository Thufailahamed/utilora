"use client";

import { useState } from "react";
import { Clock } from "lucide-react";

export default function BingeCalculatorPage() {
  const [episodes, setEpisodes] = useState(16);
  const [avgMinutes, setAvgMinutes] = useState(52);
  const [hoursPerDay, setHoursPerDay] = useState(2);

  const totalMinutes = episodes * avgMinutes;
  const totalHours = totalMinutes / 60;
  const days = totalHours / Math.max(0.5, hoursPerDay);

  return (
    <div className="mx-auto max-w-2xl space-y-8">
      <div>
        <h1 className="flex items-center gap-2 font-serif text-3xl font-bold text-white">
          <Clock className="h-7 w-7 text-amber-400" /> Binge Time Calculator
        </h1>
        <p className="mt-1 text-sm text-zinc-400">
          Calculate exactly how long it takes to finish a television or anime
          series.
        </p>
      </div>

      <div className="grid gap-4 rounded-xl border border-white/10 bg-zinc-900/60 p-6 sm:grid-cols-3">
        <div>
          <label className="mb-1 block text-xs text-zinc-400">
            Total Episodes
          </label>
          <input
            type="number"
            min={1}
            value={episodes}
            onChange={(e) => setEpisodes(Number(e.target.value))}
            className="w-full rounded-lg border border-white/10 bg-zinc-950 px-3 py-2 text-sm text-white"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs text-zinc-400">
            Avg Minutes / Ep
          </label>
          <input
            type="number"
            min={1}
            value={avgMinutes}
            onChange={(e) => setAvgMinutes(Number(e.target.value))}
            className="w-full rounded-lg border border-white/10 bg-zinc-950 px-3 py-2 text-sm text-white"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs text-zinc-400">
            Watch Hours / Day
          </label>
          <input
            type="number"
            min={0.5}
            step={0.5}
            value={hoursPerDay}
            onChange={(e) => setHoursPerDay(Number(e.target.value))}
            className="w-full rounded-lg border border-white/10 bg-zinc-950 px-3 py-2 text-sm text-white"
          />
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-amber-400/30 bg-amber-400/10 p-5">
          <p className="text-2xl font-bold text-white">
            {totalHours.toFixed(1)} hrs
          </p>
          <p className="text-xs text-amber-300">Total Watch Time</p>
        </div>
        <div className="rounded-xl border border-white/10 bg-zinc-900/60 p-5">
          <p className="text-2xl font-bold text-white">{totalMinutes} min</p>
          <p className="text-xs text-zinc-400">Total Minutes</p>
        </div>
        <div className="rounded-xl border border-white/10 bg-zinc-900/60 p-5">
          <p className="text-2xl font-bold text-white">
            {Math.ceil(days)} days
          </p>
          <p className="text-xs text-zinc-400">At {hoursPerDay}h/day pace</p>
        </div>
      </div>
    </div>
  );
}
