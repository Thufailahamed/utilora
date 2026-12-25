import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import { DealGrid } from "@/components/deals/card";
import { LivePrices } from "@/components/deals/game-prices";
import { OfferTable, PriceHistory } from "@/components/deals/prices";
import { AlertButton } from "@/components/deals/save";
import { TargetPrice } from "@/components/deals/target-price";
import { Breadcrumbs } from "@/components/ui/primitives";
import { plural } from "@/lib/deals/format";
import { Head } from "@/components/deals/look";
import { getDeals } from "@/lib/deals/server";
import type { DealCard, PricePoint, ProductOffer } from "@/lib/deals/types";

export const revalidate = 120;
export const generateStaticParams = () => [];
type Props = { params: Promise<{ slug: string }> };
interface Product {
  name: string;
  slug: string;
  ref: string | null;
  offers: ProductOffer[];
  prices: PricePoint[];
  deals: DealCard[];
}
const load = cache(
  async (slug: string) =>
    (await getDeals<Product>(
      `/product/${encodeURIComponent(slug)}`,
      {},
      120,
    )) ?? notFound(),
);
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = await load((await params).slug);
  return {
    title: `${p.name}: prices and offers`,
    description: `Current prices for ${p.name} in ${plural(p.offers.length, "store")}, with recorded price history.`,
    alternates: { canonical: `/deals/product/${p.slug}` },
    robots: p.offers.length > 1 ? undefined : { index: false, follow: true },
  };
}
export default async function ProductPage({ params }: Props) {
  const p = await load((await params).slug);
  const game = /^cheapshark:(\d+)$/.exec(p.ref ?? "")?.[1];
  const currency = p.offers[0]?.currency;
  return (
    <>
      <Breadcrumbs
        items={[{ label: "Deals", href: "/deals" }, { label: p.name }]}
      />
      <Head title={p.name} deals={p.deals}>
        <div className="dl-row">
          <AlertButton
            kind="price_drop"
            target={p.slug}
            label="Alert on lower price"
          />
          {currency && <TargetPrice product={p.slug} currency={currency} />}
        </div>
      </Head>
      {p.offers.length > 0 ? (
        <section className="dl-section">
          <h2>Stores</h2>
          <OfferTable offers={p.offers} />
        </section>
      ) : (
        <p>No store has a live offer for this product.</p>
      )}
      {p.prices.length > 0 && (
        <section className="dl-section">
          <h2>Price so far</h2>
          <PriceHistory prices={p.prices} />
        </section>
      )}
      {game && (
        <section className="dl-section">
          <h2>Prices right now</h2>
          <LivePrices gameId={game} />
        </section>
      )}
      {p.deals.length > 0 && (
        <section className="dl-section">
          <h2>Offers</h2>
          <DealGrid deals={p.deals} />
        </section>
      )}
    </>
  );
}
