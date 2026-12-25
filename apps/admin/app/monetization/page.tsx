import type { Metadata } from "next";
import Link from "next/link";
import { authorized, api } from "../actions";
import {
  formatCurrency,
  formatDateTime,
  formatNumber,
  formatPercent,
  type AdminOverview,
  type AdminPerformance,
  type AdminRevenue,
} from "../../lib/monetization";

export const metadata: Metadata = { title: "Revenue overview" };
export const dynamic = "force-dynamic";

const links = [
  [
    "/monetization/providers",
    "Providers & consent",
    "AdSense credentials, Auto Ads, certified CMP adapter and future providers.",
  ],
  [
    "/monetization/units",
    "Ad units",
    "Configure numeric AdSense slot IDs, layout keys and reserved dimensions.",
  ],
  [
    "/monetization/placements",
    "Placements",
    "Enable, disable and tune each placement independently.",
  ],
  [
    "/monetization/pages",
    "Page rules",
    "Exclude specific public paths from advertising.",
  ],
  [
    "/monetization/categories",
    "Category rules",
    "Enable or restrict ads per registry category.",
  ],
  [
    "/monetization/devices",
    "Device rules",
    "Desktop, tablet and mobile density and overlay controls.",
  ],
  [
    "/monetization/reports",
    "Revenue reports",
    "Provider-reported AdSense reports when OAuth is configured.",
  ],
  [
    "/monetization/forecasting",
    "Forecasting",
    "Hypothetical monthly and annual revenue scenario calculator.",
  ],
  [
    "/monetization/experiments",
    "Experiments",
    "Controlled placement and density experiments with session assignment.",
  ],
  [
    "/monetization/consent",
    "Consent statistics",
    "Aggregate consent choices and regional opt-in readiness.",
  ],
  [
    "/monetization/performance",
    "Ad performance",
    "First-party observed traffic, tool, ad lifecycle and Web Vitals metrics.",
  ],
  [
    "/monetization/history",
    "Configuration history",
    "Audited operator changes to monetization settings.",
  ],
  [
    "/monetization/readiness",
    "AdSense readiness",
    "Policy and approval checklist; never a guarantee of approval.",
  ],
  [
    "/subscriptions",
    "Subscriptions foundation",
    "Planned plans and entitlement status; no payments active.",
  ],
] as const;

