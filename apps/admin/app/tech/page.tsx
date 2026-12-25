import type { Metadata } from "next";
import { AdminShell } from "../components/admin-shell";
import { api, authorized } from "../actions";
import {
  importOffers,
  removeOverride,
  reviewCorrection,
  reviewPost,
  saveFlags,
  saveHome,
  saveMerchant,
} from "./actions";
import "./tech.css";

export const metadata: Metadata = { title: "Tech" };
export const dynamic = "force-dynamic";

const PARTS = [
  "categories",
  "latest",
  "compare",
  "benchmarks",
  "builder",
  "ai",
  "tools",
  "guides",
  "recent",
  "glossary",
  "newsletter",
];
type Merchant = {
  id: string;
  name: string;
  url: string;
  permission: string;
  permission_note: string;
  affiliate: number;
  enabled: number;
  offers: number;
};
type Overview = {
  corrections: {
    id: string;
    product: string;
    field: string;
    value: string;
    source_url: string | null;
    note: string;
  }[];
  posts: {
    id: string;
    product: string;
    kind: string;
    rating: number | null;
    body: string;
  }[];
  merchants: Merchant[];
  overrides: {
    product: string;
    field: string;
    value: string;
    source_url: string;
  }[];
  imports: {
    id: string;
    merchant_id: string;
    received: number;
    accepted: number;
    problems: string;
    created: number;
  }[];
  totals: { offers: number; alerts: number; builds: number; members: number };
  counts: { kind: string; target: string; n: number }[];
  home: string[];
  flags: { community: boolean; affiliate: boolean };
};
const pad = { padding: 16 };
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
const Table = ({
  head,
  children,
}: {
  head: string[];
  children: React.ReactNode;
}) => (
  <div className="table-wrap" tabIndex={0}>
    <table className="data-table">
      <thead>
        <tr>
          {head.map((h) => (
            <th key={h}>{h}</th>
          ))}
        </tr>
      </thead>
      <tbody>{children}</tbody>
    </table>
  </div>
);
const Empty = ({ children }: { children: string }) => (
  <p style={pad}>{children}</p>
);

