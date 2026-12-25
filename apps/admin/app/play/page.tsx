import type { Metadata } from "next";
import { AdminShell } from "../components/admin-shell";
import { api, authorized } from "../actions";
import {
  announce,
  moderateScore,
  resolveReport,
  setCandidate,
  setOverride,
} from "./actions";

export const metadata: Metadata = { title: "Play" };
export const dynamic = "force-dynamic";

const STATUSES = [
  "discovered",
  "license_review",
  "security_review",
  "approved_for_build",
  "building",
  "build_failed",
  "testing",
  "manual_review",
  "approved",
  "published",
  "archived",
  "rejected",
];

interface Overview {
  totals: {
    starts: number;
    completes: number;
    failures: number;
    players: number;
  };
  games: {
    slug: string;
    starts: number;
    completes: number;
    failures: number;
  }[];
  devices: { device: string; starts: number }[];
  reports: { id: string; slug: string; reason: string; note: string }[];
  scores: {
    run: string;
    slug: string;
    score: number;
    flagged: number;
    nickname: string;
  }[];
  overrides: { slug: string; hidden: number; featured: number }[];
  candidates: {
    repo: string;
    license: string;
    stars: number;
    status: string;
    report: string;
  }[];
  announcement: string;
}

const Empty = ({ children }: { children: string }) => (
  <p style={{ padding: 16 }}>{children}</p>
);
const Panel = ({
  title,
  note,
  children,
}: {
  title: string;
  note?: string;
  children: React.ReactNode;
}) => (
  <section className="panel">
    <div className="panel-head">
      <div>
        <h2>{title}</h2>
        {note && <p>{note}</p>}
      </div>
    </div>
    {children}
  </section>
);

