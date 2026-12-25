"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { dealsApi } from "@/lib/deals/client";
import type { DealCard, Home } from "@/lib/deals/types";
import { motionOff, onScreen } from "./motion";
import { WeightText } from "./weight-text";

type Ticket = {
  key: string;
  href: string;
  big: string;
  title: string;
  from: string;
};
/** Shown until live offers arrive, and for good when there are none. */
const KINDS: Ticket[] = [
  ["free", "Free", "Offers that cost nothing", "/deals/free"],
  ["games", "PC games", "Sales across game stores", "/deals/pc-games"],
  ["stores", "Stores", "Offers by shop", "/deals/stores"],
  ["sets", "Collections", "Offers grouped by theme", "/deals/collections"],
  ["all", "Browse", "Filter every offer", "/deals/browse"],
].map(([key, big, title, href]) => ({
  key: key!,
  big: big!,
  title: title!,
  href: href!,
  from: "Deals",
}));
const TONES = ["#ffc62e", "#9fd0ff", "#d3fa72", "#cbb8ff", "#f6f1e6"];

/** Says only what the offer record holds. */
function big(deal: DealCard) {
  if (deal.is_free || deal.price_minor === 0) return "Free";
  if (deal.discount_pct) return `${Math.round(deal.discount_pct)}% off`;
  return deal.type_name;
}
/** One ticket per store, strongest sections first. */
function tickets(home: Home): Ticket[] {
  const stores = new Set<string>();
  return home.sections
    .flatMap((section) => section.items ?? [])
    .filter((deal) => {
      if (deal.state !== "published" || stores.has(deal.merchant_slug))
        return false;
      stores.add(deal.merchant_slug);
      return true;
    })
    .slice(0, 10)
    .map((deal) => ({
      key: deal.id,
      href: `/deals/${deal.slug}`,
      big: big(deal),
      title: deal.title,
      from: deal.merchant,
    }));
}

export function DealRail() {
  const [items, setItems] = useState(KINDS);
  const section = useRef<HTMLElement>(null);
  const rail = useRef<HTMLUListElement>(null);

  // Offers change through the day, so they are read when the rail is near.
  useEffect(() => {
    let live = true;
    const stop = onScreen(section.current!, (visible) => {
      if (!visible) return;
      stop();
      dealsApi<Home>("/home")
        .then((home) => {
          const found = tickets(home);
          if (live && found.length >= 4) setItems(found);
        })
        .catch(() => {});
    });
    return () => {
      live = false;
      stop();
    };
  }, []);

  const move = (way: number) =>
    rail.current?.scrollBy({
      left: way * rail.current.clientWidth * 0.7,
      behavior: motionOff() ? "auto" : "smooth",
    });

  return (
    <section ref={section} className="wd dr" aria-labelledby="deals-title">
      <div className="wd-panel">
        <header className="ut-head">
          <h2 id="deals-title">
            <WeightText>Pay less. Or nothing.</WeightText>
          </h2>
          <p>
            Free offers, codes and discounts, with the conditions written next
            to them.
          </p>
        </header>
        <ul
          ref={rail}
          className="dr-rail"
          tabIndex={0}
          role="list"
          aria-label="Offers"
        >
          {items.map((item, i) => (
            <li
              key={item.key}
              style={
                {
                  "--tone": TONES[i % TONES.length],
                  "--i": i,
                } as CSSProperties
              }
            >
              <Link href={item.href} prefetch={false} data-cur="See terms">
                <small>{item.from}</small>
                <strong>{item.big}</strong>
                <span>{item.title}</span>
              </Link>
            </li>
          ))}
        </ul>
        <div className="dr-bar">
          <Link className="ut-btn is-solid" href="/deals">
            All deals <ArrowRight size={18} aria-hidden="true" />
          </Link>
          <div className="dr-steps">
            <button
              type="button"
              aria-label="Earlier offers"
              onClick={() => move(-1)}
            >
              <ArrowLeft aria-hidden="true" />
            </button>
            <button
              type="button"
              aria-label="More offers"
              onClick={() => move(1)}
            >
              <ArrowRight aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
