import Link from "next/link";
import type { CSSProperties } from "react";
import { cx } from "@/components/ui/primitives";
import { dealHref, facts, headline, money } from "@/lib/deals/format";
import type { DealCard } from "@/lib/deals/types";
import { DealIcon } from "./icon";
import { SaveButton } from "./save";

export const toneStyle = (tone: string) =>
  ({ "--tone": tone }) as CSSProperties;

export function DealPrice({ deal }: { deal: DealCard }) {
  const showCut = deal.discount_pct && deal.price_minor;
  return (
    <p className="dl-price">
      <strong>{headline(deal)}</strong>
      {deal.original_minor !== null && deal.currency && (
        <s>
          <span className="sr-only">Usual price </span>
          {money(deal.original_minor, deal.currency)}
        </s>
      )}
      {showCut ? (
        <span className="dl-cut">−{Math.round(deal.discount_pct!)}%</span>
      ) : null}
    </p>
  );
}
/** Pictures come through the site's own proxy, only where the source allows it. */
export function DealImage({
  deal,
  eager = false,
  size = 34,
}: {
  deal: DealCard;
  eager?: boolean;
  /** Icon size when there is no picture. */
  size?: number;
}) {
  return deal.image ? (
    <img
      src={`/deals-api/img/${deal.id}`}
      alt=""
      loading={eager ? "eager" : "lazy"}
      decoding="async"
      width={460}
      height={215}
    />
  ) : (
    <DealIcon name={deal.icon} size={size} />
  );
}
export function DealTile({
  deal,
  row = false,
  picture = true,
}: {
  deal: DealCard;
  row?: boolean;
  picture?: boolean;
}) {
  const art = picture && Boolean(deal.image);
  return (
    <article
      className={cx(
        "dl-card",
        row && "dl-card-row",
        deal.state === "expired" && "is-ended",
      )}
      style={toneStyle(deal.tone)}
    >
      {row || art ? (
        <div className={cx("dl-art", !deal.image && "dl-art-icon")}>
          <DealImage deal={deal} />
        </div>
      ) : (
        // No picture: the price is the picture.
        <div className="dl-art dl-art-price">
          <DealIcon name={deal.icon} size={120} />
          <DealPrice deal={deal} />
        </div>
      )}
      <div className="dl-card-body">
        <p className="dl-store">
          <span>{deal.merchant}</span>
        </p>
        <h3>
          <Link
            href={`${dealHref(deal)}${deal.campaign ? `?k=${deal.campaign}` : ""}`}
          >
            {deal.title}
          </Link>
        </h3>
        {!deal.image && !row && <p className="dl-sum">{deal.summary}</p>}
        <div className="dl-foot">
          {(row || art) && <DealPrice deal={deal} />}
          <ul className="dl-facts">
            {facts(deal).map((f) => (
              <li key={f}>{f}</li>
            ))}
          </ul>
        </div>
      </div>
      <SaveButton id={deal.id} title={deal.title} />
    </article>
  );
}
export function DealGrid({ deals }: { deals: DealCard[] }) {
  return (
    <div className="dl-grid">
      {deals.map((d) => (
        <DealTile key={d.id} deal={d} />
      ))}
    </div>
  );
}
/** Paid placements stay outside the results and always carry the label. */
export function Sponsored({ deals }: { deals?: DealCard[] }) {
  if (!deals?.length) return null;
  return (
    <aside className="dl-sponsored" aria-label="Sponsored offers">
      <p className="dl-sponsored-label">
        Sponsored. A merchant paid for this space; it does not change the order
        below.
      </p>
      <div className="dl-grid">
        {deals.map((d) => (
          <DealTile key={d.campaign} deal={d} />
        ))}
      </div>
    </aside>
  );
}
