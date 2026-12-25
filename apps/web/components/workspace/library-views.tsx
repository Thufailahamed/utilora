"use client";

import { useMemo, useState, type CSSProperties } from "react";
import Link from "next/link";
import { ArrowUpRight, Clock, Search, Star, Trash2, X } from "lucide-react";
import {
  catalogProductCategories as productCategories,
  getCatalogTool as getTool,
  searchCatalogTools as searchTools,
  type CatalogTool as RegisteredTool,
} from "@utilora/tool-registry/catalog";
import { ToolCard } from "@/components/cards";
import { EmptyState } from "@/components/ui/primitives";
import { ConfirmDialog } from "@/components/ui/dialog";
import { useToast } from "@/components/ui/toast";
import { categoryTone, toolHref, toolRunsLocally } from "@/lib/format";
import { getToolIcon } from "@/lib/tool-icons";
import {
  clearRecents,
  readFavorites,
  readRecents,
  readSettings,
  removeRecent,
  useLocalValue,
} from "@/lib/local-store";

function ToolFilterSelect({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <select
      className="select-compact"
      aria-label="Filter by category"
      value={value}
      onChange={(event) => onChange(event.target.value)}
    >
      <option value="">All categories</option>
      {productCategories
        .filter((category) => category.published)
        .map((category) => (
          <option key={category.id} value={category.id}>
            {category.name}
          </option>
        ))}
    </select>
  );
}

function matchingIds(query: string) {
  return new Set(searchTools(query).map((tool) => tool.id));
}

export function FavoritesView() {
  const favorites = useLocalValue(readFavorites, []);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
  const [sort, setSort] = useState<"added" | "az">("added");

  const tools = useMemo(() => {
    const ids = matchingIds(query);
    const list = favorites
      .map((id) => getTool(id))
      .filter((tool): tool is RegisteredTool => Boolean(tool))
      .filter(
        (tool) =>
          (!query.trim() || ids.has(tool.id)) &&
          (!category || tool.category === category),
      );
    if (sort === "az")
      return [...list].sort((a, b) => a.name.localeCompare(b.name));
    return list;
  }, [favorites, query, category, sort]);

  const hasFilters = Boolean(query || category);

  return (
    <>
      <div className="workspace-toolbar" hidden={favorites.length === 0}>
        <div className="search-field">
          <Search size={17} aria-hidden="true" />
          <input
            type="search"
            aria-label="Search favorite tools"
            placeholder="Search favorites…"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
          {query && (
            <button
              type="button"
              className="search-field-clear"
              aria-label="Clear search"
              onClick={() => setQuery("")}
            >
              <X size={17} aria-hidden="true" />
            </button>
          )}
        </div>
        <div className="control-cluster">
          <ToolFilterSelect value={category} onChange={setCategory} />
          <select
            className="select-compact"
            aria-label="Sort favorites"
            value={sort}
            onChange={(event) => setSort(event.target.value as "added" | "az")}
          >
            <option value="added">Recently added</option>
            <option value="az">Name A–Z</option>
          </select>
        </div>
      </div>

      {tools.length > 0 ? (
        <div className="tool-grid">
          {tools.map((tool) => (
            <ToolCard key={tool.id} tool={tool} />
          ))}
        </div>
      ) : favorites.length === 0 ? (
        <EmptyState
          icon={<Star size={22} />}
          title="No favorites yet"
          description="Use the star on any tool and it lands here."
          actions={
            <Link href="/tools" className="button button-primary">
              Explore tools
            </Link>
          }
        />
      ) : (
        <EmptyState
          icon={<Search size={22} />}
          title="No favorites match these filters"
          description="Try another search or category."
          actions={
            hasFilters ? (
              <button
                type="button"
                className="button button-secondary"
                onClick={() => {
                  setQuery("");
                  setCategory("");
                }}
              >
                Reset filters
              </button>
            ) : undefined
          }
        />
      )}
    </>
  );
}

