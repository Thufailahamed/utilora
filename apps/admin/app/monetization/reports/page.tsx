import type { Metadata } from "next";
import Link from "next/link";
import { authorized, api } from "../../actions";
import {
  formatCurrency,
  formatDateTime,
  formatNumber,
  formatPercent,
  type AdminRevenue,
} from "../../../lib/monetization";

export const metadata: Metadata = { title: "Revenue reports" };
export const dynamic = "force-dynamic";

const ranges = [
  ["7d", "Last 7 days"],
  ["30d", "Last 30 days"],
  ["mtd", "Month to date"],
  ["ytd", "Year to date"],
  ["yesterday", "Yesterday"],
  ["today", "Today"],
] as const;
const dimensions = [
  ["date", "Date"],
  ["country", "Country"],
  ["device", "Device platform"],
  ["ad_unit", "Ad unit"],
  ["format", "Ad format"],
  ["overview", "Account overview (no dimensions)"],
] as const;

export default async function MonetizationReportsPage({
  searchParams,
}: {
  searchParams: Promise<{
    range?: string;
    dimension?: string;
    refresh?: string;
  }>;
}) {
  if (!(await authorized())) return null;
  const params = await searchParams;
  const range = ranges.some(([value]) => value === params.range)
    ? params.range!
    : "30d";
  const dimension = dimensions.some(([value]) => value === params.dimension)
    ? params.dimension!
    : "date";
  const refresh = params.refresh === "1" ? "1" : "0";
  let data: AdminRevenue | null = null;
  let requestFailed = false;
  try {
    data = await api<AdminRevenue>(
      `monetization/revenue?range=${range}&dimension=${dimension}&refresh=${refresh}`,
    );
  } catch {
    requestFailed = true;
  }
  const report = data?.ok ? data.report : null;
  const currency = report?.currencyCode ?? "USD";
  const metricHeaders =
    report?.headers.filter((header) => header.type !== "DIMENSION") ?? [];
  const dimensionHeaders =
    report?.headers.filter((header) => header.type === "DIMENSION") ?? [];

  return (
    <>
      <div className="page-head">
        <div>
          <p className="eyebrow">Monetization</p>
          <h1>Revenue reports</h1>
          <p>
            Provider-reported Google AdSense Management API v2 reports. Without
            server-side OAuth credentials this page shows an explicit
            unavailable state; no revenue is fabricated.
          </p>
        </div>
        <span
          className={`badge ${report ? "badge-success" : data?.configured === false ? "badge-outline" : "badge-warning"}`}
        >
          {report
            ? "Provider-reported estimated"
            : data?.configured === false
              ? "Reporting not configured"
              : "Unavailable"}
        </span>
      </div>

      <section className="panel">
        <div className="panel-head">
          <div>
            <h2>Report parameters</h2>
            <p>
              Supported date ranges follow the official AdSense API enums and
              metrics include estimated earnings, pageviews, ad requests,
              matched requests, impressions, clicks, CTR, fill/coverage and
              RPMs.
            </p>
          </div>
        </div>
        <form method="get" className="toolbar">
          <div className="field">
            <label htmlFor="report-range">Date range</label>
            <select id="report-range" name="range" defaultValue={range}>
              {ranges.map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="report-dimension">Dimension</label>
            <select
              id="report-dimension"
              name="dimension"
              defaultValue={dimension}
            >
              {dimensions.map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </div>
          <div className="field" style={{ alignSelf: "end" }}>
            <button
              type="submit"
              className="button button-primary button-small"
            >
              Load report
            </button>
          </div>
          <div className="field" style={{ alignSelf: "end" }}>
            <Link
              href={`/monetization/reports?range=${range}&dimension=${dimension}&refresh=1`}
              className="button button-secondary button-small"
            >
              Refresh from AdSense
            </Link>
          </div>
        </form>
      </section>

      {requestFailed ? (
        <div className="callout callout-warning" style={{ marginTop: 14 }}>
          <div>
            <strong>Report request failed.</strong> The operator API could not
            be reached. No stored or assumed revenue is shown.
          </div>
        </div>
      ) : !data ? (
        <div className="callout callout-warning" style={{ marginTop: 14 }}>
          <div>No report response was returned.</div>
        </div>
      ) : !data.configured ? (
        <div className="callout callout-warning" style={{ marginTop: 14 }}>
          <div>
            <strong>AdSense reporting is not configured.</strong> {data.message}{" "}
            Required server-side variables:
            <code style={{ marginLeft: 6 }}>
              {(data.missing ?? []).join(", ") || "—"}
            </code>
            . First-party traffic and observed ad lifecycle data remain
            available on{" "}
            <Link href="/monetization/performance">Ad performance</Link>.
          </div>
        </div>
      ) : !data.ok || !report ? (
        <div className="callout callout-warning" style={{ marginTop: 14 }}>
          <div>
            <strong>AdSense reporting unavailable.</strong>{" "}
            {data.message ?? "The provider API did not return a usable report."}
            {data.code ? ` (${data.code})` : ""}
            {data.status ? ` · HTTP ${data.status}` : ""}
          </div>
        </div>
      ) : (
        <>
          <div className="stat-grid" style={{ marginTop: 16 }}>
            <div className="stat-card">
              <span>Estimated earnings</span>
              <strong>
                {formatCurrency(report.metrics.estimatedEarnings, currency)}
              </strong>
              <small>Provider-reported estimate · not final payout</small>
            </div>
            <div className="stat-card">
              <span>Page RPM</span>
              <strong>
                {formatCurrency(report.metrics.pageRpm, currency)}
              </strong>
              <small>
                {formatNumber(report.metrics.pageviews)} AdSense pageviews
              </small>
            </div>
            <div className="stat-card">
              <span>Impression RPM</span>
              <strong>
                {formatCurrency(report.metrics.impressionRpm, currency)}
              </strong>
              <small>
                {formatNumber(report.metrics.impressions)} impressions
              </small>
            </div>
            <div className="stat-card">
              <span>Fill / coverage rate</span>
              <strong>{formatPercent(report.metrics.fillRate)}</strong>
              <small>
                {formatNumber(report.metrics.matchedAdRequests)} matched of{" "}
                {formatNumber(report.metrics.adRequests)} ad requests
              </small>
            </div>
            <div className="stat-card">
              <span>Clicks / CTR</span>
              <strong>
                {formatNumber(report.metrics.clicks)} ·{" "}
                {formatPercent(report.metrics.ctr)}
              </strong>
              <small>Provider-reported clicks</small>
            </div>
            <div className="stat-card">
              <span>Report fetched</span>
              <strong>{data.cached ? "Cached" : "Fresh"}</strong>
              <small>
                {formatDateTime(data.fetchedAt)} · {report.startDate ?? "—"} to{" "}
                {report.endDate ?? "—"}
              </small>
            </div>
          </div>

          <div className="callout" style={{ marginTop: 14 }}>
            <div>
              <strong>
                Classification: provider-reported estimated earnings.
              </strong>{" "}
              {data.message} AdSense may omit days without activity. Raw AdSense
              values are shown without mixing in first-party pageviews or
              hypothetical forecast revenue.
            </div>
          </div>

          {report.parseWarnings.length > 0 && (
            <div className="callout callout-warning" style={{ marginTop: 14 }}>
              <div>{report.parseWarnings.join(" ")}</div>
            </div>
          )}

          <section className="panel" style={{ marginTop: 16 }}>
            <div className="panel-head">
              <div>
                <h2>Report rows</h2>
                <p>
                  {report.rows.length} row(s) · currency {currency} ·{" "}
                  {dimensions.find(([value]) => value === dimension)?.[1]}
                </p>
              </div>
              <span className="badge badge-neutral">{range}</span>
            </div>
            {report.rows.length === 0 ? (
              <div className="empty">
                <strong>No rows returned</strong>
                <p>
                  AdSense returned no report rows for this range and dimension.
                  This does not prove zero activity; try another range or
                  dimension.
                </p>
              </div>
            ) : (
              <div
                className="table-wrap"
                tabIndex={0}
                role="region"
                aria-label="AdSense report rows"
              >
                <table className="data-table">
                  <thead>
                    <tr>
                      {dimensionHeaders.map((header) => (
                        <th key={header.name}>{header.name}</th>
                      ))}
                      {metricHeaders.map((header) => (
                        <th key={header.name}>{header.name}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {report.rows.map((row, index) => (
                      <tr key={index}>
                        {dimensionHeaders.map((header) => (
                          <td key={header.name}>
                            {row.dimensions[header.name] ?? "—"}
                          </td>
                        ))}
                        {metricHeaders.map((header) => {
                          const value = row.metrics[header.name];
                          const isCurrency =
                            header.type === "METRIC_CURRENCY" ||
                            header.currencyCode !== null;
                          const isRatio =
                            header.name.includes("CTR") ||
                            header.name.includes("COVERAGE") ||
                            header.type === "METRIC_RATIO";
                          return (
                            <td key={header.name}>
                              {typeof value === "number"
                                ? isCurrency
                                  ? formatCurrency(
                                      value,
                                      header.currencyCode ?? currency,
                                    )
                                  : isRatio
                                    ? formatPercent(value, 4)
                                    : formatNumber(
                                        value,
                                        value % 1 === 0 ? 0 : 2,
                                      )
                                : (value ?? "—")}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}
    </>
  );
}
