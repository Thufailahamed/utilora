import type { Metadata } from "next";
import { AD_DEVICES, type AdDevice } from "@utilora/product-infrastructure";
import { authorized, api, saveMonetizationDeviceRule } from "../../actions";
import type { AdminDeviceRules } from "../../../lib/monetization";

export const metadata: Metadata = { title: "Device configuration" };
export const dynamic = "force-dynamic";

const labels: Record<AdDevice, string> = {
  desktop:
    "Desktop (≥ 1024px; category sidebars ≥ 1180px, tool sidebars ≥ 1880px)",
  tablet: "Tablet (768–1023px)",
  mobile: "Mobile (< 768px)",
};

export default async function MonetizationDevicesPage() {
  if (!(await authorized())) return null;
  let data: AdminDeviceRules | null = null;
  let available = true;
  try {
    data = await api<AdminDeviceRules>("monetization/device-rules");
  } catch {
    available = false;
  }

  return (
    <>
      <div className="page-head">
        <div>
          <p className="eyebrow">Monetization</p>
          <h1>Device-specific configurations</h1>
          <p>
            Control per-device density, sidebars and optional anchor overlays.
            Anchor ads default to off and remain hidden in fullscreen, open
            dialogs and active tool processing.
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
            <strong>Device rules could not be loaded.</strong> No device rule is
            modified without a connected operator API.
          </div>
        </div>
      ) : (
        <div className="card-grid card-grid-3">
          {AD_DEVICES.map((device) => {
            const rule = data!.deviceRules[device];
            return (
              <section className="panel" key={device}>
                <div className="panel-head">
                  <div>
                    <h2 style={{ textTransform: "capitalize" }}>{device}</h2>
                    <p>{labels[device]}</p>
                  </div>
                  <span
                    className={`badge ${rule.enabled ? "badge-success" : "badge-outline"}`}
                  >
                    {rule.enabled ? "Ads on" : "Ads off"}
                  </span>
                </div>
                <form
                  action={saveMonetizationDeviceRule}
                  className="form-stack"
                >
                  <input type="hidden" name="device" value={device} />
                  <label className="toolbar" style={{ margin: 0, gap: 8 }}>
                    <input
                      type="checkbox"
                      name="enabled"
                      defaultChecked={rule.enabled}
                    />
                    Enable ads on {device}
                  </label>
                  <label className="toolbar" style={{ margin: 0, gap: 8 }}>
                    <input
                      type="checkbox"
                      name="anchorEnabled"
                      defaultChecked={rule.anchorEnabled}
                      disabled={device === "desktop"}
                    />
                    Allow optional mobile anchor overlay
                    {device === "desktop" ? " (mobile/tablet only)" : ""}
                  </label>
                  <label className="toolbar" style={{ margin: 0, gap: 8 }}>
                    <input
                      type="checkbox"
                      name="sidebarEnabled"
                      defaultChecked={rule.sidebarEnabled}
                      disabled={device !== "desktop"}
                    />
                    Allow desktop sidebar placements
                  </label>
                  <div className="field">
                    <label htmlFor={`device-max-${device}`}>
                      Maximum in-page placements per page
                    </label>
                    <input
                      id={`device-max-${device}`}
                      name="maxPlacements"
                      type="number"
                      min={0}
                      max={8}
                      defaultValue={rule.maxPlacements}
                    />
                    <span className="field-hint">
                      Anchor overlays are budgeted separately (max 1) and are
                      never counted as in-page units.
                    </span>
                  </div>
                  <div>
                    <button
                      type="submit"
                      className="button button-primary button-small"
                    >
                      Save {device} rules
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
