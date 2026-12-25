import Link from "next/link";
import { money } from "@/lib/tech/money";
import { productPath } from "@/lib/tech/links";
import { techCategory } from "@utilora/tech-engine";
import type { BrowseOffer } from "@/lib/tech/remote";

export function OfferTable({
  offers,
  names,
}: {
  offers: BrowseOffer[];
  names: Record<string, string>;
}) {
  return (
    <div className="tc-scroll" tabIndex={0} role="region" aria-label="Offers">
      <table className="tc-table">
        <thead>
          <tr>
            <th scope="col">Product</th>
            <th scope="col">Shop</th>
            <th scope="col" className="is-num">
              Price
            </th>
            <th scope="col">Against 30-day average</th>
            <th scope="col">Checked</th>
            <th scope="col">
              <span className="sr-only">Link</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {offers.map((o, i) => (
            <tr key={i}>
              <th scope="row">
                <Link href={productPath(o.product)} prefetch={false}>
                  {names[o.product] ?? o.product}
                </Link>
                <small className="tc-small" style={{ display: "block" }}>
                  {techCategory(o.category)?.one}, {o.condition}
                </small>
              </th>
              <td>{o.merchant}</td>
              <td className="is-num">
                {money(o.price_minor, o.currency)}
                {o.coupon && (
                  <small className="tc-small" style={{ display: "block" }}>
                    Code {o.coupon}
                  </small>
                )}
              </td>
              <td>
                {o.usual_minor ? (
                  `${Math.abs(Math.round((o.price_minor / o.usual_minor - 1) * 100))}% ${o.price_minor < o.usual_minor ? "below" : "above"}`
                ) : (
                  <span className="tc-unknown">Under 14 days of history</span>
                )}
              </td>
              <td>
                {new Date(o.checked).toLocaleString("en-GB", {
                  dateStyle: "medium",
                  timeStyle: "short",
                  timeZone: "UTC",
                })}{" "}
                UTC
              </td>
              <td>
                <a
                  href={o.url}
                  rel={
                    o.affiliate
                      ? "sponsored nofollow noopener"
                      : "nofollow noopener"
                  }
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
