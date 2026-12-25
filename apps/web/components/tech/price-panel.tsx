"use client";
import { useEffect, useId, useState } from "react";
import { JoinDialog } from "@/components/deals/join";
import { digits, money } from "@/lib/tech/money";
import { count, techApi, techMessage, type Item } from "@/lib/tech/store";

type Offer = {
  id: string;
  country: string;
  currency: string;
  price_minor: number;
  shipping_minor: number | null;
  condition: string;
  stock: string;
  url: string;
  coupon: string | null;
  checked: number;
  merchant: string;
  affiliate: number;
};
type Point = {
  country: string;
  condition: string;
  day: number;
  price_minor: number;
  currency: string;
};
type Prices = { offers: Offer[]; history: Point[] };
type Settings = {
  countries: { code: string; name: string; currency: string }[];
};
const KEY = "utilora.tech.country";

export function PricePanel({ item }: { item: Item }) {
  const [settings, setSettings] = useState<Settings>();
  const [country, setCountry] = useState("");
  const [data, setData] = useState<Prices | "failed">();
  useEffect(() => {
    techApi<Settings>("/settings")
      .then((s) => {
        setSettings(s);
        let want = "";
        try {
          want =
            localStorage.getItem(KEY) ?? navigator.language.split("-")[1] ?? "";
        } catch {}
        setCountry(
          s.countries.find((c) => c.code === want)?.code ??
            s.countries.find((c) => c.code === "US")?.code ??
            s.countries[0]?.code ??
            "",
        );
      })
      .catch(() => setData("failed"));
  }, []);
  useEffect(() => {
    if (!country) return;
    let live = true;
    techApi<Prices>(`/products/${item.s}?country=${country}`)
      .then((d) => live && setData(d))
      .catch(() => live && setData("failed"));
    return () => {
      live = false;
    };
  }, [country, item.s]);
  const place = settings?.countries.find((c) => c.code === country);
  return (
    <div className="tc-panel">
      {settings && settings.countries.length > 0 && (
        <div className="tc-bar">
          <label>
            Country
            <select
              value={country}
              onChange={(e) => {
                setCountry(e.target.value);
                try {
                  localStorage.setItem(KEY, e.target.value);
                } catch {}
              }}
            >
              {settings.countries.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
        </div>
      )}
      {data === undefined ? (
        <p role="status">Checking offers…</p>
      ) : data === "failed" ? (
        <p>
          Prices cannot be loaded right now. The specifications on this page do
          not depend on them.
        </p>
      ) : (
        <>
          {data.offers.length ? (
            <Offers offers={data.offers} slug={item.s} />
          ) : (
            <p>
              No approved shop sends us a price for this product
              {place ? ` in ${place.name}` : ""} yet. We show a price only when
              a shop has given permission and a time of checking.
            </p>
          )}
          <History points={data.history} />
        </>
      )}
      {place && <Alert item={item} place={place} />}
    </div>
  );
}
function Offers({ offers, slug }: { offers: Offer[]; slug: string }) {
  return (
    <div className="tc-scroll" tabIndex={0} role="region" aria-label="Offers">
      <table className="tc-table">
        <thead>
          <tr>
            <th scope="col">Shop</th>
            <th scope="col">Condition</th>
            <th scope="col" className="is-num">
              Price
            </th>
            <th scope="col">Checked</th>
            <th scope="col">
              <span className="sr-only">Link</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {offers.map((o) => (
            <tr key={o.id}>
              <th scope="row">{o.merchant}</th>
              <td>
                {o.condition}
                {o.stock !== "in" &&
                  `, ${o.stock === "out" ? "out of stock" : "stock not stated"}`}
              </td>
              <td className="is-num">
                {money(o.price_minor, o.currency)}
                {o.shipping_minor !== null && (
                  <div className="tc-small">
                    {o.shipping_minor
                      ? `+ ${money(o.shipping_minor, o.currency)} delivery`
                      : "Free delivery"}
                  </div>
                )}
                {o.coupon && <div className="tc-small">Code {o.coupon}</div>}
              </td>
              <td>
                {new Date(o.checked).toLocaleString("en-GB", {
                  dateStyle: "medium",
                  timeStyle: "short",
                })}
              </td>
              <td>
                <a
                  href={o.url}
                  target="_blank"
                  rel={
                    o.affiliate
                      ? "sponsored nofollow noopener"
                      : "nofollow noopener"
                  }
                  onClick={() => count("offer", slug)}
                >
                  Open shop{o.affiliate ? " (paid link)" : ""}
                </a>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
/** Daily lowest price of new units. Needs seven days before it says anything. */
function History({ points }: { points: Point[] }) {
  const id = useId();
  const days = [
    ...points
      .filter((p) => p.condition === "new")
      .reduce(
        (m, p) =>
          m.set(p.day, Math.min(m.get(p.day) ?? Infinity, p.price_minor)),
        new Map<number, number>(),
      ),
  ].sort((a, b) => a[0] - b[0]);
  const [at, setAt] = useState<number | null>(null);
  if (days.length < 7) return null;
  const currency = points[0]!.currency;
  const [x0, x1] = [days[0]![0], days.at(-1)![0]];
  const values = days.map((d) => d[1]);
  const [lo, hi] = [Math.min(...values), Math.max(...values)];
  const x = (d: number) => 60 + ((d - x0) / (x1 - x0 || 1)) * 720;
  const y = (v: number) => 180 - ((v - lo) / (hi - lo || 1)) * 150;
  const date = (d: number) =>
    new Date(d * 864e5).toLocaleDateString("en-GB", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  const p = at === null ? null : days[at]!;
  return (
    <figure className="tc-figure" style={{ marginTop: 24 }}>
      <figcaption id={id}>
        <strong>
          Lowest price of a new unit, {date(x0)} to {date(x1)}.
        </strong>{" "}
        {p
          ? `${date(p[0])}: ${money(p[1], currency)}`
          : `Lowest recorded here: ${money(lo, currency)}`}
      </figcaption>
      <svg
        viewBox="0 0 800 210"
        role="img"
        aria-labelledby={id}
        onPointerLeave={() => setAt(null)}
        onPointerMove={(e) => {
          const b = e.currentTarget.getBoundingClientRect();
          const want =
            x0 +
            ((((e.clientX - b.left) / b.width) * 800 - 60) / 720) * (x1 - x0);
          setAt(
            days.reduce(
              (best, d, i) =>
                Math.abs(d[0] - want) < Math.abs(days[best]![0] - want)
                  ? i
                  : best,
              0,
            ),
          );
        }}
      >
        {[lo, hi].map((v) => (
          <g key={v}>
            <path d={`M60 ${y(v)}H780`} className="tc-axis" />
            <text x={54} y={y(v) + 4} textAnchor="end">
              {money(v, currency)}
            </text>
          </g>
        ))}
        <path
          d={days
            .map((d, i) => `${i ? `H${x(d[0])}V` : `M${x(d[0])} `}${y(d[1])}`)
            .join("")}
          fill="none"
          stroke="var(--blue)"
          strokeWidth={2}
        />
        {p && <circle cx={x(p[0])} cy={y(p[1])} r={5} className="tc-dot" />}
      </svg>
    </figure>
  );
}
function Alert({
  item,
  place,
}: {
  item: Item;
  place: { code: string; name: string; currency: string };
}) {
  const [say, setSay] = useState("");
  const [join, setJoin] = useState(false);
  const [target, setTarget] = useState("");
  const send = async () => {
    const v = Number(target);
    if (!(v > 0)) return setSay("Enter a price above zero.");
    try {
      await techApi("/member/alerts", {
        product: item.s,
        name: item.n,
        country: place.code,
        currency: place.currency,
        target: Math.round(v * 10 ** digits(place.currency)),
      });
      setSay(
        `Saved. You get a notice when an approved shop in ${place.name} goes to ${v} ${place.currency} or below.`,
      );
    } catch (e) {
      if ((e as Error).message === "SIGNED_OUT") setJoin(true);
      else setSay(techMessage(e));
    }
  };
  return (
    <>
      <form
        className="tc-form tc-alert"
        onSubmit={(e) => {
          e.preventDefault();
          void send();
        }}
      >
        <label>
          Tell me when it costs this or less ({place.currency})
          <span className="tc-inline">
            <input
              type="number"
              inputMode="decimal"
              min="0"
              step="any"
              value={target}
              onChange={(e) => setTarget(e.target.value)}
            />
            <button>Set alert</button>
          </span>
        </label>
        <p role="status" className="tc-small">
          {say}
        </p>
      </form>
      {/* The dialog closes itself after it has shown a new profile key. */}
      <JoinDialog open={join} onClose={() => setJoin(false)} onDone={send} />
    </>
  );
}
