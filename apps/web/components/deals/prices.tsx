import { day, money } from "@/lib/deals/format";
import type { PricePoint, ProductOffer } from "@/lib/deals/types";
import Link from "next/link";

const DAY = 86_400_000;
/** A step line of the lowest recorded price. Shown only when there are at least two days. */
export function PriceHistory({ prices }: { prices: PricePoint[] }) {
  const currency = prices[0]?.currency;
  const points = prices
    .filter((p) => p.currency === currency && p.kind === prices[0]!.kind)
    .sort((a, b) => a.day - b.day);
  if (!currency || !points.length) return null;
  const low = points.reduce((a, b) => (b.price_minor < a.price_minor ? b : a));
  const since = day(points[0]!.day * DAY);
  if (points.length < 2)
    return (
      <p className="dl-muted">
        We have recorded this price since {since}. A chart appears once there is
        more than one day of data.
      </p>
    );
  const [w, h] = [640, 160];
  const top = Math.max(...points.map((p) => p.price_minor));
  const x = (d: number) =>
    ((d - points[0]!.day) / (points.at(-1)!.day - points[0]!.day)) * w;
  const y = (v: number) =>
    h - 8 - ((v - low.price_minor) / (top - low.price_minor || 1)) * (h - 24);
  const path = points
    .map((p, i) =>
      i
        ? `H${x(p.day).toFixed(1)}V${y(p.price_minor).toFixed(1)}`
        : `M0 ${y(p.price_minor).toFixed(1)}`,
    )
    .join("");
  return (
    <figure className="dl-chart">
      <svg
        viewBox={`0 0 ${w} ${h}`}
        role="img"
        aria-label={`Lowest price each day from ${since}: between ${money(low.price_minor, currency)} and ${money(top, currency)}`}
      >
        <path d={path} />
      </svg>
      <figcaption>
        Lowest since {since}:{" "}
        <strong>{money(low.price_minor, currency)}</strong> on{" "}
        {day(low.day * DAY)}.
      </figcaption>
      <details>
        <summary>Show the figures</summary>
        <div className="dl-table" tabIndex={0}>
          <table>
            <thead>
              <tr>
                <th>Day</th>
                <th>Price</th>
              </tr>
            </thead>
            <tbody>
              {[...points].reverse().map((p) => (
                <tr key={p.day}>
                  <td>{day(p.day * DAY)}</td>
                  <td>{money(p.price_minor, currency)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </figure>
  );
}
export function OfferTable({
  offers,
  current,
}: {
  offers: ProductOffer[];
  current?: string;
}) {
  return (
    <div className="dl-table" tabIndex={0}>
      <table>
        <thead>
          <tr>
            <th>Store</th>
            <th>Price</th>
            <th>Usual price</th>
            <th>Seen</th>
          </tr>
        </thead>
        <tbody>
          {offers.map((o) => (
            <tr
              key={o.id}
              aria-current={o.slug === current ? "true" : undefined}
            >
              <td>
                <Link href={`/deals/${o.slug}`}>{o.merchant}</Link>
              </td>
              <td>{money(o.price_minor, o.currency)}</td>
              <td>
                {o.original_minor === null
                  ? "Not stated"
                  : money(o.original_minor, o.currency)}
              </td>
              <td>{day(o.last_seen)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
