import type { Metadata } from "next";
import { plural } from "@/lib/deals/format";
import { Head, StoreTile } from "@/components/deals/look";
import { getDeals } from "@/lib/deals/server";
import type { Store } from "@/lib/deals/types";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Stores with live offers",
  description:
    "All stores and makers with a live offer, in alphabetical order.",
  alternates: { canonical: "/deals/stores" },
};
export default async function Stores() {
  const stores = (await getDeals<Store[]>("/merchants"))!;
  const groups = new Map<string, Store[]>();
  for (const s of [...stores].sort((a, b) =>
    a.name.localeCompare(b.name, "en"),
  )) {
    const first = s.name[0]!.toUpperCase();
    const key = /[A-Z]/.test(first) ? first : "#";
    groups.set(key, [...(groups.get(key) ?? []), s]);
  }
  return (
    <>
      <Head title="Stores" tone="#425bff">
        <p>{plural(stores.length, "store")} with at least one live offer.</p>
      </Head>
      <nav className="chip-row dl-az" aria-label="Jump to a letter">
        {[...groups.keys()].map((k) => (
          <a key={k} className="chip" href={`#l-${k}`}>
            {k}
          </a>
        ))}
      </nav>
      {[...groups].map(([letter, list]) => (
        <section
          key={letter}
          className="dl-letter-group"
          aria-labelledby={`l-${letter}`}
        >
          <h2 id={`l-${letter}`}>{letter}</h2>
          <ul className="dl-stores">
            {list.map((s) => (
              <StoreTile
                key={s.slug}
                href={`/deals/store/${s.slug}`}
                name={s.name}
                note={`${plural(s.deals, "offer")}${s.top ? `, up to ${Math.round(s.top)}% off` : ""}`}
              />
            ))}
          </ul>
        </section>
      ))}
    </>
  );
}
