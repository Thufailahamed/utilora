import type { Metadata } from "next";
import { AdminShell } from "../components/admin-shell";
import { api, authorized, updateFlag } from "../actions";

export const metadata: Metadata = { title: "Feature flags" };
export const dynamic = "force-dynamic";

type Flag = { id: string; enabled: number };

export default async function FeatureFlagsPage() {
  if (!(await authorized())) {
    return (
      <AdminShell>
        <div />
      </AdminShell>
    );
  }
  let flags: Flag[] = [];
  let available = true;
  try {
    flags = await api<Flag[]>("feature-flags");
  } catch {
    available = false;
  }
  return (
    <AdminShell>
      <div className="page-head">
        <div>
          <p className="eyebrow">Platform</p>
          <h1>Feature flags</h1>
          <p>
            Update live feature_flags rows through the protected operator API.
            Tool flags use the naming convention{" "}
            <code>tool_&lt;tool-id&gt;</code> and disable API execution when set
            to disabled.
          </p>
        </div>
        <span
          className={`badge ${available ? "badge-success" : "badge-warning"}`}
        >
          {available ? "Operator API connected" : "Operator API unavailable"}
        </span>
      </div>

      {!available ? (
        <div className="callout callout-warning">
          <div>
            <strong>Operational API unavailable.</strong> Feature flags could
            not be loaded. Check the configured API URL and operator token.
          </div>
        </div>
      ) : (
        <>
          <section className="panel">
            <div className="panel-head">
              <div>
                <h2>Current flags</h2>
                <p>{flags.length} flags in D1.</p>
              </div>
            </div>
            {flags.length === 0 ? (
              <div className="empty">
                <strong>No feature flags yet</strong>
                <p>
                  Create one with the form below. Flags are persisted in D1 and
                  audited.
                </p>
              </div>
            ) : (
              <div
                className="table-wrap"
                tabIndex={0}
                role="region"
                aria-label="Scrollable data table"
              >
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Flag ID</th>
                      <th>Status</th>
                      <th>Update</th>
                    </tr>
                  </thead>
                  <tbody>
                    {flags.map((flag) => (
                      <tr key={flag.id}>
                        <td>
                          <code>{flag.id}</code>
                        </td>
                        <td>
                          <span
                            className={`badge ${flag.enabled ? "badge-success" : "badge-outline"}`}
                          >
                            {flag.enabled ? "Enabled" : "Disabled"}
                          </span>
                        </td>
                        <td>
                          <form
                            action={updateFlag}
                            className="toolbar"
                            style={{ margin: 0 }}
                          >
                            <input type="hidden" name="id" value={flag.id} />
                            <label
                              className="toolbar"
                              style={{ margin: 0, gap: 6 }}
                            >
                              <input
                                type="checkbox"
                                name="enabled"
                                defaultChecked={flag.enabled === 1}
                              />
                              Enabled
                            </label>
                            <button
                              type="submit"
                              className="button button-secondary button-small"
                            >
                              Save flag
                            </button>
                          </form>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section className="panel">
            <div className="panel-head">
              <div>
                <h2>Create or update a flag</h2>
                <p>
                  Flag IDs allow lowercase letters, digits, underscore and
                  hyphen (1–80 characters).
                </p>
              </div>
            </div>
            <form action={updateFlag} className="form-stack">
              <div className="form-row">
                <div className="field">
                  <label htmlFor="flag-id">Flag ID</label>
                  <input
                    id="flag-id"
                    name="id"
                    required
                    pattern="[a-z0-9_\-]+"
                    placeholder="e.g. tool_percentage_calculator"
                  />
                </div>
                <div className="field">
                  <span className="field-label">State</span>
                  <label className="toolbar" style={{ marginTop: 8, gap: 8 }}>
                    <input name="enabled" type="checkbox" />
                    Enabled
                  </label>
                </div>
              </div>
              <div>
                <button type="submit" className="button button-primary">
                  Save flag
                </button>
              </div>
            </form>
          </section>
        </>
      )}
    </AdminShell>
  );
}
