import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { COUNTRIES } from "@utilora/deals-engine/catalog";
import { DealGrid } from "@/components/deals/card";
import { DealListing, isPlain } from "@/components/deals/listing";
import { JsonLd } from "@/components/seo/json-ld";
import { Breadcrumbs, EmptyState } from "@/components/ui/primitives";
import { breadcrumbJsonLd } from "@/lib/seo";
import { Head } from "@/components/deals/look";
import { getDeals, type Query } from "@/lib/deals/server";
import type { Category, Listing } from "@/lib/deals/types";

/** The list of countries is fixed, so any other code is a real 404. */
export const dynamicParams = false;
export const generateStaticParams = () =>
  COUNTRIES.map(([c]) => ({ code: c.toLowerCase() }));
type Props = {
  params: Promise<{ code: string }>;
  searchParams: Promise<Query>;
};
const find = async (params: Props["params"]) => {
  const { code } = await params;
  const row =
    /^[a-z]{2}$/.test(code) &&
    COUNTRIES.find(([c]) => c === code.toUpperCase());
  return row || notFound();
};
export async function generateMetadata({
  params,
  searchParams,
}: Props): Promise<Metadata> {
  const [code, name] = await find(params);
  const own = await getDeals<Listing>("/list", {
    country: code,
    confirmed: "1",
    sort: "score",
  });
  return {
    title: `Offers in ${name}`,
    description: `Offers whose terms name ${name} or say they work everywhere, with prices, conditions and sources.`,
    alternates: { canonical: `/deals/country/${code.toLowerCase()}` },
    // A page that only repeats worldwide offers would be a thin copy.
    robots:
      isPlain(await searchParams) &&
      own!.items.filter((d) => d.availability === "countries").length >= 3
        ? undefined
        : { index: false, follow: true },
  };
}
export default async function CountryPage({ params, searchParams }: Props) {
  const query = await searchParams;
  const [code, name] = await find(params);
  const [data, categories] = await Promise.all([
    getDeals<Listing>("/list", {
      sort: "score",
      ...query,
      country: code,
      confirmed: "1",
    }),
    getDeals<Category[]>("/categories"),
  ]);
  const named = data!.items.filter((d) => d.availability === "countries");
  const crumbs = [
    { label: "Deals", href: "/deals" },
    { label: "Countries", href: "/deals/countries" },
    { label: name, href: `/deals/country/${code.toLowerCase()}` },
  ];
  return (
    <>
      <JsonLd data={breadcrumbJsonLd(crumbs)} />
      <Breadcrumbs items={[crumbs[0]!, crumbs[1]!, { label: name }]} />
      <Head title={`Offers in ${name}`} tone="#06a8dc" deals={data!.items}>
        <p>
          Confirmed for {name}: the terms name the country, or say that the
          offer works everywhere.
        </p>
      </Head>
      {named.length > 0 && data!.page === 1 && (
        <section className="dl-section">
          <div className="dl-section-head">
            <h2>Only in some countries, {name} included</h2>
          </div>
          <DealGrid deals={named} />
        </section>
      )}
      <DealListing
        data={{
          ...data!,
          items:
            data!.page === 1
              ? data!.items.filter((d) => !named.includes(d))
              : data!.items,
        }}
        query={query}
        path={`/deals/country/${code.toLowerCase()}`}
        categories={categories!}
        hide={["confirmed", "country"]}
        empty={
          <EmptyState
            title={
              named.length
                ? "No worldwide offers match"
                : `No confirmed offers for ${name}`
            }
          />
        }
      />
    </>
  );
}
