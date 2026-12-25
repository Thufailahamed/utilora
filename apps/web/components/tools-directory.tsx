"use client";

import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import Link from "next/link";
import {
  Clock,
  FilterX,
  LayoutGrid,
  List,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Star,
  X,
} from "lucide-react";
import {
  catalogProductCategories as productCategories,
  catalogTools as registry,
  getCatalogCategory as getCategory,
  getCatalogTool as getTool,
  searchCatalogTools as searchTools,
  type CatalogTool as RegisteredTool,
} from "@utilora/tool-registry/catalog";
import { AdSlot } from "@/components/ads/ad-slot";
import { ToolCard } from "@/components/cards";
import { EmptyState, SectionHeading, cx } from "@/components/ui/primitives";
import { TOOL_PAGE_SIZE, quickToolIds, toolRunsLocally } from "@/lib/format";
import {
  directoryFiltersToQuery,
  parseDirectoryFilters,
  type DirectoryFilters,
} from "@/lib/filters";
import {
  readFavorites,
  readRecents,
  recordCategoryVisit,
  recordRecentSearch,
  useHydrated,
  useLocalValue,
} from "@/lib/local-store";

const platformOptions = [
  { value: "", label: "All platforms" },
  { value: "web", label: "Web browser" },
  { value: "mobile", label: "iOS & Android" },
  { value: "api", label: "API & MCP" },
];

