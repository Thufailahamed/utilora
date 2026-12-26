import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { COLLECTIONS, inCollection } from "@utilora/tool-registry/gradients";
import { Breadcrumbs, PageHeader } from "@/components/ui/primitives";
import { AdSlot } from "@/components/ads/ad-slot";
import { GradientArt } from "@/components/gradients/art";
import { gradients } from "@/lib/gradient-data";
import "../../gradients.css";

export const dynamicParams = false;
export const generateStaticParams = () =>
  COLLECTIONS.filter((c) => gradients.some((g) => inCollection(g, c.slug))).map(
    (c) => ({ slug: c.slug }),
  );

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const c = COLLECTIONS.find((x) => x.slug === slug);
  if (!c) return {};
  return {
    title: `${c.title}: free downloads`,
    description: c.blurb
      ? `${c.blurb} Original ZappyKit designs, free to export at up to 4K.`
      : `${c.title} with the creator and licence on every design.`,
    alternates: { canonical: `/gradients/collections/${slug}` },
  };
}

export default async function Page({ params }: Props) {
  const { slug } = await params;
  const c = COLLECTIONS.find((x) => x.slug === slug);
  if (!c) notFound();
  const all = gradients.filter((g) => inCollection(g, slug));
  const items = all.slice(0, 96);
  return (
    <div className="content-page grad">
      <Breadcrumbs
        items={[
          { label: "Home", href: "/" },
          { label: "Gradients", href: "/gradients" },
          { label: c.title },
        ]}
      />
      <PageHeader
        eyebrow="Collection"
        title={c.title}
        description={`${c.blurb ? `${c.blurb} ` : ""}${all.length} designs${all.length > items.length ? `, showing ${items.length}. Use the gallery filters for the rest.` : "."}`}
      />
      <ul className="grad-grid">
        {items.map((g) => (
          <li key={g.id}>
            <Link href={`/gradients/${g.id}`}>
              <GradientArt gradient={g} alt="" />
              <span>
                {g.name} · {g.creator}
              </span>
            </Link>
          </li>
        ))}
      </ul>
      <AdSlot placement="category_below_content" pageType="collection" />
    </div>
  );
}
