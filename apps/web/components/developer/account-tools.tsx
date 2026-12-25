"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  CircleAlert,
  Clock,
  Eye,
  EyeOff,
  KeyRound,
  Search,
  ShieldCheck,
} from "lucide-react";
import { Badge, Callout, EmptyState } from "@/components/ui/primitives";
import { CopyButton } from "@/components/ui/copy-button";

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8787";

type UsageRecord = { day: string; used: number };

type ConsoleError = { status: number; code: string; message: string };

function ApiKeyField({
  id,
  value,
  onChange,
  label = "API key",
}: {
  id: string;
  value: string;
  onChange: (value: string) => void;
  label?: string;
}) {
  const [show, setShow] = useState(false);
  return (
    <div className="field">
      <label className="field-label" htmlFor={id}>
        {label}
        <small>kept in memory only</small>
      </label>
      <div className="row" style={{ flexWrap: "nowrap" }}>
        <input
          id={id}
          className="input"
          type={show ? "text" : "password"}
          autoComplete="off"
          spellCheck={false}
          placeholder="ut_…"
          value={value}
          onChange={(event) => onChange(event.target.value)}
        />
        <button
          type="button"
          className="icon-button"
          aria-label={show ? "Hide API key" : "Show API key"}
          aria-pressed={show}
          onClick={() => setShow((current) => !current)}
        >
          {show ? (
            <EyeOff size={18} aria-hidden="true" />
          ) : (
            <Eye size={18} aria-hidden="true" />
          )}
        </button>
      </div>
    </div>
  );
}

function parseError(status: number, body: unknown): ConsoleError {
  const record =
    typeof body === "object" && body !== null
      ? (body as { error?: { code?: string; message?: string } })
      : {};
  return {
    status,
    code: record.error?.code ?? "REQUEST_FAILED",
    message: record.error?.message ?? "The API rejected the request.",
  };
}

