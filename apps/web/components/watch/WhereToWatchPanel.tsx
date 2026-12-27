"use client";

import { useState } from "react";
import { Globe, ExternalLink, Clock } from "lucide-react";
import { ProviderBadge } from "./ProviderBadge";

interface AvailabilityItem {
  provider_slug: string;
  provider_name: string;
  monetization_type: string;
  deep_link: string;
  is_affiliate: number;
  verified_at: string;
}

const REGIONS = [
  { code: "US", label: "United States" },
  { code: "LK", label: "Sri Lanka" },
  { code: "IN", label: "India" },
  { code: "GB", label: "United Kingdom" },
  { code: "JP", label: "Japan" },
  { code: "CA", label: "Canada" },
  { code: "DE", label: "Germany" },
  { code: "FR", label: "France" },
];

export function WhereToWatchPanel({
  titleId,
  initialRegion = "US",
  initialItems,
}: {
  titleId: string;
  initialRegion?: string;
  initialItems: AvailabilityItem[];
}) {
  const [region, setRegion] = useState(initialRegion);
  const [items, setItems] = useState<AvailabilityItem[]>(initialItems);
  const [loading, setLoading] = useState(false);

  async function handleRegionChange(nextRegion: string) {
    setRegion(nextRegion);
    setLoading(true);
    try {
      const res = await fetch(
        `/api/watch/availability?titleId=${encodeURIComponent(titleId)}&region=${encodeURIComponent(nextRegion)}`,
      );
      if (res.ok) {
        const data = (await res.json()) as { items: AvailabilityItem[] };
        setItems(data.items);
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="rounded-xl border border-white/10 bg-zinc-900/60 p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-base font-semibold text-white">
            <Globe className="h-4 w-4 text-amber-400" /> Where to Watch
          </h2>
          <p className="text-xs text-zinc-400">
            Verified legal streaming, rental, and purchase availability by
            country.
          </p>
        </div>

        <select
          aria-label="Select streaming region"
          value={region}
          onChange={(e) => handleRegionChange(e.target.value)}
          className="rounded-lg border border-white/10 bg-zinc-950 px-3 py-1.5 text-xs font-medium text-white focus:border-amber-400 focus:outline-none"
        >
          {REGIONS.map((r) => (
            <option key={r.code} value={r.code}>
              {r.label} ({r.code})
            </option>
          ))}
        </select>
      </div>

      {loading ? (
        <div className="h-14 animate-pulse rounded-lg bg-white/5" />
      ) : items.length === 0 ? (
        <div className="rounded-lg border border-dashed border-white/10 bg-black/20 p-4 text-xs text-zinc-400">
          No verified streaming availability recorded for{" "}
          <strong>{region}</strong> yet. ZappyKit Watch never assumes global
          availability or fabricates streaming links.
        </div>
      ) : (
        <div className="space-y-3">
          <div className="flex flex-wrap gap-2.5">
            {items.map((item) => (
              <a
                key={`${item.provider_slug}-${item.monetization_type}`}
                href={item.deep_link}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-xs text-white transition hover:border-amber-400/50 hover:bg-white/10"
              >
                <ProviderBadge
                  name={item.provider_name}
                  monetizationType={item.monetization_type}
                />
                <ExternalLink className="h-3 w-3 text-zinc-400" />
              </a>
            ))}
          </div>
          <p className="flex items-center gap-1.5 text-[11px] text-zinc-500">
            <Clock className="h-3 w-3" /> Last verified:{" "}
            {items[0]?.verified_at.slice(0, 10)}
          </p>
        </div>
      )}
    </section>
  );
}
