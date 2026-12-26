import Link from "next/link";
import { AdSlot } from "@/components/ads/ad-slot";
import { HomeArt } from "@/components/home/art";
import { Breadcrumbs, PageHeader } from "@/components/ui/primitives";
import { homeCollections } from "@/lib/home-data";
import "../../gradients/gradients.css";
import "../../design/design.css";
import "../home.css";

export const metadata = {
  title: "Home design collections",
  description:
    "Groups of houses, rooms, gardens, furniture and materials that belong together, each with verified licences.",
  alternates: { canonical: "/home/collections" },
};
export default function Page() {
  return (
    <div className="content-page grad dsn hom">
      <Breadcrumbs
        items={[
          { label: "Home", href: "/" },
          { label: "ZappyKit Home", href: "/home" },
          { label: "Collections" },
        ]}
      />
      <PageHeader
        title="Home collections"
        description="Good starting points when you know the mood but not the piece."
      />
      <ul className="dsn-hub">
        {homeCollections.map((c) => (
          <li key={c.slug}>
            <Link href={`/home/collections/${c.slug}`}>
              <span
                className={`dsn-cover hom-cover is-${c.items[0]!.category}`}
              >
                {c.items.slice(0, 4).map((r) => (
                  <HomeArt key={r.id} item={r} alt="" />
                ))}
              </span>
              <strong>{c.title}</strong>
              <span>{c.blurb}</span>
              <small>{c.count.toLocaleString("en")}</small>
            </Link>
          </li>
        ))}
      </ul>
      <AdSlot placement="category_below_content" pageType="collection" />
    </div>
  );
}
