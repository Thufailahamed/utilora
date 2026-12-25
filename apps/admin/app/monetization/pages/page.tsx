import type { Metadata } from "next";
import { IMMUTABLE_EXCLUDED_PATTERNS } from "@utilora/product-infrastructure";
import {
  addMonetizationPageRule,
  authorized,
  api,
  deleteMonetizationPageRule,
} from "../../actions";
import type { AdminPageRules } from "../../../lib/monetization";

export const metadata: Metadata = { title: "Page-level rules" };
export const dynamic = "force-dynamic";

export default async function MonetizationPagesPage() {
  if (!(await authorized())) return null;
  let data: AdminPageRules | null = null;
  let available = true;
  try {
    data = await api<AdminPageRules>("monetization/page-rules");
  } catch {
    available = false;
  }

  return (
    <>
      <div className="page-head">
        <div>
          <p className="eyebrow">Monetization</p>
          <h1>Page-level advertising rules</h1>
          <p>
            Exclude specific public paths from every ad placement. Sensitive
            surfaces are permanently excluded and cannot be overridden here.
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
          <strong>Immutable exclusions always apply.</strong> Account, auth,
          settings, workspace, search, pricing, checkout, admin, API/MCP paths,
          developer playground/dashboards and daily dashboards never show ads.
          Tool inputs, files and results are never passed to any ad provider.
        </div>
      </div>

      <section className="panel">
        <div className="panel-head">
          <div>
            <h2>Active page exclusions</h2>
            <p>
              Glob patterns support a single <code>*</code> wildcard. Built-in
              default rules are marked and cannot be deleted.
            </p>
          </div>
          <span className="badge badge-neutral">
            {data?.rules.length ?? 0} rules
          </span>
        </div>
        {!available || !data ? (
          <div className="callout callout-warning">
            <div>Page rules could not be loaded from the operator API.</div>
          </div>
        ) : (
          <div
            className="table-wrap"
            tabIndex={0}
            role="region"
            aria-label="Page exclusion rules"
          >
            <table className="data-table">
              <thead>
                <tr>
                  <th>Pattern</th>
                  <th>Mode</th>
                  <th>Reason</th>
                  <th>Source</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {data.rules.map((rule) => {
                  const builtIn = rule.id.startsWith("default-");
                  return (
                    <tr key={`${rule.id}-${rule.pattern}`}>
                      <td>
                        <code>{rule.pattern}</code>
                      </td>
                      <td>
                        <span className="badge badge-warning">{rule.mode}</span>
                      </td>
                      <td>{rule.reason ?? "—"}</td>
                      <td>{builtIn ? "Built-in" : "Operator"}</td>
                      <td>
                        {builtIn ? (
                          <span className="badge badge-outline">Always on</span>
                        ) : (
                          <form action={deleteMonetizationPageRule}>
                            <input type="hidden" name="id" value={rule.id} />
                            <button
                              type="submit"
                              className="button button-danger button-small"
                            >
                              Delete rule
                            </button>
                          </form>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="panel" style={{ marginTop: 16 }}>
        <div className="panel-head">
          <div>
            <h2>Add a page exclusion</h2>
            <p>
              Use an exact path such as <code>/roadmap</code> or a single
              wildcard such as <code>/promo/*</code>. Patterns cannot override
              sensitive routes.
            </p>
          </div>
        </div>
        <form action={addMonetizationPageRule} className="form-stack">
          <div className="form-row">
            <div className="field">
              <label htmlFor="page-rule-pattern">Path pattern</label>
              <input
                id="page-rule-pattern"
                name="pattern"
                required
                maxLength={160}
                placeholder="/promo/*"
              />
            </div>
            <div className="field">
              <label htmlFor="page-rule-reason">Reason (optional)</label>
              <input
                id="page-rule-reason"
                name="reason"
                maxLength={160}
                placeholder="Campaign or sensitive workflow"
              />
            </div>
          </div>
          <div>
            <button
              type="submit"
              className="button button-primary button-small"
            >
              Add exclusion
            </button>
          </div>
        </form>
      </section>

      <section className="panel" style={{ marginTop: 16 }}>
        <div className="panel-head">
          <div>
            <h2>Immutable exclusions</h2>
            <p>
              Compiled into the rule engine for every environment and every
              provider.
            </p>
          </div>
          <span className="badge badge-neutral">
            {IMMUTABLE_EXCLUDED_PATTERNS.length} patterns
          </span>
        </div>
        <div className="toolbar" style={{ margin: 0 }}>
          {IMMUTABLE_EXCLUDED_PATTERNS.map((pattern) => (
            <code
              key={pattern}
              style={{
                padding: "3px 7px",
                border: "1px solid var(--line)",
                borderRadius: 6,
              }}
            >
              {pattern}
            </code>
          ))}
        </div>
      </section>
    </>
  );
}
