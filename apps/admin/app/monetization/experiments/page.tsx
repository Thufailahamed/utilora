import type { Metadata } from "next";
import {
  EXPERIMENT_METRICS,
  PLACEMENT_IDS,
  PLACEMENT_REGISTRY,
  type MonetizationExperiment,
} from "@utilora/product-infrastructure";
import {
  authorized,
  api,
  saveMonetizationExperiment,
  setMonetizationExperimentStatus,
} from "../../actions";
import type {
  AdminExperiments,
  AdminPerformance,
} from "../../../lib/monetization";

export const metadata: Metadata = { title: "Advertising experiments" };
export const dynamic = "force-dynamic";

const defaultVariants = JSON.stringify(
  [
    {
      id: "control",
      label: "Control",
      weight: 50,
      overrides: { enabled: true },
    },
    {
      id: "treatment",
      label: "Treatment",
      weight: 50,
      overrides: { enabled: false },
    },
  ],
  null,
  2,
);

function ExperimentFields({
  experiment,
}: {
  experiment?: MonetizationExperiment;
}) {
  return (
    <>
      <div className="form-row">
        <div className="field">
          <label htmlFor={`exp-id-${experiment?.id ?? "new"}`}>
            Experiment ID
          </label>
          <input
            id={`exp-id-${experiment?.id ?? "new"}`}
            name="id"
            required
            pattern="[a-z0-9_\-]{2,60}"
            defaultValue={experiment?.id ?? ""}
            placeholder="sidebar_density_q1"
            readOnly={Boolean(experiment)}
          />
        </div>
        <div className="field">
          <label htmlFor={`exp-name-${experiment?.id ?? "new"}`}>Name</label>
          <input
            id={`exp-name-${experiment?.id ?? "new"}`}
            name="name"
            required
            maxLength={120}
            defaultValue={experiment?.name ?? ""}
            placeholder="Sidebar density comparison"
          />
        </div>
      </div>
      <div className="form-row">
        <div className="field">
          <label htmlFor={`exp-status-${experiment?.id ?? "new"}`}>
            Status
          </label>
          <select
            id={`exp-status-${experiment?.id ?? "new"}`}
            name="status"
            defaultValue={experiment?.status ?? "draft"}
          >
            <option value="draft">Draft</option>
            <option value="running">Running</option>
            <option value="paused">Paused</option>
            <option value="completed">Completed</option>
          </select>
        </div>
        <div className="field">
          <label htmlFor={`exp-placement-${experiment?.id ?? "new"}`}>
            Target placement
          </label>
          <select
            id={`exp-placement-${experiment?.id ?? "new"}`}
            name="placementId"
            defaultValue={experiment?.placementId ?? "tool_desktop_sidebar"}
          >
            {PLACEMENT_IDS.map((id) => (
              <option key={id} value={id}>
                {PLACEMENT_REGISTRY[id].label} ({id})
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor={`exp-traffic-${experiment?.id ?? "new"}`}>
            Traffic allocation (%)
          </label>
          <input
            id={`exp-traffic-${experiment?.id ?? "new"}`}
            name="trafficPercent"
            type="number"
            min={0}
            max={100}
            required
            defaultValue={experiment?.trafficPercent ?? 100}
          />
        </div>
      </div>
      <div className="field">
        <label htmlFor={`exp-variants-${experiment?.id ?? "new"}`}>
          Variants (JSON array: id, label, weight, optional overrides.enabled /
          unitId / maxPerPage)
        </label>
        <textarea
          id={`exp-variants-${experiment?.id ?? "new"}`}
          name="variants"
          required
          rows={7}
          defaultValue={
            experiment
              ? JSON.stringify(experiment.variants, null, 2)
              : defaultVariants
          }
          spellCheck={false}
        />
        <span className="field-hint">
          Assignments are deterministic per browser session using a hash of the
          experiment ID and a random session identifier. No fingerprinting.
        </span>
      </div>
      <fieldset
        style={{
          border: "1px solid var(--line)",
          borderRadius: 12,
          padding: 10,
        }}
      >
        <legend style={{ padding: "0 6px", fontSize: 12.5 }}>
          Metrics to observe
        </legend>
        <div className="toolbar" style={{ margin: 0, gap: "6px 14px" }}>
          {EXPERIMENT_METRICS.map((metric) => (
            <label
              key={metric.id}
              className="toolbar"
              style={{ margin: 0, gap: 6, fontSize: 12.5 }}
            >
              <input
                type="checkbox"
                name="metrics"
                value={metric.id}
                defaultChecked={
                  experiment
                    ? experiment.metrics.includes(metric.id)
                    : ["tool_completion_rate", "layout_stability_cls"].includes(
                        metric.id,
                      )
                }
              />
              {metric.label}
            </label>
          ))}
        </div>
      </fieldset>
    </>
  );
}

export default async function MonetizationExperimentsPage() {
  if (!(await authorized())) return null;
  let data: AdminExperiments | null = null;
  let performance: AdminPerformance | null = null;
  let available = true;
  try {
    [data, performance] = await Promise.all([
      api<AdminExperiments>("monetization/experiments"),
      api<AdminPerformance>("monetization/performance?days=30").catch(
        () => null,
      ),
    ]);
  } catch {
    available = false;
  }

  return (
    <>
      <div className="page-head">
        <div>
          <p className="eyebrow">Monetization</p>
          <h1>Advertising experiments</h1>
          <p>
            Controlled placement, density, sidebar, anchor, in-content and
            manual-vs-Auto-Ads experiments using deterministic session groups.
            Optimize for sustainable revenue and task completion, not raw
            impressions alone.
          </p>
        </div>
        <span
          className={`badge ${available ? "badge-success" : "badge-warning"}`}
        >
          {available ? "Operator API connected" : "Operator API unavailable"}
        </span>
      </div>

      <div className="callout" style={{ marginBottom: 14 }}>
        <div>
          <strong>Policy and privacy boundaries.</strong> Experiments never
          bypass consent, exclusions, ad-free entitlements or provider policies.
          They do not auto-refresh ads, manipulate impressions or create
          artificial traffic. Revenue per session and page RPM require provider
          reporting or unit-level attribution; first-party completion, returning
          visitor, engagement, performance and layout metrics are shown only
          when actually collected.
        </div>
      </div>

      {!available || !data ? (
        <div className="callout callout-warning">
          <div>
            <strong>Experiments could not be loaded.</strong> No experiment is
            modified without a connected operator API.
          </div>
        </div>
      ) : (
        <>
          <div className="card-grid">
            {data.experiments.length === 0 && (
              <div className="empty">
                <strong>No experiments configured</strong>
                <p>
                  Create a controlled experiment with the form below. Draft
                  experiments never assign visitors or change placements.
                </p>
              </div>
            )}
            {data.experiments.map((experiment) => {
              const variantMetrics = experiment.variants.map((variant) => {
                const key = `${experiment.id}:${variant.id}`;
                return {
                  variant,
                  metrics: performance?.experimentMetrics[key] ?? {},
                };
              });
              return (
                <section className="panel" key={experiment.id}>
                  <div className="panel-head">
                    <div>
                      <h2>{experiment.name}</h2>
                      <p>
                        <code>{experiment.id}</code> ·{" "}
                        {PLACEMENT_REGISTRY[experiment.placementId]?.label ??
                          experiment.placementId}{" "}
                        · {experiment.trafficPercent}% traffic
                      </p>
                    </div>
                    <div className="toolbar" style={{ margin: 0 }}>
                      <span
                        className={`badge ${
                          experiment.status === "running"
                            ? "badge-success"
                            : experiment.status === "paused"
                              ? "badge-warning"
                              : "badge-outline"
                        }`}
                      >
                        {experiment.status}
                      </span>
                      {experiment.status !== "paused" && (
                        <form action={setMonetizationExperimentStatus}>
                          <input
                            type="hidden"
                            name="id"
                            value={experiment.id}
                          />
                          <input type="hidden" name="status" value="paused" />
                          <button
                            type="submit"
                            className="button button-danger button-small"
                          >
                            Pause immediately
                          </button>
                        </form>
                      )}
                      {experiment.status !== "running" && (
                        <form action={setMonetizationExperimentStatus}>
                          <input
                            type="hidden"
                            name="id"
                            value={experiment.id}
                          />
                          <input type="hidden" name="status" value="running" />
                          <button
                            type="submit"
                            className="button button-secondary button-small"
                          >
                            Run
                          </button>
                        </form>
                      )}
                      {experiment.status !== "completed" && (
                        <form action={setMonetizationExperimentStatus}>
                          <input
                            type="hidden"
                            name="id"
                            value={experiment.id}
                          />
                          <input
                            type="hidden"
                            name="status"
                            value="completed"
                          />
                          <button
                            type="submit"
                            className="button button-secondary button-small"
                          >
                            Complete
                          </button>
                        </form>
                      )}
                    </div>
                  </div>
                  {performance?.hasData ? (
                    <div
                      className="table-wrap"
                      tabIndex={0}
                      role="region"
                      aria-label={`Measured metrics for ${experiment.name}`}
                      style={{ marginBottom: 12 }}
                    >
                      <table className="data-table">
                        <thead>
                          <tr>
                            <th>Variant</th>
                            <th>Exposures</th>
                            <th>Pageviews</th>
                            <th>Tool completions</th>
                            <th>Ad events</th>
                            <th>LCP samples</th>
                          </tr>
                        </thead>
                        <tbody>
                          {variantMetrics.map(({ variant, metrics }) => (
                            <tr key={variant.id}>
                              <td>
                                <strong>{variant.label}</strong>{" "}
                                <code>{variant.id}</code> ({variant.weight}%)
                              </td>
                              <td>{metrics.experiment_exposure ?? "—"}</td>
                              <td>{metrics.pageview ?? "—"}</td>
                              <td>{metrics.tool_complete ?? "—"}</td>
                              <td>{metrics.ad_event ?? "—"}</td>
                              <td>{metrics.web_vital_lcp_ms ?? "—"}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <p
                      className="muted"
                      style={{ fontSize: 13, marginBottom: 12 }}
                    >
                      No first-party experiment observations collected yet for
                      the last 30 days. Provider revenue per variant is not
                      available unless units/reporting are mapped.
                    </p>
                  )}
                  <details>
                    <summary style={{ cursor: "pointer", fontWeight: 600 }}>
                      Edit experiment configuration
                    </summary>
                    <form
                      action={saveMonetizationExperiment}
                      className="form-stack"
                      style={{ marginTop: 12 }}
                    >
                      <ExperimentFields experiment={experiment} />
                      <div>
                        <button
                          type="submit"
                          className="button button-primary button-small"
                        >
                          Save experiment
                        </button>
                      </div>
                    </form>
                  </details>
                </section>
              );
            })}
          </div>

          <section className="panel" style={{ marginTop: 16 }}>
            <div className="panel-head">
              <div>
                <h2>Create a controlled experiment</h2>
                <p>
                  A running experiment assigns each session to one variant by
                  weight; out-of-traffic sessions keep the normal placement
                  behaviour. Pause or complete at any time.
                </p>
              </div>
            </div>
            <form action={saveMonetizationExperiment} className="form-stack">
              <ExperimentFields />
              <div>
                <button
                  type="submit"
                  className="button button-primary button-small"
                >
                  Create experiment
                </button>
              </div>
            </form>
          </section>
        </>
      )}
    </>
  );
}
