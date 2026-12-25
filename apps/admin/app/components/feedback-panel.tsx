"use client";

import { useMemo, useState } from "react";
import { reviewFeedback } from "../actions";

type FeedbackRow = {
  id: string;
  message: string;
  created_at: number;
  reviewed_at: number | null;
};

function formatDate(value: number) {
  return new Intl.DateTimeFormat("en", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(value);
}

export function FeedbackPanel({ items }: { items: FeedbackRow[] }) {
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<"all" | "open" | "reviewed">("all");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((item) => {
      const matchesQuery =
        !q ||
        item.message.toLowerCase().includes(q) ||
        item.id.toLowerCase().includes(q);
      const reviewed = Boolean(item.reviewed_at);
      const matchesStatus =
        status === "all" ||
        (status === "reviewed" && reviewed) ||
        (status === "open" && !reviewed);
      return matchesQuery && matchesStatus;
    });
  }, [items, query, status]);

  return (
    <div className="panel">
      <div className="panel-head">
        <div>
          <h2>Feedback inbox</h2>
          <p>
            Real feedback rows from the configured admin API (latest 100). Do
            not copy personal or sensitive content into other systems.
          </p>
        </div>
        <span className="badge badge-neutral">{items.length} received</span>
      </div>
      <div className="toolbar">
        <label className="search-input">
          <span className="sr-only">Search feedback</span>
          <input
            type="search"
            placeholder="Search message or ID…"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </label>
        <label>
          <span className="sr-only">Filter feedback status</span>
          <select
            className="input"
            value={status}
            onChange={(event) => setStatus(event.target.value as typeof status)}
          >
            <option value="all">All feedback</option>
            <option value="open">Unreviewed</option>
            <option value="reviewed">Reviewed</option>
          </select>
        </label>
      </div>
      {items.length === 0 ? (
        <div className="empty">
          <strong>No feedback received</strong>
          <p>
            Messages sent from the public feedback page will appear here when
            the API and D1 are configured.
          </p>
        </div>
      ) : filtered.length === 0 ? (
        <div className="empty">
          <strong>No feedback matches</strong>
          <p>Try a different search or status filter.</p>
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
                <th>Message</th>
                <th>Received</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((item) => (
                <tr key={item.id}>
                  <td style={{ maxWidth: 520 }}>
                    <div style={{ whiteSpace: "pre-wrap" }}>{item.message}</div>
                    <code style={{ color: "var(--muted)" }}>{item.id}</code>
                  </td>
                  <td style={{ whiteSpace: "nowrap" }}>
                    {formatDate(item.created_at)}
                  </td>
                  <td>
                    <span
                      className={`badge ${item.reviewed_at ? "badge-success" : "badge-warning"}`}
                    >
                      {item.reviewed_at ? "Reviewed" : "New"}
                    </span>
                    {item.reviewed_at && (
                      <>
                        <br />
                        <span style={{ color: "var(--muted)", fontSize: 11.5 }}>
                          {formatDate(item.reviewed_at)}
                        </span>
                      </>
                    )}
                  </td>
                  <td>
                    {!item.reviewed_at && (
                      <form action={reviewFeedback}>
                        <input type="hidden" name="id" value={item.id} />
                        <button
                          type="submit"
                          className="button button-secondary button-small"
                        >
                          Mark reviewed
                        </button>
                      </form>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
