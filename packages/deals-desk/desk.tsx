"use client";
// The staff desk for deals. The website mounts it for members with a role and
// the admin app mounts it for the operator; each passes its own `call`.
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import { CATEGORIES, COUNTRIES, TYPES } from "@utilora/deals-engine/catalog";

export type Answer = { data: unknown } | { error: string };
/** Reads when there is no body, writes when there is one. */
export type Call = (path: string, body?: unknown) => Promise<Answer>;
type Row = Record<string, string | number | null>;

const Desk = createContext<{
  call: Call;
  site: string;
  say(text: string, bad?: boolean): void;
}>(null!);
const MESSAGES: Record<string, string> = {
  FORBIDDEN: "Your role does not allow this.",
  INVALID_INPUT: "Check the fields.",
  NOT_FOUND: "This is gone. Reload the page.",
  NOT_PERMITTED:
    "This source has no permission to run. Record the permission first.",
  OWN_OFFER: "This is your own offer. Another member of staff has to decide.",
  NOTE_NEEDED: "Write down the reason first.",
  NOT_STORED: "The offer was refused. It may be a duplicate or incomplete.",
  INVALID_PRICE:
    "The price is above the usual price, or the currency is missing.",
  INVALID_LINK: "Use a direct https address without tracking.",
  CONFLICTS_WITH_CHEAPSHARK:
    "CheapShark tracks this store. Its terms do not allow our own links there while the source is on.",
  NETWORK_NOT_ACTIVE: "Switch the network on first.",
  PUBLISHER_ID_NEEDED: "Enter the publisher ID first.",
  INVALID_TEMPLATE: "The template must be an https address with {url} in it.",
  UNREADABLE_FILE: "The file could not be read in this format.",
  NOT_OPEN: "This job is not in a state that allows it.",
  ALREADY_EXISTS: "That name is already used.",
  UNREACHABLE: "The API did not answer.",
};
const when = (at: unknown) =>
  at
    ? `${new Date(Number(at)).toISOString().slice(0, 16).replace("T", " ")} UTC`
    : "never";
const date = (at: unknown) =>
  at ? new Date(Number(at)).toISOString().slice(0, 10) : "";
const DIGITS = (c: string) =>
  new Intl.NumberFormat("en", {
    style: "currency",
    currency: c,
  }).resolvedOptions().maximumFractionDigits ?? 2;
const amount = (minor: unknown, currency: unknown) =>
  minor === null || minor === undefined || !currency
    ? ""
    : (Number(minor) / 10 ** DIGITS(String(currency))).toFixed(
        DIGITS(String(currency)),
      );

