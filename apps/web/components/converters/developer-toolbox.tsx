"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Command, Search, Star, Clock3 } from "lucide-react";
import { readFavorites, readRecents } from "@/lib/local-store";

export type DeveloperCatalogItem = {
  id: string;
  label: string;
  group: string;
  groupName: string;
  toolId: string;
  toolName: string;
  toolHref: string;
  description: string;
  keywords: string[];
};

export function DeveloperToolbox({
  capabilities,
  apiHref = "/developers",
  mcpHref = "/developers/mcp",
}: {
  capabilities: DeveloperCatalogItem[];
  apiHref?: string;
  mcpHref?: string;
}) {
  const [query, setQuery] = useState("");
  const [group, setGroup] = useState("all");
  const [favoriteIds, setFavoriteIds] = useState<string[]>([]);
  const [recentIds, setRecentIds] = useState<string[]>([]);

  useEffect(() => {
    setFavoriteIds(readFavorites());
    setRecentIds(readRecents());
  }, []);

  const groups = useMemo(
    () => [
      ...new Map(
        capabilities.map((item) => [item.group, item.groupName]),
      ).entries(),
    ],
    [capabilities],
  );
  const filtered = useMemo(() => {
    const words = query.toLowerCase().split(/\s+/).filter(Boolean);
    return capabilities.filter((item) => {
      if (group !== "all" && item.group !== group) return false;
      if (!words.length) return true;
      const haystack = [
        item.label,
        item.groupName,
        item.toolName,
        item.description,
        ...item.keywords,
      ]
        .join(" ")
        .toLowerCase();
      return words.every((word) => haystack.includes(word));
    });
  }, [capabilities, group, query]);
  const byId = new Map(capabilities.map((item) => [item.id, item]));
  const favorites = favoriteIds
    .map((id) => byId.get(id))
    .filter(Boolean) as DeveloperCatalogItem[];
  const recents = recentIds
    .map((id) => byId.get(id))
    .filter(Boolean) as DeveloperCatalogItem[];

  return (
    <section
      className="category-section"
      aria-labelledby="developer-toolbox-heading"
    >
      <div className="row-between" style={{ marginBottom: 12 }}>
        <div>
          <p className="eyebrow">Developer toolbox</p>
          <h2 id="developer-toolbox-heading" style={{ marginTop: 4 }}>
            Search 120 developer capabilities
          </h2>
        </div>
        <span className="chip">{filtered.length} shown</span>
      </div>

      <div className="developer-toolbox-search">
        <Search size={18} aria-hidden="true" />
        <label htmlFor="developer-toolbox-query" className="sr-only">
          Search developer tools
        </label>
        <input
          id="developer-toolbox-query"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Try JSON schema, subnet, cron, base64, CSS gradient, OpenAPI…"
          autoComplete="off"
        />
      </div>

      <div className="row" style={{ flexWrap: "wrap", gap: 8, marginTop: 10 }}>
        <button
          type="button"
          className={`chip ${group === "all" ? "is-active" : ""}`}
          onClick={() => setGroup("all")}
        >
          All
        </button>
        {groups.map(([id, name]) => (
          <button
            key={id}
            type="button"
            className={`chip ${group === id ? "is-active" : ""}`}
            onClick={() => setGroup(id)}
          >
            {name}
          </button>
        ))}
      </div>

      {(favorites.length > 0 || recents.length > 0) && (
        <div className="converter-activity-grid" style={{ marginTop: 14 }}>
          <div className="panel panel-flat">
            <h3>
              <Star size={16} aria-hidden="true" /> Favorite developer tools
            </h3>
            <div className="row" style={{ flexWrap: "wrap", gap: 8 }}>
              {favorites.length ? (
                favorites.slice(0, 10).map((item) => (
                  <Link key={item.id} href={item.toolHref} className="chip">
                    {item.label}
                  </Link>
                ))
              ) : (
                <p className="muted small">No favorites yet.</p>
              )}
            </div>
          </div>
          <div className="panel panel-flat">
            <h3>
              <Clock3 size={16} aria-hidden="true" /> Recently used
            </h3>
            <div className="row" style={{ flexWrap: "wrap", gap: 8 }}>
              {recents.length ? (
                recents.slice(0, 10).map((item) => (
                  <Link key={item.id} href={item.toolHref} className="chip">
                    {item.label}
                  </Link>
                ))
              ) : (
                <p className="muted small">
                  Recent developer tools appear here after you use one.
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      <div className="developer-capability-grid" style={{ marginTop: 16 }}>
        {filtered.map((item) => (
          <Link
            key={item.id}
            href={item.toolHref}
            className="developer-capability-card"
          >
            <span className="eyebrow">{item.groupName}</span>
            <strong>{item.label}</strong>
            <p>{item.description}</p>
            <span className="developer-capability-link">
              Open {item.toolName} <ArrowUpRight size={13} aria-hidden="true" />
            </span>
          </Link>
        ))}
      </div>
      {filtered.length === 0 && (
        <p className="muted" style={{ marginTop: 16 }}>
          No developer capability matches that search. Try a broader term or
          another group.
        </p>
      )}

      <div className="panel panel-flat" style={{ marginTop: 18 }}>
        <h3>
          <Command size={16} aria-hidden="true" /> Keyboard shortcuts and
          integrations
        </h3>
        <div className="developer-shortcuts">
          <span>
            <kbd>Ctrl/Cmd</kbd> + <kbd>K</kbd> global search
          </span>
          <span>
            <kbd>Ctrl/Cmd</kbd> + <kbd>Enter</kbd> run in the workspace
          </span>
          <span>
            <kbd>Ctrl/Cmd</kbd> + <kbd>Shift</kbd> + <kbd>F</kbd> fullscreen
            editor
          </span>
        </div>
        <div className="row" style={{ marginTop: 12, flexWrap: "wrap" }}>
          <Link href={apiHref} className="button button-secondary button-small">
            REST API contracts
          </Link>
          <Link href={mcpHref} className="button button-ghost button-small">
            MCP setup
          </Link>
          <Link href="/agents" className="button button-ghost button-small">
            Agent Hub
          </Link>
          <Link
            href="/calculators"
            className="button button-ghost button-small"
          >
            Related calculators
          </Link>
        </div>
      </div>
    </section>
  );
}
