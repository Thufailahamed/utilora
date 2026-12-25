import type { Metadata } from "next";
import { GUIDES } from "@/lib/deals/guides";

import { Head, SetTile } from "@/components/deals/look";
export const metadata: Metadata = {
  title: "Guides to using offers well",
  description: "Short guides about trials, student offers and startup credits.",
  alternates: { canonical: "/deals/guides" },
};
export default function Guides() {
  return (
    <>
      <Head title="Guides" tone="#ff6937" icon="book">
        <p>How to use offers without a surprise on the bill.</p>
      </Head>
      <ul className="dl-sets">
        {GUIDES.map((g) => (
          <SetTile
            key={g.slug}
            href={`/deals/guides/${g.slug}`}
            name={g.title}
            text={g.description}
            icon="book"
          />
        ))}
      </ul>
    </>
  );
}
