import type { Metadata } from "next";
import { authorized, api } from "../../actions";
import {
  formatDateTime,
  type AdminHistoryRow,
} from "../../../lib/monetization";

export const metadata: Metadata = { title: "Configuration history" };
export const dynamic = "force-dynamic";

export default async function MonetizationHistoryPage() {
  if (!(await authorized())) return null;
  let history: AdminHistoryRow[] = [];
  let available = true;
  try {
    const data = await api<{ history: AdminHistoryRow[] }>(
      "monetization/history",
    );
    history = data.history;
  } catch {
    available = false;
  }

  return (
    <>
      <div className="page-head">
        <div>
          <p className="eyebrow">Monetization</p>
          <h1>Configuration history</h1>
          <p>
            Every monetization mutation through the operator API writes a record
            here and an audit_log entry with the operator actor. Secrets and
            credential values are never recorded.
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
            <strong>Configuration history could not be loaded.</strong> No
            entries are invented.
          </div>
        </div>
      ) : history.length === 0 ? (
        <div className="empty">
          <strong>No monetization changes yet</strong>
          <p>
            Saving a provider, unit, placement, rule, device configuration,
            experiment or privacy setting will create the first audit and
            configuration history entry.
          </p>
        </div>
      ) : (
        <section className="panel">
          <div className="panel-head">
            <div>
              <h2>Recent changes</h2>
              <p>
                Latest {history.length} entries (maximum 100). Summary JSON
                contains only configuration metadata.
              </p>
            </div>
          </div>
          <div
            className="table-wrap"
            tabIndex={0}
            role="region"
            aria-label="Monetization configuration history"
          >
            <table className="data-table">
              <thead>
                <tr>
                  <th>Time (UTC)</th>
                  <th>Actor</th>
                  <th>Action</th>
                  <th>Target</th>
                  <th>Summary</th>
                </tr>
              </thead>
              <tbody>
                {history.map((row) => (
                  <tr key={row.id}>
                    <td>{formatDateTime(row.created_at)}</td>
                    <td>{row.actor}</td>
                    <td>
                      <code>{row.action}</code>
                    </td>
                    <td>
                      <code>{row.target}</code>
                    </td>
                    <td>
                      <code style={{ whiteSpace: "pre-wrap", fontSize: 12 }}>
                        {row.summary}
                      </code>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </>
  );
}
