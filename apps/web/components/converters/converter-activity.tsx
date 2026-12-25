"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Clock3, Star } from "lucide-react";
import { readFavorites, readRecents } from "@/lib/local-store";

type ConverterLink = {
  id: string;
  name: string;
  href: string;
};

export function ConverterActivity({ tools }: { tools: ConverterLink[] }) {
  const [favoriteIds, setFavoriteIds] = useState<string[]>([]);
  const [recentIds, setRecentIds] = useState<string[]>([]);

  useEffect(() => {
    setFavoriteIds(readFavorites());
    setRecentIds(readRecents());
  }, []);

  const byId = new Map(tools.map((tool) => [tool.id, tool]));
  const favorites = favoriteIds
    .map((id) => byId.get(id))
    .filter(Boolean) as ConverterLink[];
  const recents = recentIds
    .map((id) => byId.get(id))
    .filter(Boolean) as ConverterLink[];

  return (
    <section
      className="category-section"
      aria-labelledby="converter-activity-heading"
    >
      <div className="row-between" style={{ marginBottom: 12 }}>
        <div>
          <p className="eyebrow">Your workspace</p>
          <h2 id="converter-activity-heading" style={{ marginTop: 4 }}>
            Favorites and recent converters
          </h2>
        </div>
        <Link href="/favorites" className="button button-ghost button-small">
          Manage
        </Link>
      </div>
      <div className="converter-activity-grid">
        <div className="panel panel-flat">
          <h3>
            <Star size={16} aria-hidden="true" /> Favorites
          </h3>
          {favorites.length > 0 ? (
            <div className="row" style={{ flexWrap: "wrap", gap: 8 }}>
              {favorites.slice(0, 8).map((tool) => (
                <Link key={tool.id} href={tool.href} className="chip">
                  {tool.name}
                </Link>
              ))}
            </div>
          ) : (
            <p className="muted small">
              No favorite converters yet. Use the favorite button on any
              converter page.
            </p>
          )}
        </div>
        <div className="panel panel-flat">
          <h3>
            <Clock3 size={16} aria-hidden="true" /> Recently used
          </h3>
          {recents.length > 0 ? (
            <div className="row" style={{ flexWrap: "wrap", gap: 8 }}>
              {recents.slice(0, 8).map((tool) => (
                <Link key={tool.id} href={tool.href} className="chip">
                  {tool.name}
                </Link>
              ))}
            </div>
          ) : (
            <p className="muted small">
              Recent converters appear here after you use one. History stays on
              this device.
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
