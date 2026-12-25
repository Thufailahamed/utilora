"use client";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { Callout } from "@/components/ui/primitives";
import { CATEGORIES } from "@utilora/deals-engine/catalog";
import { dealsApi, messageFor } from "@/lib/deals/client";
import { day, money } from "@/lib/deals/format";
import type { Config, Me, Store } from "@/lib/deals/types";
import { Gate, useMember } from "./gate";
import { useDeals } from "./provider";

interface Alert {
  id: string;
  kind: string;
  target: string;
  target_minor: number | null;
  currency: string | null;
  active: number;
  name: string | null;
}
interface Data {
  alerts: Alert[];
  notifications: {
    id: string;
    title: string;
    read: number;
    created: number;
    slug: string | null;
  }[];
}
const KINDS: Record<string, string> = {
  keyword: "New offers with the words",
  category: "New offers in",
  merchant: "New offers from",
  brand: "New offers for the brand",
  free: "Anything completely free",
  software: "Discounted software",
  saved_expiring: "Saved offers that end soon",
  product: "Any offer for",
  price_drop: "A lower price for",
  target_price: "A target price for",
};
const NEEDS = ["keyword", "category", "merchant"];

export function Alerts() {
  const { me, reload: reloadMe, withProfile } = useDeals();
  const { data, error, reload } = useMember<Data>("/member/alerts");
  const [kind, setKind] = useState("keyword");
  const [stores, setStores] = useState<Store[]>([]);
  const [email, setEmail] = useState(false);
  const [note, setNote] = useState("");
  const token = useSearchParams().get("confirm");
  useEffect(
    () =>
      void dealsApi<Config>("/config")
        .then((c) => setEmail(c.email))
        .catch(() => {}),
    [],
  );
  useEffect(() => {
    if (kind === "merchant" && !stores.length)
      dealsApi<Store[]>("/merchants")
        .then(setStores)
        .catch(() => {});
  }, [kind, stores.length]);
  const act = (path: string, body: object, after?: () => void) =>
    withProfile(async () => {
      await dealsApi(path, body);
      await Promise.all([reload(), reloadMe()]);
      after?.();
    });
  const prefs = (change: Partial<Me>) => act("/member/prefs", change);
  return (
    <Gate
      title="Alerts"
      intro="Choose what you want to hear about. The same offer is never sent twice."
      error={error}
      loading={!data}
      retry={() => void reload()}
    >
      {token && !me?.emailConfirmed && (
        <Callout tone="accent" title="Confirm your email address">
          <button
            type="button"
            className="button button-primary"
            onClick={() =>
              void act("/member/email/confirm", { token }, () =>
                setNote("Address confirmed."),
              )
            }
          >
            Confirm
          </button>
        </Callout>
      )}
      <div className="dl-split">
        <section>
          <div className="dl-section-head">
            <h2>Messages</h2>
            {(me?.unread ?? 0) > 0 && (
              <button
                type="button"
                className="button button-ghost button-small"
                onClick={() => void act("/member/notifications/read", {})}
              >
                Mark all as read
              </button>
            )}
          </div>
          {data?.notifications.length ? (
            <ul className="dl-notes">
              {data.notifications.map((n) => (
                <li key={n.id} data-new={!n.read || undefined}>
                  {n.slug ? (
                    <Link href={`/deals/${n.slug}`}>{n.title}</Link>
                  ) : (
                    <span>{n.title}</span>
                  )}
                  {!n.read && <span className="sr-only"> (new)</span>}
                  <time dateTime={new Date(n.created).toISOString()}>
                    {day(n.created)}
                  </time>
                </li>
              ))}
            </ul>
          ) : (
            <p className="dl-muted">
              No messages yet. New matches appear here within an hour of being
              listed.
            </p>
          )}
        </section>
        <section>
          <div className="dl-section-head">
            <h2>Your alerts</h2>
          </div>
          {data?.alerts.length ? (
            <ul className="dl-notes">
              {data.alerts.map((a) => (
                <li key={a.id}>
                  <span>
                    {KINDS[a.kind]} {a.name ?? a.target}
                    {a.target_minor && a.currency
                      ? `: ${money(a.target_minor, a.currency)} or less`
                      : ""}
                    {!a.active && " (paused)"}
                  </span>
                  <span className="dl-row">
                    <button
                      type="button"
                      className="button button-ghost button-small"
                      onClick={() =>
                        void act(`/member/alerts/${a.id}`, {
                          active: !a.active,
                        })
                      }
                    >
                      {a.active ? "Pause" : "Resume"}
                    </button>
                    <button
                      type="button"
                      className="button button-ghost button-small"
                      onClick={() =>
                        void act(`/member/alerts/${a.id}`, { delete: true })
                      }
                    >
                      Delete
                    </button>
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="dl-muted">You have no alerts.</p>
          )}
          <form
            className="dl-stack"
            onSubmit={(e) => {
              e.preventDefault();
              const form = e.currentTarget;
              void act(
                "/member/alerts",
                {
                  kind,
                  target: String(new FormData(form).get("target") ?? ""),
                },
                () => form.reset(),
              );
            }}
          >
            <label className="field">
              <span className="field-label">Tell me about</span>
              <select value={kind} onChange={(e) => setKind(e.target.value)}>
                {[...NEEDS, "free", "software", "saved_expiring"].map((k) => (
                  <option key={k} value={k}>
                    {KINDS[k]}
                    {NEEDS.includes(k) ? "…" : ""}
                  </option>
                ))}
              </select>
            </label>
            {kind === "keyword" && (
              <label className="field">
                <span className="field-label">Words</span>
                <input name="target" required minLength={3} maxLength={100} />
              </label>
            )}
            {kind === "category" && (
              <label className="field">
                <span className="field-label">Category</span>
                <select name="target">
                  {CATEGORIES.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </label>
            )}
            {kind === "merchant" && (
              <label className="field">
                <span className="field-label">Store</span>
                <select name="target">
                  {stores.map((s) => (
                    <option key={s.slug} value={s.slug}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <button className="button button-primary">Add alert</button>
            <p className="dl-muted">
              For price alerts, open an offer or product and choose “Alert on
              lower price”.
            </p>
          </form>
          <div className="dl-section-head">
            <h2>Delivery</h2>
          </div>
          <div className="dl-stack">
            <label className="field">
              <span className="field-label">Email summaries</span>
              <select
                value={me?.frequency}
                disabled={!email}
                onChange={(e) =>
                  void prefs({ frequency: e.target.value as Me["frequency"] })
                }
              >
                <option value="instant">As they come</option>
                <option value="daily">Once a day</option>
                <option value="weekly">Once a week</option>
                <option value="off">No email</option>
              </select>
              {!email && (
                <span className="field-hint">
                  Email is not set up on this site yet. Messages still appear on
                  this page.
                </span>
              )}
            </label>
            <label className="field">
              <span className="field-label">
                At most this many messages a day
              </span>
              <input
                key={me?.maxPerDay}
                type="number"
                min={1}
                max={50}
                defaultValue={me?.maxPerDay}
                onBlur={(e) => {
                  const n = Number(e.target.value);
                  if (n >= 1 && n <= 50 && n !== me?.maxPerDay)
                    void prefs({ maxPerDay: Math.trunc(n) });
                }}
              />
            </label>
            {email && (
              <form
                className="dl-stack"
                onSubmit={async (e) => {
                  e.preventDefault();
                  try {
                    await dealsApi("/member/email", {
                      email:
                        String(new FormData(e.currentTarget).get("email")) ||
                        null,
                    });
                    setNote("Check your inbox and confirm the address.");
                    await reloadMe();
                  } catch (err) {
                    setNote(messageFor(err));
                  }
                }}
              >
                <label className="field">
                  <span className="field-label">
                    Email address
                    {me?.email && (
                      <small>
                        {me.emailConfirmed
                          ? "Confirmed"
                          : "Waiting for confirmation"}
                      </small>
                    )}
                  </span>
                  <input
                    type="email"
                    name="email"
                    defaultValue={me?.email ?? ""}
                    autoComplete="email"
                  />
                  <span className="field-hint">
                    Leave it empty to delete the address.
                  </span>
                </label>
                <button className="button button-secondary">
                  Save address
                </button>
              </form>
            )}
            {note && <p role="status">{note}</p>}
          </div>
        </section>
      </div>
    </Gate>
  );
}
