import type { Metadata } from "next";
import { authorized, api } from "../../actions";
import {
  formatDateTime,
  formatNumber,
  formatPercent,
  type AdminPerformance,
} from "../../../lib/monetization";

export const metadata: Metadata = { title: "Advertisement performance" };
export const dynamic = "force-dynamic";

function BreakdownTable({
  title,
  values,
  label,
}: {
  title: string;
  values: Record<string, number>;
  label: string;
}) {
  const entries = Object.entries(values).sort((a, b) => b[1] - a[1]);
  return (
    <section className="panel">
      <div className="panel-head">
        <div>
          <h2>{title}</h2>
          <p>First-party aggregate counts for the selected range.</p>
        </div>
        <span className="badge badge-neutral">{entries.length} rows</span>
      </div>
      {entries.length === 0 ? (
        <p className="muted">No recorded values.</p>
      ) : (
        <div
          className="table-wrap"
          tabIndex={0}
          role="region"
          aria-label={title}
        >
          <table className="data-table">
            <thead>
              <tr>
                <th>{label}</th>
                <th>Count</th>
              </tr>
            </thead>
            <tbody>
              {entries.map(([key, value]) => (
                <tr key={key}>
                  <td>{key || "—"}</td>
                  <td>{formatNumber(value)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

export default async function MonetizationPerformancePage({
  searchParams,
}: {
  searchParams: Promise<{ days?: string }>;
}) {
  if (!(await authorized())) return null;
  const params = await searchParams;
  const requestedDays = Number.parseInt(params.days ?? "30", 10);
  const days = [7, 30, 90].includes(requestedDays) ? requestedDays : 30;
  let data: AdminPerformance | null = null;
  let available = true;
  try {
    data = await api<AdminPerformance>(`monetization/performance?days=${days}`);
  } catch {
    available = false;
  }

  return (
    <>
      <div className="page-head">
        <div>
          <p className="eyebrow">Monetization</p>
          <h1>Advertisement performance</h1>
          <p>
            First-party observed traffic, tool usage, consent and ad lifecycle
            events plus sampled Core Web Vitals. Client-observed events are not
            billed impressions or revenue; provider revenue lives on{" "}
            <a
              href="/monetization/reports"
              style={{ textDecoration: "underline" }}
            >
              Revenue reports
            </a>
            .
          </p>
        </div>
        <form method="get" className="toolbar" style={{ margin: 0 }}>
          <div className="field">
            <label htmlFor="perf-days">Range</label>
            <select id="perf-days" name="days" defaultValue={String(days)}>
              <option value="7">Last 7 days</option>
              <option value="30">Last 30 days</option>
              <option value="90">Last 90 days</option>
            </select>
          </div>
          <div className="field" style={{ alignSelf: "end" }}>
            <button
              type="submit"
              className="button button-secondary button-small"
            >
              Update range
            </button>
          </div>
        </form>
      </div>

      {!available || !data ? (
        <div className="callout callout-warning">
          <div>
            <strong>Performance data could not be loaded.</strong> No metrics
            are fabricated when the operator API is unavailable.
          </div>
        </div>
      ) : (
        <>
          <div className="callout" style={{ marginBottom: 14 }}>
            <div>
              <strong>Classification: first-party observed.</strong>{" "}
              {data.hasData
                ? `Range ${data.fromDay} to ${data.toDay}. ${data.note}`
                : `Range ${data.fromDay} to ${data.toDay}. No events collected yet. ${data.note}`}
            </div>
          </div>

          <div className="stat-grid">
            <div className="stat-card">
              <span>Pageviews</span>
              <strong>
                {data.hasData ? formatNumber(data.totals.pageviews) : "—"}
              </strong>
              <small>First-party pageview events</small>
            </div>
            <div className="stat-card">
              <span>Sessions</span>
              <strong>
                {data.hasData ? formatNumber(data.totals.sessions) : "—"}
              </strong>
              <small>New browser tab sessions</small>
            </div>
            <div className="stat-card">
              <span>Unique / returning</span>
              <strong>
                {data.hasData
                  ? `${formatNumber(data.totals.uniqueVisitors)} / ${formatNumber(data.totals.returningVisitors)}`
                  : "—"}
              </strong>
              <small>Random visitor ID hashed with SHA-256</small>
            </div>
            <div className="stat-card">
              <span>Tool views / completions</span>
              <strong>
                {data.hasData
                  ? `${formatNumber(data.totals.toolViews)} / ${formatNumber(data.totals.toolCompletions)}`
                  : "—"}
              </strong>
              <small>Payload-free tool events</small>
            </div>
            <div className="stat-card">
              <span>Observed ad fill rate</span>
              <strong>
                {data.adObservation.observedFillRate !== null
                  ? formatPercent(data.adObservation.observedFillRate)
                  : "—"}
              </strong>
              <small>
                {formatNumber(data.adObservation.filled)} filled ·{" "}
                {formatNumber(data.adObservation.unfilled)} unfilled ·{" "}
                {formatNumber(data.adObservation.failed)} failed ·{" "}
                {formatNumber(data.adObservation.blocked)} blocked
              </small>
            </div>
            <div className="stat-card">
              <span>Web Vitals averages</span>
              <strong>
                {data.webVitals.lcpMs !== null
                  ? `${formatNumber(data.webVitals.lcpMs)} ms`
                  : "—"}{" "}
                /{" "}
                {data.webVitals.inpMs !== null
                  ? `${formatNumber(data.webVitals.inpMs)} ms`
                  : "—"}{" "}
                /{" "}
                {data.webVitals.cls !== null
                  ? data.webVitals.cls.toFixed(3)
                  : "—"}
              </strong>
              <small>Sampled LCP / INP proxy (max event) / CLS</small>
            </div>
          </div>

          <div className="card-grid" style={{ marginTop: 16 }}>
            <BreakdownTable
              title="Pageviews by category"
              values={data.breakdowns.byCategory}
              label="Category"
            />
            <BreakdownTable
              title="Pageviews by device"
              values={data.breakdowns.byDevice}
              label="Device"
            />
            <BreakdownTable
              title="Pageviews by country (edge header)"
              values={data.breakdowns.byCountry}
              label="Country code"
            />
            <BreakdownTable
              title="Traffic sources (referrer host)"
              values={data.breakdowns.bySource}
              label="Source"
            />
            <BreakdownTable
              title="Pageviews by page type"
              values={data.breakdowns.byPageType}
              label="Page type"
            />
            <BreakdownTable
              title="Ad events by placement and status"
              values={data.breakdowns.byPlacementStatus}
              label="Placement:status"
            />
            <BreakdownTable
              title="Tool views"
              values={data.breakdowns.byTool}
              label="Tool ID"
            />
            <BreakdownTable
              title="Tool completions"
              values={data.breakdowns.byToolCompletion}
              label="Tool ID"
            />
          </div>

          <section className="panel" style={{ marginTop: 16 }}>
            <div className="panel-head">
              <div>
                <h2>Daily trends</h2>
                <p>
                  Observed pageviews, sessions and tool completions by UTC day.
                </p>
              </div>
              <span className="badge badge-neutral">
                {data.trends.length} day(s) with data
              </span>
            </div>
            {data.trends.length === 0 ? (
              <div className="empty">
                <strong>No daily events yet</strong>
                <p>
                  Enable first-party analytics in runtime configuration and
                  collect events with visitor analytics consent to populate this
                  table.
                </p>
              </div>
            ) : (
              <div
                className="table-wrap"
                tabIndex={0}
                role="region"
                aria-label="Daily analytics trends"
              >
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Day (UTC)</th>
                      <th>Pageviews</th>
                      <th>Sessions</th>
                      <th>Tool completions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.trends.map((row) => (
                      <tr key={row.day}>
                        <td>{row.day}</td>
                        <td>{formatNumber(row.pageviews)}</td>
                        <td>{formatNumber(row.sessions)}</td>
                        <td>{formatNumber(row.toolCompletions)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section className="panel" style={{ marginTop: 16 }}>
            <div className="panel-head">
              <div>
                <h2>Ad lifecycle observation</h2>
                <p>{data.adObservation.note}</p>
              </div>
            </div>
            <dl className="kv">
              <dt>Requested</dt>
              <dd>{formatNumber(data.adObservation.requested)}</dd>
              <dt>Filled</dt>
              <dd>{formatNumber(data.adObservation.filled)}</dd>
              <dt>Unfilled</dt>
              <dd>{formatNumber(data.adObservation.unfilled)}</dd>
              <dt>Failed</dt>
              <dd>{formatNumber(data.adObservation.failed)}</dd>
              <dt>Blocked</dt>
              <dd>{formatNumber(data.adObservation.blocked)}</dd>
              <dt>Observed fill rate</dt>
              <dd>{formatPercent(data.adObservation.observedFillRate)}</dd>
              <dt>Provider revenue</dt>
              <dd>
                Not combined here. See{" "}
                <a
                  href="/monetization/reports"
                  style={{ textDecoration: "underline" }}
                >
                  Revenue reports
                </a>{" "}
                for provider-reported AdSense metrics when configured.
              </dd>
              <dt>Generated</dt>
              <dd>{formatDateTime(data.generatedAt)}</dd>
            </dl>
          </section>
        </>
      )}
    </>
  );
}
