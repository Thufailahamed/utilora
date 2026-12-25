import type { Metadata } from "next";
import { DealListing, isPlain } from "@/components/deals/listing";
import { Head } from "@/components/deals/look";
import { getDeals, type Query } from "@/lib/deals/server";
import type { Category, Listing } from "@/lib/deals/types";

type Props = { searchParams: Promise<Query> };
export async function generateMetadata({
  searchParams,
}: Props): Promise<Metadata> {
  return {
    title: "All current offers",
    description:
      "Every live offer in one list. Filter by price, discount, category, country, end date and conditions such as no card needed.",
    alternates: { canonical: "/deals/browse" },
    robots: isPlain(await searchParams)
      ? undefined
      : { index: false, follow: true },
  };
}
export default async function Browse({ searchParams }: Props) {
  const query = await searchParams;
  const [data, categories] = await Promise.all([
    getDeals<Listing>("/list", query),
    getDeals<Category[]>("/categories"),
  ]);
  return (
    <>
      <Head title="All offers" deals={data!.items}>
        <p>
          Every live offer in one list. Filter by price, end date and the
          conditions you accept.
        </p>
      </Head>
      <DealListing
        data={data!}
        query={query}
        path="/deals/browse"
        categories={categories!}
      />
    </>
  );
}