function useData<T>(path: string) {
  const { call } = useContext(Desk);
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState("");
  const load = useCallback(async () => {
    const r = await call(path);
    if ("error" in r) setError(MESSAGES[r.error] ?? r.error);
    else {
      setError("");
      setData(r.data as T);
    }
  }, [call, path]);
  useEffect(() => void load(), [load]);
  return { data, error, load };
}
function useAct(after: () => unknown) {
  const { call, say } = useContext(Desk);
  return async (path: string, body: unknown, done = "Saved.") => {
    const r = await call(path, body);
    if ("error" in r) {
      say(MESSAGES[r.error] ?? r.error, true);
      return null;
    }
    say(done);
    await after();
    return r.data;
  };
}
function Wait({
  of,
  children,
}: {
  of: { data: unknown; error: string; load(): unknown };
  children: ReactNode;
}) {
  if (of.error)
    return (
      <p className="dk-error" role="alert">
        {of.error}{" "}
        <button type="button" onClick={() => void of.load()}>
          Try again
        </button>
      </p>
    );
  return of.data ? children : <p role="status">Loading…</p>;
}
function Table({
  rows,
  columns,
  empty = "Nothing here.",
}: {
  rows: Row[];
  columns: [string, (r: Row) => ReactNode][];
  empty?: string;
}) {
  if (!rows.length) return <p className="dk-muted">{empty}</p>;
  return (
    <div className="dk-table" tabIndex={0}>
      <table>
        <thead>
          <tr>
            {columns.map(([name], i) =>
              // A column of buttons or boxes still needs a name for screen readers.
              name ? (
                <th key={i}>{name}</th>
              ) : (
                <th key={i}>
                  <span className="sr-only">{i ? "Actions" : "Choose"}</span>
                </th>
              ),
            )}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={String(r.id ?? i)}>
              {columns.map(([, cell], column) => (
                <td key={column}>{cell(r)}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
type Field = {
  name: string;
  label: string;
  kind?: "text" | "number" | "area" | "select" | "check" | "date";
  options?: [string, string][];
  value?: string | number | boolean | null;
  required?: boolean;
  hint?: string;
};
/** Values come back as typed text; an empty field is `null`. */
function Form({
  fields,
  submit,
  onSend,
}: {
  fields: Field[];
  submit: string;
  onSend(values: Record<string, string | boolean | null>): Promise<unknown>;
}) {
  const [busy, setBusy] = useState(false);
  const send = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true);
    await onSend(
      Object.fromEntries(
        fields.map((x) => [
          x.name,
          x.kind === "check"
            ? f.has(x.name)
            : String(f.get(x.name) ?? "").trim() || null,
        ]),
      ),
    );
    setBusy(false);
  };
  return (
    <form className="dk-form" onSubmit={send}>
      {fields.map((x) => {
        const common = {
          name: x.name,
          required: x.required,
          defaultValue:
            x.value === null || x.value === undefined ? "" : String(x.value),
        };
        return x.kind === "check" ? (
          <label key={x.name} className="dk-check">
            <input
              type="checkbox"
              name={x.name}
              defaultChecked={Boolean(x.value)}
            />
            {x.label}
          </label>
        ) : (
          <label
            key={x.name}
            className={x.kind === "area" ? "dk-wide" : undefined}
          >
            <span>{x.label}</span>
            {x.kind === "select" ? (
              <select {...common}>
                {x.options!.map(([v, l]) => (
                  <option key={v} value={v}>
                    {l}
                  </option>
                ))}
              </select>
            ) : x.kind === "area" ? (
              <textarea {...common} rows={3} />
            ) : (
              <input {...common} type={x.kind ?? "text"} step="any" />
            )}
            {x.hint && <small>{x.hint}</small>}
          </label>
        );
      })}
      <button disabled={busy}>{submit}</button>
    </form>
  );
}
const Numbers = ({ of }: { of: [string, unknown][] }) => (
  <dl className="dk-numbers">
    {of.map(([k, v]) => (
      <div key={k}>
        <dt>{k}</dt>
        <dd>{String(v ?? 0)}</dd>
      </div>
    ))}
  </dl>
);
const triState = [
  ["", "Not stated"],
  ["1", "Yes"],
  ["0", "No"],
] as [string, string][];
const tri = (v: unknown) => (v === "1" ? true : v === "0" ? false : null);
const json = (text: unknown): Record<string, unknown> | null | undefined => {
  if (!text) return null;
  try {
    return JSON.parse(String(text)) as Record<string, unknown>;
  } catch {
    return undefined;
  }
};

function Overview() {
  const x = useData<{
    states: Row[];
    bySource: Row[];
    counts: Row;
    clicks: Row[];
    topSearches: Row[];
    emptySearches: Row[];
  }>("overview");
  const d = x.data;
  const most = Math.max(1, ...(d?.clicks.map((c) => Number(c.n)) ?? []));
  return (
    <Wait of={x}>
      {d && (
        <>
          <Numbers
            of={[
              ...d.states.map(
                (s) => [`Offers: ${s.state}`, s.n] as [string, unknown],
              ),
              ["Added, 7 days", d.counts.added],
              ["Ending, 7 days", d.counts.ending],
              ["Stores", d.counts.merchants],
              ["Members", d.counts.members],
              ["Newsletter readers", d.counts.readers],
            ]}
          />
          <h3>Waiting for a person</h3>
          <Numbers
            of={[
              ["Submissions", d.counts.submissions],
              ["Reports", d.counts.reports],
              ["Comments", d.counts.comments],
              ["Store claims", d.counts.claims],
            ]}
          />
          <h3>Clicks to stores, 14 days</h3>
          {d.clicks.length ? (
            <ul className="dk-bars">
              {d.clicks.map((c) => (
                <li key={c.day}>
                  <span>{date(Number(c.day) * 86_400_000)}</span>
                  <meter min={0} max={most} value={Number(c.n)} />
                  <b>{c.n}</b>
                </li>
              ))}
            </ul>
          ) : (
            <p className="dk-muted">No clicks have been recorded yet.</p>
          )}
          <div className="dk-cols">
            <div>
              <h3>Live offers by source</h3>
              <Table
                rows={d.bySource}
                columns={[
                  ["Source", (r) => r.name],
                  ["Offers", (r) => r.n],
                ]}
              />
            </div>
            <div>
              <h3>Searches, 7 days</h3>
              <Table
                rows={d.topSearches}
                columns={[
                  ["Words", (r) => r.term],
                  ["Times", (r) => r.n],
                ]}
                empty="No searches yet."
              />
            </div>
            <div>
              <h3>Searches without a result</h3>
              <Table
                rows={d.emptySearches}
                columns={[
                  ["Words", (r) => r.term],
                  ["Times", (r) => r.n],
                ]}
                empty="None."
              />
            </div>
          </div>
        </>
      )}
    </Wait>
  );
}
function Queue() {
  const { site } = useContext(Desk);
  const x = useData<{
    deals: Row[];
    submissions: (Row & { payload: never; flags: never })[];
    reports: Row[];
    comments: Row[];
    claims: Row[];
    images: Row[];
  }>("queue");
  const act = useAct(x.load);
  const q = x.data;
  const link = (r: Row) => (
    <a href={String(r.url)} target="_blank" rel="noopener noreferrer nofollow">
      {String(r.url).slice(0, 60)}
    </a>
  );
  const ask = (path: string, approve: boolean) => {
    const note =
      window.prompt(
        approve
          ? "What did you check? It is shown as evidence."
          : "Reason, shown to the sender:",
      ) ?? null;
    if (note !== null)
      void act(path, { approve, note }, approve ? "Approved." : "Rejected.");
  };
  return (
    <Wait of={x}>
      {q && (
        <>
          <h3>Offers to check ({q.deals.length})</h3>
          <Table
            rows={q.deals}
            empty="No offers are waiting."
            columns={[
              [
                "Offer",
                (r) => (
                  <>
                    <b>{r.title}</b>
                    <br />
                    {r.merchant}, from {r.source}
                  </>
                ),
              ],
              ["Why", (r) => r.state_reason],
              ["Page", link],
              [
                "",
                (r) => (
                  <span className="dk-row">
                    <button
                      type="button"
                      onClick={() =>
                        void act(
                          "review",
                          { ids: [r.id], action: "publish" },
                          "Published.",
                        )
                      }
                    >
                      Publish
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        void act(
                          "review",
                          { ids: [r.id], action: "expire" },
                          "Marked as ended.",
                        )
                      }
                    >
                      Ended
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        void act(
                          "review",
                          { ids: [r.id], action: "reject" },
                          "Rejected.",
                        )
                      }
                    >
                      Reject
                    </button>
                  </span>
                ),
              ],
            ]}
          />
          <h3>Submissions ({q.submissions.length})</h3>
          {q.submissions.length ? (
            q.submissions.map((s) => {
              const p = s.payload as Record<string, unknown>;
              const flags = s.flags as string[];
              return (
                <article key={String(s.id)} className="dk-card">
                  <p>
                    <b>{String(p.title)}</b> at {String(p.merchant)}.{" "}
                    {s.kind === "merchant"
                      ? "Sent by the merchant"
                      : `Sent by ${s.nickname ?? "a deleted member"} (reputation ${s.reputation})`}
                    , {when(s.created)}
                  </p>
                  <p>{link(s)}</p>
                  {flags.length > 0 && (
                    <p className="dk-warn">Check: {flags.join("; ")}</p>
                  )}
                  <dl className="dk-pairs">
                    {Object.entries(p)
                      .filter(
                        ([k, v]) =>
                          !["title", "merchant", "url"].includes(k) &&
                          v !== undefined &&
                          v !== null &&
                          v !== "",
                      )
                      .map(([k, v]) => (
                        <div key={k}>
                          <dt>{k}</dt>
                          <dd>{String(v)}</dd>
                        </div>
                      ))}
                  </dl>
                  <span className="dk-row">
                    <button
                      type="button"
                      onClick={() => ask(`submissions/${s.id}`, true)}
                    >
                      Approve
                    </button>
                    <button
                      type="button"
                      onClick={() => ask(`submissions/${s.id}`, false)}
                    >
                      Reject
                    </button>
                  </span>
                </article>
              );
            })
          ) : (
            <p className="dk-muted">No submissions are waiting.</p>
          )}
          <h3>Reports ({q.reports.length})</h3>
          <Table
            rows={q.reports}
            empty="No open reports."
            columns={[
              [
                "Offer",
                (r) => (
                  <a
                    href={`${site}/deals/${r.slug}`}
                    target="_blank"
                    rel="noopener"
                  >
                    {r.title}
                  </a>
                ),
              ],
              [
                "Reason",
                (r) => (
                  <>
                    {r.reason}
                    {r.note ? `: ${r.note}` : ""}
                  </>
                ),
              ],
              ["Open reports", (r) => r.open],
              [
                "",
                (r) => (
                  <span className="dk-row">
                    <button
                      type="button"
                      onClick={() =>
                        void act(`reports/${r.id}`, { action: "expire" })
                      }
                    >
                      Offer ended
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        void act(`reports/${r.id}`, { action: "disable" })
                      }
                    >
                      Hide offer
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        void act(`reports/${r.id}`, { action: "resolve" })
                      }
                    >
                      Fixed
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        void act(`reports/${r.id}`, { action: "dismiss" })
                      }
                    >
                      Dismiss
                    </button>
                  </span>
                ),
              ],
            ]}
          />
          <h3>Comments ({q.comments.length})</h3>
          <Table
            rows={q.comments}
            empty="No comments are waiting."
            columns={[
              ["Comment", (r) => r.text],
              ["By", (r) => r.nickname],
              [
                "Offer",
                (r) => (
                  <a
                    href={`${site}/deals/${r.slug}`}
                    target="_blank"
                    rel="noopener"
                  >
                    {r.title}
                  </a>
                ),
              ],
              [
                "",
                (r) => (
                  <span className="dk-row">
                    <button
                      type="button"
                      onClick={() =>
                        void act(`comments/${r.id}`, { approve: true })
                      }
                    >
                      Publish
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        void act(`comments/${r.id}`, { approve: false })
                      }
                    >
                      Reject
                    </button>
                  </span>
                ),
              ],
            ]}
          />
          <h3>Store claims ({q.claims.length})</h3>
          <Table
            rows={q.claims}
            empty="No claims are waiting."
            columns={[
              ["Store", (r) => `${r.name} (${r.domain})`],
              ["Member", (r) => r.nickname],
              ["Since", (r) => when(r.created)],
              [
                "",
                (r) => (
                  <span className="dk-row">
                    <button
                      type="button"
                      onClick={() => ask(`claims/${r.id}`, true)}
                    >
                      Approve by hand
                    </button>
                    <button
                      type="button"
                      onClick={() => ask(`claims/${r.id}`, false)}
                    >
                      Reject
                    </button>
                  </span>
                ),
              ],
            ]}
          />
          {q.images.length > 0 && (
            <p className="dk-muted">
              {q.images.length} merchant pictures wait. They are approved
              together with their submission.
            </p>
          )}
        </>
      )}
    </Wait>
  );
}
const categoryOptions = CATEGORIES.map(
  (c) => [c.id, c.name] as [string, string],
);
const typeOptions = TYPES.map((t) => [t.id, t.name] as [string, string]);