export default async function TechAdminPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; saved?: string }>;
}) {
  if (!(await authorized()))
    return (
      <AdminShell>
        <div />
      </AdminShell>
    );
  const q = await searchParams;
  const data = await api<Overview>("tech").catch(() => null);
  const site = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
  return (
    <AdminShell>
      <div className="page-head">
        <div>
          <p className="eyebrow">Utilora Tech</p>
          <h1>Tech desk</h1>
          <p>
            Shops, prices, corrections and the Tech home page. Product records
            come from the catalogue build, not from here.
          </p>
        </div>
      </div>
      {q.error && (
        <div className="callout callout-warning" role="alert">
          <div>
            <strong>Not saved.</strong> {q.error.slice(0, 160)}. A shop needs
            permission before it is switched on, and an accepted correction
            needs a source link.
          </div>
        </div>
      )}
      {q.saved && (
        <div className="callout" role="status">
          <div>Saved.</div>
        </div>
      )}
      {!data ? (
        <div className="callout callout-warning">
          <div>
            <strong>Operational API unavailable.</strong> Check UTILORA_API_URL,
            ADMIN_ACCESS_TOKEN and migration 0013.
          </div>
        </div>
      ) : (
        <>
          <div className="card-grid card-grid-3">
            {(
              [
                ["Current offers", data.totals.offers],
                ["Open price alerts", data.totals.alerts],
                ["Shared builds", data.totals.builds],
                ["Profiles with a library", data.totals.members],
              ] as const
            ).map(([label, v]) => (
              <Panel key={label} title={String(v)} note={label}>
                <span />
              </Panel>
            ))}
          </div>
          <Panel
            title="Corrections to check"
            note="Compare the report with its source, then type the value yourself."
          >
            {data.corrections.length ? (
              <Table head={["Product", "Field", "Reported", "Decision"]}>
                {data.corrections.map((c) => (
                  <tr key={c.id}>
                    <td>
                      <a
                        href={`${site}/tech/products/${c.product}`}
                        target="_blank"
                        rel="noreferrer"
                      >
                        {c.product}
                      </a>
                    </td>
                    <td>{c.field}</td>
                    <td>
                      {c.value}
                      {c.source_url && (
                        <>
                          {" "}
                          <a
                            href={c.source_url}
                            target="_blank"
                            rel="noreferrer nofollow"
                          >
                            source
                          </a>
                        </>
                      )}
                      <br />
                      <small>{c.note}</small>
                    </td>
                    <td>
                      <form action={reviewCorrection} className="tech-row">
                        <input type="hidden" name="id" value={c.id} />
                        <input
                          name="value"
                          defaultValue={c.value}
                          aria-label="Checked value"
                        />{" "}
                        <select name="kind" aria-label="Kind of value">
                          <option>text</option>
                          <option>number</option>
                          <option>yes/no</option>
                          <option>list</option>
                        </select>{" "}
                        <input
                          name="source"
                          type="url"
                          defaultValue={c.source_url ?? ""}
                          placeholder="https://"
                          aria-label="Source link"
                        />{" "}
                        <button
                          className="button button-primary button-small"
                          name="status"
                          value="accepted"
                        >
                          Accept
                        </button>{" "}
                        <button
                          className="button button-ghost button-small"
                          name="status"
                          value="rejected"
                        >
                          Reject
                        </button>
                      </form>
                    </td>
                  </tr>
                ))}
              </Table>
            ) : (
              <Empty>Nothing to check.</Empty>
            )}
          </Panel>
          {data.overrides.length > 0 && (
            <Panel
              title="Accepted corrections"
              note="Shown on the product page until the next catalogue build includes them."
            >
              <Table head={["Product", "Field", "Value", ""]}>
                {data.overrides.map((o) => (
                  <tr key={o.product + o.field}>
                    <td>{o.product}</td>
                    <td>{o.field}</td>
                    <td>{o.value}</td>
                    <td>
                      <form action={removeOverride}>
                        <input type="hidden" name="product" value={o.product} />
                        <input type="hidden" name="field" value={o.field} />
                        <button className="button button-ghost button-small">
                          Remove
                        </button>
                      </form>
                    </td>
                  </tr>
                ))}
              </Table>
            </Panel>
          )}
          <Panel
            title="Shops"
            note="Record the permission before you switch a shop on. The API refuses anything else."
          >
            {data.merchants.length > 0 && (
              <Table head={["Shop", "Permission", "Paid link", "On", "Offers"]}>
                {data.merchants.map((m) => (
                  <tr key={m.id}>
                    <td>
                      {m.name} <small>({m.id})</small>
                    </td>
                    <td>
                      {m.permission.replace("_", " ")}
                      <br />
                      <small>{m.permission_note}</small>
                    </td>
                    <td>{m.affiliate ? "Yes" : "No"}</td>
                    <td>{m.enabled ? "Yes" : "No"}</td>
                    <td>{m.offers}</td>
                  </tr>
                ))}
              </Table>
            )}
            <form action={saveMerchant} className="tech-form">
              <label>
                Short name{" "}
                <input name="id" required pattern="[a-z0-9]+(-[a-z0-9]+)*" />
              </label>
              <label>
                Name <input name="name" required minLength={2} maxLength={80} />
              </label>
              <label>
                Website{" "}
                <input name="url" type="url" required placeholder="https://" />
              </label>
              <label>
                Permission{" "}
                <select name="permission">
                  <option value="needs_approval">needs approval</option>
                  <option value="needs_key">needs key</option>
                  <option value="approved">approved</option>
                  <option value="refused">refused</option>
                </select>
              </label>
              <label>
                Who allowed what, and when{" "}
                <textarea
                  name="note"
                  required
                  minLength={10}
                  maxLength={600}
                  rows={3}
                />
              </label>
              <label>
                <input type="checkbox" name="affiliate" /> Links are paid links
              </label>
              <label>
                <input type="checkbox" name="enabled" /> Show its offers
              </label>
              <button
                className="button button-primary button-small"
                style={{ justifySelf: "start" }}
              >
                Save shop
              </button>
            </form>
          </Panel>
          <Panel
            title="Import prices"
            note="Fields: product, country, currency, price, url. Optional: shipping, condition, stock, coupon, hours. Up to 1 MB at a time. An offer disappears after its hours, 48 by default."
          >
            <form action={importOffers} className="tech-form">
              <label>
                Shop{" "}
                <select name="merchant" required>
                  {data.merchants
                    .filter((m) => m.permission === "approved")
                    .map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name}
                      </option>
                    ))}
                </select>
              </label>
              <label>
                Format{" "}
                <select name="format">
                  <option value="csv">CSV</option>
                  <option value="json">JSON</option>
                  <option value="xml">XML</option>
                </select>
              </label>
              <label>
                File <input type="file" name="file" accept=".csv,.json,.xml" />
              </label>
              <label>
                Or paste <textarea name="text" rows={4} />
              </label>
              <button
                className="button button-primary button-small"
                style={{ justifySelf: "start" }}
              >
                Import
              </button>
            </form>
            {data.imports.length > 0 && (
              <Table head={["Time", "Shop", "Rows", "Accepted", "Problems"]}>
                {data.imports.map((i) => (
                  <tr key={i.id}>
                    <td>
                      {new Date(i.created)
                        .toISOString()
                        .slice(0, 16)
                        .replace("T", " ")}
                    </td>
                    <td>{i.merchant_id}</td>
                    <td>{i.received}</td>
                    <td>{i.accepted}</td>
                    <td>
                      {(JSON.parse(i.problems) as string[])
                        .slice(0, 3)
                        .join("; ") || "None"}
                    </td>
                  </tr>
                ))}
              </Table>
            )}
          </Panel>
          <Panel
            title="Home page"
            note="Tick the sections to show and number them in order."
          >
            <form action={saveHome} className="tech-form">
              {PARTS.map((p, i) => {
                const at = data.home.length ? data.home.indexOf(p) : i;
                return (
                  <div key={p} className="tech-order">
                    <label>
                      <input
                        type="checkbox"
                        name="part"
                        value={p}
                        defaultChecked={at >= 0}
                      />{" "}
                      {p}
                    </label>{" "}
                    <input
                      type="number"
                      name={`at-${p}`}
                      min={1}
                      max={99}
                      defaultValue={at >= 0 ? at + 1 : 99}
                      aria-label={`Position of ${p}`}
                      style={{ width: 72 }}
                    />
                  </div>
                );
              })}
              <button
                className="button button-primary button-small"
                style={{ justifySelf: "start" }}
              >
                Save home page
              </button>
            </form>
          </Panel>
          <Panel
            title="Features"
            note="Community needs a person who reads posts each day. Paid links need signed agreements and a reviewed disclosure page."
          >
            <form action={saveFlags} className="tech-form">
              <label>
                <input
                  type="checkbox"
                  name="community"
                  defaultChecked={data.flags.community}
                />{" "}
                Reviews and questions
              </label>
              <label>
                <input
                  type="checkbox"
                  name="affiliate"
                  defaultChecked={data.flags.affiliate}
                />{" "}
                Paid links
              </label>
              <button
                className="button button-primary button-small"
                style={{ justifySelf: "start" }}
              >
                Save features
              </button>
            </form>
          </Panel>
          <Panel title="Posts to read">
            {data.posts.length ? (
              <Table head={["Product", "Kind", "Text", "Decision"]}>
                {data.posts.map((p) => (
                  <tr key={p.id}>
                    <td>{p.product}</td>
                    <td>
                      {p.kind}
                      {p.rating ? ` ${p.rating}/5` : ""}
                    </td>
                    <td>{p.body}</td>
                    <td>
                      <form action={reviewPost}>
                        <input type="hidden" name="id" value={p.id} />
                        <button
                          className="button button-primary button-small"
                          name="status"
                          value="published"
                        >
                          Publish
                        </button>{" "}
                        <button
                          className="button button-ghost button-small"
                          name="status"
                          value="rejected"
                        >
                          Reject
                        </button>
                      </form>
                    </td>
                  </tr>
                ))}
              </Table>
            ) : (
              <Empty>No posts are waiting.</Empty>
            )}
          </Panel>
          <Panel
            title="Used this week"
            note="Anonymous totals of the last seven days."
          >
            {data.counts.length ? (
              <Table head={["Kind", "Target", "Count"]}>
                {data.counts.map((c) => (
                  <tr key={c.kind + c.target}>
                    <td>{c.kind}</td>
                    <td>{c.target}</td>
                    <td>{c.n}</td>
                  </tr>
                ))}
              </Table>
            ) : (
              <Empty>No use recorded yet.</Empty>
            )}
          </Panel>
        </>
      )}
    </AdminShell>
  );
}
