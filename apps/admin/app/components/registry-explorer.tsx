"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  categories,
  categoryGroups,
  getCategory,
  metadata as toolMetadata,
  registry,
  type RegisteredTool,
} from "@utilora/tool-registry";

const WEB_URL = process.env.NEXT_PUBLIC_WEB_URL ?? "http://localhost:3000";

function Pagination({
  page,
  pageCount,
  total,
  onPage,
}: {
  page: number;
  pageCount: number;
  total: number;
  onPage: (page: number) => void;
}) {
  return (
    <div className="pagination">
      <span>
        Page {page + 1} of {Math.max(1, pageCount)} · {total} rows
      </span>
      <div className="pagination-actions">
        <button
          type="button"
          className="button button-secondary button-small"
          disabled={page === 0}
          onClick={() => onPage(page - 1)}
        >
          Previous
        </button>
        <button
          type="button"
          className="button button-secondary button-small"
          disabled={page >= pageCount - 1}
          onClick={() => onPage(page + 1)}
        >
          Next
        </button>
      </div>
    </div>
  );
}

export function ToolsExplorer() {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
  const [sort, setSort] = useState<"name" | "category" | "credits">("category");
  const [page, setPage] = useState(0);
  const pageSize = 8;

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = registry.filter((tool: RegisteredTool) => {
      const meta = toolMetadata(tool);
      const haystack = [
        tool.id,
        tool.name,
        tool.category,
        tool.description,
        ...tool.aliases,
        ...meta.platforms,
      ]
        .join(" ")
        .toLowerCase();
      return (
        (!q || haystack.includes(q)) &&
        (!category || tool.category === category)
      );
    });
    return [...list].sort((a, b) => {
      if (sort === "name") return a.name.localeCompare(b.name);
      if (sort === "credits")
        return a.credits - b.credits || a.name.localeCompare(b.name);
      const orderA = getCategory(a.category)?.order ?? 99;
      const orderB = getCategory(b.category)?.order ?? 99;
      return orderA - orderB || a.name.localeCompare(b.name);
    });
  }, [query, category, sort]);

  const pageCount = Math.ceil(filtered.length / pageSize);
  const safePage = Math.min(page, Math.max(0, pageCount - 1));
  const visible = filtered.slice(
    safePage * pageSize,
    safePage * pageSize + pageSize,
  );
  const liveCategories = categoryGroups.flatMap((group) =>
    categories.filter(
      (item) =>
        item.group === group.id &&
        registry.some((tool) => tool.category === item.id),
    ),
  );

  return (
    <div className="panel">
      <div className="panel-head">
        <div>
          <h2>Registry tools</h2>
          <p>
            {registry.length} published entries from the canonical tool
            registry. Click a tool for its server-side detail view.
          </p>
        </div>
        <span className="badge badge-success">Live registry</span>
      </div>
      <div className="toolbar">
        <label className="search-input">
          <span className="sr-only">Search tools</span>
          <input
            type="search"
            placeholder="Search name, ID, alias, category…"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setPage(0);
            }}
          />
        </label>
        <div className="toolbar" style={{ margin: 0 }}>
          <label>
            <span className="sr-only">Filter by category</span>
            <select
              className="input"
              value={category}
              onChange={(event) => {
                setCategory(event.target.value);
                setPage(0);
              }}
            >
              <option value="">All live categories</option>
              {liveCategories.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span className="sr-only">Sort tools</span>
            <select
              className="input"
              value={sort}
              onChange={(event) => {
                setSort(event.target.value as typeof sort);
                setPage(0);
              }}
            >
              <option value="category">Category order</option>
              <option value="name">Name A–Z</option>
              <option value="credits">Credits</option>
            </select>
          </label>
        </div>
      </div>
      {visible.length === 0 ? (
        <div className="empty">
          <strong>No tools match</strong>
          <p>Try a different name, alias or category filter.</p>
        </div>
      ) : (
        <div
          className="table-wrap"
          tabIndex={0}
          role="region"
          aria-label="Scrollable data table"
        >
          <table className="data-table">
            <thead>
              <tr>
                <th>Tool</th>
                <th>Category</th>
                <th>Version</th>
                <th>Platforms</th>
                <th>Credits</th>
                <th>Status</th>
                <th>
                  <span className="sr-only">Open</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {visible.map((tool) => (
                <tr key={tool.id}>
                  <td>
                    <strong>{tool.name}</strong>
                    <br />
                    <code>{tool.id}</code>
                  </td>
                  <td>{getCategory(tool.category)?.name ?? tool.category}</td>
                  <td>v{tool.version}</td>
                  <td>
                    {tool.platforms.slice(0, 4).join(", ")}
                    {tool.platforms.length > 4
                      ? ` +${tool.platforms.length - 4}`
                      : ""}
                  </td>
                  <td>{tool.credits}</td>
                  <td>
                    <span className="badge badge-success">{tool.status}</span>
                  </td>
                  <td>
                    <Link
                      className="button button-secondary button-small"
                      href={`/tools/${tool.id}`}
                    >
                      Inspect
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <Pagination
        page={safePage}
        pageCount={pageCount}
        total={filtered.length}
        onPage={setPage}
      />
    </div>
  );
}

export function CategoriesExplorer() {
  const [query, setQuery] = useState("");
  const [group, setGroup] = useState("");
  const [status, setStatus] = useState<"all" | "published" | "planned">("all");
  const [page, setPage] = useState(0);
  const pageSize = 10;

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return categories
      .map((category) => ({
        ...category,
        toolCount: registry.filter((tool) => tool.category === category.id)
          .length,
      }))
      .filter((category) => {
        const haystack = [
          category.id,
          category.name,
          category.group,
          category.summary,
          ...category.subcategories.map((item) => item.name),
        ]
          .join(" ")
          .toLowerCase();
        return (
          (!q || haystack.includes(q)) &&
          (!group || category.group === group) &&
          (status === "all" ||
            (status === "published" && category.published) ||
            (status === "planned" && !category.published))
        );
      })
      .sort((a, b) => a.order - b.order);
  }, [query, group, status]);

  const pageCount = Math.ceil(rows.length / pageSize);
  const safePage = Math.min(page, Math.max(0, pageCount - 1));
  const visible = rows.slice(
    safePage * pageSize,
    safePage * pageSize + pageSize,
  );

  return (
    <div className="panel">
      <div className="panel-head">
        <div>
          <h2>Canonical categories</h2>
          <p>
            {categories.length} category definitions, including internal
            surfaces. Only published categories with tools appear in product
            navigation.
          </p>
        </div>
        <span className="badge badge-accent">Registry source of truth</span>
      </div>
      <div className="toolbar">
        <label className="search-input">
          <span className="sr-only">Search categories</span>
          <input
            type="search"
            placeholder="Search category, group or subcategory…"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setPage(0);
            }}
          />
        </label>
        <div className="toolbar" style={{ margin: 0 }}>
          <label>
            <span className="sr-only">Filter by group</span>
            <select
              className="input"
              value={group}
              onChange={(event) => {
                setGroup(event.target.value);
                setPage(0);
              }}
            >
              <option value="">All groups</option>
              {[...categoryGroups.map((item) => item.id), "internal"].map(
                (id) => (
                  <option key={id} value={id}>
                    {id}
                  </option>
                ),
              )}
            </select>
          </label>
          <label>
            <span className="sr-only">Filter by publication</span>
            <select
              className="input"
              value={status}
              onChange={(event) => {
                setStatus(event.target.value as typeof status);
                setPage(0);
              }}
            >
              <option value="all">All statuses</option>
              <option value="published">Published</option>
              <option value="planned">In development</option>
            </select>
          </label>
        </div>
      </div>
      {visible.length === 0 ? (
        <div className="empty">
          <strong>No categories match</strong>
          <p>Try a different search or group.</p>
        </div>
      ) : (
        <div
          className="table-wrap"
          tabIndex={0}
          role="region"
          aria-label="Scrollable data table"
        >
          <table className="data-table">
            <thead>
              <tr>
                <th>Category</th>
                <th>Group</th>
                <th>Published</th>
                <th>Tools</th>
                <th>Subcategories</th>
                <th>Template</th>
                <th>
                  <span className="sr-only">View</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {visible.map((category) => (
                <tr key={category.id}>
                  <td>
                    <strong>{category.name}</strong>
                    <br />
                    <code>{category.slug}</code>
                  </td>
                  <td>{category.group}</td>
                  <td>
                    <span
                      className={`badge ${category.published ? "badge-success" : "badge-outline"}`}
                    >
                      {category.published ? "Published" : "In development"}
                    </span>
                  </td>
                  <td>{category.toolCount}</td>
                  <td>{category.subcategories.length}</td>
                  <td>{category.template}</td>
                  <td>
                    {category.group !== "internal" ? (
                      <a
                        className="button button-secondary button-small"
                        href={`${WEB_URL}/${category.slug}`}
                        target="_blank"
                        rel="noreferrer"
                      >
                        Public page ↗
                      </a>
                    ) : (
                      <span className="badge">Internal</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <Pagination
        page={safePage}
        pageCount={pageCount}
        total={rows.length}
        onPage={setPage}
      />
    </div>
  );
}