function EditDeal({ id, close }: { id: string; close(): void }) {
  const x = useData<{
    deal: Row;
    coupons: Row[];
    countries: Row[];
    checks: Row[];
    reports: Row[];
    links: Row[];
  }>(`deals/${id}`);
  const cats = useData<Row[]>("categories");
  const act = useAct(x.load);
  const d = x.data?.deal;
  const options =
    cats.data
      ?.filter((c) => !c.merged_into)
      .map((c) => [String(c.id), String(c.name)] as [string, string]) ??
    categoryOptions;
  return (
    <div className="dk-card">
      <button type="button" onClick={close}>
        Back to the list
      </button>
      <Wait of={x}>
        {d && (
          <>
            <h3>{d.title}</h3>
            <Form
              key={String(d.updated)}
              submit="Save changes"
              onSend={(v) =>
                act(`deals/${id}`, {
                  title: v.title ?? undefined,
                  summary: v.summary ?? undefined,
                  body: v.body ?? "",
                  url: v.url ?? undefined,
                  type: v.type ?? undefined,
                  category: v.category ?? undefined,
                  price: v.price,
                  original: v.original,
                  currency: v.currency,
                  expires: v.expires,
                  coupon: v.coupon,
                  countries: v.countries
                    ? String(v.countries)
                        .toUpperCase()
                        .split(/[\s,]+/)
                        .filter(Boolean)
                    : [],
                  availability: v.availability,
                  eligibility: v.eligibility,
                  terms: v.terms,
                  redemption: v.redemption,
                  subscription_note: v.subscription_note,
                  shipping: v.shipping,
                  seo_title: v.seo_title,
                  seo_description: v.seo_description,
                  permanent: tri(v.permanent),
                  card_required: tri(v.card_required),
                  subscription_required: tri(v.subscription_required),
                  auto_renews: tri(v.auto_renews),
                  student: v.student,
                  startup: v.startup,
                  featured: v.featured,
                  locked: v.locked,
                })
              }
              fields={[
                {
                  name: "title",
                  label: "Title",
                  value: d.title,
                  required: true,
                },
                { name: "url", label: "Address", value: d.url, required: true },
                {
                  name: "summary",
                  label: "Summary",
                  kind: "area",
                  value: d.summary,
                  required: true,
                },
                { name: "body", label: "Text", kind: "area", value: d.body },
                {
                  name: "type",
                  label: "Type",
                  kind: "select",
                  options: typeOptions,
                  value: d.type,
                },
                {
                  name: "category",
                  label: "Category",
                  kind: "select",
                  options,
                  value: d.category_id,
                },
                {
                  name: "price",
                  label: "Price",
                  value: amount(d.price_minor, d.currency),
                },
                {
                  name: "original",
                  label: "Usual price",
                  value: amount(d.original_minor, d.currency),
                },
                { name: "currency", label: "Currency", value: d.currency },
                {
                  name: "expires",
                  label: "Last day",
                  kind: "date",
                  value: date(d.expires),
                },
                {
                  name: "coupon",
                  label: "Code",
                  value: x.data!.coupons[0]?.code,
                },
                {
                  name: "availability",
                  label: "Availability",
                  kind: "select",
                  options: [
                    ["unknown", "Unknown"],
                    ["global", "Everywhere"],
                    ["countries", "Listed countries"],
                  ],
                  value: d.availability,
                },
                {
                  name: "countries",
                  label: "Countries",
                  value: x
                    .data!.countries.filter((c) => !c.excluded)
                    .map((c) => c.country)
                    .join(" "),
                  hint: "Two-letter codes",
                },
                {
                  name: "card_required",
                  label: "Card needed",
                  kind: "select",
                  options: triState,
                  value: d.card_required,
                },
                {
                  name: "subscription_required",
                  label: "Subscription needed",
                  kind: "select",
                  options: triState,
                  value: d.subscription_required,
                },
                {
                  name: "auto_renews",
                  label: "Renews by itself",
                  kind: "select",
                  options: triState,
                  value: d.auto_renews,
                },
                {
                  name: "permanent",
                  label: "No end date",
                  kind: "select",
                  options: triState,
                  value: d.permanent,
                },
                {
                  name: "eligibility",
                  label: "Who can use it",
                  value: d.eligibility,
                },
                {
                  name: "subscription_note",
                  label: "Subscription note",
                  value: d.subscription_note,
                },
                { name: "shipping", label: "Delivery", value: d.shipping },
                {
                  name: "redemption",
                  label: "How to get it",
                  kind: "area",
                  value: d.redemption,
                },
                { name: "terms", label: "Terms", kind: "area", value: d.terms },
                {
                  name: "seo_title",
                  label: "Search title",
                  value: d.seo_title,
                  hint: "Up to 70 characters",
                },
                {
                  name: "seo_description",
                  label: "Search description",
                  value: d.seo_description,
                  hint: "Up to 170 characters",
                },
                {
                  name: "student",
                  label: "Students only",
                  kind: "check",
                  value: d.student,
                },
                {
                  name: "startup",
                  label: "Startups only",
                  kind: "check",
                  value: d.startup,
                },
                {
                  name: "featured",
                  label: "Featured",
                  kind: "check",
                  value: d.featured,
                },
                {
                  name: "locked",
                  label: "Keep my changes when the source updates",
                  kind: "check",
                  value: true,
                },
              ]}
            />
            <h3>Checks</h3>
            <Table
              rows={x.data!.checks}
              columns={[
                ["When", (r) => when(r.created)],
                ["How", (r) => r.method],
                ["Result", (r) => r.outcome],
                ["Evidence", (r) => r.evidence],
              ]}
            />
            <h3>Reports</h3>
            <Table
              rows={x.data!.reports}
              empty="No reports."
              columns={[
                ["When", (r) => when(r.created)],
                ["Reason", (r) => r.reason],
                ["Note", (r) => r.note],
                ["State", (r) => r.status],
              ]}
            />
          </>
        )}
      </Wait>
    </div>
  );
}
function Deals() {
  const { site } = useContext(Desk);
  const [filter, setFilter] = useState("");
  const [page, setPage] = useState(1);
  const [chosen, setChosen] = useState<string[]>([]);
  const [open, setOpen] = useState("");
  const sources = useData<Row[]>("sources");
  const x = useData<{ items: Row[]; total: number }>(
    `deals?page=${page}${filter}`,
  );
  const act = useAct(async () => {
    setChosen([]);
    await x.load();
  });
  if (open)
    return (
      <EditDeal
        id={open}
        close={() => {
          setOpen("");
          void x.load();
        }}
      />
    );
  const pages = Math.max(1, Math.ceil((x.data?.total ?? 0) / 50));
  return (
    <>
      <Form
        submit="Find"
        onSend={async (v) => {
          setPage(1);
          setChosen([]);
          setFilter(
            Object.entries(v)
              .filter(([, w]) => w)
              .map(([k, w]) => `&${k}=${encodeURIComponent(String(w))}`)
              .join(""),
          );
        }}
        fields={[
          { name: "q", label: "Title" },
          {
            name: "state",
            label: "State",
            kind: "select",
            options: [
              ["", "Any"],
              ["published", "Published"],
              ["review", "Review"],
              ["expired", "Ended"],
              ["disabled", "Hidden"],
              ["rejected", "Rejected"],
            ],
          },
          {
            name: "source",
            label: "Source",
            kind: "select",
            options: [
              ["", "Any"],
              ...(sources.data?.map(
                (s) => [String(s.id), String(s.name)] as [string, string],
              ) ?? []),
            ],
          },
          {
            name: "verification",
            label: "Check",
            kind: "select",
            options: [
              ["", "Any"],
              ["merchant_confirmed", "Merchant"],
              ["source_checked", "Source"],
              ["community_confirmed", "Members"],
              ["pending", "Not checked"],
              ["reported_invalid", "Reported"],
            ],
          },
        ]}
      />
      <Wait of={x}>
        {x.data && (
          <>
            <form
              className="dk-row"
              onSubmit={(e) => {
                e.preventDefault();
                const f = new FormData(e.currentTarget);
                const action = String(f.get("action"));
                if (
                  window.confirm(
                    `Apply “${action}” to ${chosen.length} offers?`,
                  )
                )
                  void act("deals/bulk", {
                    ids: chosen,
                    action,
                    category: f.get("category") || undefined,
                    reason: String(f.get("reason") ?? "") || undefined,
                  });
              }}
            >
              <span>
                {x.data.total} offers, {chosen.length} chosen
              </span>
              <select name="action" aria-label="Action">
                {[
                  "publish",
                  "verify",
                  "unverify",
                  "expire",
                  "disable",
                  "reject",
                  "feature",
                  "unfeature",
                  "unlock",
                  "category",
                ].map((a) => (
                  <option key={a}>{a}</option>
                ))}
              </select>
              <select
                name="category"
                aria-label="Category for the category action"
              >
                <option value="">Category…</option>
                {categoryOptions.map(([v, l]) => (
                  <option key={v} value={v}>
                    {l}
                  </option>
                ))}
              </select>
              <input name="reason" placeholder="Reason" aria-label="Reason" />
              <button disabled={!chosen.length}>Apply</button>
              <button
                type="button"
                onClick={() =>
                  setChosen(x.data!.items.map((i) => String(i.id)))
                }
              >
                Choose this page
              </button>
            </form>
            <Table
              rows={x.data.items}
              columns={[
                [
                  "",
                  (r) => (
                    <input
                      type="checkbox"
                      aria-label={`Choose ${r.title}`}
                      checked={chosen.includes(String(r.id))}
                      onChange={(e) =>
                        setChosen(
                          e.target.checked
                            ? [...chosen, String(r.id)]
                            : chosen.filter((c) => c !== r.id),
                        )
                      }
                    />
                  ),
                ],
                [
                  "Offer",
                  (r) => (
                    <>
                      <button
                        type="button"
                        className="dk-link"
                        onClick={() => setOpen(String(r.id))}
                      >
                        {r.title}
                      </button>
                      <br />
                      {r.merchant}, {r.source}
                    </>
                  ),
                ],
                [
                  "State",
                  (r) => (
                    <>
                      {r.state}
                      {r.state_reason ? <small>{r.state_reason}</small> : null}
                    </>
                  ),
                ],
                ["Check", (r) => r.verification],
                [
                  "Price",
                  (r) =>
                    r.price_minor === null
                      ? ""
                      : `${amount(r.price_minor, r.currency)} ${r.currency}`,
                ],
                ["Ends", (r) => date(r.expires)],
                ["Score", (r) => r.score],
                ["Clicks", (r) => r.clicks],
                [
                  "",
                  (r) =>
                    ["published", "expired"].includes(String(r.state)) ? (
                      <a
                        href={`${site}/deals/${r.slug}`}
                        target="_blank"
                        rel="noopener"
                      >
                        View
                      </a>
                    ) : null,
                ],
              ]}
            />
            <div className="dk-row">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage(page - 1)}
              >
                Previous
              </button>
              <span>
                Page {page} of {pages}
              </span>
              <button
                type="button"
                disabled={page >= pages}
                onClick={() => setPage(page + 1)}
              >
                Next
              </button>
            </div>
          </>
        )}
      </Wait>
    </>
  );
}
function Import() {
  const { call, say } = useContext(Desk);
  const [result, setResult] = useState<{
    rows: number;
    unreadable: number;
    created: number;
    updated: number;
    duplicates: number;
    review: number;
    rejected: number;
    records: Row[];
  } | null>(null);
  return (
    <>
      <h3>One offer</h3>
      <Form
        submit="Add offer"
        onSend={async (v) => {
          const r = await call("create", {
            offer: Object.fromEntries(
              Object.entries(v).filter(([, w]) => w !== null && w !== false),
            ),
          });
          say(
            "error" in r
              ? (MESSAGES[r.error] ?? r.error)
              : (r.data as { review: boolean }).review
                ? "Stored. It waits in the queue."
                : "Published.",
            "error" in r,
          );
        }}
        fields={[
          { name: "title", label: "Title", required: true },
          { name: "merchant", label: "Store", required: true },
          { name: "url", label: "Address", required: true },
          { name: "type", label: "Type", kind: "select", options: typeOptions },
          {
            name: "category",
            label: "Category",
            kind: "select",
            options: categoryOptions,
          },
          { name: "price", label: "Price" },
          { name: "original", label: "Usual price" },
          { name: "currency", label: "Currency" },
          { name: "coupon", label: "Code" },
          { name: "expires", label: "Last day", kind: "date" },
          { name: "countries", label: "Countries", hint: "Two-letter codes" },
          { name: "summary", label: "Summary", kind: "area", required: true },
          {
            name: "evidence",
            label: "What you checked",
            kind: "area",
            required: true,
          },
        ]}
      />
      <h3>Many offers</h3>
      <p className="dk-muted">
        CSV with a header row, a JSON list or RSS. Columns: title, merchant,
        url, summary, price, original, currency, coupon, expires, category,
        type, countries. Up to 1,000 rows. Import only data that you may
        republish.
      </p>
      <Form
        submit="Import"
        onSend={async (v) => {
          const r = await call("import", {
            format: v.format,
            text: v.text ?? "",
            publish: v.publish,
          });
          if ("error" in r) say(MESSAGES[r.error] ?? r.error, true);
          else setResult(r.data as typeof result);
        }}
        fields={[
          {
            name: "format",
            label: "Format",
            kind: "select",
            options: [
              ["csv", "CSV"],
              ["json", "JSON"],
              ["rss", "RSS"],
            ],
          },
          {
            name: "publish",
            label: "I checked these; publish them now",
            kind: "check",
          },
          { name: "text", label: "Content", kind: "area", required: true },
        ]}
      />
      {result && (
        <>
          <Numbers
            of={[
              ["Rows", result.rows],
              ["Not readable", result.unreadable],
              ["New", result.created],
              ["Updated", result.updated],
              ["Duplicates", result.duplicates],
              ["For review", result.review],
              ["Refused", result.rejected],
            ]}
          />
          <Table
            rows={result.records}
            columns={Object.keys(result.records[0] ?? {}).map((k) => [
              k,
              (r: Row) => r[k],
            ])}
          />
        </>
      )}
    </>
  );
}
function Categories() {
  const x = useData<Row[]>("categories");
  const act = useAct(x.load);
  const [edit, setEdit] = useState<Row | null>(null);
  const list = x.data?.filter((c) => !c.merged_into) ?? [];
  const move = (i: number, by: number) => {
    const ids = list.map((c) => String(c.id));
    const [id] = ids.splice(i, 1);
    ids.splice(i + by, 0, id!);
    void act("categories/order", { ids });
  };
  const options = list.map(
    (c) => [String(c.id), String(c.name)] as [string, string],
  );
  return (
    <Wait of={x}>
      <Table
        rows={list}
        columns={[
          [
            "Name",
            (r) => (
              <>
                <button
                  type="button"
                  className="dk-link"
                  onClick={() => setEdit(r)}
                >
                  {r.parent_id ? "– " : ""}
                  {r.name}
                </button>
              </>
            ),
          ],
          ["Address", (r) => r.slug],
          ["Offers", (r) => r.deals],
          ["Shown", (r) => (r.enabled ? "Yes" : "No")],
          [
            "Order",
            (r) => {
              const i = list.indexOf(r);
              return (
                <span className="dk-row">
                  <button
                    type="button"
                    aria-label={`Move ${r.name} up`}
                    disabled={!i}
                    onClick={() => move(i, -1)}
                  >
                    Up
                  </button>
                  <button
                    type="button"
                    aria-label={`Move ${r.name} down`}
                    disabled={i === list.length - 1}
                    onClick={() => move(i, 1)}
                  >
                    Down
                  </button>
                </span>
              );
            },
          ],
        ]}
      />
      <h3>{edit ? `Change ${edit.name}` : "New category"}</h3>
      <Form
        key={String(edit?.id)}
        submit="Save category"
        onSend={async (v) => {
          if (
            await act("categories", {
              id: edit?.id ?? undefined,
              name: v.name,
              slug: v.slug,
              parent: v.parent,
              description: v.description ?? "",
              icon: v.icon ?? "tag",
              tone: v.tone ?? "#242424",
              enabled: v.enabled,
            })
          )
            setEdit(null);
        }}
        fields={[
          { name: "name", label: "Name", value: edit?.name, required: true },
          {
            name: "slug",
            label: "Address",
            value: edit?.slug,
            required: true,
            hint: "Changing it breaks old links",
          },
          {
            name: "parent",
            label: "Inside",
            kind: "select",
            options: [
              ["", "Top level"],
              ...list
                .filter((c) => !c.parent_id && c.id !== edit?.id)
                .map((c) => [String(c.id), String(c.name)] as [string, string]),
            ],
            value: edit?.parent_id,
          },
          {
            name: "icon",
            label: "Icon",
            kind: "select",
            options: [...new Set(CATEGORIES.map((c) => c.icon))].map((i) => [
              i,
              i,
            ]),
            value: edit?.icon,
          },
          {
            name: "tone",
            label: "Tone",
            kind: "select",
            options: [...new Set(CATEGORIES.map((c) => c.tone))].map((i) => [
              i,
              i,
            ]),
            value: edit?.tone,
          },
          {
            name: "description",
            label: "Description",
            kind: "area",
            value: edit?.description,
          },
          {
            name: "enabled",
            label: "Show this category",
            kind: "check",
            value: edit ? edit.enabled : true,
          },
        ]}
      />
      <h3>Merge</h3>
      <Form
        submit="Merge categories"
        onSend={async (v) => {
          if (
            window.confirm(
              `Move every offer from ${v.from} to ${v.into}? This cannot be undone.`,
            )
          )
            await act("categories/merge", v);
        }}
        fields={[
          { name: "from", label: "Move offers from", kind: "select", options },
          { name: "into", label: "Into", kind: "select", options },
        ]}
      />
    </Wait>
  );
}
function Stores() {
  const [q, setQ] = useState("");
  const x = useData<Row[]>(`merchants?q=${encodeURIComponent(q)}`);
  const brands = useData<Row[]>("brands");
  const act = useAct(() => Promise.all([x.load(), brands.load()]));
  const [edit, setEdit] = useState<Row | null>(null);
  return (
    <>
      <Form
        submit="Find"
        onSend={async (v) => setQ(String(v.q ?? ""))}
        fields={[{ name: "q", label: "Store name" }]}
      />
      {edit && (
        <>
          <h3>Change {edit.name}</h3>
          <Form
            key={String(edit.id)}
            submit="Save store"
            onSend={async (v) => {
              if (
                await act("merchants", {
                  id: edit.id,
                  name: v.name,
                  url: v.url,
                  description: v.description ?? "",
                  trust: Number(v.trust),
                  status: v.status,
                })
              )
                setEdit(null);
            }}
            fields={[
              { name: "name", label: "Name", value: edit.name, required: true },
              { name: "url", label: "Website", value: edit.url },
              {
                name: "trust",
                label: "Trust, 0 to 100",
                kind: "number",
                value: edit.trust,
                required: true,
              },
              {
                name: "status",
                label: "State",
                kind: "select",
                options: [
                  ["active", "Active"],
                  ["review", "Review"],
                  ["blocked", "Blocked: hides its offers"],
                ],
                value: edit.status,
              },
              {
                name: "description",
                label: "Description",
                kind: "area",
                value: edit.description,
              },
            ]}
          />
        </>
      )}
      <Wait of={x}>
        <Table
          rows={x.data ?? []}
          columns={[
            [
              "Store",
              (r) => (
                <button
                  type="button"
                  className="dk-link"
                  onClick={() => setEdit(r)}
                >
                  {r.name}
                </button>
              ),
            ],
            ["Website", (r) => r.domain],
            ["Offers", (r) => r.deals],
            ["Trust", (r) => r.trust],
            ["State", (r) => r.status],
            ["Owner", (r) => r.owner],
          ]}
        />
      </Wait>
      <h3>Brands</h3>
      <Table
        rows={brands.data ?? []}
        empty="No brands yet."
        columns={[
          ["Brand", (r) => r.name],
          ["Website", (r) => r.url],
          ["Offers", (r) => r.deals],
        ]}
      />
      <Form
        submit="Save brand"
        onSend={(v) => act("brands", v)}
        fields={[
          { name: "name", label: "Brand", required: true },
          { name: "url", label: "Website" },
        ]}
      />
    </>
  );
}
function Sources() {
  const x = useData<Row[]>("sources");
  const act = useAct(x.load);
  const [edit, setEdit] = useState<Row | null>(null);
  return (
    <Wait of={x}>
      <Table
        rows={x.data ?? []}
        columns={[
          [
            "Source",
            (r) => (
              <>
                <button
                  type="button"
                  className="dk-link"
                  onClick={() => setEdit(r)}
                >
                  {r.name}
                </button>
                <small>{r.permission_note}</small>
              </>
            ),
          ],
          ["Permission", (r) => r.permission],
          ["On", (r) => (r.enabled ? "Yes" : "No")],
          ["Offers", (r) => r.deals],
          ["Last success", (r) => when(r.last_success)],
          ["Problem", (r) => r.last_error],
          [
            "",
            (r) =>
              r.adapter !== "none" && r.permission === "approved" ? (
                <button
                  type="button"
                  onClick={() =>
                    void act(`sources/${r.id}/run`, {}, "Started. See Jobs.")
                  }
                >
                  Run now
                </button>
              ) : null,
          ],
        ]}
      />
      {edit && (
        <>
          <h3>Change {edit.name}</h3>
          <Form
            key={String(edit.id)}
            submit="Save source"
            onSend={async (v) => {
              if (
                await act(`sources/${edit.id}`, {
                  enabled: v.enabled,
                  permission: v.permission,
                  permission_note: v.note ?? undefined,
                  trust: Number(v.trust),
                  every_minutes: Number(v.every),
                  max_pages: Number(v.pages),
                })
              )
                setEdit(null);
            }}
            fields={[
              {
                name: "enabled",
                label: "Run on schedule",
                kind: "check",
                value: edit.enabled,
              },
              {
                name: "permission",
                label: "Permission",
                kind: "select",
                options: [
                  ["approved", "Approved"],
                  ["needs_key", "Needs a key"],
                  ["needs_approval", "Needs approval"],
                  ["research", "Being researched"],
                  ["refused", "Refused"],
                ],
                value: edit.permission,
              },
              {
                name: "note",
                label: "Why we may use it",
                kind: "area",
                value: edit.permission_note,
                required: true,
              },
              {
                name: "trust",
                label: "Trust, 0 to 100",
                kind: "number",
                value: edit.trust,
              },
              {
                name: "every",
                label: "Minutes between runs",
                kind: "number",
                value: edit.every_minutes,
              },
              {
                name: "pages",
                label: "Pages per run",
                kind: "number",
                value: edit.max_pages,
              },
            ]}
          />
        </>
      )}
    </Wait>
  );
}
function Jobs() {
  const x = useData<Row[]>("jobs");
  const act = useAct(x.load);
  const [open, setOpen] = useState("");
  return (
    <Wait of={x}>
      <Table
        rows={x.data ?? []}
        empty="No jobs yet."
        columns={[
          [
            "Source",
            (r) => (
              <button
                type="button"
                className="dk-link"
                onClick={() => setOpen(String(r.id))}
              >
                {r.source}
              </button>
            ),
          ],
          [
            "State",
            (r) => (
              <>
                {r.state}
                {r.error ? <small>{r.error}</small> : null}
              </>
            ),
          ],
          ["Started", (r) => when(r.created)],
          ["Pages", (r) => r.page],
          ["New", (r) => r.created_count],
          ["Updated", (r) => r.updated_count],
          ["Duplicates", (r) => r.duplicate_count],
          ["Review", (r) => r.review_count],
          ["Refused", (r) => r.rejected_count],
          [
            "",
            (r) =>
              ["failed", "cancelled"].includes(String(r.state)) ? (
                <button
                  type="button"
                  onClick={() => void act(`jobs/${r.id}/retry`, {})}
                >
                  Retry
                </button>
              ) : ["queued", "running"].includes(String(r.state)) ? (
                <button
                  type="button"
                  onClick={() => void act(`jobs/${r.id}/cancel`, {})}
                >
                  Cancel
                </button>
              ) : null,
          ],
        ]}
      />
      {open && <JobRecords key={open} id={open} />}
    </Wait>
  );
}
function JobRecords({ id }: { id: string }) {
  const x = useData<{ job: Row; records: Row[] }>(`jobs/${id}`);
  return (
    <Wait of={x}>
      <h3>Records of this job</h3>
      <Table
        rows={x.data?.records ?? []}
        empty="Only problems and changes are recorded; there were none."
        columns={[
          ["Record", (r) => r.external_id],
          ["Result", (r) => r.outcome],
          ["Detail", (r) => r.detail],
        ]}
      />
    </Wait>
  );
}
function People() {
  const [q, setQ] = useState("");
  const x = useData<Row[]>(`members?q=${encodeURIComponent(q)}`);
  const act = useAct(x.load);
  return (
    <>
      <Form
        submit="Find"
        onSend={async (v) => setQ(String(v.q ?? ""))}
        fields={[{ name: "q", label: "Name" }]}
      />
      <Wait of={x}>
        <Table
          rows={x.data ?? []}
          empty="No members."
          columns={[
            ["Name", (r) => r.nickname],
            ["Reputation", (r) => r.reputation],
            ["Submissions", (r) => r.submissions],
            ["Comments", (r) => r.comments],
            ["Since", (r) => date(r.created)],
            [
              "Role",
              (r) => (
                <select
                  aria-label={`Role of ${r.nickname}`}
                  value={String(r.role ?? "")}
                  onChange={(e) => {
                    if (window.confirm(`Change the role of ${r.nickname}?`))
                      void act(`members/${r.id}`, {
                        role: e.target.value || null,
                      });
                  }}
                >
                  <option value="">Member</option>
                  <option value="moderator">Moderator</option>
                  <option value="editor">Editor</option>
                  <option value="administrator">Administrator</option>
                </select>
              ),
            ],
            [
              "",
              (r) => (
                <button
                  type="button"
                  onClick={() =>
                    void act(`members/${r.id}`, { suspended: !r.suspended })
                  }
                >
                  {r.suspended ? "Allow again" : "Suspend"}
                </button>
              ),
            ],
          ]}
        />
      </Wait>
    </>
  );
}
function Affiliate() {
  const x = useData<{
    networks: Row[];
    programs: Row[];
    clicks: Row[];
    conversions: Row[];
    links: Row[];
  }>("affiliate");
  const act = useAct(x.load);
  const [edit, setEdit] = useState<Row | null>(null);
  const a = x.data;
  return (
    <Wait of={x}>
      {a && (
        <>
          <p className="dk-muted">
            Nothing here is active until a network has approved this site. Links
            are used only after a check shows that they end on the store’s own
            website.
          </p>
          <h3>Networks</h3>
          <Table
            rows={a.networks}
            columns={[
              [
                "Network",
                (r) => (
                  <>
                    <button
                      type="button"
                      className="dk-link"
                      onClick={() => setEdit(r)}
                    >
                      {r.name}
                    </button>
                    <small>{r.note}</small>
                  </>
                ),
              ],
              ["State", (r) => r.status],
              ["Publisher ID", (r) => r.publisher_id],
            ]}
          />
          {edit && (
            <Form
              key={String(edit.id)}
              submit={`Save ${edit.name}`}
              onSend={async (v) => {
                if (
                  await act(`networks/${edit.id}`, {
                    status: v.status,
                    publisher_id: v.publisher ?? "",
                    template: v.template ?? "",
                    click_param: v.click ?? "",
                  })
                )
                  setEdit(null);
              }}
              fields={[
                {
                  name: "status",
                  label: "State",
                  kind: "select",
                  options: [
                    ["not_configured", "Not set up"],
                    ["applied", "Applied"],
                    ["active", "Active"],
                    ["disabled", "Off"],
                  ],
                  value: edit.status,
                },
                {
                  name: "publisher",
                  label: "Publisher ID",
                  value: edit.publisher_id,
                },
                {
                  name: "template",
                  label: "Link template",
                  value: edit.template,
                  hint: "https address with {url}, {publisher} and {advertiser}",
                },
                {
                  name: "click",
                  label: "Click ID parameter",
                  value: edit.click_param,
                },
              ]}
            />
          )}
          <h3>Programmes</h3>
          <Table
            rows={a.programs}
            empty="No programmes."
            columns={[
              ["Store", (r) => r.merchant],
              ["Network", (r) => r.network_id],
              ["Country", (r) => r.country || "All"],
              ["Commission", (r) => r.commission],
              ["State", (r) => r.status],
              ["Links", (r) => r.links],
            ]}
          />
          <Form
            submit="Save programme"
            onSend={(v) =>
              act("programs", {
                ...v,
                advertiser_id: v.advertiser_id ?? "",
                country: v.country ?? "",
                commission: v.commission ?? "",
              })
            }
            fields={[
              {
                name: "network",
                label: "Network",
                kind: "select",
                options: a.networks.map((n) => [String(n.id), String(n.name)]),
              },
              {
                name: "merchant",
                label: "Store address name",
                required: true,
                hint: "Last part of the store page address",
              },
              { name: "advertiser_id", label: "Advertiser ID" },
              {
                name: "country",
                label: "Country",
                kind: "select",
                options: [
                  ["", "All"],
                  ...COUNTRIES.map((c) => [c[0], c[1]] as [string, string]),
                ],
              },
              { name: "commission", label: "Commission" },
              {
                name: "status",
                label: "State",
                kind: "select",
                options: [
                  ["draft", "Draft"],
                  ["active", "Active"],
                  ["disabled", "Off"],
                ],
              },
            ]}
          />
          <h3>Links</h3>
          <button
            type="button"
            onClick={() =>
              void act("affiliate/check", {}, "Checked up to 10 links.")
            }
          >
            Check the next links
          </button>
          <Table
            rows={a.links}
            empty="No links."
            columns={[
              ["Offer", (r) => r.title],
              ["Country", (r) => r.country || "All"],
              ["Checked", (r) => when(r.checked)],
              [
                "Works",
                (r) => (r.ok === null ? "Not checked" : r.ok ? "Yes" : "No"),
              ],
            ]}
          />
          <div className="dk-cols">
            <div>
              <h3>Clicks, 30 days</h3>
              <Table
                rows={a.clicks}
                empty="No clicks."
                columns={[
                  ["Store", (r) => r.merchant],
                  ["All", (r) => r.clicks],
                  ["Affiliate", (r) => r.affiliate],
                ]}
              />
            </div>
            <div>
              <h3>Reported sales, 30 days</h3>
              <Table
                rows={a.conversions}
                empty="No sales have been reported."
                columns={[
                  ["Network", (r) => r.network_id],
                  ["State", (r) => r.status],
                  ["Sales", (r) => r.n],
                  [
                    "Commission",
                    (r) =>
                      r.currency
                        ? `${amount(r.commission, r.currency)} ${r.currency}`
                        : "",
                  ],
                ]}
              />
            </div>
          </div>
        </>
      )}
    </Wait>
  );
}
const PLACES = ["home", "listing", "category", "search"].map(
  (p) => [p, p] as [string, string],
);
function Campaigns() {
  const x = useData<Row[]>("campaigns");
  const act = useAct(x.load);
  return (
    <Wait of={x}>
      <p className="dk-muted">
        Active campaigns appear in a labelled box above the results. They never
        change scores or order.
      </p>
      <Table
        rows={x.data ?? []}
        empty="No campaigns or requests."
        columns={[
          [
            "Offer",
            (r) => (
              <>
                {r.title}
                <small>
                  {r.merchant}
                  {r.note ? `: ${r.note}` : ""}
                </small>
              </>
            ),
          ],
          ["Place", (r) => `${r.placement}${r.target ? `: ${r.target}` : ""}`],
          [
            "Dates",
            (r) => `${date(r.starts) || "now"} to ${date(r.ends) || "open"}`,
          ],
          ["Clicks", (r) => r.clicks],
          [
            "State",
            (r) => (
              <select
                aria-label={`State of ${r.title}`}
                value={String(r.status)}
                onChange={(e) =>
                  void act("campaigns", {
                    id: r.id,
                    status: e.target.value,
                    target: r.target ?? "",
                    starts: r.starts,
                    ends: r.ends,
                  })
                }
              >
                {["requested", "active", "paused", "ended", "rejected"].map(
                  (s) => (
                    <option key={s}>{s}</option>
                  ),
                )}
              </select>
            ),
          ],
        ]}
      />
      <h3>New campaign</h3>
      <Form
        submit="Create"
        onSend={(v) =>
          act(
            "campaigns",
            {
              deal: v.deal,
              placement: v.placement,
              target: v.target ?? "",
              status: "paused",
              starts: v.starts ? Date.parse(String(v.starts)) : null,
              ends: v.ends ? Date.parse(`${v.ends}T23:59:59Z`) : null,
            },
            "Created as paused.",
          )
        }
        fields={[
          { name: "deal", label: "Offer ID", required: true },
          {
            name: "placement",
            label: "Place",
            kind: "select",
            options: PLACES,
          },
          {
            name: "target",
            label: "Category",
            hint: "Only for the category place",
          },
          { name: "starts", label: "First day", kind: "date" },
          { name: "ends", label: "Last day", kind: "date" },
        ]}
      />
    </Wait>
  );
}
function Site() {
  const { say } = useContext(Desk);
  const s = useData<Row[]>("sections");
  const k = useData<Row[]>("collections");
  const act = useAct(() => Promise.all([s.load(), k.load()]));
  const [section, setSection] = useState<Row | null>(null);
  const [set, setSet] = useState<Row | null>(null);
  const rules =
    'Filters as JSON, for example {"free":true,"category":"ai","sort":"score"}';
  return (
    <>
      <Wait of={s}>
        <h3>Home page sections</h3>
        <Table
          rows={s.data ?? []}
          columns={[
            [
              "Section",
              (r) => (
                <button
                  type="button"
                  className="dk-link"
                  onClick={() => setSection(r)}
                >
                  {r.title}
                </button>
              ),
            ],
            ["Layout", (r) => r.layout],
            ["Filters", (r) => r.query],
            ["Offers", (r) => r.size],
            ["Order", (r) => r.position],
            ["Shown", (r) => (r.enabled ? "Yes" : "No")],
          ]}
        />
        <h3>{section ? `Change ${section.title}` : "New section"}</h3>
        <Form
          key={`s${section?.id}`}
          submit="Save section"
          onSend={async (v) => {
            const query = json(v.query);
            if (query === undefined)
              return say("The filters are not valid JSON.", true);
            if (
              await act("sections", {
                ...v,
                id: section?.id ?? v.id,
                note: v.note ?? "",
                query: query ?? {},
                size: Number(v.size),
                position: Number(v.position),
              })
            )
              setSection(null);
          }}
          fields={[
            ...(section
              ? []
              : [
                  {
                    name: "id",
                    label: "Short name",
                    required: true,
                    hint: "Lowercase letters and hyphens",
                  },
                ]),
            {
              name: "title",
              label: "Title",
              value: section?.title,
              required: true,
            },
            { name: "note", label: "Note", value: section?.note },
            {
              name: "layout",
              label: "Layout",
              kind: "select",
              options: [
                "feature",
                "grid",
                "rail",
                "list",
                "stores",
                "collections",
              ].map((l) => [l, l]),
              value: section?.layout,
            },
            { name: "href", label: "“See all” address", value: section?.href },
            {
              name: "size",
              label: "Offers",
              kind: "number",
              value: section?.size ?? 8,
            },
            {
              name: "position",
              label: "Order",
              kind: "number",
              value: section?.position ?? 50,
            },
            {
              name: "query",
              label: "Filters",
              kind: "area",
              value: section?.query,
              hint: rules,
            },
            {
              name: "enabled",
              label: "Show this section",
              kind: "check",
              value: section ? section.enabled : true,
            },
          ]}
        />
      </Wait>
      <Wait of={k}>
        <h3>Collections</h3>
        <Table
          rows={k.data ?? []}
          columns={[
            [
              "Collection",
              (r) => (
                <button
                  type="button"
                  className="dk-link"
                  onClick={() => setSet(r)}
                >
                  {r.name}
                </button>
              ),
            ],
            ["Address", (r) => r.slug],
            ["Rules", (r) => r.rules],
            [
              "Picked",
              (r) => (r.deals ? String(r.deals).split(",").length : 0),
            ],
            ["Public", (r) => (r.published ? "Yes" : "No")],
          ]}
        />
        <h3>{set ? `Change ${set.name}` : "New collection"}</h3>
        <Form
          key={`c${set?.id}`}
          submit="Save collection"
          onSend={async (v) => {
            const r = json(v.rules);
            if (r === undefined)
              return say("The rules are not valid JSON.", true);
            if (
              await act("collections", {
                slug: set?.slug ?? v.slug,
                name: v.name,
                description: v.description ?? "",
                intro: v.intro ?? "",
                rules: r,
                deals: String(v.deals ?? "")
                  .split(/[\s,]+/)
                  .filter(Boolean),
                published: v.published,
              })
            )
              setSet(null);
          }}
          fields={[
            ...(set
              ? []
              : [{ name: "slug", label: "Address", required: true }]),
            { name: "name", label: "Name", value: set?.name, required: true },
            {
              name: "description",
              label: "Short description",
              value: set?.description,
              required: true,
            },
            {
              name: "intro",
              label: "Introduction",
              kind: "area",
              value: set?.intro,
            },
            {
              name: "rules",
              label: "Rules",
              kind: "area",
              value: set?.rules,
              hint: rules,
            },
            {
              name: "deals",
              label: "Picked offers",
              kind: "area",
              value: set?.deals,
              hint: "Offer IDs, in order",
            },
            {
              name: "published",
              label: "Public",
              kind: "check",
              value: set?.published,
            },
          ]}
        />
      </Wait>
    </>
  );
}
function Settings() {
  const x = useData<{
    weights: Record<string, number>;
    defaults: Record<string, number>;
  }>("settings");
  const n = useData<{ configured: boolean; counts: Row[] }>("newsletter");
  const act = useAct(x.load);
  return (
    <>
      <Wait of={x}>
        {x.data && (
          <>
            <h3>Score</h3>
            <p className="dk-muted">
              Points that each part can add or take away. Payment is not a part
              and cannot be added. New values reach all offers in the next runs.
            </p>
            <Form
              key={JSON.stringify(x.data.weights)}
              submit="Save weights"
              onSend={(v) =>
                act("settings", {
                  weights: Object.fromEntries(
                    Object.entries(v).map(([k, w]) => [k, Number(w)]),
                  ),
                })
              }
              fields={Object.entries(x.data.weights).map(([name, value]) => ({
                name,
                label: name.replace(/([A-Z])/g, " $1").toLowerCase(),
                kind: "number" as const,
                value,
                required: true,
                hint: `Normally ${x.data!.defaults[name]}`,
              }))}
            />
          </>
        )}
      </Wait>
      <Wait of={n}>
        {n.data && (
          <>
            <h3>Newsletter</h3>
            <p>
              {n.data.configured
                ? "Email is set up."
                : "Email is not set up, so nothing is sent. See docs/deals/DEPLOYMENT.md."}
            </p>
            <Table
              rows={n.data.counts}
              empty="No readers yet."
              columns={[
                ["How often", (r) => r.frequency],
                ["Confirmed", (r) => (r.confirmed ? "Yes" : "No")],
                ["Readers", (r) => r.n],
              ]}
            />
          </>
        )}
      </Wait>
    </>
  );
}
function Health() {
  const x = useData<{
    sources: Row[];
    jobs: Row[];
    notCheckedFor30Days: number;
    services: Record<string, boolean | string | null>;
  }>("health");
  const h = x.data;
  return (
    <Wait of={x}>
      {h && (
        <>
          <h3>Services</h3>
          <Numbers
            of={Object.entries(h.services).map(([k, v]) => [
              k,
              v === true ? "On" : v || "Not set up",
            ])}
          />
          <h3>Jobs, 7 days</h3>
          <Numbers of={h.jobs.map((j) => [String(j.state), j.n])} />
          <p>
            {h.notCheckedFor30Days} live offers have not been checked for 30
            days.
          </p>
          <h3>Sources</h3>
          <Table
            rows={h.sources}
            columns={[
              ["Source", (r) => r.name],
              ["On", (r) => (r.enabled ? "Yes" : "No")],
              ["Failures in a row", (r) => r.failures],
              ["Last success", (r) => when(r.last_success)],
              ["Next run", (r) => when(r.next_run)],
              ["Problem", (r) => r.last_error],
            ]}
          />
        </>
      )}
    </Wait>
  );
}
function Audit() {
  const x = useData<Row[]>("audit");
  return (
    <Wait of={x}>
      <Table
        rows={x.data ?? []}
        empty="Nothing recorded yet."
        columns={[
          ["When", (r) => String(r.created_at)],
          ["Who", (r) => r.actor],
          ["What", (r) => r.action],
          ["On", (r) => r.target],
        ]}
      />
    </Wait>
  );
}
const TABS = [
  ["overview", "Overview", Overview, 1],
  ["queue", "Queue", Queue, 1],
  ["deals", "Offers", Deals, 2],
  ["import", "Add and import", Import, 2],
  ["categories", "Categories", Categories, 2],
  ["stores", "Stores and brands", Stores, 2],
  ["sources", "Sources", Sources, 2],
  ["jobs", "Jobs", Jobs, 2],
  ["site", "Home and collections", Site, 2],
  ["people", "People", People, 3],
  ["affiliate", "Affiliate", Affiliate, 3],
  ["campaigns", "Sponsored", Campaigns, 3],
  ["settings", "Score and email", Settings, 3],
  ["health", "Health", Health, 1],
  ["audit", "Audit log", Audit, 3],
] as const;
export type Role = "moderator" | "editor" | "administrator";
const RANK: Record<Role, number> = {
  moderator: 1,
  editor: 2,
  administrator: 3,
};