export function RecentView() {
  const recents = useLocalValue(readRecents, []);
  const settings = useLocalValue(readSettings, {
    saveRecentTools: true,
    rememberSearches: true,
    reduceMotion: false,
  });
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
  const [confirmClear, setConfirmClear] = useState(false);
  const { notify } = useToast();

  const tools = useMemo(() => {
    const ids = matchingIds(query);
    return recents
      .map((id) => getTool(id))
      .filter((tool): tool is RegisteredTool => Boolean(tool))
      .filter(
        (tool) =>
          (!query.trim() || ids.has(tool.id)) &&
          (!category || tool.category === category),
      );
  }, [recents, query, category]);

  return (
    <>
      <div className="workspace-toolbar" hidden={recents.length === 0}>
        <div className="search-field">
          <Search size={17} aria-hidden="true" />
          <input
            type="search"
            aria-label="Search recent tools"
            placeholder="Search recent tools…"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
          {query && (
            <button
              type="button"
              className="search-field-clear"
              aria-label="Clear search"
              onClick={() => setQuery("")}
            >
              <X size={17} aria-hidden="true" />
            </button>
          )}
        </div>
        <div className="control-cluster">
          <ToolFilterSelect value={category} onChange={setCategory} />
          {recents.length > 0 && (
            <button
              type="button"
              className="button button-outline-danger button-small"
              onClick={() => setConfirmClear(true)}
            >
              <Trash2 size={14} aria-hidden="true" />
              Clear history
            </button>
          )}
        </div>
      </div>

      {!settings.saveRecentTools && (
        <p className="callout" style={{ marginBottom: 14 }}>
          Recent activity recording is paused in Settings. Tools you open now
          will not be added to this list.
        </p>
      )}

      {tools.length > 0 ? (
        <div className="workspace-list">
          {tools.map((tool) => {
            const Icon = getToolIcon(tool.id);
            return (
              <article className="workspace-item" key={tool.id}>
                <span
                  className="tool-icon"
                  style={
                    {
                      "--tone": categoryTone({ id: tool.category }),
                    } as CSSProperties
                  }
                  aria-hidden="true"
                >
                  <Icon size={22} />
                </span>
                <div className="workspace-item-main">
                  <div className="workspace-item-title">
                    <strong>{tool.name}</strong>
                    <span className="badge badge-neutral">
                      {productCategories.find(
                        (item) => item.id === tool.category,
                      )?.name ?? tool.category}
                    </span>
                  </div>
                  <p className="muted small">{tool.description}</p>
                  <div className="workspace-item-meta">
                    {toolRunsLocally(tool) && <span>Runs locally</span>}
                  </div>
                </div>
                <div className="workspace-item-actions">
                  <Link
                    href={toolHref(tool)}
                    className="button button-secondary button-small"
                  >
                    Open tool
                    <ArrowUpRight size={14} aria-hidden="true" />
                  </Link>
                  <button
                    type="button"
                    className="icon-button icon-button-small"
                    aria-label={`Remove ${tool.name} from recent tools`}
                    onClick={() => {
                      removeRecent(tool.id);
                      notify(`${tool.name} removed from recent tools.`);
                    }}
                  >
                    <X size={16} aria-hidden="true" />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      ) : recents.length === 0 ? (
        <EmptyState
          icon={<Clock size={22} />}
          title="No recent tools yet"
          description="Open a tool and you can get back to it from here."
          actions={
            <Link href="/tools" className="button button-primary">
              Find a tool
            </Link>
          }
        />
      ) : (
        <EmptyState
          icon={<Search size={22} />}
          title="No recent tools match"
          description="Try a different search or category."
          actions={
            <button
              type="button"
              className="button button-secondary"
              onClick={() => {
                setQuery("");
                setCategory("");
              }}
            >
              Reset filters
            </button>
          }
        />
      )}

      <ConfirmDialog
        open={confirmClear}
        onClose={() => setConfirmClear(false)}
        onConfirm={() => {
          clearRecents();
          notify("Recent tool history cleared.");
        }}
        title="Clear recent tool history?"
        description="This removes the list of tools you opened in this browser. Favorites, saved results and local files are not affected."
        confirmLabel="Clear history"
      />
    </>
  );
}