export default async function PlayAdminPage() {
  if (!(await authorized()))
    return (
      <AdminShell>
        <div />
      </AdminShell>
    );
  let data: Overview | null = null;
  try {
    data = await api<Overview>("play");
  } catch {
    data = null;
  }
  return (
    <AdminShell>
      <div className="page-head">
        <div>
          <p className="eyebrow">Utilora Play</p>
          <h1>Games operations</h1>
          <p>
            Last 30 days. Counts are anonymous totals, so there are no daily or
            monthly active user, retention or session length figures.
          </p>
        </div>
      </div>
      {!data ? (
        <div className="callout callout-warning">
          <div>
            <strong>Operational API unavailable.</strong> Check UTILORA_API_URL,
            ADMIN_ACCESS_TOKEN and the Play migration.
          </div>
        </div>
      ) : (
        <>
          <div className="card-grid card-grid-3">
            {(
              [
                ["Game starts", data.totals.starts],
                ["Finished games", data.totals.completes],
                ["Game errors", data.totals.failures],
                ["Player profiles", data.totals.players],
                ...data.devices.map((d) => [`Starts on ${d.device}`, d.starts]),
              ] as [string, number][]
            ).map(([label, value]) => (
              <Panel key={label} title={String(value)} note={label}>
                <span />
              </Panel>
            ))}
          </div>

          <Panel title="Open reports">
            {data.reports.length ? (
              <div className="table-wrap" tabIndex={0}>
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Game</th>
                      <th>Reason</th>
                      <th>Details</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.reports.map((r) => (
                      <tr key={r.id}>
                        <td>{r.slug}</td>
                        <td>{r.reason}</td>
                        <td>{r.note}</td>
                        <td>
                          <form action={resolveReport}>
                            <input type="hidden" name="id" value={r.id} />
                            <button
                              className="button button-small"
                              name="status"
                              value="resolved"
                            >
                              Resolve
                            </button>{" "}
                            <button
                              className="button button-ghost button-small"
                              name="status"
                              value="dismissed"
                            >
                              Dismiss
                            </button>
                          </form>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <Empty>No open reports.</Empty>
            )}
          </Panel>

          <Panel
            title="Publication and features"
            note="Hide a game or feature it without a redeploy. Use the game's address slug."
          >
            <form action={setOverride} style={{ padding: 16 }}>
              <label>
                Slug <input name="slug" required pattern="[a-z0-9\-]{1,60}" />
              </label>{" "}
              <label>
                <input type="checkbox" name="hidden" /> Hidden
              </label>{" "}
              <label>
                <input type="checkbox" name="featured" /> Featured
              </label>{" "}
              <button className="button button-small">Save</button>
            </form>
            <ul style={{ padding: "0 32px 16px" }}>
              {data.overrides.map((o) => (
                <li key={o.slug}>
                  {o.slug}: {o.hidden ? "hidden " : ""}
                  {o.featured ? "featured" : ""}
                </li>
              ))}
            </ul>
          </Panel>

          <Panel
            title="Announcement"
            note="Shown across Play. Empty removes it."
          >
            <form action={announce} style={{ padding: 16 }}>
              <label>
                Text{" "}
                <input
                  name="text"
                  maxLength={200}
                  defaultValue={data.announcement}
                  style={{ width: "min(520px, 100%)" }}
                />
              </label>{" "}
              <button className="button button-small">Save</button>
            </form>
          </Panel>

          <Panel
            title="Scores"
            note="Scores come from browsers and are unverified. Flagged ones are hidden until approved."
          >
            {data.scores.length ? (
              <div className="table-wrap" tabIndex={0}>
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Player</th>
                      <th>Game</th>
                      <th>Score</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.scores.map((s) => (
                      <tr key={s.run}>
                        <td>{s.nickname}</td>
                        <td>{s.slug}</td>
                        <td>
                          {s.score} {s.flagged ? "(flagged)" : ""}
                        </td>
                        <td>
                          <form action={moderateScore}>
                            <input type="hidden" name="run" value={s.run} />
                            {s.flagged ? (
                              <button
                                className="button button-small"
                                name="action"
                                value="approve"
                              >
                                Approve
                              </button>
                            ) : null}{" "}
                            <button
                              className="button button-ghost button-small"
                              name="action"
                              value="remove"
                            >
                              Remove
                            </button>
                          </form>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <Empty>No scores yet.</Empty>
            )}
          </Panel>

          <Panel
            title="Import queue"
            note="Filled by scripts/discover.mjs. Nothing is published from here: an approved source is added to the catalog in code."
          >
            {data.candidates.length ? (
              <div className="table-wrap" tabIndex={0}>
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Repository</th>
                      <th>Licence</th>
                      <th>Findings</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.candidates.map((c) => (
                      <tr key={c.repo}>
                        <td>
                          <a
                            href={`https://github.com/${c.repo}`}
                            rel="noreferrer"
                            target="_blank"
                          >
                            {c.repo}
                          </a>
                        </td>
                        <td>{c.license}</td>
                        <td>
                          {(
                            JSON.parse(c.report) as { findings?: string[] }
                          ).findings?.join("; ") || "None"}
                        </td>
                        <td>
                          <form action={setCandidate}>
                            <input type="hidden" name="repo" value={c.repo} />
                            <select
                              name="status"
                              defaultValue={c.status}
                              aria-label={`Status of ${c.repo}`}
                            >
                              {STATUSES.map((s) => (
                                <option key={s}>{s}</option>
                              ))}
                            </select>{" "}
                            <button className="button button-small">Set</button>
                          </form>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <Empty>No candidates yet.</Empty>
            )}
          </Panel>

          <Panel title="Most started games">
            {data.games.length ? (
              <div className="table-wrap" tabIndex={0}>
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Game</th>
                      <th>Starts</th>
                      <th>Finished</th>
                      <th>Errors</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.games.map((g) => (
                      <tr key={g.slug}>
                        <td>{g.slug}</td>
                        <td>{g.starts}</td>
                        <td>{g.completes}</td>
                        <td>{g.failures}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <Empty>No games have been counted yet.</Empty>
            )}
          </Panel>
        </>
      )}
    </AdminShell>
  );
}
