import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import { DealGrid } from "@/components/deals/card";
import { DealListing, flat, isPlain } from "@/components/deals/listing";
import { AlertButton, FollowButton } from "@/components/deals/save";
import { JsonLd } from "@/components/seo/json-ld";
import { Badge, Breadcrumbs } from "@/components/ui/primitives";
import { breadcrumbJsonLd } from "@/lib/seo";
import { day, plural } from "@/lib/deals/format";
import { Head, toneOf } from "@/components/deals/look";
import { getDeals, type Query } from "@/lib/deals/server";
import type { Category, DealCard, Listing } from "@/lib/deals/types";

type Props = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Query>;
};
interface StorePage extends Listing {
  merchant: {
    slug: string;
    name: string;
    url: string | null;
    domain: string | null;
    description: string;
    claimed: number;
  };
  ended: DealCard[];
  facts: {
    deals: number;
    free: number | null;
    top: number | null;
    checked: number | null;
  };
}
const load = cache(async (slug: string, query: string) => {
  const data = await getDeals<StorePage>(
    `/merchant/${encodeURIComponent(slug)}`,
    Object.fromEntries(new URLSearchParams(query)),
  );
  return data ?? notFound();
});
const read = async ({ params, searchParams }: Props) => {
  const query = await searchParams;
  return {
    query,
    data: await load(
      (await params).slug,
      new URLSearchParams(flat(query)).toString(),
    ),
  };
};
export async function generateMetadata(props: Props): Promise<Metadata> {
  const { data, query } = await read(props);
  const { merchant: m, facts } = data;
  return {
    title: `${m.name} offers and discounts`,
    description: `${plural(facts.deals, "live offer")} from ${m.name}${facts.top ? `, up to ${Math.round(facts.top)}% off` : ""}, each with its terms, source and last check.`,
    alternates: { canonical: `/deals/store/${m.slug}` },
    robots:
      facts.deals >= 3 && isPlain(query)
        ? undefined
        : { index: false, follow: true },
  };
}
export default async function StoreView(props: Props) {
  const { data, query } = await read(props);
  const categories = await getDeals<Category[]>("/categories");
  const { merchant: m, facts } = data;
  const crumbs = [
    { label: "Deals", href: "/deals" },
    { label: "Stores", href: "/deals/stores" },
    { label: m.name, href: `/deals/store/${m.slug}` },
  ];
  return (
    <>
      <JsonLd data={breadcrumbJsonLd(crumbs)} />
      <Breadcrumbs items={[crumbs[0]!, crumbs[1]!, { label: m.name }]} />
      <Head title={m.name} tone={toneOf(m.name)} deals={data.items}>
        {m.description && <p>{m.description}</p>}
        <p className="dl-line">
          {plural(facts.deals, "live offer")}
          {facts.free ? `, ${facts.free} free` : ""}
          {facts.checked ? `. Last checked ${day(facts.checked)}` : ""}
          {m.domain ? `. Website: ${m.domain}` : ""}
          {m.claimed ? (
            <Badge tone="outline">Managed by the merchant</Badge>
          ) : null}
        </p>
        <div className="dl-row">
          <FollowButton kind="merchant" target={m.slug} name={m.name} />
          <AlertButton kind="merchant" target={m.slug} label="Alert me" />
        </div>
      </Head>
      <DealListing
        data={data}
        query={query}
        path={`/deals/store/${m.slug}`}
        categories={categories!}
        aside={
          data.ended.length > 0 && (
            <section className="dl-section">
              <div className="dl-section-head">
                <h2>Recently ended</h2>
              </div>
              <DealGrid deals={data.ended} />
            </section>
          )
        }
      />
    </>
  );
}