export function DealsDesk({
  call,
  role,
  site = "",
}: {
  call: Call;
  role: Role;
  site?: string;
}) {
  const [tab, setTab] = useState<string>("overview");
  const [note, setNote] = useState<{ text: string; bad: boolean } | null>(null);
  const say = useCallback(
    (text: string, bad = false) => setNote({ text, bad }),
    [],
  );
  const tabs = TABS.filter((t) => RANK[role] >= t[3]);
  const Panel = tabs.find((t) => t[0] === tab)?.[2] ?? Overview;
  return (
    <Desk.Provider value={{ call, site, say }}>
      <div className="dk">
        <nav className="dk-tabs" aria-label="Deals desk">
          {tabs.map(([id, label]) => (
            <button
              key={id}
              type="button"
              aria-current={tab === id ? "page" : undefined}
              onClick={() => {
                setTab(id);
                setNote(null);
              }}
            >
              {label}
            </button>
          ))}
        </nav>
        <p
          className={note?.bad ? "dk-error" : "dk-note"}
          role={note?.bad ? "alert" : "status"}
        >
          {note?.text}
        </p>
        <section aria-labelledby="dk-title">
          <h2 id="dk-title" className="sr-only">
            {tabs.find((t) => t[0] === tab)?.[1]}
          </h2>
          <Panel />
        </section>
      </div>
    </Desk.Provider>
  );
}
