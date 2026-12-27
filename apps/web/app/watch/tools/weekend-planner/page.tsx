"use client";

import { useEffect, useState } from "react";
import { Calendar } from "lucide-react";
import type { TitleCard } from "@utilora/watch-core";
import { ToolShell } from "@/components/watch/ToolShell";

export default function WeekendPlannerPage() {
  const [pool, setPool] = useState<TitleCard[]>([]);
  const [friday, setFriday] = useState("");
  const [saturday, setSaturday] = useState("");
  const [sunday, setSunday] = useState("");

  useEffect(() => {
    fetch("/api/watch/discover?limit=12")
      .then((r) => r.json())
      .then((d: { items: TitleCard[] }) => {
        setPool(d.items);
        if (d.items[0]) setFriday(d.items[0].id);
        if (d.items[1]) setSaturday(d.items[1].id);
        if (d.items[2]) setSunday(d.items[2].id);
      });
  }, []);

  const totalMinutes = [friday, saturday, sunday]
    .map((id) => pool.find((t) => t.id === id)?.runtime_minutes ?? 0)
    .reduce((a, b) => a + b, 0);

  return (
    <ToolShell
      title="Weekend Watch Planner"
      description="Schedule your Friday night, Saturday evening, and Sunday afternoon lineup."
    >
      <div className="grid gap-4 sm:grid-cols-3">
        {[
          { label: "Friday Night", value: friday, set: setFriday },
          { label: "Saturday Evening", value: saturday, set: setSaturday },
          { label: "Sunday Matinee", value: sunday, set: setSunday },
        ].map((slot) => (
          <div
            key={slot.label}
            className="rounded-2xl border border-white/10 bg-[#151619] p-5 space-y-2"
          >
            <label className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#c2fb55]">
              <Calendar className="h-3.5 w-3.5" /> {slot.label}
            </label>
            <select
              value={slot.value}
              onChange={(e) => slot.set(e.target.value)}
              className="w-full rounded-lg border border-white/15 bg-[#090a0c] px-3 py-2 text-sm text-white"
            >
              {pool.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.title} ({t.runtime_minutes ?? 100}m)
                </option>
              ))}
            </select>
          </div>
        ))}
      </div>

      <div className="rounded-2xl border border-[#c2fb55]/30 bg-[#151619] p-5 text-sm text-white">
        Total Weekend Watch Time:{" "}
        <strong className="text-[#c2fb55]">
          {(totalMinutes / 60).toFixed(1)} hours
        </strong>{" "}
        ({totalMinutes} min)
      </div>
    </ToolShell>
  );
}
