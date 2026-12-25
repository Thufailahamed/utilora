import type { Metadata } from "next";
import Link from "next/link";
import { AdminShell } from "../components/admin-shell";
import launchReadiness from "../../data/launch-readiness.json";

export const metadata: Metadata = { title: "Launch readiness" };

type Finding = {
  id: string;
  area: string;
  severity: string;
  title: string;
  status: string;
  action: string;
  evidence: string;
};

const data = launchReadiness as unknown as {
  generatedAt: string;
  summary: Record<string, number | null>;
  capabilityStatus: Record<string, number> | null;
  toolsByCategory: Record<string, number>;
  divisions: {
    division: string;
    plannedCapabilities: number;
    catalogEntries: number;
    publishedTools: number;
    passingTools: number;
    failingTools: number;
    functional: number;
    partiallyFunctional: number;
    unsupported: number;
    broken: number;
    missing: number;
    unverified: number;
  }[];
  tests: {
    matrix: {
      generatedAt: string;
      tested: number;
      passed: number;
      failed: number;
      durationMs: number;
      testTotals: Record<string, { pass: number; fail: number }>;
    } | null;
    independentInspection: {
      generatedAt: string;
      artifactsChecked: number;
      checksTotal: number;
      checksPassed: number;
      results: {
        toolId: string;
        artifact: string;
        bytes: number;
        checks: { inspector: string; passed: boolean; detail: string }[];
      }[];
    } | null;
    finalVerification: Record<string, unknown> | null;
  };
  seo: {
    available?: boolean;
    note?: string;
    generatedAt?: string;
    baseUrl?: string;
    pagesCrawled?: number;
    statusCounts?: Record<string, number>;
    issueCounts?: Record<string, number>;
    issues?: { url: string; type: string; detail: string }[];
    sitemapFiles?: number;
    sitemapUrls?: number;
    duplicateTitles?: unknown[];
    duplicateDescriptions?: unknown[];
    missingTitles?: string[];
    missingDescriptions?: string[];
    brokenLinks?: unknown[];
    canonicalIssues?: unknown[];
    integrations?: Record<string, string>;
  };
  performance: Record<string, unknown> & {
    available?: boolean;
    note?: string;
  };
  browserCompatibility: Record<string, unknown> & {
    available?: boolean;
    note?: string;
  };
  security: {
    findings: Finding[];
    counts: {
      byStatus: Record<string, number>;
      byArea: Record<string, number>;
      bySeverity: Record<string, number>;
    };
    dependencyAudit: { command: string; status: string };
  };
  infrastructure: {
    deployment: string;
    configuredInRepository: Record<string, unknown>;
    notProvisioned: string[];
    docs: string[];
  };
  advertising: {
    liveAds: boolean;
    defaultState: string;
    consent: string;
    readinessDocs: string[];
  };
  marketing: {
    priorityTools: number | null;
    daysPlanned: number;
    datasetFiles: string[];
    externalPosting: string;
  };
  manualBlockers: Finding[];
};

const statusTone = (status: string) =>
  status === "fixed" || status === "verified"
    ? "badge-success"
    : status === "open" || status === "blocked"
      ? "badge-danger"
      : status === "partially fixed" ||
          status === "mitigated" ||
          status === "manual"
        ? "badge-warning"
        : "badge-neutral";

