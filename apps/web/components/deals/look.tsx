import Link from "next/link";
import type { ReactNode } from "react";
import { WeightText } from "@/components/home/weight-text";
import { cx } from "@/components/ui/primitives";
import { dealHref, headline, plural } from "@/lib/deals/format";
import type { DealCard } from "@/lib/deals/types";
import { DealImage, toneStyle } from "./card";
import { DealIcon } from "./icon";

/** The category tones. A name always gets the same one. */
const TONES = [
  "#425bff",
  "#8656f5",
  "#ec4799",
  "#ff6937",
  "#0eac81",
  "#06a8dc",
];
export const toneOf = (name: string) =>
  TONES[[...name].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7) % 6]!;

/** Offers with a picture first; one per store where that is possible. */
export function pick(deals: DealCard[], count: number) {
  const seen = new Set<string>();
  const rank = (d: DealCard) => {
    const again = seen.has(d.merchant_slug);
    seen.add(d.merchant_slug);
    return (d.image ? 0 : 2) + (again ? 1 : 0);
  };
  return [...new Map(deals.map((d) => [d.id, d])).values()]
    .map((deal) => ({ deal, rank: rank(deal) }))
    .sort((a, b) => a.rank - b.rank)
    .slice(0, count)
    .map((x) => x.deal);
}

/** Light behind the head of a page. It leans toward the pointer. */
export function Glow() {
  return (
    <div className="dl-glow" aria-hidden="true">
      <i />
      <i />
      <b />
    </div>
  );
}

/** A small label: the picture or the price, then the name of the offer. */
export function MiniDeal({ deal, eager }: { deal: DealCard; eager?: boolean }) {
  return (
    <span className="dl-mini" style={toneStyle(deal.tone)}>
      <span className={cx("dl-mini-art", !deal.image && "is-price")}>
        <DealImage deal={deal} size={64} eager={eager} />
        {!deal.image && <b>{headline(deal)}</b>}
      </span>
      <span className="dl-mini-text">
        <span>{deal.title}</span>
        {deal.image ? <b>{headline(deal)}</b> : <small>{deal.merchant}</small>}
      </span>
    </span>
  );
}

/**
 * A hand of offers. It repeats links that the page already lists, so it stays
 * out of the tab order and away from screen readers.
 */
export function DealFan({ deals }: { deals: DealCard[] }) {
  const hand = pick(deals, 4);
  if (hand.length < 3) return null;
  return (
    <div className="dl-fan" aria-hidden="true" data-count={hand.length}>
      {hand.map((d) => (
        <Link key={d.id} href={dealHref(d)} tabIndex={-1} prefetch={false}>
          <MiniDeal deal={d} />
        </Link>
      ))}
    </div>
  );
}

export function Head({
  title,
  tone,
  icon,
  deals = [],
  children,
}: {
  title: string;
  tone?: string;
  icon?: string;
  deals?: DealCard[];
  children?: ReactNode;
}) {
  // Words in the animated title cannot break, so long ones stay plain.
  const fits = title.split(" ").every((word) => word.length <= 12);
  return (
    <header className="dl-head" style={tone ? toneStyle(tone) : undefined}>
      <Glow />
      <div className="dl-head-copy">
        {icon && (
          <span className="dl-dot dl-dot-big">
            <DealIcon name={icon} size={28} />
          </span>
        )}
        <h1>{fits ? <WeightText>{title}</WeightText> : title}</h1>
        {children}
      </div>
      <DealFan deals={deals} />
    </header>
  );
}

export function StoreTile({
  href,
  name,
  note,
  mark,
}: {
  href: string;
  name: string;
  note: string;
  mark?: string;
}) {
  return (
    <li>
      <Link href={href} style={toneStyle(toneOf(name))}>
        <span className="dl-mark" aria-hidden="true">
          {mark ?? name.match(/[\p{L}\p{N}]/u)?.[0]?.toUpperCase() ?? "#"}
        </span>
        <span className="dl-store-name">
          <strong>{name}</strong>
          <small>{note}</small>
        </span>
      </Link>
    </li>
  );
}

/** A collection or a guide. `covers` are offers that are really inside it. */
export function SetTile({
  href,
  name,
  text,
  count,
  covers = [],
  icon = "tag",
}: {
  href: string;
  name: string;
  text: string;
  count?: number;
  covers?: DealCard[];
  icon?: string;
}) {
  return (
    <li>
      <Link href={href} style={toneStyle(toneOf(name))}>
        <span className="dl-set-art" aria-hidden="true">
          {covers.length > 2 ? (
            covers.map((d) => <MiniDeal key={d.id} deal={d} />)
          ) : (
            <DealIcon name={icon} size={72} />
          )}
        </span>
        <strong>{name}</strong>
        <span>{text}</span>
        {count !== undefined && <small>{plural(count, "offer")}</small>}
      </Link>
    </li>
  );
}