const sortOptions = [
  { value: "relevance", label: "Relevance" },
  { value: "az", label: "Name A–Z" },
  { value: "category", label: "Category" },
  { value: "recent", label: "Recently used" },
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

function sortTools(
  tools: RegisteredTool[],
  filters: DirectoryFilters,
  recents: string[],
) {
  if (filters.sort === "az")
    return [...tools].sort((a, b) => a.name.localeCompare(b.name));
  if (filters.sort === "category") {
    return [...tools].sort((a, b) => {
      const orderA = getCategory(a.category)?.order ?? 99;
      const orderB = getCategory(b.category)?.order ?? 99;
      return orderA - orderB || a.name.localeCompare(b.name);
    });
  }
  if (filters.sort === "recent") {
    return [...tools].sort((a, b) => {
      const ai = recents.indexOf(a.id);
      const bi = recents.indexOf(b.id);
      if (ai === -1 && bi === -1) return a.name.localeCompare(b.name);
      if (ai === -1) return 1;
      if (bi === -1) return -1;
      return ai - bi;
    });
  }
  return tools;
}

export function ToolsDirectory({
  initialFilters,
  lockedCategory,
  categoryMode = false,
  adPageType,
  adCategoryId,
  adContentLength,
}: {
  initialFilters: DirectoryFilters;
  lockedCategory?: string;
  categoryMode?: boolean;
  adPageType?: "category" | "directory";
  adCategoryId?: string;
  adContentLength?: number;
}) {
  const pathname = usePathname();
  const [filters, setFilters] = useState<DirectoryFilters>({
    ...initialFilters,
    category: lockedCategory ?? initialFilters.category,
  });
  const [visibleCount, setVisibleCount] = useState(TOOL_PAGE_SIZE);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const firstQueryEffect = useRef(true);
  const hydrated = useHydrated();
  const favorites = useLocalValue(readFavorites, []);
  const recents = useLocalValue(readRecents, []);
  const initialFiltersKey = JSON.stringify(initialFilters);
  const previousInitialKey = useRef(initialFiltersKey);

  useEffect(() => {
    if (previousInitialKey.current === initialFiltersKey) return;
    previousInitialKey.current = initialFiltersKey;
    setFilters({
      ...initialFilters,
      category: lockedCategory ?? initialFilters.category,
    });
    // initialFilters is serialized in initialFiltersKey for stable comparison.
  }, [initialFiltersKey, lockedCategory]);

  // Keep state in sync with browser back/forward without triggering RSC
  // navigation on every keystroke.
  useEffect(() => {
    function onPopState() {
      const parsed = parseDirectoryFilters(
        Object.fromEntries(new URLSearchParams(window.location.search)),
      );
      if (lockedCategory) parsed.category = lockedCategory;
      if (categoryMode)
        parsed.view = parsed.view === "list" ? "list" : parsed.view;
      setFilters(parsed);
    }
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, [lockedCategory, categoryMode]);

  useEffect(() => {
    if (categoryMode && lockedCategory) recordCategoryVisit(lockedCategory);
  }, [categoryMode, lockedCategory]);

  // Category pages are statically generated; read filters such as ?topic=
  // after hydration so task links work without making every category dynamic.
  useEffect(() => {
    if (!hydrated || !categoryMode) return;
    const parsed = parseDirectoryFilters(
      Object.fromEntries(new URLSearchParams(window.location.search)),
    );
    setFilters((current) => ({
      ...current,
      q: parsed.q,
      topic: parsed.topic,
      platform: parsed.platform,
      sort: parsed.sort,
      view: parsed.view,
    }));
  }, [hydrated, categoryMode]);

  useEffect(() => {
    if (!hydrated) return;
    if (categoryMode) return;
    const query = directoryFiltersToQuery(filters);
    window.history.replaceState(
      window.history.state,
      "",
      query ? `${pathname}?${query}` : pathname,
    );
  }, [filters, hydrated, pathname, categoryMode]);

  useEffect(() => {
    setVisibleCount(TOOL_PAGE_SIZE);
  }, [filters]);

  useEffect(() => {
    if (firstQueryEffect.current) {
      firstQueryEffect.current = false;
      return;
    }
    const query = filters.q.trim();
    if (!query) return;
    const timer = window.setTimeout(() => recordRecentSearch(query), 700);
    return () => window.clearTimeout(timer);
  }, [filters.q]);

  const categoriesWithTools = useMemo(
    () =>
      productCategories.filter((category) =>
        registry.some((tool) => tool.category === category.id),
      ),
    [],
  );

  const categoryCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const tool of registry)
      counts.set(tool.category, (counts.get(tool.category) ?? 0) + 1);
    return counts;
  }, []);

  const selectedCategory = filters.category
    ? getCategory(filters.category)
    : undefined;
  const topicOptions = useMemo(() => {
    if (!selectedCategory) return [];
    return selectedCategory.subcategories
      .map((subcategory) => ({
        ...subcategory,
        count: registry.filter(
          (tool) =>
            tool.category === selectedCategory.id &&
            tool.topics.includes(subcategory.id),
        ).length,
      }))
      .filter((subcategory) => subcategory.count > 0);
  }, [selectedCategory]);

  const filtered = useMemo(() => {
    let base = searchTools(filters.q, "web");
    if (!filters.q.trim()) {
      const order = new Map(quickToolIds.map((id, index) => [id, index]));
      base = [...base].sort((a, b) => {
        const ai = order.get(a.id as (typeof quickToolIds)[number]);
        const bi = order.get(b.id as (typeof quickToolIds)[number]);
        if (ai !== undefined && bi !== undefined) return ai - bi;
        if (ai !== undefined) return -1;
        if (bi !== undefined) return 1;
        return 0;
      });
    }
    const result = base.filter(
      (tool) =>
        (!filters.category || tool.category === filters.category) &&
        (!filters.topic || tool.topics.includes(filters.topic)) &&
        matchesPlatform(tool, filters.platform) &&
        (!filters.offline || toolRunsLocally(tool)) &&
        (!filters.favorites || favorites.includes(tool.id)),
    );
    return sortTools(result, filters, recents);
  }, [filters, favorites, recents]);

  const recentTools = useMemo(
    () =>
      recents
        .map((id) => getTool(id))
        .filter((tool): tool is RegisteredTool => Boolean(tool))
        .slice(0, 6),
    [recents],
  );

  const active = filtered.slice(0, visibleCount);
  const hasActiveFilters = Boolean(
    filters.q ||
    (filters.category && !lockedCategory) ||
    filters.topic ||
    filters.platform ||
    filters.offline ||
    filters.favorites,
  );

  function patch(partial: Partial<DirectoryFilters>) {
    setFilters((current) => ({ ...current, ...partial }));
  }

  function clearAll() {
    setFilters((current) => ({
      ...initialFilters,
      q: "",
      category: lockedCategory ?? "",
      topic: "",
      platform: "",
      offline: false,
      favorites: false,
      sort: "relevance",
      view: current.view,
    }));
    inputRef.current?.focus();
  }

  return (
    <>
      {!categoryMode && recentTools.length > 0 && (
        <section
          className="home-section home-section-compact"
          aria-labelledby="directory-recent-heading"
        >
          <SectionHeading
            id="directory-recent-heading"
            eyebrow="On this device"
            title="Jump back in"
            action={
              <Link
                href="/workspace/recent"
                className="button button-ghost button-small"
              >
                <Clock size={15} aria-hidden="true" />
                Recent activity
              </Link>
            }
          />
          <div className="recent-strip">
            {recentTools.map((tool) => (
              <ToolCard key={tool.id} tool={tool} variant="compact" />
            ))}
          </div>
        </section>
      )}

      <div
        className={cx(
          "directory-layout",
          categoryMode && "directory-layout-single",
        )}
      >
        <aside
          className={cx("filter-panel", !filtersOpen && "is-collapsed")}
          aria-label="Tool filters"
        >
          <div
            id="directory-filters"
            className={cx("filter-panel", !filtersOpen && "is-collapsed")}
            aria-label="Tool filters"
          >
            <div className="row-between filter-panel-heading">
              <strong style={{ fontSize: 14 }}>Filters</strong>
              {hasActiveFilters && (
                <button
                  type="button"
                  className="button button-ghost button-small"
                  onClick={clearAll}
                >
                  Clear all
                </button>
              )}
            </div>

            {!lockedCategory && (
              <fieldset className="filter-group filter-group-category filter-collapsible">
                <legend>Category</legend>
                <button
                  type="button"
                  className="filter-option"
                  aria-pressed={!filters.category}
                  onClick={() => patch({ category: "", topic: "" })}
                >
                  All categories
                  <span className="filter-option-count">{registry.length}</span>
                </button>
                {categoriesWithTools.map((category) => (
                  <button
                    key={category.id}
                    type="button"
                    className="filter-option"
                    aria-pressed={filters.category === category.id}
                    onClick={() => patch({ category: category.id, topic: "" })}
                  >
                    {category.name}
                    <span className="filter-option-count">
                      {categoryCounts.get(category.id) ?? 0}
                    </span>
                  </button>
                ))}
              </fieldset>
            )}

            {topicOptions.length > 0 && (
              <fieldset className="filter-group filter-group-topics filter-collapsible">
                <legend>Subcategory</legend>
                <button
                  type="button"
                  className="filter-option"
                  aria-pressed={!filters.topic}
                  onClick={() => patch({ topic: "" })}
                >
                  All
                </button>
                {topicOptions.map((subcategory) => (
                  <button
                    key={subcategory.id}
                    type="button"
                    className="filter-option"
                    aria-pressed={filters.topic === subcategory.id}
                    onClick={() => patch({ topic: subcategory.id })}
                  >
                    {subcategory.name}
                    <span className="filter-option-count">
                      {subcategory.count}
                    </span>
                  </button>
                ))}
              </fieldset>
            )}

            <fieldset className="filter-group filter-group-availability filter-collapsible">
              <legend>Platform & availability</legend>
              <label
                className="filter-group-title"
                htmlFor="platform-filter"
                style={{ marginTop: 4 }}
              >
                Platform
              </label>
              <select
                id="platform-filter"
                className="filter-select"
                value={filters.platform}
                onChange={(event) => patch({ platform: event.target.value })}
              >
                {platformOptions.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
              <label className="filter-label" htmlFor="offline-filter">
                Runs locally / offline
                <button
                  id="offline-filter"
                  type="button"
                  role="switch"
                  aria-checked={filters.offline}
                  aria-label="Runs locally or offline"
                  className="switch"
                  onClick={() => patch({ offline: !filters.offline })}
                />
              </label>
              <label className="filter-label" htmlFor="favorites-filter">
                Favorites only
                <button
                  id="favorites-filter"
                  type="button"
                  role="switch"
                  aria-checked={filters.favorites}
                  aria-label="Favorites only"
                  className="switch"
                  onClick={() => patch({ favorites: !filters.favorites })}
                />
              </label>
            </fieldset>

            <div className="filter-actions">
              <Link
                href="/workspace/favorites"
                className="button button-secondary button-small"
              >
                <Star size={14} aria-hidden="true" />
                Favorites ({favorites.length})
              </Link>
            </div>
          </div>
          <AdSlot
            placement="category_desktop_sidebar"
            pageType={adPageType ?? (categoryMode ? "category" : "directory")}
            categoryId={adCategoryId ?? lockedCategory}
            contentLength={adContentLength ?? 2400}
          />
        </aside>

        <div className="directory-main">
          <div className="directory-toolbar">
            <div className="search-field">
              <Search size={19} aria-hidden="true" />
              <input
                ref={inputRef}
                id="tool-search"
                type="search"
                aria-label="Search tools"
                placeholder={
                  categoryMode
                    ? `Search in ${selectedCategory?.name ?? "this category"}…`
                    : "Search tools by name, task or format…"
                }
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

            <div className="directory-controls">
              <div className="result-summary" aria-live="polite">
                <strong>{filtered.length}</strong>
                <span>
                  {filtered.length === 1 ? "tool" : "tools"}
                  {filters.q ? ` matching “${filters.q}”` : ""}
                  {selectedCategory ? ` in ${selectedCategory.name}` : ""}
                </span>
              </div>
              <div className="control-cluster">
                <button
                  type="button"
                  className="button button-secondary button-small mobile-filter-toggle"
                  aria-expanded={filtersOpen}
                  aria-controls="directory-filters"
                  onClick={() => setFiltersOpen((value) => !value)}
                >
                  <SlidersHorizontal size={15} aria-hidden="true" />
                  {filtersOpen ? "Hide filters" : "Filters"}
                </button>
                <label className="sr-only" htmlFor="sort-tools">
                  Sort tools
                </label>
                <select
                  id="sort-tools"
                  className="select-compact"
                  value={filters.sort}
                  onChange={(event) =>
                    patch({
                      sort: event.target.value as DirectoryFilters["sort"],
                    })
                  }
                >
                  {sortOptions.map((option) => (
                    <option key={option.value} value={option.value}>
                      Sort: {option.label}
                    </option>
                  ))}
                </select>
                <div className="view-toggle" role="group" aria-label="Layout">
                  <button
                    type="button"
                    aria-label="Grid view"
                    aria-pressed={filters.view === "grid"}
                    onClick={() => patch({ view: "grid" })}
                  >
                    <LayoutGrid size={17} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    aria-label="List view"
                    aria-pressed={filters.view === "list"}
                    onClick={() => patch({ view: "list" })}
                  >
                    <List size={18} aria-hidden="true" />
                  </button>
                </div>
              </div>
            </div>

            {hasActiveFilters && (
              <div
                className="active-filters"
                role="group"
                aria-label="Active filters"
              >
                {filters.q && (
                  <button type="button" onClick={() => patch({ q: "" })}>
                    “{filters.q}” <X size={12} aria-hidden="true" />
                  </button>
                )}
                {filters.category && !lockedCategory && (
                  <button
                    type="button"
                    onClick={() => patch({ category: "", topic: "" })}
                  >
                    {selectedCategory?.name ?? filters.category}
                    <X size={12} aria-hidden="true" />
                  </button>
                )}
                {filters.topic && (
                  <button type="button" onClick={() => patch({ topic: "" })}>
                    {topicOptions.find((item) => item.id === filters.topic)
                      ?.name ?? filters.topic}
                    <X size={12} aria-hidden="true" />
                  </button>
                )}
                {filters.platform && (
                  <button type="button" onClick={() => patch({ platform: "" })}>
                    {platformOptions.find(
                      (item) => item.value === filters.platform,
                    )?.label ?? filters.platform}
                    <X size={12} aria-hidden="true" />
                  </button>
                )}
                {filters.offline && (
                  <button
                    type="button"
                    onClick={() => patch({ offline: false })}
                  >
                    Runs locally <X size={12} aria-hidden="true" />
                  </button>
                )}
                {filters.favorites && (
                  <button
                    type="button"
                    onClick={() => patch({ favorites: false })}
                  >
                    Favorites only <X size={12} aria-hidden="true" />
                  </button>
                )}
              </div>
            )}
          </div>

          {active.length > 0 ? (
            <>
              <div
                className={cx(
                  "tool-grid",
                  filters.view === "list" && "is-list",
                  categoryMode && "tool-grid-category",
                )}
                data-view={filters.view}
              >
                {active.map((tool, index) => (
                  <Fragment key={tool.id}>
                    {index === 8 && active.length >= 9 && (
                      <AdSlot
                        placement="category_infeed"
                        pageType={
                          adPageType ??
                          (categoryMode ? "category" : "directory")
                        }
                        categoryId={adCategoryId ?? lockedCategory}
                        contentLength={adContentLength ?? 2400}
                        className="ad-slot-grid-item"
                      />
                    )}
                    <ToolCard
                      tool={tool}
                      variant={filters.view === "list" ? "list" : "grid"}
                    />
                  </Fragment>
                ))}
              </div>
              {filtered.length > active.length && (
                <div
                  className="row"
                  style={{ justifyContent: "center", marginTop: 20 }}
                >
                  <button
                    type="button"
                    className="button button-secondary"
                    onClick={() =>
                      setVisibleCount((count) => count + TOOL_PAGE_SIZE)
                    }
                  >
                    Show more tools ({filtered.length - active.length}{" "}
                    remaining)
                  </button>
                </div>
              )}
            </>
          ) : (
            <EmptyState
              icon={<FilterX size={23} />}
              title={
                filters.favorites && favorites.length === 0 && !filters.q
                  ? "No favorites yet"
                  : "No tools match these filters"
              }
              description={
                filters.favorites && favorites.length === 0 && !filters.q
                  ? "Star a tool from any card or tool page to keep it close. Favorites stay on this device."
                  : "Try a different task, clear a filter, or browse all published tools."
              }
              actions={
                <>
                  {hasActiveFilters && (
                    <button
                      type="button"
                      className="button button-primary"
                      onClick={clearAll}
                    >
                      <RotateCcw size={16} aria-hidden="true" />
                      Reset filters
                    </button>
                  )}
                  <Link href="/tools" className="button button-secondary">
                    Open full directory
                  </Link>
                </>
              }
            />
          )}
        </div>
      </div>
    </>
  );
}
