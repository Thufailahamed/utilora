import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { HOME_CATEGORIES, isHomeCategory } from "@utilora/tool-registry/home";
import { AdSlot } from "@/components/ads/ad-slot";
import { HomeBrowser } from "@/components/home/browser";
import { Breadcrumbs, PageHeader } from "@/components/ui/primitives";
import { HOME_COPY } from "@/lib/home-copy";
import { homeCollections, homeCount, homeFeatured } from "@/lib/home-data";
import "../../gradients/gradients.css";
import "../../design/design.css";
import "../home.css";

export const dynamicParams = false;
export const generateStaticParams = () =>
  HOME_CATEGORIES.map((c) => ({ category: c.slug }));
type Props = { params: Promise<{ category: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { category } = await params;
  if (!isHomeCategory(category)) notFound();
  const { title, description } = HOME_COPY[category];
  return {
    title,
    description,
    alternates: { canonical: `/home/${category}` },
    // An empty list has nothing for a search engine.
    robots: homeCount(category) ? undefined : { index: false, follow: true },
  };
}

export default async function Page({ params }: Props) {
  const { category } = await params;
  if (!isHomeCategory(category)) notFound();
  const copy = HOME_COPY[category];
  const groups = homeCollections.filter((c) =>
    c.items.some((r) => r.category === category),
  );
  return (
    <div className="content-page grad dsn hom">
      <Breadcrumbs
        items={[
          { label: "Home", href: "/" },
          { label: "ZappyKit Home", href: "/home" },
          { label: HOME_CATEGORIES.find((c) => c.slug === category)!.title },
        ]}
      />
      <PageHeader title={copy.title} description={copy.description} />
      <HomeBrowser
        categories={[category]}
        initial={homeFeatured[category]}
        total={homeCount(category)}
      />
      <section className="hom-notes" aria-label="Good to know">
        {copy.notes.map(([heading, text]) => (
          <div key={heading}>
            <h2>{heading}</h2>
            <p>{text}</p>
          </div>
        ))}
      </section>
      {groups.length > 0 && (
        <nav aria-label="Collections">
          <h2>Collections</h2>
          <ul className="grad-links">
            {groups.map((c) => (
              <li key={c.slug}>
                <Link href={`/home/collections/${c.slug}`}>{c.title}</Link>
              </li>
            ))}
          </ul>
        </nav>
      )}
      <p className="dsn-note">
        <Link href="/home/sources">Sources and licences</Link>
      </p>
      <AdSlot placement="category_below_content" pageType="category" />
    </div>
  );
}
