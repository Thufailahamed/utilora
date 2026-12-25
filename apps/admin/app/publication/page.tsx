import Link from "next/link";
import type { Metadata } from "next";
import { AdminShell } from "../components/admin-shell";
import { buildPublicationAudit } from "../../lib/registry-audit";

export const metadata: Metadata = { title: "Publication controls" };

export default function PublicationPage() {
  const audit = buildPublicationAudit();
  return (
    <AdminShell>
      <div className="page-head">
        <div>
          <p className="eyebrow">Platform</p>
          <h1>Publication controls</h1>
          <p>
            Publication is code-reviewed through the canonical registry. This
            page evaluates every published tool against the repository’s
            publication invariants in real time; it does not dynamically publish
            code or invent mutation controls.
          </p>
        </div>
        <span
          className={`badge badge-${audit.allReady ? "success" : "warning"}`}
        >
          {audit.readyCount}/{audit.toolCount} tools ready
        </span>
      </div>

      <div className="stat-grid">
        <div className="stat-card">
          <span>Published tools</span>
          <strong>{audit.toolCount}</strong>
          <small>{audit.readyCount} pass every publication check</small>
        </div>
        <div className="stat-card">
          <span>Live categories</span>
          <strong>{audit.liveCategories}</strong>
          <small>{audit.liveCategoryNames.join(", ")}</small>
        </div>
        <div className="stat-card">
          <span>Planned divisions</span>
          <strong>{audit.plannedCategories}</strong>
          <small>Noindex preview pages with zero published tools</small>
        </div>
        <div className="stat-card">
          <span>Tools in unpublished categories</span>
          <strong>{audit.toolsInUnpublishedCategories.length}</strong>
          <small>Must remain zero</small>
        </div>
      </div>

      <div className="callout">
        <div>
          <strong>How publishing works.</strong> A tool becomes public only
          after it is defined in <code>packages/tool-registry</code>, validated
          by <code>validateRegistry()</code>, tested, included in the registry
          array and passed through the website build. Runtime API availability
          can be disabled with the{" "}
          <Link href="/feature-flags" style={{ textDecoration: "underline" }}>
            tool_&lt;id&gt; feature flag
          </Link>
          . Empty product divisions stay noindex until real tools are published.
        </div>
      </div>

      <section className="panel">
        <div className="panel-head">
          <div>
            <h2>Publication readiness by tool</h2>
            <p>
              Checks run against the imported registry entries, Zod examples and
              route metadata at request time. No tool data is edited here.
            </p>
          </div>
          <span className="badge badge-neutral">{audit.toolCount} tools</span>
        </div>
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
                <th>Route</th>
                <th>Category</th>
                <th>Version</th>
                <th>Checks</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {audit.rows.map((row) => (
                <tr key={row.id}>
                  <td>
                    <Link
                      href={`/tools/${row.id}`}
                      style={{ textDecoration: "underline" }}
                    >
                      {row.name}
                    </Link>
                    <br />
                    <code>{row.id}</code>
                  </td>
                  <td>
                    <code>{row.route}</code>
                  </td>
                  <td>{row.categoryName}</td>
                  <td>v{row.version}</td>
                  <td>
                    {row.ready ? (
                      <span>All {row.checks.length} checks passed</span>
                    ) : (
                      <span>Failed: {row.failedChecks.join("; ")}</span>
                    )}
                  </td>
                  <td>
                    <span
                      className={`badge ${row.ready ? "badge-success" : "badge-danger"}`}
                    >
                      {row.ready ? "Ready" : "Needs review"}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="panel">
        <div className="panel-head">
          <div>
            <h2>Checks evaluated for every tool</h2>
            <p>Same invariant set applied to all registry entries.</p>
          </div>
        </div>
        <ul style={{ display: "flex", flexDirection: "column", gap: 9 }}>
          {audit.checkLabels.map((label) => (
            <li
              key={label}
              style={{
                display: "grid",
                gridTemplateColumns: "8px minmax(0, 1fr)",
                gap: 10,
                color: "var(--muted)",
                fontSize: 13.5,
                lineHeight: 1.55,
              }}
            >
              <span
                aria-hidden="true"
                style={{
                  width: 7,
                  height: 7,
                  marginTop: 7,
                  borderRadius: "50%",
                  background: "var(--accent)",
                  boxShadow: "0 0 0 1px var(--line-strong)",
                }}
              />
              <span>{label}</span>
            </li>
          ))}
        </ul>
      </section>
    </AdminShell>
  );
}
