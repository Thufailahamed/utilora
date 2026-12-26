import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  HOME_CATEGORIES,
  type HomeCategory,
} from "@utilora/tool-registry/home";
import { AdSlot } from "@/components/ads/ad-slot";
import { HomeBrowser } from "@/components/home/browser";
import { Breadcrumbs, PageHeader } from "@/components/ui/primitives";
import { homeCollections } from "@/lib/home-data";
import "../../../gradients/gradients.css";
import "../../../design/design.css";
import "../../home.css";

export const dynamicParams = false;
export const generateStaticParams = () =>
  homeCollections.map((c) => ({ slug: c.slug }));
type Props = { params: Promise<{ slug: string }> };
async function find({ params }: Props) {
  const { slug } = await params;
  return homeCollections.find((c) => c.slug === slug) ?? notFound();
}
/** Categories that can hold matches, so only those lists are loaded. */
const LISTS: Record<string, HomeCategory[]> = {
  "japanese-homes": ["interiors", "gardens", "houses"],
  "work-from-home": ["interiors", "furniture"],
  "courtyards-and-terraces": ["gardens", "exteriors"],
};

export async function generateMetadata(props: Props): Promise<Metadata> {
  const c = await find(props);
  return {
    title: `${c.title}: ideas to save and reuse`,
    description: `${c.blurb} ${c.count.toLocaleString("en")} entries with credits and licences.`,
    alternates: { canonical: `/home/collections/${c.slug}` },
  };
}

export default async function Page(props: Props) {
  const c = await find(props);
  const categories = LISTS[c.slug] ?? [c.items[0]!.category];
  return (
    <div className="content-page grad dsn hom">
      <Breadcrumbs
        items={[
          { label: "Home", href: "/" },
          { label: "ZappyKit Home", href: "/home" },
          { label: "Collections", href: "/home/collections" },
          { label: c.title },
        ]}
      />
      <PageHeader title={c.title} description={c.blurb} />
      <HomeBrowser
        categories={categories}
        initial={c.items}
        total={c.count}
        collection={c.slug}
      />
      <p className="dsn-note">
        From{" "}
        {categories.map((slug, i) => (
          <span key={slug}>
            {i > 0 && ", "}
            <Link href={`/home/${slug}`}>
              {HOME_CATEGORIES.find((x) => x.slug === slug)!.title}
            </Link>
          </span>
        ))}
      </p>
      <AdSlot placement="category_below_content" pageType="collection" />
    </div>
  );
}
