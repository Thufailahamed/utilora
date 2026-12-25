import type { Metadata } from "next";
import Link from "next/link";
import { authorized, api } from "../../actions";
import {
  formatNumber,
  type AdminOverview,
  type AdminPerformance,
} from "../../../lib/monetization";

export const metadata: Metadata = { title: "Consent statistics" };
export const dynamic = "force-dynamic";

const choiceLabels: Record<string, string> = {
  accepted_all: "Accepted all",
  rejected_all: "Rejected non-essential",
  custom: "Custom preferences",
  withdrawn: "Withdrawn",
  unset: "Unset",
  unknown: "Unknown",
};

export default async function MonetizationConsentPage() {
  if (!(await authorized())) return null;
  let overview: AdminOverview | null = null;
  let performance: AdminPerformance | null = null;
  let available = true;
  try {
    [overview, performance] = await Promise.all([
      api<AdminOverview>("monetization/overview"),
      api<AdminPerformance>("monetization/performance?days=30").catch(
        () => null,
      ),
    ]);
  } catch {
    available = false;
  }
  const choices = Object.entries(
    performance?.breakdowns.byConsentChoice ?? {},
  ).sort((a, b) => b[1] - a[1]);
  const total = choices.reduce((sum, [, value]) => sum + value, 0);
  const regions = Object.entries(performance?.breakdowns.byConsentRegion ?? {})
    .map(([key, value]) => {
      const separator = key.lastIndexOf(":");
      return {
        choice: separator >= 0 ? key.slice(0, separator) : key,
        country: separator >= 0 ? key.slice(separator + 1) : "ZZ",
        value,
      };
    })
    .sort((a, b) => b.value - a.value);
  const config = overview?.config;

  return (
    <>
      <div className="page-head">
        <div>
          <p className="eyebrow">Monetization</p>
          <h1>Consent statistics</h1>
          <p>
            Aggregate privacy-choice counts from first-party analytics when
            enabled. No identifiers, IP addresses or individual consent records
            are stored or displayed.
          </p>
        </div>
        <span
          className={`badge ${available ? "badge-success" : "badge-warning"}`}
        >
          {available ? "Operator API connected" : "Operator API unavailable"}
        </span>
      </div>

      {!available || !overview ? (
        <div className="callout callout-warning">
          <div>
            <strong>Consent statistics could not be loaded.</strong> No values
            are fabricated.
          </div>
        </div>
      ) : (
        <>
          <div className="stat-grid">
            <div className="stat-card">
              <span>Consent events (30d)</span>
              <strong>
                {performance?.hasData ? formatNumber(total) : "—"}
              </strong>
              <small>
                {performance?.hasData
                  ? "Aggregate choice events"
                  : "No consent events collected yet"}
              </small>
            </div>
            <div className="stat-card">
              <span>Consent management adapter</span>
              <strong>{config?.privacy.cmpProvider ?? "utilora"}</strong>
              <small>
                {config?.privacy.cmpProvider === "utilora"
                  ? "Built-in UI · not a Google-certified CMP"
                  : "External/certified CMP adapter configured"}
              </small>
            </div>
            <div className="stat-card">
              <span>Certified CMP required</span>
              <strong>
                {config?.privacy.requireCertifiedCmp ? "Yes" : "No"}
              </strong>
              <small>EEA, UK and Switzerland AdSense traffic</small>
            </div>
            <div className="stat-card">
              <span>First-party analytics</span>
              <strong>
                {overview.analytics.firstPartyEnabled ? "Enabled" : "Disabled"}
              </strong>
              <small>
                Consent events are stored only when this collector is enabled.
              </small>
            </div>
          </div>

          <section className="panel" style={{ marginTop: 16 }}>
            <div className="panel-head">
              <div>
                <h2>Consent choices by category</h2>
                <p>
                  Last 30 days · aggregate counts only · choice events are
                  anonymous and sent without a visitor identifier.
                </p>
              </div>
              <span
                className={`badge ${performance?.hasData ? "badge-success" : "badge-outline"}`}
              >
                {performance?.hasData ? "Observed" : "No data"}
              </span>
            </div>
            {!performance?.hasData || total === 0 ? (
              <div className="empty">
                <strong>No consent events recorded</strong>
                <p>
                  Consent controls and Consent Mode still work locally in every
                  browser. This panel stays empty until the runtime
                  configuration enables first-party analytics collection and
                  visitors make choices.
                </p>
              </div>
            ) : (
              <div
                className="table-wrap"
                tabIndex={0}
                role="region"
                aria-label="Consent choice counts"
              >
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Choice</th>
                      <th>Events</th>
                      <th>Share</th>
                    </tr>
                  </thead>
                  <tbody>
                    {choices.map(([choice, value]) => (
                      <tr key={choice}>
                        <td>{choiceLabels[choice] ?? choice}</td>
                        <td>{formatNumber(value)}</td>
                        <td>{((value / total) * 100).toFixed(1)}%</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {regions.length > 0 && (
            <section className="panel" style={{ marginTop: 16 }}>
              <div className="panel-head">
                <div>
                  <h2>Choices by approximate region</h2>
                  <p>
                    Country codes come from Cloudflare edge headers; country is
                    stored as a coarse aggregate dimension, never linked to an
                    individual.
                  </p>
                </div>
              </div>
              <div
                className="table-wrap"
                tabIndex={0}
                role="region"
                aria-label="Consent choices by region"
              >
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Country / region code</th>
                      <th>Choice</th>
                      <th>Events</th>
                    </tr>
                  </thead>
                  <tbody>
                    {regions.map((row) => (
                      <tr key={`${row.choice}-${row.country}`}>
                        <td>
                          <code>{row.country}</code>
                        </td>
                        <td>{choiceLabels[row.choice] ?? row.choice}</td>
                        <td>{formatNumber(row.value)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          <section className="panel" style={{ marginTop: 16 }}>
            <div className="panel-head">
              <div>
                <h2>Compliance status and limitations</h2>
                <p>Implementation facts, not a legal compliance claim.</p>
              </div>
            </div>
            <dl className="kv">
              <dt>Google Consent Mode v2</dt>
              <dd>
                Default denied for ad storage, ad user data, ad personalization
                and analytics storage before AdSense loads; updated from
                choices.
              </dd>
              <dt>Built-in privacy choices</dt>
              <dd>
                Accept all, reject non-essential, granular analytics /
                advertising / personalization, save custom and withdraw.
              </dd>
              <dt>Global Privacy Control</dt>
              <dd>Honored as an opt-out for optional analytics and ads.</dd>
              <dt>US state privacy</dt>
              <dd>
                Optional analytics and ads remain off until opt-in and GPC is
                honored; legal review for specific state requirements remains
                required.
              </dd>
              <dt>EEA / UK / Switzerland</dt>
              <dd>
                Ads remain blocked there unless a certified CMP adapter is
                configured and supplies TCF consent. The built-in banner is not
                represented as certified.
              </dd>
            </dl>
            <p style={{ marginTop: 12, fontSize: 13, color: "var(--muted)" }}>
              Configure consent, CMP and analytics on{" "}
              <Link href="/monetization/providers">
                Providers &amp; consent
              </Link>
              . Read the full policy notes in{" "}
              <code>docs/CONSENT_MANAGEMENT.md</code>.
            </p>
          </section>
        </>
      )}
    </>
  );
}
