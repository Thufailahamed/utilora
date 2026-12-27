"use client";

import { useState } from "react";
import { Tv } from "lucide-react";
import type { TitleCard } from "@utilora/watch-core";
import { ToolShell } from "@/components/watch/ToolShell";
import { PosterCard } from "@/components/watch/PosterCard";

const PROVIDERS = [
  { slug: "netflix", name: "Netflix" },
  { slug: "amazon-prime", name: "Amazon Prime Video" },
  { slug: "apple-tv", name: "Apple TV" },
  { slug: "max", name: "Max" },
  { slug: "disney-plus", name: "Disney+" },
  { slug: "hulu", name: "Hulu" },
  { slug: "crunchyroll", name: "Crunchyroll" },
];

export default function SubscriptionsExplorerPage() {
  const [provider, setProvider] = useState("netflix");
  const [region, setRegion] = useState("US");
  const [items, setItems] = useState<TitleCard[]>([]);
  const [searched, setSearched] = useState(false);

  async function explore() {
    setSearched(true);
    const res = await fetch(
      `/api/watch/discover?provider=${encodeURIComponent(provider)}&region=${encodeURIComponent(region)}&limit=12`,
    );
    if (res.ok) {
      const d = (await res.json()) as { items: TitleCard[] };
      setItems(d.items);
    }
  }

  return (
    <ToolShell
      title="Streaming Subscription Explorer"
      description="Explore verified titles available on your active streaming subscriptions by country."
    >
      <div className="flex flex-wrap items-end gap-4 rounded-2xl border border-white/10 bg-[#151619] p-6">
        <div className="flex-1 min-w-[180px]">
          <label className="mb-1.5 block text-xs text-[#acadb1]">
            Subscription Service
          </label>
          <select
            value={provider}
            onChange={(e) => setProvider(e.target.value)}
            className="w-full rounded-lg border border-white/15 bg-[#090a0c] px-3 py-2 text-sm text-white"
          >
            {PROVIDERS.map((p) => (
              <option key={p.slug} value={p.slug}>
                {p.name}
              </option>
            ))}
          </select>
        </div>
        <div className="w-40">
          <label className="mb-1.5 block text-xs text-[#acadb1]">Country</label>
          <select
            value={region}
            onChange={(e) => setRegion(e.target.value)}
            className="w-full rounded-lg border border-white/15 bg-[#090a0c] px-3 py-2 text-sm text-white"
          >
            <option value="US">United States</option>
            <option value="LK">Sri Lanka</option>
            <option value="IN">India</option>
            <option value="GB">United Kingdom</option>
          </select>
        </div>
        <button
          type="button"
          onClick={() => void explore()}
          className="uw-btn uw-btn-primary"
        >
          <Tv className="h-4 w-4" /> Explore Titles
        </button>
      </div>

      {searched && items.length === 0 ? (
        <div className="rounded-xl border border-white/10 bg-[#151619] p-6 text-sm text-[#acadb1]">
          No verified availability records for <strong>{provider}</strong> in{" "}
          <strong>{region}</strong> yet. Live multi-country availability
          requires Watchmode commercial API activation.
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
          {items.map((item) => (
            <PosterCard key={item.id} item={item} />
          ))}
        </div>
      )}
    </ToolShell>
  );
}
