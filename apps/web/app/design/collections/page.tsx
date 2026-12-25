import type { CSSProperties } from "react";
import Link from "next/link";
import { AdSlot } from "@/components/ads/ad-slot";
import { ListedArt } from "@/components/design/art";
import { DesignSky, DesignTiles } from "@/components/design/home-motion";
import { WeightText } from "@/components/home/weight-text";
import { Breadcrumbs } from "@/components/ui/primitives";
import { DESIGN_COLLECTIONS } from "@/lib/design-collections";
import { readDesign } from "@/lib/design-files";
import type { ListedBrief } from "@utilora/tool-registry/design";
import "../../gradients/gradients.css";
import "../design.css";
import "../home.css";
import "./collections.css";

export const metadata = {
  title: "Design collections",
  description:
    "Hand-picked groups of openly licensed wallpapers, textures, textiles and fonts.",
  alternates: { canonical: "/design/collections" },
};
export const dynamic = "force-static";

const SHELVES = [
  { title: "Wallpapers", holds: ["wallpapers"] },
  { title: "Surfaces and textiles", holds: ["textures", "patterns"] },
  { title: "Fonts", holds: ["fonts"] },
];
const SPECIMEN: Record<string, string> = {
  "variable-fonts": "Aa",
  "code-fonts": "{}",
  "handwritten-fonts": "Hi",
};

/** The liveliest colour in a collection's own pictures lights its tile. */
function toneOf(items: ListedBrief[]) {
  let best = "";
  let most = 0;
  for (const item of items)
    for (const hex of "colors" in item ? item.colors : []) {
      const rgb = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
      const spread = Math.max(...rgb) - Math.min(...rgb);
      if (spread > most) [best, most] = [hex, spread];
    }
  return best || "#8656f5";
}

export default async function Page() {
  // Collections overlap, so each pile takes pictures no earlier pile has shown.
  const seen = new Set<string>();
  const cards = (
    await Promise.all(
      DESIGN_COLLECTIONS.map(async (c) => {
        const items = (
          await readDesign<ListedBrief[]>(`${c.category}.json`)
        ).filter(c.match);
        const lead = items.filter((r) => r.id === c.lead);
        return { ...c, items: [...lead, ...items], count: items.length };
      }),
    )
  )
    .filter((c) => c.count)
    .map((c) => {
      const items: ListedBrief[] = [];
      for (const r of c.items) {
        if (items.length === 4) break;
        // Adobe Blank draws nothing on purpose, so it makes no picture.
        if (seen.has(r.id) || r.id === "adobe-blank") continue;
        seen.add(r.id);
        items.push(r);
      }
      return { ...c, items };
    });

  const hand = cards.filter((c) => c.category !== "fonts" && c.items[0]);

  return (
    <div className="content-page grad dsn dsn-home dsn-shelves">
      <Breadcrumbs
        items={[
          { label: "Home", href: "/" },
          { label: "Design", href: "/design" },
          { label: "Collections" },
        ]}
      />
      <header className="dsn-hero">
        <h1>
          <WeightText rest={540}>Design collections</WeightText>
        </h1>
        <p>Good starting points when you know the mood but not the file.</p>
        {/* A shortcut for the mouse: every collection is listed again below. */}
        <div className="dsn-hand" data-depth="26" aria-hidden="true">
          {hand.map((c, i) => {
            const step = i - (hand.length - 1) / 2;
            return (
              <Link
                key={c.slug}
                href={`/design/collections/${c.slug}`}
                tabIndex={-1}
                prefetch={false}
                className={Math.abs(step) > 2 ? "is-outer" : undefined}
                style={{ "--step": step } as CSSProperties}
              >
                <span>
                  <ListedArt category={c.category} item={c.items[0]!} eager />
                  <b>{c.title}</b>
                </span>
              </Link>
            );
          })}
        </div>
      </header>
      <DesignSky />
      {SHELVES.map((shelf) => (
        <section key={shelf.title} aria-label={shelf.title}>
          <div className="grad-head">
            <h2>{shelf.title}</h2>
          </div>
          <ul className="dsn-hub">
            {cards
              .filter((c) => shelf.holds.includes(c.category))
              .map((c) => (
                <li
                  key={c.slug}
                  style={{ "--tone": toneOf(c.items) } as CSSProperties}
                >
                  <Link href={`/design/collections/${c.slug}`}>
                    <span className="dsn-cover dsn-pile">
                      {c.items.map((r) => (
                        <span key={r.id} className="dsn-print">
                          <ListedArt
                            category={c.category}
                            item={r}
                            text={SPECIMEN[c.slug]}
                          />
                        </span>
                      ))}
                    </span>
                    <strong>{c.title}</strong>
                    <span>{c.blurb}</span>
                    <small>{c.count.toLocaleString("en")}</small>
                  </Link>
                </li>
              ))}
          </ul>
        </section>
      ))}
      <AdSlot placement="category_below_content" pageType="collection" />
      <DesignTiles />
    </div>
  );
}
