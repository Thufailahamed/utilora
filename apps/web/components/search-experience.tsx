"use client";

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  search as searchSites,
  pathFor,
} from "@utilora/tool-registry/discover";
import { ArrowUpRight, Clock, RotateCcw, Search, X } from "lucide-react";
import {
  catalogProductCategories as productCategories,
  catalogTools as registry,
  getCatalogCategory as getCategory,
  getCatalogTool,
  searchCatalogCategories as searchCategories,
  searchCatalogTools as searchTools,
  type CatalogTool as RegisteredTool,
} from "@utilora/tool-registry/catalog";
import { EmptyState, SectionHeading } from "@/components/ui/primitives";
import { FavoriteButton } from "@/components/ui/favorite-button";
import { ToolCard } from "@/components/cards";
import {
  categoryTone,
  highlightParts,
  popularSearchSuggestions,
  quickToolIds,
  toolAvailability,
  toolHref,
} from "@/lib/format";

function quickTools() {
  return quickToolIds
    .map((id) => getCatalogTool(id))
    .filter((tool): tool is RegisteredTool => Boolean(tool));
}
import { getToolIcon } from "@/lib/tool-icons";
import {
  clearRecentSearches,
  readFavorites,
  readRecents,
  readRecentSearches,
  recordRecentSearch,
  useHydrated,
  useLocalValue,
} from "@/lib/local-store";
import {
  parseSearchFilters,
  searchFiltersToQuery,
  type SearchPageFilters,
} from "@/lib/filters";

const platformOptions = [
  { value: "", label: "All platforms" },
  { value: "web", label: "Web" },
  { value: "mobile", label: "iOS & Android" },
  { value: "api", label: "API & MCP" },
];

function matchesPlatform(tool: RegisteredTool, platform: string) {
  if (!platform) return true;
  if (platform === "mobile")
    return tool.platforms.includes("ios") || tool.platforms.includes("android");
  if (platform === "api")
    return (
      tool.platforms.includes("api") ||
      tool.platforms.includes("remote-mcp") ||
      tool.platforms.includes("local-mcp")
    );
  return tool.platforms.includes(
    platform as RegisteredTool["platforms"][number],
  );
}

const HOME_WORDS =
  /\b(house|home|villa|cottage|bungalow|cabin|apartment|floor ?plan|bedroom|living ?room|kitchen|bathroom|garden|patio|pantry|wardrobe|furniture|sofa|chair|interior|facade|storey|story)s?\b/i;

function Highlighted({ text, query }: { text: string; query: string }) {
  return (
    <>
      {highlightParts(text, query).map((part, index) =>
        part.match ? <mark key={index}>{part.text}</mark> : part.text,
      )}
    </>
  );
}

