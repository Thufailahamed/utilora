import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import { DealListing, isPlain } from "@/components/deals/listing";
import { AlertButton, FollowButton } from "@/components/deals/save";
import { JsonLd } from "@/components/seo/json-ld";
import { Breadcrumbs } from "@/components/ui/primitives";
import { breadcrumbJsonLd } from "@/lib/seo";
import { Head } from "@/components/deals/look";
import { getDeals, type Query } from "@/lib/deals/server";
import type { Category, Listing } from "@/lib/deals/types";

type Props = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Query>;
};
const load = cache(async (slug: string) => {
  const all = (await getDeals<Category[]>("/categories"))!;
  const category = all.find((c) => c.slug === slug);
  if (!category) notFound();
  return { all, category };
});
export async function generateMetadata({
  params,
  searchParams,
}: Props): Promise<Metadata> {
  const { category: c } = await load((await params).slug);
  return {
    title: `${c.name}: current offers`,
    description: `${c.description} ${c.deals} live offers with their terms, source and last check.`,
    alternates: { canonical: `/deals/category/${c.slug}` },
    robots:
      c.deals >= 3 && isPlain(await searchParams)
        ? undefined
        : { index: false, follow: true },
  };
}
export default async function CategoryPage({ params, searchParams }: Props) {
  const query = await searchParams;
  const { all, category: c } = await load((await params).slug);
  const data = await getDeals<Listing>("/list", { ...query, category: c.slug });
  const parent = all.find((x) => x.id === c.parent);
  const near = all.filter(
    (x) => x.parent === (c.parent ?? c.id) && x.id !== c.id && x.deals > 0,
  );
  const crumbs = [
    { label: "Deals", href: "/deals" },
    ...(parent
      ? [{ label: parent.name, href: `/deals/category/${parent.slug}` }]
      : []),
    { label: c.name, href: `/deals/category/${c.slug}` },
  ];
  return (
    <>
      <JsonLd data={breadcrumbJsonLd(crumbs)} />
      <Breadcrumbs
        items={crumbs.map((x, i) =>
          i === crumbs.length - 1 ? { label: x.label } : x,
        )}
      />
      <Head title={c.name} tone={c.tone} icon={c.icon} deals={data!.items}>
        <p>{c.description}</p>
        <div className="dl-row">
          <FollowButton kind="category" target={c.slug} name={c.name} />
          <AlertButton kind="category" target={c.slug} label="Alert me" />
        </div>
        {near.length > 0 && (
          <nav className="chip-row" aria-label="Related categories">
            {near.map((x) => (
              <Link
                key={x.id}
                className="chip"
                href={`/deals/category/${x.slug}`}
              >
                {x.name}
              </Link>
            ))}
          </nav>
        )}
      </Head>
      <DealListing
        data={data!}
        query={query}
        path={`/deals/category/${c.slug}`}
        categories={all}
        hide={["category"]}
      />
    </>
  );
}
