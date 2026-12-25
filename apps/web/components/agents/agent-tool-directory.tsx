"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Search, SlidersHorizontal, X } from "lucide-react";
import {
  catalogProductCategories as productCategories,
  catalogTools as registry,
  getCatalogCategory as getCategory,
  searchCatalogTools as searchTools,
} from "@utilora/tool-registry/catalog";
import { EmptyState } from "@/components/ui/primitives";

const environments = [
  "All environments",
  "Browser",
  "Native",
  "Node",
  "Worker",
];

export function AgentToolDirectory() {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
  const [environment, setEnvironment] = useState("");
  const [sort, setSort] = useState<"relevance" | "az">("relevance");

  const tools = useMemo(() => {
    let result = searchTools(query);
    if (!query.trim()) result = [...registry];
    result = result.filter(
      (tool) =>
        (!category || tool.category === category) &&
        (!environment ||
          tool.environments.includes(
            environment.toLowerCase() as (typeof tool.environments)[number],
          )),
    );
    if (sort === "az")
      return [...result].sort((a, b) => a.name.localeCompare(b.name));
    return result;
  }, [query, category, environment, sort]);

  const categories = productCategories.filter((item) =>
    registry.some((tool) => tool.category === item.id),
  );

  return (
    <>
      <div className="workspace-toolbar" style={{ alignItems: "flex-start" }}>
        <div className="search-field" style={{ minWidth: 260 }}>
          <Search size={17} aria-hidden="true" />
          <input
            type="search"
            aria-label="Search agent tools"
            placeholder="Search by tool name, task or alias…"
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
          <label className="sr-only" htmlFor="agent-tool-category">
            Filter by category
          </label>
          <select
            id="agent-tool-category"
            className="select-compact"
            value={category}
            onChange={(event) => setCategory(event.target.value)}
          >
            <option value="">All categories</option>
            {categories.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </select>
          <label className="sr-only" htmlFor="agent-tool-env">
            Filter by execution environment
          </label>
          <select
            id="agent-tool-env"
            className="select-compact"
            value={environment}
            onChange={(event) => setEnvironment(event.target.value)}
          >
            {environments.map((item) => (
              <option
                key={item}
                value={item === "All environments" ? "" : item}
              >
                {item}
              </option>
            ))}
          </select>
          <label className="sr-only" htmlFor="agent-tool-sort">
            Sort tools
          </label>
          <select
            id="agent-tool-sort"
            className="select-compact"
            value={sort}
            onChange={(event) =>
              setSort(event.target.value as "relevance" | "az")
            }
          >
            <option value="relevance">Relevance</option>
            <option value="az">Name A–Z</option>
          </select>
        </div>
      </div>

      <div className="chip-row" style={{ marginBottom: 14 }}>
        <button
          type="button"
          className="chip"
          aria-pressed={!category}
          onClick={() => setCategory("")}
        >
          All categories
          <span>{registry.length}</span>
        </button>
        {categories.map((item) => (
          <button
            key={item.id}
            type="button"
            className="chip"
            aria-pressed={category === item.id}
            onClick={() => setCategory(category === item.id ? "" : item.id)}
          >
            {item.name}
            <span>
              {registry.filter((tool) => tool.category === item.id).length}
            </span>
          </button>
        ))}
      </div>

      <p className="muted small" role="status" style={{ marginBottom: 12 }}>
        Showing {tools.length} of {registry.length} published tools. Machine
        names are the exact names registered with MCP.
      </p>

      {tools.length === 0 ? (
        <EmptyState
          icon={<SlidersHorizontal size={22} />}
          title="No agent tools match"
          description="Try a different task or clear the category and environment filters. Only published tools are listed."
          actions={
            <button
              type="button"
              className="button button-primary"
              onClick={() => {
                setQuery("");
                setCategory("");
                setEnvironment("");
              }}
            >
              Clear filters
            </button>
          }
        />
      ) : (
        <div className="docs-overview-grid" style={{ marginTop: 0 }}>
          {tools.map((tool) => {
            return (
              <Link
                key={tool.id}
                href={`/agents/tools/${tool.id}`}
                className="docs-card"
              >
                <div className="row-between">
                  <span className="badge badge-neutral">
                    {getCategory(tool.category)?.name ?? tool.category}
                  </span>
                  <span className="badge badge-accent">Agent ready</span>
                </div>
                <h2>{tool.name}</h2>
                <p className="mono" style={{ fontSize: 11.5 }}>
                  {tool.id}
                </p>
                <p>{tool.agentDescription}</p>
                <p className="muted small">
                  {tool.environments.join(" · ")} · auth: local none / remote
                  bearer · {tool.credits} credit
                </p>
                <span className="docs-card-link">
                  Schemas & examples
                  <ArrowUpRight size={14} aria-hidden="true" />
                </span>
              </Link>
            );
          })}
        </div>
      )}
    </>
  );
}