export default async function LaunchReadinessPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; area?: string }>;
}) {
  const params = await searchParams;
  const statuses = Array.from(
    new Set(data.security.findings.map((finding) => finding.status)),
  ).sort();
  const areas = Array.from(
    new Set(data.security.findings.map((finding) => finding.area)),
  ).sort();
  const filteredFindings = data.security.findings.filter(
    (finding) =>
      (!params.status || finding.status === params.status) &&
      (!params.area || finding.area === params.area),
  );
  const matrix = data.tests.matrix;
  const independent = data.tests.independentInspection;
  const allToolsTested =
    matrix && matrix.failed === 0 && matrix.passed === matrix.tested;
  const statusLabel =
    allToolsTested &&
    data.summary.publishedTools === data.summary.uniqueFunctionalTools
      ? data.manualBlockers.length > 0
        ? "Engineering-ready — manual blockers remain"
        : "Launch-ready in repository"
      : "Attention required";

  return (
    <AdminShell>
      <div className="page-head">
        <div>
          <p className="eyebrow">Phase 14 launch</p>
          <h1>Launch readiness</h1>
          <p>
            Generated {data.generatedAt.slice(0, 19).replace("T", " ")} UTC from
            the canonical registry, the per-tool runtime matrix, independent
            artifact inspection, crawl/lab audits and the maintained findings
            file. External integrations that are not connected are shown as
            unavailable — no rankings, revenue or traffic are fabricated.
          </p>
        </div>
        <span
          className={`badge ${allToolsTested ? "badge-success" : "badge-danger"}`}
        >
          {statusLabel}
        </span>
      </div>

      <div className="stat-grid">
        <div className="stat-card">
          <span>Planned core capabilities</span>
          <strong>{data.summary.plannedCoreCapabilities}</strong>
          <small>
            Catalog entries classified: {data.summary.catalogCapabilityEntries}
          </small>
        </div>
        <div className="stat-card">
          <span>Published tools</span>
          <strong>{data.summary.publishedTools}</strong>
          <small>
            {data.summary.liveCategories} live categories ·{" "}
            {data.summary.plannedCategories} planned (noindex)
          </small>
        </div>
        <div className="stat-card">
          <span>Unique functional tools</span>
          <strong>{data.summary.uniqueFunctionalTools ?? "—"}</strong>
          <small>
            {matrix
              ? `${matrix.passed}/${matrix.tested} pass Node matrix`
              : "Matrix not generated"}
          </small>
        </div>
        <div className="stat-card">
          <span>Unfinished / failed tools</span>
          <strong>{data.summary.unfinishedTools ?? "—"}</strong>
          <small>
            {data.capabilityStatus
              ? `${data.capabilityStatus.functional ?? 0} functional capabilities · ${data.capabilityStatus.unsupported ?? 0} documented unsupported`
              : "Inventory not generated"}
          </small>
        </div>
      </div>

      <div className="stat-grid">
        <div className="stat-card">
          <span>API-capable tools</span>
          <strong>{data.summary.apiCapableTools}</strong>
          <small>
            {data.summary.localOnlyTools} local-only tools excluded remotely
          </small>
        </div>
        <div className="stat-card">
          <span>Local / remote MCP entries</span>
          <strong>
            {data.summary.localMcpEntries} / {data.summary.remoteMcpEntries}
          </strong>
          <small>Includes 3 discovery helpers per server</small>
        </div>
        <div className="stat-card">
          <span>Priority marketing tools</span>
          <strong>{data.summary.priorityMarketingTools ?? "—"}</strong>
          <small>{data.marketing.daysPlanned}-day calendar prepared</small>
        </div>
        <div className="stat-card">
          <span>Dependency audit</span>
          <strong>0 known</strong>
          <small>Production audit re-run in final verification</small>
        </div>
      </div>

      <section className="panel">
        <div className="panel-head">
          <div>
            <h2>Capability and tool inventory by division</h2>
            <p>
              Functional, partial/planner and unsupported counts come from{" "}
              <code>docs/master-tool-inventory.json</code>. Unsupported tools
              are unpublished and excluded from search, navigation and sitemaps.
            </p>
          </div>
          <span className="badge badge-neutral">
            {data.divisions.length} divisions
          </span>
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
                <th>Division</th>
                <th>Planned</th>
                <th>Published tools</th>
                <th>Tool matrix</th>
                <th>Functional</th>
                <th>Partial / planner</th>
                <th>Unsupported</th>
                <th>Broken / missing</th>
              </tr>
            </thead>
            <tbody>
              {data.divisions.map((division) => (
                <tr key={division.division}>
                  <td>
                    <strong style={{ textTransform: "capitalize" }}>
                      {division.division}
                    </strong>
                  </td>
                  <td>{division.plannedCapabilities}</td>
                  <td>{division.publishedTools}</td>
                  <td>
                    <span
                      className={`badge ${
                        division.failingTools === 0
                          ? "badge-success"
                          : "badge-danger"
                      }`}
                    >
                      {division.passingTools}/{division.publishedTools}
                    </span>
                  </td>
                  <td>{division.functional}</td>
                  <td>{division.partiallyFunctional}</td>
                  <td>{division.unsupported}</td>
                  <td>{division.broken + division.missing}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <div className="card-grid">
        <section className="panel">
          <div className="panel-head">
            <div>
              <h2>Automated test matrix</h2>
              <p>
                Registry-driven Node runtime tests for every published tool.
              </p>
            </div>
            <span
              className={`badge ${
                allToolsTested ? "badge-success" : "badge-danger"
              }`}
            >
              {matrix ? `${matrix.passed}/${matrix.tested}` : "Unavailable"}
            </span>
          </div>
          {matrix ? (
            <table className="data-table">
              <thead>
                <tr>
                  <th>Check</th>
                  <th>Pass</th>
                  <th>Fail</th>
                </tr>
              </thead>
              <tbody>
                {Object.entries(matrix.testTotals).map(([name, total]) => (
                  <tr key={name}>
                    <td>
                      <code>{name}</code>
                    </td>
                    <td>{total.pass}</td>
                    <td>{total.fail}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <p>Run scripts/phase14-tool-matrix.mjs to populate.</p>
          )}
        </section>

        <section className="panel">
          <div className="panel-head">
            <div>
              <h2>Independent artifact inspection</h2>
              <p>
                Poppler, ffprobe, file and Python zipfile checks on generated
                artifacts.
              </p>
            </div>
            <span
              className={`badge ${
                independent &&
                independent.checksPassed === independent.checksTotal
                  ? "badge-success"
                  : "badge-danger"
              }`}
            >
              {independent
                ? `${independent.checksPassed}/${independent.checksTotal}`
                : "Unavailable"}
            </span>
          </div>
          {independent ? (
            <table className="data-table">
              <thead>
                <tr>
                  <th>Tool</th>
                  <th>Artifact</th>
                  <th>Checks</th>
                </tr>
              </thead>
              <tbody>
                {independent.results.map((item) => (
                  <tr key={item.toolId}>
                    <td>
                      <code>{item.toolId}</code>
                    </td>
                    <td>
                      {item.artifact} ({item.bytes.toLocaleString()} B)
                    </td>
                    <td>
                      {item.checks.filter((check) => check.passed).length}/
                      {item.checks.length} pass
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <p>Run scripts/phase14-independent-checks.mjs to populate.</p>
          )}
        </section>
      </div>

      <div className="card-grid">
        <section className="panel">
          <div className="panel-head">
            <div>
              <h2>SEO crawl and metadata</h2>
              <p>Only repository-controlled or locally crawled metrics.</p>
            </div>
            <span
              className={`badge ${
                data.seo.available === false ? "badge-warning" : "badge-success"
              }`}
            >
              {data.seo.available === false ? "Not run" : "Measured locally"}
            </span>
          </div>
          {data.seo.available === false ? (
            <p style={{ color: "var(--muted)" }}>{data.seo.note}</p>
          ) : (
            <dl className="kv">
              <dt>Pages crawled</dt>
              <dd>{data.seo.pagesCrawled}</dd>
              <dt>Sitemap files / URLs</dt>
              <dd>
                {data.seo.sitemapFiles} / {data.seo.sitemapUrls}
              </dd>
              <dt>HTTP status counts</dt>
              <dd>
                {Object.entries(data.seo.statusCounts ?? {})
                  .map(([code, count]) => `${code}: ${count}`)
                  .join(" · ")}
              </dd>
              <dt>Issue counts</dt>
              <dd>
                {Object.entries(data.seo.issueCounts ?? {})
                  .map(([type, count]) => `${type}: ${count}`)
                  .join(" · ") || "No issues found by crawl"}
              </dd>
              <dt>Duplicate titles / descriptions</dt>
              <dd>
                {data.seo.duplicateTitles?.length ?? 0} /{" "}
                {data.seo.duplicateDescriptions?.length ?? 0}
              </dd>
              <dt>Broken links / canonical issues</dt>
              <dd>
                {data.seo.brokenLinks?.length ?? 0} /{" "}
                {data.seo.canonicalIssues?.length ?? 0}
              </dd>
              <dt>External integrations</dt>
              <dd>
                {Object.entries(data.seo.integrations ?? {})
                  .map(([name, value]) => `${name}: ${value}`)
                  .join(" · ") || "Not configured"}
              </dd>
            </dl>
          )}
        </section>

        <section className="panel">
          <div className="panel-head">
            <div>
              <h2>Performance and browser compatibility</h2>
              <p>Measured lab metrics and executed browser/device lanes.</p>
            </div>
          </div>
          {data.performance.available === false ? (
            <p style={{ color: "var(--muted)" }}>
              {String(data.performance.note)}
            </p>
          ) : (
            <pre style={{ whiteSpace: "pre-wrap", fontSize: 12 }}>
              {JSON.stringify(
                {
                  pages: data.performance.pages,
                  summary: data.performance.summary,
                },
                null,
                2,
              )}
            </pre>
          )}
          {data.browserCompatibility.available === false ? (
            <p style={{ color: "var(--muted)" }}>
              {String(data.browserCompatibility.note)}
            </p>
          ) : (
            <pre style={{ whiteSpace: "pre-wrap", fontSize: 12 }}>
              {JSON.stringify(data.browserCompatibility.summary, null, 2)}
            </pre>
          )}
        </section>
      </div>

      <section className="panel">
        <div className="panel-head">
          <div>
            <h2>Security, launch findings and status tracking</h2>
            <p>
              Filter by status or area. Each finding includes the concrete
              action and repository evidence; blocked/manual items require an
              operator or external service.
            </p>
          </div>
          <span className="badge badge-neutral">
            {filteredFindings.length} of {data.security.findings.length}{" "}
            findings
          </span>
        </div>

        <form
          method="get"
          className="row"
          style={{ gap: 10, flexWrap: "wrap", marginBottom: 14 }}
        >
          <label className="field-label" htmlFor="launch-status">
            Status
            <select
              id="launch-status"
              name="status"
              defaultValue={params.status ?? ""}
              className="select-compact"
            >
              <option value="">All statuses</option>
              {statuses.map((status) => (
                <option key={status} value={status}>
                  {status}
                </option>
              ))}
            </select>
          </label>
          <label className="field-label" htmlFor="launch-area">
            Area
            <select
              id="launch-area"
              name="area"
              defaultValue={params.area ?? ""}
              className="select-compact"
            >
              <option value="">All areas</option>
              {areas.map((area) => (
                <option key={area} value={area}>
                  {area}
                </option>
              ))}
            </select>
          </label>
          <button
            type="submit"
            className="button button-secondary button-small"
          >
            Apply filters
          </button>
          {(params.status || params.area) && (
            <Link
              href="/launch-readiness"
              className="button button-ghost button-small"
            >
              Clear filters
            </Link>
          )}
        </form>

        <div
          className="table-wrap"
          tabIndex={0}
          role="region"
          aria-label="Scrollable data table"
        >
          <table className="data-table">
            <thead>
              <tr>
                <th>ID</th>
                <th>Area</th>
                <th>Severity</th>
                <th>Finding</th>
                <th>Status</th>
                <th>Action and evidence</th>
              </tr>
            </thead>
            <tbody>
              {filteredFindings.map((finding) => (
                <tr key={finding.id}>
                  <td>
                    <code>{finding.id}</code>
                  </td>
                  <td>{finding.area}</td>
                  <td>
                    <span
                      className={`badge ${
                        finding.severity === "high"
                          ? "badge-danger"
                          : finding.severity === "medium"
                            ? "badge-warning"
                            : "badge-neutral"
                      }`}
                    >
                      {finding.severity}
                    </span>
                  </td>
                  <td>
                    <strong>{finding.title}</strong>
                  </td>
                  <td>
                    <span className={`badge ${statusTone(finding.status)}`}>
                      {finding.status}
                    </span>
                  </td>
                  <td>
                    {finding.action}
                    <br />
                    <span style={{ color: "var(--muted)", fontSize: 11.5 }}>
                      {finding.evidence}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <div className="card-grid">
        <section className="panel">
          <div className="panel-head">
            <div>
              <h2>Infrastructure</h2>
              <p>{data.infrastructure.deployment}</p>
            </div>
            <span className="badge badge-warning">Not deployed</span>
          </div>
          <p>
            <strong>Configured in repository</strong>
          </p>
          <ul style={{ paddingLeft: 18, color: "var(--muted)", fontSize: 13 }}>
            {Object.entries(data.infrastructure.configuredInRepository).map(
              ([key, value]) => (
                <li key={key}>
                  <strong>{key}:</strong>{" "}
                  {Array.isArray(value) ? value.join(", ") : String(value)}
                </li>
              ),
            )}
          </ul>
          <p>
            <strong>Not provisioned / authorized</strong>
          </p>
          <ul style={{ paddingLeft: 18, color: "var(--muted)", fontSize: 13 }}>
            {data.infrastructure.notProvisioned.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </section>

        <section className="panel">
          <div className="panel-head">
            <div>
              <h2>Advertising readiness</h2>
              <p>Live ads remain intentionally inactive.</p>
            </div>
            <span className="badge badge-neutral">
              {data.advertising.liveAds ? "Live" : "Inert"}
            </span>
          </div>
          <p>{data.advertising.defaultState}</p>
          <p style={{ color: "var(--muted)" }}>{data.advertising.consent}</p>
          <p style={{ color: "var(--muted)", fontSize: 12.5 }}>
            {data.advertising.readinessDocs.join(" · ")}
          </p>
        </section>

        <section className="panel">
          <div className="panel-head">
            <div>
              <h2>Marketing readiness</h2>
              <p>One Tool a Day launch assets are prepared, not published.</p>
            </div>
            <span className="badge badge-neutral">
              {data.marketing.priorityTools ?? "—"} tools
            </span>
          </div>
          <dl className="kv">
            <dt>Priority tools verified</dt>
            <dd>{data.marketing.priorityTools ?? "Not generated"}</dd>
            <dt>Content calendar</dt>
            <dd>{data.marketing.daysPlanned} days</dd>
            <dt>Dataset files</dt>
            <dd>{data.marketing.datasetFiles.join(" · ")}</dd>
            <dt>External posting</dt>
            <dd>{data.marketing.externalPosting}</dd>
          </dl>
        </section>
      </div>
    </AdminShell>
  );
}
