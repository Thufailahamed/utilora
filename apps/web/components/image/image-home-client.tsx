"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Search, Star, History } from "lucide-react";
import { ImageIcon } from "@/components/image/image-icon";
import { readFavorites, readRecents } from "@/lib/local-store";

export type ImageToolSummary = {
  id: string;
  name: string;
  slug: string;
  description: string;
  keywords: string[];
};

export function ImageToolSearch({ tools }: { tools: ImageToolSummary[] }) {
  const [query, setQuery] = useState("");
  const normalized = query.trim().toLowerCase();
  const results = useMemo(() => {
    const words = normalized.split(/\s+/).filter(Boolean);
    if (!words.length) return [];
    return tools
      .map((tool) => {
        const haystack = [
          tool.name,
          tool.description,
          tool.slug,
          ...tool.keywords,
        ]
          .join(" ")
          .toLowerCase();
        const matches = words.every((word) => haystack.includes(word));
        const score = tool.name.toLowerCase().includes(normalized)
          ? 3
          : haystack.includes(normalized)
            ? 2
            : matches
              ? 1
              : 0;
        return { tool, score };
      })
      .filter((entry) => entry.score > 0)
      .sort(
        (a, b) => b.score - a.score || a.tool.name.localeCompare(b.tool.name),
      )
      .slice(0, 12)
      .map((entry) => entry.tool);
  }, [normalized, tools]);

  return (
    <div className="pdf-home-search">
      <label className="field-label" htmlFor="image-tool-search">
        Search image tools
      </label>
      <div className="pdf-home-search-field">
        <Search size={17} aria-hidden="true" />
        <input
          id="image-tool-search"
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Try 50 KB, WebP to PNG, passport…"
          autoComplete="off"
          aria-describedby="image-tool-search-status"
        />
      </div>
      <p id="image-tool-search-status" className="muted small" role="status">
        {normalized
          ? `${results.length} matching image tool${results.length === 1 ? "" : "s"}`
          : `Search ${tools.length} published image tools by task, format or file size.`}
      </p>
      {normalized && results.length > 0 && (
        <ul className="pdf-home-search-results">
          {results.map((tool) => (
            <li key={tool.id}>
              <Link
                href={`/image/${tool.slug}`}
                className="pdf-home-search-result"
              >
                <ImageIcon id={tool.id} />
                <span>
                  <strong>{tool.name}</strong>
                  <span className="muted small">{tool.description}</span>
                </span>
                <ArrowUpRight size={15} aria-hidden="true" />
              </Link>
            </li>
          ))}
        </ul>
      )}
      {normalized && results.length === 0 && (
        <p className="status-line" role="status">
          No published image tool matches “{query}”. Try a task such as
          compress, convert, resize, crop, remove background, OCR or metadata.
        </p>
      )}
    </div>
  );
}

export function ImagePersonalTools({ tools }: { tools: ImageToolSummary[] }) {
  const [recents, setRecents] = useState<string[]>([]);
  const [favorites, setFavorites] = useState<string[]>([]);
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    setRecents(readRecents());
    setFavorites(readFavorites());
    setLoaded(true);
  }, []);
  const byId = useMemo(
    () => new Map(tools.map((tool) => [tool.id, tool])),
    [tools],
  );
  const recentTools = recents
    .map((id) => byId.get(id))
    .filter((tool): tool is ImageToolSummary => Boolean(tool))
    .slice(0, 6);
  const favoriteTools = favorites
    .map((id) => byId.get(id))
    .filter((tool): tool is ImageToolSummary => Boolean(tool))
    .slice(0, 6);
  if (!loaded) return null;
  if (recentTools.length === 0 && favoriteTools.length === 0) return null;
  return (
    <div className="pdf-home-personal-grid">
      <div className="panel panel-flat">
        <p className="eyebrow">
          <History size={14} aria-hidden="true" /> Recently used image tools
        </p>
        {recentTools.length > 0 ? (
          <div className="chip-row" style={{ marginTop: 10 }}>
            {recentTools.map((tool) => (
              <Link key={tool.id} href={`/image/${tool.slug}`} className="chip">
                {tool.name}
              </Link>
            ))}
          </div>
        ) : (
          <p className="muted small" style={{ marginTop: 8 }}>
            No image tools used yet on this device. History stays local and can
            be cleared in Settings.
          </p>
        )}
      </div>
      <div className="panel panel-flat">
        <p className="eyebrow">
          <Star size={14} aria-hidden="true" /> Favorite image tools
        </p>
        {favoriteTools.length > 0 ? (
          <div className="chip-row" style={{ marginTop: 10 }}>
            {favoriteTools.map((tool) => (
              <Link key={tool.id} href={`/image/${tool.slug}`} className="chip">
                {tool.name}
              </Link>
            ))}
          </div>
        ) : (
          <p className="muted small" style={{ marginTop: 8 }}>
            No favorites yet. Use the Favorite button on any image tool page to
            pin it here — saved only in this browser.
          </p>
        )}
      </div>
    </div>
  );
}
