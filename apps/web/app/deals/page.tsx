import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { AdSlot } from "@/components/ads/ad-slot";
import { DealTile, Sponsored, toneStyle } from "@/components/deals/card";
import { DealIcon } from "@/components/deals/icon";
import { JsonLd } from "@/components/seo/json-ld";
import { breadcrumbJsonLd } from "@/lib/seo";
import { day, plural } from "@/lib/deals/format";
import { getCovers, getDeals, type Query } from "@/lib/deals/server";
import { SetTile, StoreTile, pick } from "@/components/deals/look";
import { DealsStage } from "@/components/deals/motion";
import type { DealCard, Home, Listing, Section } from "@/lib/deals/types";

export const metadata: Metadata = {
  title: "Deals, freebies and codes with their terms checked",
  description:
    "Free software, games, courses, student and startup offers and store discounts. Every offer shows its source, its conditions and when it was last checked.",
  alternates: {
    canonical: "/deals",
    types: { "application/rss+xml": "/deals/feed.xml" },
  },
};

type Collections = NonNullable<Section["collections"]>;
function Sets({
  collections,
  covers,
}: {
  collections: Collections;
  covers?: Map<string, DealCard[]>;
}) {
  return (
    <ul className="dl-sets">
      {collections.map((c) => (
        <SetTile
          key={c.slug}
          href={`/deals/collection/${c.slug}`}
          name={c.name}
          text={c.description}
          count={c.deals}
          covers={pick(covers?.get(c.slug) ?? [], 3)}
        />
      ))}
    </ul>
  );
}
/** One request per collection, so the page does not wait for the covers. */
async function CoveredSets({ collections }: { collections: Collections }) {
  const covers = await getCovers(collections.map((c) => c.slug));
  return <Sets collections={collections} covers={covers} />;
}

function Block({ section }: { section: Section }) {
  const { items = [], stores, collections } = section;
  return (
    <section
      className={`dl-section dl-section-${section.layout}`}
      aria-labelledby={`s-${section.id}`}
    >
      <div className="dl-section-head">
        <h2 id={`s-${section.id}`}>{section.title}</h2>
        {section.note && <p>{section.note}</p>}
        {section.href && (
          <Link href={section.href}>
            See all<span className="sr-only"> {section.title}</span>
            <ArrowRight size={15} aria-hidden="true" />
          </Link>
        )}
      </div>
      {stores ? (
        <ul className="dl-stores">
          {stores.map((s) => (
            <StoreTile
              key={s.slug}
              href={`/deals/store/${s.slug}`}
              name={s.name}
              note={plural(s.deals, "offer")}
            />
          ))}
        </ul>
      ) : collections ? (
        <Suspense fallback={<Sets collections={collections} />}>
          <CoveredSets collections={collections} />
        </Suspense>
      ) : section.layout === "list" ? (
        <div className="dl-list">
          {items.map((d) => (
            <DealTile key={d.id} deal={d} row />
          ))}
        </div>
      ) : section.layout === "rail" ? (
        <div
          className="dl-rail"
          tabIndex={0}
          role="group"
          aria-label={`${section.title}, scrolls sideways`}
        >
          {items.map((d) => (
            <DealTile key={d.id} deal={d} />
          ))}
        </div>
      ) : (
        <div className="dl-grid">
          {items.map((d) => (
            <DealTile key={d.id} deal={d} />
          ))}
        </div>
      )}
    </section>
  );
}

export default async function DealsHome({
  searchParams,
}: {
  searchParams: Promise<Query>;
}) {
  const { country } = await searchParams;
  const [home, games] = await Promise.all([
    getDeals<Home>("/home", { country }),
    // Most pictures belong to games; they give the wall its colour.
    getDeals<Listing>("/list", { country, category: "gaming" }).catch(
      () => null,
    ),
  ]);
  const data = home!;
  const offers = data.sections.flatMap((s) => s.items ?? []);
  const pictures = pick(
    [...offers, ...(games?.items ?? [])].filter((d) => d.image),
    9,
  );
  const plain = pick(
    offers.filter((d) => !d.image),
    18 - pictures.length,
  );
  // Pictures and prices take turns down the wall.
  const wall = Array.from({ length: 18 }, (_, i) =>
    i % 2 ? plain[i >> 1] : pictures[i >> 1],
  )
    .concat(plain.slice(9), pictures.slice(9))
    .filter((d): d is DealCard => Boolean(d));
  const columns =
    wall.length >= 9
      ? [0, 1, 2].map((n) => wall.filter((_, i) => Math.floor(i / 2) % 3 === n))
      : [];
  const top = data.categories.filter((c) => !c.parent && c.deals > 0);
  return (
    <div className="dsn-home dl-home">
      <JsonLd
        data={breadcrumbJsonLd([
          { label: "Home", href: "/" },
          { label: "Deals", href: "/deals" },
        ])}
      />
      <DealsStage
        columns={columns}
        suffix={
          typeof country === "string" && country
            ? `?country=${encodeURIComponent(country)}`
            : ""
        }
        stats={[
          {
            label: "Live offers",
            value: data.stats.deals.toLocaleString("en-US"),
          },
          {
            label: "Completely free",
            value: data.stats.free.toLocaleString("en-US"),
          },
          { label: "Stores", value: data.stats.stores.toLocaleString("en-US") },
          ...(data.stats.checked
            ? [{ label: "Last check", value: day(data.stats.checked) }]
            : []),
        ]}
      />
      <nav className="dl-cats" aria-label="Offer categories">
        {top.map((c) => (
          <Link
            key={c.id}
            href={`/deals/category/${c.slug}`}
            style={toneStyle(c.tone)}
          >
            <span className="dl-dot">
              <DealIcon name={c.icon} size={22} />
            </span>
            <span>{c.name}</span>
            <small>{plural(c.deals, "offer")}</small>
          </Link>
        ))}
      </nav>
      <Sponsored deals={data.sponsored} />
      {data.sections.map((s, i) => (
        <div key={s.id}>
          <Block section={s} />
          {i === 2 && (
            <AdSlot placement="category_infeed" pageType="directory" />
          )}
        </div>
      ))}
      <section className="dl-letter">
        <h2>Get the best new offers by email</h2>
        <p>Once a week, or each day if you prefer. One click ends it.</p>
        <Link href="/deals/newsletter" className="button button-accent">
          Newsletter
        </Link>
      </section>
    </div>
  );
}
