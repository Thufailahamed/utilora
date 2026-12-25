"use client";

import { useMemo, useState } from "react";
import { revokeApiKey } from "../actions";
import { AdminConfirmSubmit } from "./admin-confirm-submit";

export type ApiKeyRow = {
  id: string;
  account_id: string;
  name: string;
  scopes: string;
  expires_at: number | null;
  revoked_at: number | null;
  last_used_at: number | null;
};

function formatDate(value: number | null) {
  if (!value) return "—";
  return new Intl.DateTimeFormat("en", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(value);
}

function statusOf(key: ApiKeyRow, now: number) {
  if (key.revoked_at) return "revoked" as const;
  if (key.expires_at && key.expires_at <= now) return "expired" as const;
  return "active" as const;
}

export function ApiKeysTable({ keys }: { keys: ApiKeyRow[] }) {
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<
    "all" | "active" | "revoked" | "expired"
  >("all");
  const now = Date.now();

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return keys.filter((key) => {
      const current = statusOf(key, now);
      const matchesStatus = status === "all" || status === current;
      const haystack = [key.id, key.account_id, key.name, key.scopes]
        .join(" ")
        .toLowerCase();
      return matchesStatus && (!q || haystack.includes(q));
    });
  }, [keys, query, status, now]);

  return (
    <div className="panel">
      <div className="panel-head">
        <div>
          <h2>API key metadata</h2>
          <p>
            Live rows from GET /api/v1/admin/api-keys. Only digests are stored
            by the API; raw tokens are never shown here or in logs.
          </p>
        </div>
        <span className="badge badge-neutral">
          {keys.length} {keys.length === 1 ? "key" : "keys"}
        </span>
      </div>
      <div className="toolbar">
        <label className="search-input">
          <span className="sr-only">Search API keys</span>
          <input
            type="search"
            placeholder="Search name, account, key ID or scope…"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </label>
        <label>
          <span className="sr-only">Filter API keys by status</span>
          <select
            className="input"
            value={status}
            onChange={(event) => setStatus(event.target.value as typeof status)}
          >
            <option value="all">All statuses</option>
            <option value="active">Active</option>
            <option value="revoked">Revoked</option>
            <option value="expired">Expired</option>
          </select>
        </label>
      </div>
      {keys.length === 0 ? (
        <div className="empty">
          <strong>No API keys issued</strong>
          <p>
            Operator key creation uses POST /api/v1/admin/api-keys. No keys are
            fabricated in this table.
          </p>
        </div>
      ) : filtered.length === 0 ? (
        <div className="empty">
          <strong>No keys match</strong>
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
                <th>Key</th>
                <th>Account</th>
                <th>Scopes</th>
                <th>Last used</th>
                <th>Expires</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((key) => {
                const current = statusOf(key, now);
                return (
                  <tr key={key.id}>
                    <td>
                      <strong>{key.name}</strong>
                      <br />
                      <code>{key.id}</code>
                    </td>
                    <td>
                      <code>{key.account_id}</code>
                    </td>
                    <td>{key.scopes.split(" ").join(" · ")}</td>
                    <td>{formatDate(key.last_used_at)}</td>
                    <td>
                      {key.expires_at ? formatDate(key.expires_at) : "Never"}
                    </td>
                    <td>
                      <span
                        className={`badge ${
                          current === "active"
                            ? "badge-success"
                            : current === "expired"
                              ? "badge-warning"
                              : "badge-outline"
                        }`}
                      >
                        {current}
                      </span>
                      {key.revoked_at && (
                        <>
                          <br />
                          <span
                            style={{ color: "var(--muted)", fontSize: 11.5 }}
                          >
                            {formatDate(key.revoked_at)}
                          </span>
                        </>
                      )}
                    </td>
                    <td>
                      {current !== "revoked" ? (
                        <form action={revokeApiKey}>
                          <input type="hidden" name="id" value={key.id} />
                          <AdminConfirmSubmit
                            title="Revoke this API key?"
                            description={`“${key.name}” will stop working immediately for all remote API and MCP calls. This cannot be undone; a replacement key must be issued by an operator.`}
                            confirmLabel="Revoke key"
                          >
                            Revoke
                          </AdminConfirmSubmit>
                        </form>
                      ) : (
                        <span style={{ color: "var(--muted)" }}>Revoked</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      <div className="callout" style={{ marginTop: 14 }}>
        <div>
          <strong>Rotation:</strong> the admin API supports POST
          /api/v1/admin/api-keys/:id/rotate, which returns a new raw token once
          and revokes the old key. This UI does not display one-time secrets in
          a page after redirect; use the protected operator API or extend this
          dashboard with a secure one-time reveal flow.
        </div>
      </div>
    </div>
  );
}