export function SearchExperience({
  initialFilters,
}: {
  initialFilters: SearchPageFilters;
}) {
  const pathname = usePathname();
  const [filters, setFilters] = useState<SearchPageFilters>(initialFilters);
  const [visibleCount, setVisibleCount] = useState(10);
  const inputRef = useRef<HTMLInputElement>(null);
  const firstQueryEffect = useRef(true);
  const hydrated = useHydrated();
  const recentSearches = useLocalValue(readRecentSearches, []);
  const favoriteIds = useLocalValue(readFavorites, []);
  const recentIds = useLocalValue(readRecents, []);
  const favoriteTools = favoriteIds
    .map((id) => getCatalogTool(id))
    .filter((tool): tool is RegisteredTool => Boolean(tool))
    .slice(0, 4);
  const recentTools = recentIds
    .filter((id) => !favoriteIds.includes(id))
    .map((id) => getCatalogTool(id))
    .filter((tool): tool is RegisteredTool => Boolean(tool))
    .slice(0, 4);
  const initialKey = JSON.stringify(initialFilters);
  const previousInitialKey = useRef(initialKey);

  useEffect(() => {
    if (previousInitialKey.current === initialKey) return;
    previousInitialKey.current = initialKey;
    setFilters(initialFilters);
  }, [initialKey, initialFilters]);

  useEffect(() => {
    function onPopState() {
      const parsed = parseSearchFilters(
        Object.fromEntries(new URLSearchParams(window.location.search)),
      );
      setFilters(parsed);
    }
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    const query = searchFiltersToQuery(filters);
    window.history.replaceState(
      window.history.state,
      "",
      query ? `${pathname}?${query}` : pathname,
    );
  }, [filters, hydrated, pathname]);

  useEffect(() => {
    setVisibleCount(10);
  }, [filters]);

  useEffect(() => {
    if (firstQueryEffect.current) {
      firstQueryEffect.current = false;
      return;
    }
    if (!filters.q.trim()) return;
    const timer = window.setTimeout(() => recordRecentSearch(filters.q), 700);
    return () => window.clearTimeout(timer);
  }, [filters.q]);

  const query = filters.q.trim();
  const [projects, setProjects] = useState<string[]>([]);
  useEffect(() => {
    let active = true;
    if (query)
      void import("@utilora/tool-registry/opensource").then(({ search }) => {
        if (active)
          setProjects(
            search({ query })
              .slice(0, 4)
              .map(({ r }) => r.name),
          );
      });
    return () => {
      active = false;
    };
  }, [query]);
  const [homes, setHomes] = useState<{ name: string; href: string }[]>([]);
  useEffect(() => {
    let active = true;
    setHomes([]);
    // The home lists are only fetched for searches about homes.
    if (!HOME_WORDS.test(query)) return;
    const timer = window.setTimeout(() => {
      void import("@/lib/home-browser")
        .then(({ findHomeEntries }) => findHomeEntries(query, 4))
        .then((found) => active && setHomes(found))
        .catch(() => {});
    }, 300);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [query]);
  const rawResults = useMemo(
    () => (query ? searchTools(query, "web") : []),
    [query],
  );
  const categoryCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const tool of rawResults)
      if (matchesPlatform(tool, filters.platform))
        counts.set(tool.category, (counts.get(tool.category) ?? 0) + 1);
    return counts;
  }, [rawResults, filters.platform]);

  const results = useMemo(() => {
    const list = rawResults.filter(
      (tool) =>
        matchesPlatform(tool, filters.platform) &&
        (!filters.category || tool.category === filters.category),
    );
    if (filters.sort === "az")
      return [...list].sort((a, b) => a.name.localeCompare(b.name));
    if (filters.sort === "category")
      return [...list].sort((a, b) => {
        const orderA = getCategory(a.category)?.order ?? 99;
        const orderB = getCategory(b.category)?.order ?? 99;
        return orderA - orderB || a.name.localeCompare(b.name);
      });
    return list;
  }, [rawResults, filters.category, filters.platform, filters.sort]);

  const filteredOut =
    rawResults.length > 0 && results.length === 0 && query.length > 0;
  const resultCategory = filters.category
    ? getCategory(filters.category)
    : undefined;
  const categorySuggestions = query
    ? searchCategories(query, true).slice(0, 3)
    : [];
  const alternatives = Array.from(
    new Set([
      ...categorySuggestions.map((category) => category.name.toLowerCase()),
      ...popularSearchSuggestions.map((suggestion) => suggestion.toLowerCase()),
    ]),
  )
    .filter((suggestion) => suggestion !== query.toLowerCase())
    .slice(0, 5);

  function patch(partial: Partial<SearchPageFilters>) {
    setFilters((current) => ({ ...current, ...partial }));
  }

  return (
    <>
      <div className="search-page-bar">
        <div className="search-field">
          <Search size={20} aria-hidden="true" />
          <input
            ref={inputRef}
            type="search"
            aria-label="Search tools"
            placeholder="Search tools by name, task or alias…"
            value={filters.q}
            onChange={(event) => patch({ q: event.target.value })}
          />
          {filters.q && (
            <button
              type="button"
              className="search-field-clear"
              aria-label="Clear search"
              onClick={() => {
                patch({ q: "" });
                inputRef.current?.focus();
              }}
            >
              <X size={18} aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {!query ? (
        <div className="stack-lg" style={{ marginTop: 26 }}>
          {recentSearches.length > 0 && (
            <section aria-labelledby="recent-searches-heading">
              <SectionHeading
                id="recent-searches-heading"
                eyebrow="Recent searches"
                title="Search again"
                action={
                  <button
                    type="button"
                    className="button button-ghost button-small"
                    onClick={() => clearRecentSearches()}
                  >
                    Clear recent searches
                  </button>
                }
              />
              <div className="chip-row">
                {recentSearches.map((item) => (
                  <button
                    type="button"
                    className="chip"
                    key={item}
                    onClick={() => patch({ q: item })}
                  >
                    <Clock size={14} aria-hidden="true" />
                    {item}
                  </button>
                ))}
              </div>
            </section>
          )}

          {favoriteTools.length > 0 && (
            <section aria-labelledby="favorite-tools-heading">
              <SectionHeading
                id="favorite-tools-heading"
                eyebrow="Your favorites"
                title="Tools you starred"
                action={
                  <Link
                    href="/workspace/favorites"
                    className="button button-ghost button-small"
                  >
                    Open favorites
                  </Link>
                }
              />
              <div className="quick-tools-grid">
                {favoriteTools.map((tool) => (
                  <ToolCard key={tool.id} tool={tool} />
                ))}
              </div>
            </section>
          )}

          {recentTools.length > 0 && (
            <section aria-labelledby="recent-tools-heading">
              <SectionHeading
                id="recent-tools-heading"
                eyebrow="Recent tools"
                title="Pick up where you left off"
                action={
                  <Link
                    href="/workspace/recent"
                    className="button button-ghost button-small"
                  >
                    Open recent
                  </Link>
                }
              />
              <div className="quick-tools-grid">
                {recentTools.map((tool) => (
                  <ToolCard key={tool.id} tool={tool} />
                ))}
              </div>
            </section>
          )}

          <section aria-labelledby="suggested-searches-heading">
            <SectionHeading
              id="suggested-searches-heading"
              eyebrow="Suggested searches"
              title="What do you need to do?"
              description={`Describe a task in plain language — for example “compress PDF to 200KB” or “convert HEIC to JPG”. Search covers all ${registry.length} published tools; unfinished tools never appear in results.`}
            />
            <div className="chip-row">
              {popularSearchSuggestions.map((suggestion) => (
                <button
                  type="button"
                  className="chip"
                  key={suggestion}
                  onClick={() => patch({ q: suggestion })}
                >
                  <Search size={14} aria-hidden="true" />
                  {suggestion}
                </button>
              ))}
            </div>
          </section>

          <section aria-labelledby="search-quick-heading">
            <SectionHeading
              id="search-quick-heading"
              eyebrow="Editor’s picks"
              title="Or jump straight to a popular tool"
            />
            <div className="quick-tools-grid">
              {quickTools()
                .slice(0, 4)
                .map((tool) => (
                  <ToolCard key={tool.id} tool={tool} />
                ))}
            </div>
          </section>
        </div>
      ) : (
        <>
          <div className="directory-controls" style={{ marginTop: 18 }}>
            <div className="result-summary" aria-live="polite">
              <strong>{results.length}</strong>
              <span>
                {results.length === 1 ? "result" : "results"} for “{query}”
                {resultCategory ? ` in ${resultCategory.name}` : ""}
              </span>
            </div>
            <div className="control-cluster">
              <label className="sr-only" htmlFor="search-platform">
                Filter by platform
              </label>
              <select
                id="search-platform"
                className="select-compact"
                value={filters.platform}
                onChange={(event) => patch({ platform: event.target.value })}
              >
                {platformOptions.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
              <label className="sr-only" htmlFor="search-sort">
                Sort results
              </label>
              <select
                id="search-sort"
                className="select-compact"
                value={filters.sort}
                onChange={(event) =>
                  patch({
                    sort: event.target.value as SearchPageFilters["sort"],
                  })
                }
              >
                <option value="relevance">Relevance</option>
                <option value="az">Name A–Z</option>
                <option value="category">Category</option>
              </select>
            </div>
          </div>

          <div
            className="chip-row"
            style={{ marginTop: 14 }}
            aria-label="Filter by category"
          >
            <button
              type="button"
              className="chip"
              aria-pressed={!filters.category}
              onClick={() => patch({ category: "" })}
            >
              All categories
              <span>
                {categoryCounts.size
                  ? [...categoryCounts.values()].reduce((a, b) => a + b, 0)
                  : 0}
              </span>
            </button>
            {productCategories
              .filter((category) => categoryCounts.get(category.id))
              .map((category) => (
                <button
                  key={category.id}
                  type="button"
                  className="chip"
                  aria-pressed={filters.category === category.id}
                  onClick={() =>
                    patch({
                      category:
                        filters.category === category.id ? "" : category.id,
                    })
                  }
                >
                  {category.name}
                  <span>{categoryCounts.get(category.id)}</span>
                </button>
              ))}
          </div>

          {query && (
            <section className="row" aria-label="Website matches">
              <Link
                className="button button-primary"
                href={"/discover?q=" + encodeURIComponent(query)}
              >
                Discover websites
              </Link>
              {searchSites({ q: query })
                .slice(0, 4)
                .map((s) => (
                  <Link
                    key={s.slug}
                    className="button button-secondary"
                    href={pathFor(s)}
                  >
                    {s.name}
                  </Link>
                ))}
            </section>
          )}
          {query && (
            <section className="row" aria-label="Repository matches">
              <Link
                className="button button-primary"
                href={"/opensource/explore?q=" + encodeURIComponent(query)}
              >
                Search open source
              </Link>
              {projects.map((name) => (
                <Link
                  key={name}
                  className="button button-secondary"
                  href={"/opensource/repo/" + name}
                >
                  {name}
                </Link>
              ))}
            </section>
          )}
          {homes.length > 0 && (
            <section className="row" aria-label="Home library matches">
              <Link
                className="button button-primary"
                href={"/home/search?q=" + encodeURIComponent(query)}
              >
                Search ZappyKit Home
              </Link>
              {homes.map(({ name, href }) => (
                <Link
                  key={href}
                  className="button button-secondary"
                  prefetch={false}
                  href={href}
                >
                  {name}
                </Link>
              ))}
            </section>
          )}
          {results.length > 0 ? (
            <>
              <div className="search-results" style={{ marginTop: 18 }}>
                {results.slice(0, visibleCount).map((tool) => {
                  const Icon = getToolIcon(tool.id);
                  return (
                    <article
                      className="search-result"
                      key={tool.id}
                      style={
                        {
                          "--tone": categoryTone({ id: tool.category }),
                        } as CSSProperties
                      }
                    >
                      <span className="tool-icon" aria-hidden="true">
                        <Icon size={23} />
                      </span>
                      <div className="search-result-copy">
                        <h2>
                          <Link href={toolHref(tool)}>
                            <span>
                              <Highlighted text={tool.name} query={query} />
                            </span>
                            <ArrowUpRight size={16} aria-hidden="true" />
                          </Link>
                        </h2>
                        <p>
                          <Highlighted text={tool.description} query={query} />
                        </p>
                        <div className="search-result-meta">
                          <span>{tool.category}</span>
                          <span>{toolAvailability(tool).join(" · ")}</span>
                          <span>Runs locally</span>
                        </div>
                      </div>
                      <FavoriteButton toolId={tool.id} toolName={tool.name} />
                    </article>
                  );
                })}
              </div>
              {results.length > visibleCount && (
                <div
                  className="row"
                  style={{ justifyContent: "center", marginTop: 18 }}
                >
                  <button
                    type="button"
                    className="button button-secondary"
                    onClick={() => setVisibleCount((count) => count + 10)}
                  >
                    Show more results ({results.length - visibleCount}{" "}
                    remaining)
                  </button>
                </div>
              )}
            </>
          ) : (
            <EmptyState
              icon={<Search size={22} />}
              title={
                filteredOut
                  ? "No results with these filters"
                  : `No tools match “${query}”`
              }
              description={
                filteredOut
                  ? `${rawResults.length} ${rawResults.length === 1 ? "tool matches" : "tools match"} “${query}” before the category or platform filter.`
                  : "Check the spelling, describe the task differently, or try one of the suggested searches. Only published tools are searchable."
              }
              actions={
                <>
                  {(filters.category || filters.platform) && (
                    <button
                      type="button"
                      className="button button-primary"
                      onClick={() => patch({ category: "", platform: "" })}
                    >
                      <RotateCcw size={16} aria-hidden="true" />
                      Clear filters
                    </button>
                  )}
                  <Link href="/tools" className="button button-secondary">
                    Browse all tools
                  </Link>
                  <Link href="/explore" className="button button-ghost">
                    Explore divisions
                  </Link>
                </>
              }
            >
              {alternatives.length > 0 && (
                <div className="empty-suggestions">
                  <span className="eyebrow">Try instead</span>
                  <div
                    className="chip-row"
                    style={{ justifyContent: "center" }}
                  >
                    {alternatives.map((alternative) => (
                      <button
                        type="button"
                        className="chip"
                        key={alternative}
                        onClick={() =>
                          patch({ q: alternative, category: "", platform: "" })
                        }
                      >
                        {alternative}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </EmptyState>
          )}
        </>
      )}
    </>
  );
}
