import type { Metadata } from "next";
import Link from "next/link";
import { SearchX } from "lucide-react";
import { DealListing } from "@/components/deals/listing";
import { AlertButton } from "@/components/deals/save";
import { EmptyState } from "@/components/ui/primitives";
import { Head } from "@/components/deals/look";
import { getDeals, type Query } from "@/lib/deals/server";
import type { Category, Listing } from "@/lib/deals/types";

export const metadata: Metadata = {
  title: "Search offers",
  robots: { index: false, follow: true },
  alternates: { canonical: "/deals/search" },
};
export default async function Search({
  searchParams,
}: {
  searchParams: Promise<Query>;
}) {
  const query = await searchParams;
  const q = typeof query.q === "string" ? query.q.trim().slice(0, 100) : "";
  const [data, categories] = await Promise.all([
    getDeals<Listing>("/search", { ...query, q }),
    getDeals<Category[]>("/categories"),
  ]);
  return (
    <>
      <Head
        title={q ? `Offers for “${q}”` : "Search offers"}
        deals={data!.items}
      >
        {data!.corrected && (
          <p>
            Nothing matched “{q}”. These are results for{" "}
            <strong>{data!.corrected}</strong>.
          </p>
        )}
        {q.length >= 3 && (
          <AlertButton
            kind="keyword"
            target={q}
            label="Tell me about new matches"
          />
        )}
      </Head>
      <DealListing
        data={data!}
        query={query}
        path="/deals/search"
        categories={categories!}
        empty={
          <EmptyState
            icon={<SearchX size={26} />}
            title="Nothing found"
            description="Try fewer words or a store name. You can also set an alert and hear about it when it appears."
            actions={
              <Link href="/deals/browse" className="button button-primary">
                See all offers
              </Link>
            }
          />
        }
      />
    </>
  );
}
