import type { Metadata } from "next";
import {
  PLACEMENT_REGISTRY,
  parseAdSlotId,
} from "@utilora/product-infrastructure";
import { authorized, api, saveMonetizationUnit } from "../../actions";
import type { AdminUnits } from "../../../lib/monetization";

export const metadata: Metadata = { title: "Ad units" };
export const dynamic = "force-dynamic";

export default async function MonetizationUnitsPage() {
  if (!(await authorized())) return null;
  let data: AdminUnits | null = null;
  let available = true;
  try {
    data = await api<AdminUnits>("monetization/units");
  } catch {
    available = false;
  }

  return (
    <>
      <div className="page-head">
        <div>
          <p className="eyebrow">Monetization</p>
          <h1>Advertisement units</h1>
          <p>
            Each placement maps to one canonical ad unit. AdSense units require
            a valid numeric slot ID to serve; invalid or missing slots stay
            inert. Reserved heights protect layout stability while ads load.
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
            <strong>Ad units could not be loaded.</strong> No unit values are
            modified without a connected operator API.
          </div>
        </div>
      ) : (
        <>
          <div className="callout" style={{ marginBottom: 14 }}>
            <div>
              <strong>Development placeholders.</strong> In development
              environment only, a unit can use the placeholder provider to
              preview reserved dimensions without loading Google or generating
              ad requests. Placeholders are never allowed in production or
              staging.
            </div>
          </div>
          <div className="card-grid">
            {data.units.map((unit) => {
              const definition = PLACEMENT_REGISTRY[unit.placementId];
              const slotValid = Boolean(parseAdSlotId(unit.slotId));
              return (
                <section className="panel" key={unit.id}>
                  <div className="panel-head">
                    <div>
                      <h2>{unit.label}</h2>
                      <p>
                        <code>{unit.id}</code> · {definition.label} ·{" "}
                        {definition.format}
                      </p>
                    </div>
                    <div className="toolbar" style={{ margin: 0 }}>
                      <span
                        className={`badge ${unit.enabled && (slotValid || unit.providerId === "placeholder") ? "badge-success" : "badge-outline"}`}
                      >
                        {unit.enabled
                          ? slotValid || unit.providerId === "placeholder"
                            ? "Ready to serve"
                            : "Missing slot"
                          : "Disabled"}
                      </span>
                    </div>
                  </div>
                  <form action={saveMonetizationUnit} className="form-stack">
                    <input type="hidden" name="id" value={unit.id} />
                    <div className="form-row">
                      <div className="field">
                        <label htmlFor={`unit-slot-${unit.id}`}>
                          AdSense slot ID
                        </label>
                        <input
                          id={`unit-slot-${unit.id}`}
                          name="slotId"
                          defaultValue={unit.slotId ?? ""}
                          placeholder="1234567890"
                          inputMode="numeric"
                          autoComplete="off"
                        />
                      </div>
                      <div className="field">
                        <label htmlFor={`unit-layout-${unit.id}`}>
                          Fluid layout key (optional)
                        </label>
                        <input
                          id={`unit-layout-${unit.id}`}
                          name="layoutKey"
                          defaultValue={unit.layoutKey ?? ""}
                          placeholder="-fb+5w+4e-db+86"
                          autoComplete="off"
                        />
                      </div>
                    </div>
                    <div className="form-row">
                      <div className="field">
                        <label htmlFor={`unit-provider-${unit.id}`}>
                          Provider
                        </label>
                        <select
                          id={`unit-provider-${unit.id}`}
                          name="providerId"
                          defaultValue={unit.providerId}
                        >
                          <option value="adsense">Google AdSense</option>
                          {data.environment === "development" && (
                            <option value="placeholder">
                              Development placeholder (no requests)
                            </option>
                          )}
                        </select>
                      </div>
                      <div className="field">
                        <label htmlFor={`unit-desktop-${unit.id}`}>
                          Reserved desktop height (px)
                        </label>
                        <input
                          id={`unit-desktop-${unit.id}`}
                          name="reservedHeightDesktop"
                          type="number"
                          min={80}
                          max={900}
                          defaultValue={unit.reservedHeightDesktop}
                        />
                      </div>
                      <div className="field">
                        <label htmlFor={`unit-mobile-${unit.id}`}>
                          Reserved mobile height (px)
                        </label>
                        <input
                          id={`unit-mobile-${unit.id}`}
                          name="reservedHeightMobile"
                          type="number"
                          min={80}
                          max={600}
                          defaultValue={unit.reservedHeightMobile}
                        />
                      </div>
                    </div>
                    <div className="toolbar" style={{ margin: 0 }}>
                      <label className="toolbar" style={{ margin: 0, gap: 8 }}>
                        <input
                          type="checkbox"
                          name="enabled"
                          defaultChecked={unit.enabled}
                        />
                        Enabled
                      </label>
                      <label className="toolbar" style={{ margin: 0, gap: 8 }}>
                        <input
                          type="checkbox"
                          name="responsive"
                          defaultChecked={unit.responsive}
                        />
                        Responsive width
                      </label>
                    </div>
                    <div>
                      <button
                        type="submit"
                        className="button button-primary button-small"
                      >
                        Save unit
                      </button>
                    </div>
                  </form>
                </section>
              );
            })}
          </div>
        </>
      )}
    </>
  );
}
