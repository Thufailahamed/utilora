import type { Metadata } from "next";
import { notFound } from "next/navigation";
import type { ListedBrief } from "@utilora/tool-registry/design";
import { AdSlot } from "@/components/ads/ad-slot";
import { ListedBrowser } from "@/components/design/listed-browser";
import { Breadcrumbs, PageHeader } from "@/components/ui/primitives";
import { DESIGN_COLLECTIONS } from "@/lib/design-collections";
import { readDesign } from "@/lib/design-files";
import "../../../gradients/gradients.css";
import "../../design.css";

export const dynamicParams = false;
export const generateStaticParams = () =>
  DESIGN_COLLECTIONS.map((c) => ({ slug: c.slug }));
type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const c = DESIGN_COLLECTIONS.find((x) => x.slug === slug);
  return {
    title: c && `${c.title}: free ${c.category}`,
    description:
      c && `${c.blurb} Free downloads with the licence on every file.`,
    alternates: { canonical: `/design/collections/${slug}` },
  };
}
export default async function Page({ params }: Props) {
  const { slug } = await params;
  const c = DESIGN_COLLECTIONS.find((x) => x.slug === slug);
  if (!c) notFound();
  const items = (await readDesign<ListedBrief[]>(`${c.category}.json`)).filter(
    c.match,
  );
  return (
    <div className="content-page grad dsn">
      <Breadcrumbs
        items={[
          { label: "Home", href: "/" },
          { label: "Design", href: "/design" },
          { label: "Collections", href: "/design/collections" },
          { label: c.title },
        ]}
      />
      <PageHeader eyebrow="Collection" title={c.title} description={c.blurb} />
      <ListedBrowser
        category={c.category}
        initial={items.slice(0, 36)}
        total={items.length}
        collection={slug}
      />
      <AdSlot placement="category_below_content" pageType="collection" />
    </div>
  );
}
