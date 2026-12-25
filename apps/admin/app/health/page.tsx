import type { Metadata } from "next";
import { AdminShell } from "../components/admin-shell";
import { authorized } from "../actions";

export const metadata: Metadata = { title: "System health" };
export const dynamic = "force-dynamic";

type Probe = { ok: boolean; detail: string };

async function probe(url: string, label: string): Promise<Probe> {
  try {
    const response = await fetch(url, {
      cache: "no-store",
      signal: AbortSignal.timeout(2500),
    });
    const body: unknown = await response.json().catch(() => null);
    if (!response.ok)
      return {
        ok: false,
        detail: `${label} returned HTTP ${response.status}.`,
      };
    const record =
      typeof body === "object" && body !== null
        ? (body as { status?: string; version?: string })
        : {};
    return {
      ok: true,
      detail: `HTTP ${response.status} · ${record.status ?? "ok"}${record.version ? ` · API version ${record.version}` : ""}`,
    };
  } catch {
    return {
      ok: false,
      detail: `${label} was not reachable from the admin server within 2.5 seconds.`,
    };
  }
}

export default async function HealthPage() {
  if (!(await authorized())) {
    return (
      <AdminShell>
        <div />
      </AdminShell>
    );
  }
  const base = (
    process.env.UTILORA_API_URL ??
    process.env.NEXT_PUBLIC_API_URL ??
    "http://localhost:8787"
  ).replace(/\/$/, "");
  const [health, status] = await Promise.all([
    probe(`${base}/health`, "API health endpoint"),
    probe(`${base}/api/v1/status`, "API status endpoint"),
  ]);
  const checkedAt = new Date().toISOString().replace("T", " ").slice(0, 19);
  return (
    <AdminShell>
      <div className="page-head">
        <div>
          <p className="eyebrow">Operations</p>
          <h1>System health</h1>
          <p>
            Point-in-time server-side reachability checks for the configured
            API. No uptime percentage, incident history or synthetic latency
            metric is recorded.
          </p>
        </div>
        <span className="badge badge-neutral">Checked {checkedAt} UTC</span>
      </div>

      <div className="card-grid">
        <section className="panel">
          <div className="panel-head">
            <div>
              <h2>API health endpoint</h2>
              <p>GET /health on the configured operator API origin.</p>
            </div>
            <span
              className={`badge ${health.ok ? "badge-success" : "badge-danger"}`}
            >
              {health.ok ? "Reachable" : "Unreachable"}
            </span>
          </div>
          <p style={{ color: "var(--muted)" }}>{health.detail}</p>
        </section>
        <section className="panel">
          <div className="panel-head">
            <div>
              <h2>API status endpoint</h2>
              <p>GET /api/v1/status on the configured operator API origin.</p>
            </div>
            <span
              className={`badge ${status.ok ? "badge-success" : "badge-danger"}`}
            >
              {status.ok ? "Reachable" : "Unreachable"}
            </span>
          </div>
          <p style={{ color: "var(--muted)" }}>{status.detail}</p>
        </section>
      </div>

      <section className="panel">
        <div className="panel-head">
          <div>
            <h2>What is not checked here</h2>
            <p>Health checks are honest about their boundaries.</p>
          </div>
        </div>
        <dl className="kv">
          <dt>D1 database</dt>
          <dd>
            Not probed directly; the API depends on its configured D1 binding
            for auth, quota and execution.
          </dd>
          <dt>Remote MCP Worker</dt>
          <dd>
            Not probed from this admin app; it requires a separately configured
            Worker origin and bearer key.
          </dd>
          <dt>Error tracking / alerts</dt>
          <dd>
            Not configured. There is no alerting integration or error feed in
            this dashboard.
          </dd>
          <dt>Uptime history</dt>
          <dd>
            Not measured. This page shows only the current check timestamp.
          </dd>
        </dl>
      </section>

      <div className="callout">
        <div>
          <strong>Recovery:</strong> if the API is unreachable, confirm the API
          Worker is running, <code>UTILORA_API_URL</code> and{" "}
          <code>ADMIN_ACCESS_TOKEN</code> are set for the admin app, and D1
          migrations have been applied. A failed check here does not modify any
          data.
        </div>
      </div>
    </AdminShell>
  );
}
