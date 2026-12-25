import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { DealGrid } from "@/components/deals/card";
import { JsonLd } from "@/components/seo/json-ld";
import { Breadcrumbs, EmptyState } from "@/components/ui/primitives";
import { ShareButton } from "@/components/ui/share-button";
import { absoluteUrl, breadcrumbJsonLd } from "@/lib/seo";
import { plural } from "@/lib/deals/format";
import { Head, toneOf } from "@/components/deals/look";
import { getDeals, type Query } from "@/lib/deals/server";
import type { Listing } from "@/lib/deals/types";

type Props = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Query>;
};
type Page = Listing & {
  name: string;
  slug: string;
  description: string;
  intro: string;
};
const load = cache(
  async (slug: string, page: string) =>
    (await getDeals<Page>(`/collection/${encodeURIComponent(slug)}`, {
      page,
    })) ?? notFound(),
);
const read = async ({ params, searchParams }: Props) => {
  const { page } = await searchParams;
  return load((await params).slug, typeof page === "string" ? page : "");
};
export async function generateMetadata(props: Props): Promise<Metadata> {
  const c = await read(props);
  return {
    title: c.name,
    description: c.description,
    alternates: { canonical: `/deals/collection/${c.slug}` },
    robots:
      c.total >= 3 && c.page === 1 ? undefined : { index: false, follow: true },
  };
}
export default async function CollectionPage(props: Props) {
  const c = await read(props);
  const path = `/deals/collection/${c.slug}`;
  const pages = Math.ceil(c.total / c.size);
  const crumbs = [
    { label: "Deals", href: "/deals" },
    { label: "Collections", href: "/deals/collections" },
    { label: c.name, href: path },
  ];
  return (
    <>
      <JsonLd
        data={[
          breadcrumbJsonLd(crumbs),
          {
            "@context": "https://schema.org",
            "@type": "ItemList",
            name: c.name,
            numberOfItems: c.total,
            itemListElement: c.items.map((d, i) => ({
              "@type": "ListItem",
              position: (c.page - 1) * c.size + i + 1,
              url: absoluteUrl(`/deals/${d.slug}`),
              name: d.title,
            })),
          },
        ]}
      />
      <Breadcrumbs items={[crumbs[0]!, crumbs[1]!, { label: c.name }]} />
      <Head title={c.name} tone={toneOf(c.name)} deals={c.items}>
        <p>{c.intro}</p>
        <p className="dl-line">{plural(c.total, "offer")}</p>
        <ShareButton title={c.name} />
      </Head>
      <h2 className="sr-only">Offers</h2>
      {c.items.length ? (
        <DealGrid deals={c.items} />
      ) : (
        <EmptyState
          title="Nothing here at the moment"
          description="Offers in this collection have ended. New ones appear on their own."
        />
      )}
      {pages > 1 && (
        <nav className="dl-pages" aria-label="Pages">
          {c.page > 1 ? (
            <Link
              rel="prev"
              className="button button-secondary"
              href={c.page === 2 ? path : `${path}?page=${c.page - 1}`}
            >
              <ArrowLeft size={16} aria-hidden="true" />
              Previous
            </Link>
          ) : (
            <span />
          )}
          <span>
            Page {c.page} of {pages}
          </span>
          {c.page < pages ? (
            <Link
              rel="next"
              className="button button-secondary"
              href={`${path}?page=${c.page + 1}`}
            >
              Next
              <ArrowRight size={16} aria-hidden="true" />
            </Link>
          ) : (
            <span />
          )}
        </nav>
      )}
    </>
  );
}
