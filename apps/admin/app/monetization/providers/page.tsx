import type { Metadata } from "next";
import { authorized, api } from "../../actions";
import {
  saveMonetizationAutoAds,
  saveMonetizationMaster,
  saveMonetizationPrivacy,
  saveMonetizationProvider,
} from "../../actions";
import type { AdminOverview, AdminProviders } from "../../../lib/monetization";

export const metadata: Metadata = { title: "Providers & consent" };
export const dynamic = "force-dynamic";

export default async function MonetizationProvidersPage() {
  if (!(await authorized())) return null;
  let overview: AdminOverview | null = null;
  let providers: AdminProviders | null = null;
  let available = true;
  try {
    [overview, providers] = await Promise.all([
      api<AdminOverview>("monetization/overview"),
      api<AdminProviders>("monetization/providers"),
    ]);
  } catch {
    available = false;
  }

  if (!available || !overview || !providers) {
    return (
      <>
        <div className="page-head">
          <div>
            <p className="eyebrow">Monetization</p>
            <h1>Advertising providers</h1>
            <p>
              Configure Google AdSense and future provider adapters, Auto Ads,
              consent management and analytics providers.
            </p>
          </div>
          <span className="badge badge-warning">Operator API unavailable</span>
        </div>
        <div className="callout callout-warning">
          <div>
            <strong>Provider configuration could not be loaded.</strong> Check
            the operator API and D1 migration 0006. No provider state is
            modified or invented.
          </div>
        </div>
      </>
    );
  }

  const config = overview.config;
  const autoAds = config.provider.autoAds;

  return (
    <>
      <div className="page-head">
        <div>
          <p className="eyebrow">Monetization</p>
          <h1>Advertising providers</h1>
          <p>
            Google AdSense is the primary adapter. Runtime settings are stored
            in D1 and audited with configuration history; credentials are never
            stored in D1 or returned by the API.
          </p>
        </div>
        <span className="badge badge-success">Operator API connected</span>
      </div>

      <div className="callout" style={{ marginBottom: 14 }}>
        <div>
          <strong>Activation gates.</strong> Ads serve only when the master
          switch is on, the provider is enabled, a valid publisher ID and
          enabled numeric unit slots exist, the page/placement/category/device
          rules allow the slot, the visitor has advertising consent, no Global
          Privacy Control opt-out is active, the visitor is not entitled to an
          ad-free plan, and — in the EEA/UK/Switzerland — a certified CMP
          supplies TCF consent.
        </div>
      </div>

      <section className="panel">
        <div className="panel-head">
          <div>
            <h2>Master advertising switch</h2>
            <p>
              Emergency global off switch. Disabling it immediately suppresses
              every manual placement and prevents Auto Ads initialization.
            </p>
          </div>
          <span
            className={`badge ${config.enabled ? "badge-success" : "badge-outline"}`}
          >
            {config.enabled ? "Enabled" : "Disabled"}
          </span>
        </div>
        <form action={saveMonetizationMaster} className="toolbar">
          <label className="toolbar" style={{ margin: 0, gap: 8 }}>
            <input
              type="checkbox"
              name="enabled"
              defaultChecked={config.enabled}
            />
            Enable advertising (still requires provider, publisher, units and
            consent)
          </label>
          <button type="submit" className="button button-primary button-small">
            Save master switch
          </button>
        </form>
      </section>

      <section className="panel" style={{ marginTop: 16 }}>
        <div className="panel-head">
          <div>
            <h2>Provider adapters</h2>
            <p>
              Extensible `AdProviderAdapter` registry. Only implemented adapters
              can be enabled; AdSense is the live provider.
            </p>
          </div>
          <span className="badge badge-neutral">
            {providers.providers.length} adapters
          </span>
        </div>
        <div className="card-grid">
          {providers.providers.map(({ adapter, row }) => {
            const enabled = row?.enabled ?? false;
            const status = row?.status ?? "pending";
            return (
              <article
                className="panel"
                key={adapter.id}
                style={{ boxShadow: "none" }}
              >
                <div className="panel-head">
                  <div>
                    <h3>{adapter.label}</h3>
                    <p>{adapter.description}</p>
                  </div>
                  <span
                    className={`badge ${adapter.implemented ? "badge-success" : "badge-outline"}`}
                  >
                    {adapter.implemented ? "Implemented" : "Planned"}
                  </span>
                </div>
                <dl className="kv">
                  <dt>Adapter ID</dt>
                  <dd>
                    <code>{adapter.id}</code>
                  </dd>
                  <dt>Requires publisher ID</dt>
                  <dd>{adapter.requiresPublisherId ? "Yes" : "No"}</dd>
                  <dt>Environments</dt>
                  <dd>{adapter.allowedEnvironments.join(", ")}</dd>
                  <dt>Auto Ads / Consent Mode</dt>
                  <dd>
                    {adapter.supportsAutoAds
                      ? "Auto Ads supported"
                      : "No Auto Ads"}{" "}
                    ·{" "}
                    {adapter.supportsConsentMode
                      ? "Consent Mode supported"
                      : "No Consent Mode"}
                  </dd>
                  <dt>Last updated</dt>
                  <dd>{row?.updatedAt ?? "Using defaults"}</dd>
                </dl>
                <form action={saveMonetizationProvider} className="form-stack">
                  <input type="hidden" name="id" value={adapter.id} />
                  <input type="hidden" name="label" value={adapter.label} />
                  <div className="field">
                    <label htmlFor={`provider-status-${adapter.id}`}>
                      Status
                    </label>
                    <select
                      id={`provider-status-${adapter.id}`}
                      name="status"
                      defaultValue={status}
                    >
                      <option value="pending">Pending approval</option>
                      <option value="approved">Approved</option>
                      <option value="paused">Paused</option>
                      <option value="rejected">Rejected</option>
                    </select>
                  </div>
                  <div className="field">
                    <label htmlFor={`provider-publisher-${adapter.id}`}>
                      Publisher ID (ca-pub-16 digits)
                    </label>
                    <input
                      id={`provider-publisher-${adapter.id}`}
                      name="publisherId"
                      defaultValue={row?.publisherId ?? ""}
                      placeholder="ca-pub-1234567890123456"
                      autoComplete="off"
                    />
                  </div>
                  <label className="toolbar" style={{ margin: 0, gap: 8 }}>
                    <input
                      type="checkbox"
                      name="enabled"
                      defaultChecked={enabled}
                      disabled={!adapter.implemented}
                    />
                    Enabled
                  </label>
                  {!adapter.implemented && (
                    <p style={{ fontSize: 12.5, color: "var(--muted)" }}>
                      This adapter is a future-extension descriptor only and
                      cannot be enabled to serve ads.
                    </p>
                  )}
                  <div>
                    <button
                      type="submit"
                      className="button button-secondary button-small"
                    >
                      Save provider
                    </button>
                  </div>
                </form>
              </article>
            );
          })}
        </div>
      </section>

      <div className="card-grid" style={{ marginTop: 16 }}>
        <section className="panel">
          <div className="panel-head">
            <div>
              <h2>Auto Ads compatibility</h2>
              <p>
                Auto Ads are off by default. Overlay formats (anchor, vignette,
                side rail) are intrusive and stay disabled by default.
              </p>
            </div>
            <span
              className={`badge ${autoAds.enabled ? "badge-success" : "badge-outline"}`}
            >
              {autoAds.enabled ? "Auto Ads on" : "Auto Ads off"}
            </span>
          </div>
          <form action={saveMonetizationAutoAds} className="form-stack">
            <label className="toolbar" style={{ margin: 0, gap: 8 }}>
              <input
                type="checkbox"
                name="enabled"
                defaultChecked={autoAds.enabled}
              />
              Enable Auto Ads (requires AdSense script and consent)
            </label>
            <label className="toolbar" style={{ margin: 0, gap: 8 }}>
              <input
                type="checkbox"
                name="inPage"
                defaultChecked={autoAds.inPage}
              />
              In-page formats
            </label>
            <label className="toolbar" style={{ margin: 0, gap: 8 }}>
              <input
                type="checkbox"
                name="multiplex"
                defaultChecked={autoAds.multiplex}
              />
              Multiplex
            </label>
            <label className="toolbar" style={{ margin: 0, gap: 8 }}>
              <input
                type="checkbox"
                name="anchor"
                defaultChecked={autoAds.anchor}
              />
              Anchor overlay (intrusive; default off)
            </label>
            <label className="toolbar" style={{ margin: 0, gap: 8 }}>
              <input
                type="checkbox"
                name="vignette"
                defaultChecked={autoAds.vignette}
              />
              Vignette interstitial (intrusive; default off)
            </label>
            <label className="toolbar" style={{ margin: 0, gap: 8 }}>
              <input
                type="checkbox"
                name="sideRail"
                defaultChecked={autoAds.sideRail}
              />
              Side rail overlay (intrusive; default off)
            </label>
            <label className="toolbar" style={{ margin: 0, gap: 8 }}>
              <input
                type="checkbox"
                name="adIntents"
                defaultChecked={autoAds.adIntents}
              />
              Ad intents (default off)
            </label>
            <div className="field">
              <label htmlFor="auto-ads-frequency">
                Frequency hint seconds (30–3600, blank to omit)
              </label>
              <input
                id="auto-ads-frequency"
                name="frequencyHintSeconds"
                type="number"
                min={30}
                max={3600}
                defaultValue={autoAds.frequencyHintSeconds ?? ""}
              />
            </div>
            <p style={{ fontSize: 12.5, color: "var(--muted)" }}>
              AdSense account-side Auto Ads settings remain authoritative for
              format placement. Keep them aligned with these flags; a
              configuration mismatch is an operator checklist item.
            </p>
            <div>
              <button
                type="submit"
                className="button button-primary button-small"
              >
                Save Auto Ads settings
              </button>
            </div>
          </form>
        </section>

        <section className="panel">
          <div className="panel-head">
            <div>
              <h2>Consent, CMP and analytics</h2>
              <p>
                Google Consent Mode v2 defaults to denied before any script
                loads. The built-in consent UI is not a certified CMP.
              </p>
            </div>
            <span className="badge badge-neutral">
              CMP: {config.privacy.cmpProvider}
            </span>
          </div>
          <form action={saveMonetizationPrivacy} className="form-stack">
            <div className="field">
              <label htmlFor="cmp-provider">Consent management adapter</label>
              <select
                id="cmp-provider"
                name="cmpProvider"
                defaultValue={config.privacy.cmpProvider}
              >
                <option value="utilora">
                  Utilora built-in consent UI (not Google-certified)
                </option>
                <option value="google-funding-choices">
                  Google Privacy &amp; messaging / Funding Choices (certified
                  CMP)
                </option>
                <option value="external">
                  External Google-certified CMP with TCF v2 API
                </option>
              </select>
            </div>
            <div className="field">
              <label htmlFor="cmp-script-url">CMP script URL (https)</label>
              <input
                id="cmp-script-url"
                name="cmpScriptUrl"
                type="url"
                defaultValue={config.privacy.cmpScriptUrl ?? ""}
                placeholder="https://…"
              />
              <span className="field-hint">
                Required for external or Funding Choices adapters. The loader
                reads TCF v2 consent and maps ad/analytics signals
                conservatively.
              </span>
            </div>
            <label className="toolbar" style={{ margin: 0, gap: 8 }}>
              <input
                type="checkbox"
                name="requireCertifiedCmp"
                defaultChecked={config.privacy.requireCertifiedCmp}
              />
              Require a certified CMP for AdSense in EEA/UK/Switzerland
            </label>
            <div className="field">
              <label htmlFor="cf-analytics-token">
                Cloudflare Web Analytics site token
              </label>
              <input
                id="cf-analytics-token"
                name="cloudflareWebAnalyticsToken"
                defaultValue={
                  config.analytics.cloudflareWebAnalyticsToken ?? ""
                }
                placeholder="Optional site token"
                autoComplete="off"
              />
              <span className="field-hint">
                Loaded only after analytics consent. Reuses Cloudflare Web
                Analytics; no additional paid provider.
              </span>
            </div>
            <label className="toolbar" style={{ margin: 0, gap: 8 }}>
              <input
                type="checkbox"
                name="firstPartyAnalytics"
                defaultChecked={config.analytics.firstPartyEnabled}
              />
              Enable first-party aggregate analytics collection
            </label>
            <p style={{ fontSize: 12.5, color: "var(--muted)" }}>
              Analytics and ad event payloads never contain tool inputs, files,
              passwords, financial values or workspace contents. Only hashed
              random visitor identifiers are used for unique/returning counts.
            </p>
            <div>
              <button
                type="submit"
                className="button button-primary button-small"
              >
                Save privacy settings
              </button>
            </div>
          </form>
        </section>
      </div>

      <section className="panel" style={{ marginTop: 16 }}>
        <div className="panel-head">
          <div>
            <h2>AdSense Reporting API credentials</h2>
            <p>
              Server-side Worker secrets/environment only. Values are never
              stored in D1 or displayed here.
            </p>
          </div>
          <span
            className={`badge ${overview.adsenseReporting.configured ? "badge-success" : "badge-outline"}`}
          >
            {overview.adsenseReporting.configured
              ? "Configured"
              : "Not configured"}
          </span>
        </div>
        <dl className="kv">
          <dt>Required server variables</dt>
          <dd>
            <code>ADSENSE_PUBLISHER_ID</code>,{" "}
            <code>ADSENSE_OAUTH_CLIENT_ID</code>,{" "}
            <code>ADSENSE_OAUTH_CLIENT_SECRET</code>,{" "}
            <code>ADSENSE_REFRESH_TOKEN</code>
          </dd>
          <dt>Missing</dt>
          <dd>
            {overview.adsenseReporting.missing.length > 0
              ? overview.adsenseReporting.missing.join(", ")
              : "None reported"}
          </dd>
          <dt>Note</dt>
          <dd>{overview.adsenseReporting.note}</dd>
        </dl>
      </section>

      <section className="panel" style={{ marginTop: 16 }}>
        <div className="panel-head">
          <div>
            <h2>Future monetization channels</h2>
            <p>
              Extensible foundations only. No payments, paid plans, sponsored
              placements or affiliate agreements are active.
            </p>
          </div>
        </div>
        <div
          className="table-wrap"
          tabIndex={0}
          role="region"
          aria-label="Future monetization channels"
        >
          <table className="data-table">
            <thead>
              <tr>
                <th>Channel</th>
                <th>Status</th>
                <th>Entitlement / hook</th>
                <th>Disclosure</th>
                <th>Description</th>
              </tr>
            </thead>
            <tbody>
              {providers.futureChannels.map((channel) => (
                <tr key={channel.id}>
                  <td>
                    <strong>{channel.label}</strong>
                  </td>
                  <td>
                    <span className="badge badge-outline">
                      {channel.status}
                    </span>
                  </td>
                  <td>
                    <code>{channel.entitlementHook}</code>
                  </td>
                  <td>
                    {channel.disclosureRequired ? "Required" : "Not applicable"}
                  </td>
                  <td>{channel.description}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
