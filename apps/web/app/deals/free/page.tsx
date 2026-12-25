import type { Metadata } from "next";
import Link from "next/link";
import { DealListing, flat, isPlain } from "@/components/deals/listing";
import { Head } from "@/components/deals/look";
import { getDeals, type Query } from "@/lib/deals/server";
import type { Category, Listing } from "@/lib/deals/types";

type Props = { searchParams: Promise<Query> };
export async function generateMetadata({
  searchParams,
}: Props): Promise<Metadata> {
  return {
    title: "Free Radar: things that really are free",
    description:
      "Software, games, courses and books that cost nothing. Free trials are kept out, and unknown conditions are marked as unknown.",
    alternates: { canonical: "/deals/free" },
    robots: isPlain(await searchParams)
      ? undefined
      : { index: false, follow: true },
  };
}
const QUICK = [
  ["noCard", "No card needed"],
  ["noSubscription", "No subscription"],
  ["permanent", "No end date"],
  ["limited", "Limited time"],
  ["student", "Students only"],
  ["startup", "Startups only"],
] as const;
export default async function FreeRadar({ searchParams }: Props) {
  const query = await searchParams;
  const current = flat(query);
  const [data, categories] = await Promise.all([
    getDeals<Listing>("/list", { ...query, free: "1" }),
    getDeals<Category[]>("/categories"),
  ]);
  return (
    <>
      <Head title="Free Radar" tone="#0eac81" icon="gift" deals={data!.items}>
        <p>
          Costs nothing, with no trial and no purchase first. Where a source
          does not say whether a card is needed, the offer page says “not
          stated”.
        </p>
        <nav className="chip-row" aria-label="Quick filters">
          {QUICK.map(([key, label]) => {
            const next = new URLSearchParams(current);
            next.delete("page");
            if (next.has(key)) next.delete(key);
            else next.set(key, "1");
            return (
              <Link
                key={key}
                className={`chip${current[key] ? " is-active" : ""}`}
                aria-current={current[key] ? "true" : undefined}
                scroll={false}
                href={`/deals/free${next.size ? `?${next}` : ""}`}
              >
                {label}
              </Link>
            );
          })}
        </nav>
      </Head>
      <DealListing
        data={data!}
        query={query}
        path="/deals/free"
        categories={categories!}
        hide={["free", ...QUICK.map(([k]) => k)]}
      />
    </>
  );
}