export function UsageConsole({
  heading = "Account usage",
  description = "Fetch real daily execution counts for the account behind a key with the usage:read scope.",
  compact = false,
}: {
  heading?: string;
  description?: string;
  compact?: boolean;
}) {
  const [apiKey, setApiKey] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ConsoleError | null>(null);
  const [records, setRecords] = useState<UsageRecord[] | null>(null);
  const [durationMs, setDurationMs] = useState(0);

  async function loadUsage() {
    if (!apiKey.trim() || busy) return;
    setBusy(true);
    setError(null);
    setRecords(null);
    const started = performance.now();
    try {
      const response = await fetch(`${API_BASE}/api/v1/usage`, {
        headers: { Authorization: `Bearer ${apiKey.trim()}` },
      });
      const body: unknown = await response.json().catch(() => null);
      setDurationMs(Math.round(performance.now() - started));
      if (!response.ok) {
        setError(parseError(response.status, body));
        return;
      }
      setRecords(Array.isArray(body) ? (body as UsageRecord[]) : []);
    } catch {
      setError({
        status: 0,
        code: "NETWORK_ERROR",
        message: `Could not reach ${API_BASE}. Check that the API is running and CORS allows this origin.`,
      });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="playground-grid">
      <form
        className="playground-panel"
        onSubmit={(event) => {
          event.preventDefault();
          void loadUsage();
        }}
      >
        <div className="tool-panel-head">
          <div>
            <h2>{heading}</h2>
            <p>{description}</p>
          </div>
          <Badge tone="neutral">GET /api/v1/usage</Badge>
        </div>
        <div className="tool-form">
          <ApiKeyField id="usage-api-key" value={apiKey} onChange={setApiKey} />
          <div className="callout">
            <ShieldCheck size={17} aria-hidden="true" />
            <div>
              Your key is sent only in the Authorization header to the
              configured API origin. It is not stored, logged or added to the
              URL.
            </div>
          </div>
        </div>
        <div className="tool-run-row" style={{ marginTop: 18 }}>
          <button
            type="submit"
            className="button button-primary button-large"
            disabled={busy || !apiKey.trim()}
          >
            <Search size={16} aria-hidden="true" />
            {busy ? "Loading usage…" : "Get usage"}
          </button>
        </div>
      </form>

      <section className="playground-panel" aria-live="polite">
        <div className="tool-panel-head">
          <div>
            <h2>Usage response</h2>
            <p>Daily reservation counts returned by the API.</p>
          </div>
          {records && (
            <Badge tone="neutral">
              <Clock size={12} aria-hidden="true" />
              {durationMs} ms
            </Badge>
          )}
        </div>

        {error ? (
          <div className="stack">
            <Callout title="Usage could not be loaded" tone="warning">
              <strong>
                {error.status > 0 ? `HTTP ${error.status} · ` : ""}
                {error.code}
              </strong>
              <br />
              {error.message}
            </Callout>
            <div className="row">
              <Link
                href="/developers/api-keys"
                className="button button-secondary button-small"
              >
                <KeyRound size={14} aria-hidden="true" />
                API key requirements
              </Link>
              <Link
                href="/developers/errors"
                className="button button-ghost button-small"
              >
                Error reference
              </Link>
            </div>
          </div>
        ) : records ? (
          records.length === 0 ? (
            <EmptyState
              compact
              icon={<Clock size={20} />}
              title="No usage recorded yet"
              description="This key is authorized, but the account has no recorded executions in the returned period."
              actions={
                <Link
                  href="/developers/playground"
                  className="button button-primary button-small"
                >
                  Try a tool in the playground
                </Link>
              }
            />
          ) : (
            <>
              <div
                className="table-wrap"
                tabIndex={0}
                role="region"
                aria-label="Scrollable data table"
              >
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Day</th>
                      <th>Executions reserved</th>
                    </tr>
                  </thead>
                  <tbody>
                    {records.map((record) => (
                      <tr key={record.day}>
                        <td>
                          <code>{record.day}</code>
                        </td>
                        <td>{record.used}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="row" style={{ marginTop: 12 }}>
                <CopyButton
                  text={JSON.stringify(records, null, 2)}
                  label="Copy usage JSON"
                  className="button button-secondary button-small"
                />
                <span className="muted small">
                  Total in response:{" "}
                  {records.reduce(
                    (sum, record) => sum + Number(record.used || 0),
                    0,
                  )}
                </span>
              </div>
            </>
          )
        ) : (
          <div className="result-empty">
            <span className="result-empty-icon" aria-hidden="true">
              <CircleAlert size={20} />
            </span>
            <strong style={{ color: "var(--text)" }}>
              Usage data will appear here.
            </strong>
            <span>
              Enter an API key with the usage:read scope. Nothing is fetched
              until you choose Get usage.
            </span>
          </div>
        )}

        {!compact && (
          <p className="muted small" style={{ marginTop: 14 }}>
            Need an execution rather than totals?{" "}
            <Link
              href="/developers/executions"
              style={{ textDecoration: "underline", textUnderlineOffset: 3 }}
            >
              Look up an execution ID
            </Link>
            .
          </p>
        )}
      </section>
    </div>
  );
}

export function ExecutionLookup() {
  const [apiKey, setApiKey] = useState("");
  const [executionId, setExecutionId] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ConsoleError | null>(null);
  const [record, setRecord] = useState<Record<string, unknown> | null>(null);
  const [durationMs, setDurationMs] = useState(0);

  async function lookup() {
    if (!apiKey.trim() || !executionId.trim() || busy) return;
    setBusy(true);
    setError(null);
    setRecord(null);
    const started = performance.now();
    try {
      const response = await fetch(
        `${API_BASE}/api/v1/executions/${encodeURIComponent(executionId.trim())}`,
        { headers: { Authorization: `Bearer ${apiKey.trim()}` } },
      );
      const body: unknown = await response.json().catch(() => null);
      setDurationMs(Math.round(performance.now() - started));
      if (!response.ok) {
        setError(parseError(response.status, body));
        return;
      }
      setRecord(
        typeof body === "object" && body !== null
          ? (body as Record<string, unknown>)
          : { value: body },
      );
    } catch {
      setError({
        status: 0,
        code: "NETWORK_ERROR",
        message: `Could not reach ${API_BASE}. Check that the API is running and CORS allows this origin.`,
      });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="playground-grid">
      <form
        className="playground-panel"
        onSubmit={(event) => {
          event.preventDefault();
          void lookup();
        }}
      >
        <div className="tool-panel-head">
          <div>
            <h2>Execution lookup</h2>
            <p>
              Requires a key with executions:read. Results are scoped to the
              key’s account.
            </p>
          </div>
          <Badge tone="neutral">GET /api/v1/executions/:id</Badge>
        </div>
        <div className="tool-form">
          <ApiKeyField
            id="execution-api-key"
            value={apiKey}
            onChange={setApiKey}
          />
          <div className="field">
            <label className="field-label" htmlFor="execution-id">
              Execution ID
              <small>UUID returned by an API execution</small>
            </label>
            <input
              id="execution-id"
              className="input mono"
              value={executionId}
              autoComplete="off"
              spellCheck={false}
              placeholder="e.g. 5a1c2c8f-2a7d-4d5f-98dc-9ffbd2c94a10"
              onChange={(event) => setExecutionId(event.target.value)}
            />
          </div>
        </div>
        <div className="tool-run-row" style={{ marginTop: 18 }}>
          <button
            type="submit"
            className="button button-primary button-large"
            disabled={busy || !apiKey.trim() || !executionId.trim()}
          >
            <Search size={16} aria-hidden="true" />
            {busy ? "Looking up…" : "Look up execution"}
          </button>
        </div>
      </form>

      <section className="playground-panel" aria-live="polite">
        <div className="tool-panel-head">
          <div>
            <h2>Execution metadata</h2>
            <p>State, tool, duration and time — no private input or output.</p>
          </div>
          {record && (
            <Badge tone="neutral">
              <Clock size={12} aria-hidden="true" />
              {durationMs} ms
            </Badge>
          )}
        </div>
        {error ? (
          <Callout title="Execution could not be loaded" tone="warning">
            <strong>
              {error.status > 0 ? `HTTP ${error.status} · ` : ""}
              {error.code}
            </strong>
            <br />
            {error.message} Check that the execution ID belongs to the key’s
            account and that the key has executions:read.
          </Callout>
        ) : record ? (
          <>
            <pre className="code-output" tabIndex={0}>
              {JSON.stringify(record, null, 2)}
            </pre>
            <div className="row" style={{ marginTop: 10 }}>
              <CopyButton
                text={JSON.stringify(record, null, 2)}
                label="Copy metadata"
                className="button button-secondary button-small"
              />
            </div>
          </>
        ) : (
          <div className="result-empty">
            <span className="result-empty-icon" aria-hidden="true">
              <Search size={20} />
            </span>
            <strong style={{ color: "var(--text)" }}>
              Execution details will appear here.
            </strong>
            <span>
              Run a tool through the playground or API, copy the execution ID
              from the response, and look it up here.
            </span>
          </div>
        )}
      </section>
    </div>
  );
}

export function DeveloperDashboardCards() {
  const cards = [
    {
      href: "/developers/playground",
      title: "API playground",
      description:
        "Run a real request with your API key and inspect status, duration and response.",
    },
    {
      href: "/developers/api-reference",
      title: "API reference",
      description:
        "Endpoints and schemas generated from the canonical registry.",
    },
    {
      href: "/developers/api-keys",
      title: "API keys",
      description:
        "Scopes, provisioning and rotation boundaries for this phase.",
    },
    {
      href: "/developers/executions",
      title: "Execution lookup",
      description:
        "Resolve an execution ID with a key that has executions:read.",
    },
  ];
  return (
    <div className="docs-overview-grid" style={{ marginTop: 0 }}>
      {cards.map((card) => (
        <Link key={card.href} href={card.href} className="docs-card">
          <h2>{card.title}</h2>
          <p>{card.description}</p>
          <span className="docs-card-link">
            Open <ArrowUpRight size={14} aria-hidden="true" />
          </span>
        </Link>
      ))}
    </div>
  );
}
