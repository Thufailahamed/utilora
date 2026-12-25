import Link from "next/link";
import { notFound } from "next/navigation";
import { inline, techCategory, type Params } from "@utilora/tech-engine";
import { OfferTable } from "@/components/tech/offer-table";
import { Breadcrumbs } from "@/components/ui/primitives";
import { rowsOf } from "@/lib/tech/data";
import { digits, money } from "@/lib/tech/money";
import { techOffers, techSettings, type BrowseOffer } from "@/lib/tech/remote";
import { techMeta } from "@/lib/tech/seo";
import { PhotoFan } from "@/components/tech/look";
import { photosOf } from "@/lib/tech/examples";

export const dynamic = "force-dynamic";
type Props = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Params>;
};
const read = (slug: string) => {
  const m = /^([a-z-]+)-under-([1-9]\d{1,5})$/.exec(slug);
  const c = m && techCategory(m[1]!);
  return c ? { c, max: Number(m![2]) } : null;
};
export async function generateMetadata({ params }: Props) {
  const { slug } = await params;
  const r = read(slug);
  return r
    ? techMeta({
        title: `Best ${inline(r.c.name)} under ${r.max.toLocaleString("en")}`,
        description: `${r.c.name} with a current price of ${r.max} or less, ordered by our score.`,
        path: `/tech/best/${slug}`,
        index: false,
      })
    : {};
}
export default async function BestPage({ params, searchParams }: Props) {
  const r = read((await params).slug);
  if (!r) notFound();
  const want = (await searchParams).country;
  const settings = await techSettings();
  const place = settings?.countries.find((c) => c.code === want) ??
    settings?.countries.find((c) => c.code === "US") ?? {
      code: "US",
      name: "United States",
      currency: "USD",
    };
  const data = await techOffers({
    country: place.code,
    category: r.c.slug,
    max: String(r.max * 10 ** digits(place.currency)),
    condition: "new",
  });
  const rows = new Map(
    data?.offers.length ? (await rowsOf(r.c.slug)).map((x) => [x.s, x]) : [],
  );
  const cheapest = new Map<string, BrowseOffer>();
  for (const o of data?.offers ?? [])
    if (!cheapest.has(o.product)) cheapest.set(o.product, o);
  const offers = [...cheapest.values()].sort(
    (a, b) => (rows.get(b.product)?.o ?? -1) - (rows.get(a.product)?.o ?? -1),
  );
  const limit = money(
    r.max * 10 ** digits(place.currency),
    place.currency,
  ).replace(/\.0+$/, "");
  return (
    <>
      <Breadcrumbs
        items={[
          { label: "Tech", href: "/tech" },
          { label: r.c.name, href: `/tech/${r.c.slug}` },
          { label: `Under ${limit}` },
        ]}
      />
      <header className="tc-head">
        <h1>
          Best {inline(r.c.name)} under {limit}
        </h1>
        <p className="tc-lead">
          New units with a current price from an approved shop in {place.name},
          ordered by our score.
        </p>
        <PhotoFan photos={photosOf(r.c.slug)} />
      </header>
      {offers.length ? (
        <OfferTable
          offers={offers}
          names={Object.fromEntries([...rows.values()].map((x) => [x.s, x.n]))}
        />
      ) : (
        <div className="tc-empty">
          <h2>We cannot answer this honestly yet</h2>
          <p>
            No approved shop sends us prices for {inline(r.c.name)} in{" "}
            {place.name}. A list without real prices would be a guess.
          </p>
          <div className="tc-actions">
            {r.c.score && (
              <Link className="grad-cta" href={`/tech/rankings/${r.c.slug}`}>
                Ranking without prices
              </Link>
            )}
            <Link className="tc-action" href="/tech/finder">
              Product finder
            </Link>
          </div>
        </div>
      )}
    </>
  );
}
