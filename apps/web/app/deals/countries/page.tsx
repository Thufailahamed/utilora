import type { Metadata } from "next";
import { EmptyState } from "@/components/ui/primitives";
import { plural } from "@/lib/deals/format";
import { Head, StoreTile } from "@/components/deals/look";
import { getDeals } from "@/lib/deals/server";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Offers by country",
  description: "Countries that are named in at least one live offer.",
  alternates: { canonical: "/deals/countries" },
};
export default async function Countries() {
  const list =
    (await getDeals<{ code: string; name: string; deals: number }[]>(
      "/countries",
    ))!;
  return (
    <>
      <Head title="Offers by country" tone="#06a8dc" icon="plane">
        <p>
          Only countries that an offer names are listed. Most online offers do
          not say where they are valid; those are marked “check availability”.
        </p>
      </Head>
      {list.length ? (
        <ul className="dl-stores">
          {list.map((c) => (
            <StoreTile
              key={c.code}
              href={`/deals/country/${c.code.toLowerCase()}`}
              name={c.name}
              mark={c.code}
              note={plural(c.deals, "offer")}
            />
          ))}
        </ul>
      ) : (
        <EmptyState title="No country offers yet" />
      )}
    </>
  );
}