export default async function MonetizationOverviewPage() {
  if (!(await authorized())) return null;
  let overview: AdminOverview | null = null;
  let performance: AdminPerformance | null = null;
  let revenue: AdminRevenue | null = null;
  let apiAvailable = true;
  try {
    [overview, performance, revenue] = await Promise.all([
      api<AdminOverview>("monetization/overview"),
      api<AdminPerformance>("monetization/performance?days=30").catch(
        () => null,
      ),
      api<AdminRevenue>("monetization/revenue?range=30d&dimension=date").catch(
        () => null,
      ),
    ]);
  } catch {
    apiAvailable = false;
  }

  const config = overview?.config;
  const readiness = overview?.readiness;
  const revenueReady = Boolean(revenue?.ok && revenue.report);
  const impressions = revenue?.report?.metrics.impressions ?? null;
  const pageviews = revenue?.report?.metrics.pageviews ?? null;

  return (
    <>
      <div className="page-head">
        <div>
          <p className="eyebrow">Monetization</p>
          <h1>Revenue overview</h1>
          <p>
            Live configuration state, provider reporting availability and
            first-party observed metrics. Actual provider-reported estimated
            earnings, first-party observations and hypothetical forecasts are
            kept clearly separate; unavailable values are never replaced with
            invented numbers.
          </p>
        </div>
        <span
          className={`badge ${apiAvailable ? "badge-success" : "badge-warning"}`}
        >
          {apiAvailable ? "Operator API connected" : "Operator API unavailable"}
        </span>
      </div>

      {!apiAvailable || !overview ? (
        <div className="callout callout-warning">
          <div>
            <strong>Monetization configuration could not be loaded.</strong>{" "}
            Check <code>UTILORA_API_URL</code>, <code>ADMIN_ACCESS_TOKEN</code>{" "}
            and that D1 migration <code>0006_monetization.sql</code> is applied.
            No configuration values or metrics are invented when the API is
            unavailable.
          </div>
        </div>
      ) : (
        <>
          <div className="stat-grid">
            <div className="stat-card">
              <span>Master advertising switch</span>
              <strong>{config?.enabled ? "On" : "Off"}</strong>
              <small>
                {config?.managed
                  ? "Runtime configuration stored in D1"
                  : "No runtime rows yet; using safe defaults"}
              </small>
            </div>
            <div className="stat-card">
              <span>AdSense provider</span>
              <strong>
                {config?.provider.enabled ? "Enabled" : "Disabled"}
              </strong>
              <small>
                Publisher{" "}
                {config?.provider.publisherId ? "configured" : "not configured"}{" "}
                · /ads.txt {overview.adsTxtReady ? "ready" : "404"}
              </small>
            </div>
            <div className="stat-card">
              <span>Configured units</span>
              <strong>{readiness?.configuredUnits ?? 0}</strong>
              <small>
                {readiness?.enabledUnits ?? 0} units enabled across{" "}
                {readiness?.enabledPlacements ?? 0} enabled placements
              </small>
            </div>
            <div className="stat-card">
              <span>Provider revenue (30d)</span>
              <strong>
                {revenueReady
                  ? formatCurrency(
                      revenue!.report!.metrics.estimatedEarnings,
                      revenue!.report!.currencyCode ?? "USD",
                    )
                  : "Unavailable"}
              </strong>
              <small>
                {revenueReady
                  ? "Provider-reported estimated earnings"
                  : revenue?.missing?.length
                    ? `Missing: ${revenue.missing.join(", ")}`
                    : "AdSense reporting credentials not configured"}
              </small>
            </div>
          </div>

          {readiness && readiness.blockers.length > 0 && (
            <div className="callout callout-warning" style={{ marginTop: 14 }}>
              <div>
                <strong>Activation blockers.</strong>
                <ul style={{ marginTop: 6, display: "grid", gap: 4 }}>
                  {readiness.blockers.map((blocker) => (
                    <li key={blocker}>• {blocker}</li>
                  ))}
                </ul>
              </div>
            </div>
          )}

          <div className="card-grid" style={{ marginTop: 16 }}>
            <section className="panel">
              <div className="panel-head">
                <div>
                  <h2>Provider-reported revenue</h2>
                  <p>
                    Google AdSense Management API v2 · last 30 days · actual
                    only when OAuth credentials are configured.
                  </p>
                </div>
                <span
                  className={`badge ${revenueReady ? "badge-success" : "badge-outline"}`}
                >
                  {revenueReady ? "Estimated · provider" : "Unavailable"}
                </span>
              </div>
              {revenueReady ? (
                <>
                  <dl className="kv">
                    <dt>Estimated earnings</dt>
                    <dd>
                      {formatCurrency(
                        revenue!.report!.metrics.estimatedEarnings,
                        revenue!.report!.currencyCode ?? "USD",
                      )}
                    </dd>
                    <dt>Page RPM</dt>
                    <dd>
                      {formatCurrency(
                        revenue!.report!.metrics.pageRpm,
                        revenue!.report!.currencyCode ?? "USD",
                      )}
                    </dd>
                    <dt>Impression RPM</dt>
                    <dd>
                      {formatCurrency(
                        revenue!.report!.metrics.impressionRpm,
                        revenue!.report!.currencyCode ?? "USD",
                      )}
                    </dd>
                    <dt>AdSense pageviews</dt>
                    <dd>{formatNumber(pageviews)}</dd>
                    <dt>AdSense impressions</dt>
                    <dd>{formatNumber(impressions)}</dd>
                    <dt>Fill rate (matched / requests)</dt>
                    <dd>{formatPercent(revenue!.report!.metrics.fillRate)}</dd>
                    <dt>Classification</dt>
                    <dd>
                      Provider-reported estimated earnings; not final payout.
                    </dd>
                  </dl>
                  <p
                    style={{
                      marginTop: 10,
                      fontSize: 12.5,
                      color: "var(--muted)",
                    }}
                  >
                    Fetched {formatDateTime(revenue?.fetchedAt)}. Full report:{" "}
                    <Link href="/monetization/reports">Revenue reports</Link>.
                  </p>
                </>
              ) : (
                <div className="empty">
                  <strong>No provider revenue data</strong>
                  <p>
                    {revenue?.message ??
                      "AdSense reporting credentials are not configured. This is not zero revenue performance; it is unavailable data."}
                  </p>
                </div>
              )}
            </section>

            <section className="panel">
              <div className="panel-head">
                <div>
                  <h2>First-party observed analytics</h2>
                  <p>
                    Last 30 days · aggregate counts stored only when
                    <code> first-party analytics</code> and analytics consent
                    are active.
                  </p>
                </div>
                <span
                  className={`badge ${performance?.hasData ? "badge-success" : "badge-outline"}`}
                >
                  {performance?.hasData ? "Observed data" : "No events yet"}
                </span>
              </div>
              <dl className="kv">
                <dt>Pageviews</dt>
                <dd>
                  {performance?.hasData
                    ? formatNumber(performance.totals.pageviews)
                    : "—"}
                </dd>
                <dt>Sessions</dt>
                <dd>
                  {performance?.hasData
                    ? formatNumber(performance.totals.sessions)
                    : "—"}
                </dd>
                <dt>Unique visitors (hashed)</dt>
                <dd>
                  {performance?.hasData
                    ? formatNumber(performance.totals.uniqueVisitors)
                    : "—"}
                </dd>
                <dt>Tool completions</dt>
                <dd>
                  {performance?.hasData
                    ? formatNumber(performance.totals.toolCompletions)
                    : "—"}
                </dd>
                <dt>Observed ad fill rate</dt>
                <dd>
                  {performance?.adObservation.observedFillRate !== null &&
                  performance?.adObservation.observedFillRate !== undefined
                    ? formatPercent(performance.adObservation.observedFillRate)
                    : "—"}
                </dd>
                <dt>Web Vitals (LCP / INP / CLS)</dt>
                <dd>
                  {performance?.webVitals.lcpMs !== null &&
                  performance?.webVitals.lcpMs !== undefined
                    ? `${formatNumber(performance.webVitals.lcpMs)} ms`
                    : "—"}{" "}
                  /{" "}
                  {performance?.webVitals.inpMs !== null &&
                  performance?.webVitals.inpMs !== undefined
                    ? `${formatNumber(performance.webVitals.inpMs)} ms`
                    : "—"}{" "}
                  /{" "}
                  {performance?.webVitals.cls !== null &&
                  performance?.webVitals.cls !== undefined
                    ? performance.webVitals.cls.toFixed(3)
                    : "—"}
                </dd>
                <dt>Configuration updated</dt>
                <dd>{formatDateTime(config?.updatedAt)}</dd>
              </dl>
              <p
                style={{ marginTop: 10, fontSize: 12.5, color: "var(--muted)" }}
              >
                Observed client lifecycle events are not revenue or billed
                impressions. See{" "}
                <Link href="/monetization/performance">Ad performance</Link>.
              </p>
            </section>
          </div>

          <section className="panel" style={{ marginTop: 16 }}>
            <div className="panel-head">
              <div>
                <h2>Consent and privacy configuration</h2>
                <p>
                  Consent Mode v2 defaults to denied; optional scripts load only
                  after opt-in.
                </p>
              </div>
              <span
                className={`badge ${config?.privacy.cmpProvider === "utilora" ? "badge-warning" : "badge-success"}`}
              >
                CMP: {config?.privacy.cmpProvider ?? "utilora"}
              </span>
            </div>
            <dl className="kv">
              <dt>Certified CMP requirement</dt>
              <dd>
                {config?.privacy.requireCertifiedCmp
                  ? "Enforced for EEA/UK/Switzerland AdSense traffic"
                  : "Explicitly disabled (not recommended)"}
              </dd>
              <dt>CMP script URL</dt>
              <dd>
                {config?.privacy.cmpScriptUrl
                  ? "Configured (https)"
                  : "Not configured — built-in consent UI is not a certified CMP"}
              </dd>
              <dt>Cloudflare Web Analytics</dt>
              <dd>
                {overview.analytics.cloudflareWebAnalyticsConfigured
                  ? "Token configured; loads only after analytics consent"
                  : "Not configured"}
              </dd>
              <dt>First-party analytics collector</dt>
              <dd>
                {overview.analytics.firstPartyEnabled
                  ? "Enabled in runtime configuration"
                  : "Disabled in runtime configuration"}
              </dd>
              <dt>Global Privacy Control</dt>
              <dd>Honored as an opt-out for optional analytics and ads</dd>
            </dl>
          </section>
        </>
      )}

      <section className="panel" style={{ marginTop: 16 }}>
        <div className="panel-head">
          <div>
            <h2>Monetization workspace</h2>
            <p>
              Every operational surface required for advertising and
              monetization management.
            </p>
          </div>
        </div>
        <div className="card-grid">
          {links.map(([href, title, description]) => (
            <Link href={href} className="nav-card" key={href}>
              <h3>{title}</h3>
              <p>{description}</p>
            </Link>
          ))}
        </div>
      </section>
    </>
  );
}
