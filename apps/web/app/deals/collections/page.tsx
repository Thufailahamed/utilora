import type { Metadata } from "next";
import { Head, SetTile, pick } from "@/components/deals/look";
import { getCovers, getDeals } from "@/lib/deals/server";
import type { Collection } from "@/lib/deals/types";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Offer collections",
  description:
    "Offers grouped by purpose: free forever tools, student kit, startup credits, open textbooks and more.",
  alternates: { canonical: "/deals/collections" },
};
export default async function Collections() {
  const list = (await getDeals<Collection[]>("/collections"))!.filter(
    (c) => c.deals > 0,
  );
  const covers = await getCovers(list.map((c) => c.slug));
  return (
    <>
      <Head
        title="Collections"
        tone="#ec4799"
        deals={[...covers.values()].flatMap((x) => pick(x, 1))}
      >
        <p>
          Offers that belong together. The lists update when offers start and
          end.
        </p>
      </Head>
      <ul className="dl-sets">
        {list.map((c) => (
          <SetTile
            key={c.slug}
            href={`/deals/collection/${c.slug}`}
            name={c.name}
            text={c.description}
            count={c.deals}
            covers={pick(covers.get(c.slug) ?? [], 3)}
          />
        ))}
      </ul>
    </>
  );
}
