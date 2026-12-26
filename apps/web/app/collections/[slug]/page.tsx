import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight, Layers } from "lucide-react";
import {
  editorialCollections,
  getCollection,
  getToolsForCollection,
} from "@utilora/tool-registry";
import { Badge, Breadcrumbs, Callout } from "@/components/ui/primitives";
import { AdSlot } from "@/components/ads/ad-slot";
import { CollectionCard, ToolCard } from "@/components/cards";
import { JsonLd } from "@/components/seo/json-ld";
import { breadcrumbJsonLd, collectionPageJsonLd, OG_IMAGE } from "@/lib/seo";

export const dynamicParams = false;

export function generateStaticParams() {
  return editorialCollections.map((collection) => ({
    slug: collection.slug,
  }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const collection = getCollection(slug);
  if (!collection) return {};
  return {
    title: collection.name,
    description: collection.description,
    alternates: { canonical: `/collections/${collection.slug}` },
    openGraph: {
      title: `${collection.name} — ZappyKit collection`,
      description: collection.description,
      url: `/collections/${collection.slug}`,
      type: "website",
      images: [OG_IMAGE],
    },
    twitter: {
      card: "summary_large_image",
      title: `${collection.name} — ZappyKit collection`,
      description: collection.description,
      images: [OG_IMAGE.url],
    },
  };
}

export default async function CollectionPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const collection = getCollection(slug);
  if (!collection) notFound();
  const tools = getToolsForCollection(slug);
  const others = editorialCollections
    .filter((item) => item.slug !== slug)
    .slice(0, 3);
  const breadcrumbItems = [
    { label: "Home", href: "/" },
    { label: "Collections", href: "/collections" },
    { label: collection.name },
  ];

  return (
    <div className="content-page">
      <JsonLd
        data={[
          breadcrumbJsonLd(breadcrumbItems),
          collectionPageJsonLd({
            name: collection.name,
            description: collection.description,
            path: `/collections/${collection.slug}`,
            tools,
          }),
        ]}
      />
      <Breadcrumbs items={breadcrumbItems} />
      <header className="page-header">
        <div className="page-header-copy">
          <p className="eyebrow">{collection.label} · Curated collection</p>
          <h1>{collection.name}</h1>
          <p className="page-intro">{collection.description}</p>
          <div className="row" style={{ marginTop: 16 }}>
            <Badge tone="accent">
              {tools.length} published {tools.length === 1 ? "tool" : "tools"}
            </Badge>
            <Badge tone="neutral">Editorial selection</Badge>
            <Badge tone="outline">No sign-up required</Badge>
          </div>
        </div>
        <div className="page-header-actions">
          <Link href="/collections" className="button button-secondary">
            <ArrowLeft size={16} aria-hidden="true" />
            All collections
          </Link>
        </div>
      </header>

      <section aria-label={`${collection.name} tools`}>
        <div className="tool-grid">
          {tools.map((tool) => (
            <ToolCard key={tool.id} tool={tool} />
          ))}
        </div>
      </section>

      {slug === "image-essentials" && (
        <div style={{ marginTop: 20 }}>
          <Callout title="Inspection first" tone="neutral">
            Image editing engines are not published yet. This collection starts
            with the real inspection tool: check dimensions, format, aspect
            ratio and size before editing in another app.
          </Callout>
        </div>
      )}

      <section className="section" aria-labelledby="more-collections-heading">
        <div className="section-heading">
          <div>
            <p className="eyebrow">More toolkits</p>
            <h2 id="more-collections-heading">Other collections</h2>
          </div>
          <Link
            href="/collections"
            className="button button-ghost button-small"
          >
            <Layers size={15} aria-hidden="true" />
            View all
            <ArrowRight size={15} aria-hidden="true" />
          </Link>
        </div>
        <div className="collections-grid collections-grid-3">
          {others.map((item) => (
            <CollectionCard
              key={item.slug}
              collection={item}
              toolCount={getToolsForCollection(item.slug).length}
            />
          ))}
        </div>
      </section>
      <AdSlot
        placement="category_below_content"
        pageType="collection"
        contentLength={900}
      />
    </div>
  );
}
