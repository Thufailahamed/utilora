import type { Metadata } from "next";
import {
  PLACEMENT_IDS,
  PLACEMENT_REGISTRY,
} from "@utilora/product-infrastructure";
import { authorized, api, saveMonetizationPlacement } from "../../actions";
import type { AdminPlacements } from "../../../lib/monetization";

export const metadata: Metadata = { title: "Placement management" };
export const dynamic = "force-dynamic";

export default async function MonetizationPlacementsPage() {
  if (!(await authorized())) return null;
  let data: AdminPlacements | null = null;
  let available = true;
  try {
    data = await api<AdminPlacements>("monetization/placements");
  } catch {
    available = false;
  }

  return (
    <>
      <div className="page-head">
        <div>
          <p className="eyebrow">Monetization</p>
          <h1>Placement management</h1>
          <p>
            Enable, disable and tune placements independently. The rule engine
            also enforces device density caps, content thresholds, fullscreen
            and modal exclusion, active-processing suppression and page/category
            exclusions.
          </p>
        </div>
        <span
          className={`badge ${available ? "badge-success" : "badge-warning"}`}
        >
          {available ? "Operator API connected" : "Operator API unavailable"}
        </span>
      </div>

      {!available || !data ? (
        <div className="callout callout-warning">
          <div>
            <strong>Placement configuration could not be loaded.</strong> No
            placement is modified without a connected operator API.
          </div>
        </div>
      ) : (
        <div className="card-grid">
          {PLACEMENT_IDS.map((placementId) => {
            const definition = PLACEMENT_REGISTRY[placementId];
            const runtime = data!.placements[placementId];
            return (
              <section className="panel" key={placementId}>
                <div className="panel-head">
                  <div>
                    <h2>{definition.label}</h2>
                    <p>
                      <code>{placementId}</code> · {definition.format} ·
                      priority {definition.priority}
                    </p>
                  </div>
                  <span
                    className={`badge ${runtime.enabled ? "badge-success" : "badge-outline"}`}
                  >
                    {runtime.enabled ? "Enabled" : "Disabled"}
                  </span>
                </div>
                <p
                  style={{
                    fontSize: 13,
                    color: "var(--muted)",
                    marginBottom: 10,
                  }}
                >
                  {definition.description}
                </p>
                <dl className="kv" style={{ marginBottom: 10 }}>
                  <dt>Page types</dt>
                  <dd>{definition.pageTypes.join(", ")}</dd>
                  <dt>Rule behaviour</dt>
                  <dd>
                    {definition.anchor
                      ? "Dismissible anchor overlay; hidden in fullscreen/modals and disabled by default."
                      : definition.format === "sidebar"
                        ? "Desktop-only sidebar; requires sidebar device rule."
                        : definition.suppressWhileProcessing
                          ? "Suppressed while the primary tool is actively processing."
                          : "In-flow placement outside tool controls."}
                    {definition.legacyAliases.length > 0
                      ? ` Legacy aliases: ${definition.legacyAliases.join(", ")}.`
                      : ""}
                  </dd>
                </dl>
                <form action={saveMonetizationPlacement} className="form-stack">
                  <input type="hidden" name="id" value={placementId} />
                  <div className="toolbar" style={{ margin: 0 }}>
                    <label className="toolbar" style={{ margin: 0, gap: 8 }}>
                      <input
                        type="checkbox"
                        name="enabled"
                        defaultChecked={runtime.enabled}
                      />
                      Enabled
                    </label>
                  </div>
                  <fieldset
                    style={{
                      border: "1px solid var(--line)",
                      borderRadius: 12,
                      padding: 10,
                    }}
                  >
                    <legend style={{ padding: "0 6px", fontSize: 12.5 }}>
                      Device availability
                    </legend>
                    <div className="toolbar" style={{ margin: 0 }}>
                      <label className="toolbar" style={{ margin: 0, gap: 6 }}>
                        <input
                          type="checkbox"
                          name="desktopEnabled"
                          defaultChecked={runtime.desktopEnabled}
                        />
                        Desktop
                      </label>
                      <label className="toolbar" style={{ margin: 0, gap: 6 }}>
                        <input
                          type="checkbox"
                          name="tabletEnabled"
                          defaultChecked={runtime.tabletEnabled}
                        />
                        Tablet
                      </label>
                      <label className="toolbar" style={{ margin: 0, gap: 6 }}>
                        <input
                          type="checkbox"
                          name="mobileEnabled"
                          defaultChecked={runtime.mobileEnabled}
                        />
                        Mobile
                      </label>
                    </div>
                  </fieldset>
                  <div className="form-row">
                    <div className="field">
                      <label htmlFor={`placement-vw-${placementId}`}>
                        Minimum viewport width (px)
                      </label>
                      <input
                        id={`placement-vw-${placementId}`}
                        name="minViewportWidth"
                        type="number"
                        min={0}
                        max={4000}
                        defaultValue={runtime.minViewportWidth}
                      />
                    </div>
                    <div className="field">
                      <label htmlFor={`placement-content-${placementId}`}>
                        Minimum content length (characters)
                      </label>
                      <input
                        id={`placement-content-${placementId}`}
                        name="minContentLength"
                        type="number"
                        min={0}
                        max={100000}
                        defaultValue={runtime.minContentLength}
                      />
                    </div>
                    <div className="field">
                      <label htmlFor={`placement-max-${placementId}`}>
                        Max instances per page
                      </label>
                      <input
                        id={`placement-max-${placementId}`}
                        name="maxPerPage"
                        type="number"
                        min={0}
                        max={5}
                        defaultValue={runtime.maxPerPage}
                      />
                    </div>
                  </div>
                  <div>
                    <button
                      type="submit"
                      className="button button-primary button-small"
                    >
                      Save placement
                    </button>
                  </div>
                </form>
              </section>
            );
          })}
        </div>
      )}
    </>
  );
}
