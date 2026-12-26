import type { Metadata } from "next";
import Link from "next/link";
import { Layers } from "lucide-react";
import {
  editorialCollections,
  getToolsForCollection,
} from "@utilora/tool-registry";
import { Breadcrumbs, Callout, PageHeader } from "@/components/ui/primitives";
import { AdSlot } from "@/components/ads/ad-slot";
import { CollectionCard } from "@/components/cards";

export const metadata: Metadata = {
  title: "Curated tool collections",
  description:
    "Actionable ZappyKit collections built only from published tools: essentials, student, developer, business, creator, document and image toolkits.",
  alternates: { canonical: "/collections" },
};

export default function CollectionsPage() {
  return (
    <div className="content-page">
      <Breadcrumbs
        items={[{ label: "Home", href: "/" }, { label: "Collections" }]}
      />
      <PageHeader
        eyebrow="Curated collections"
        title="Start with a toolkit, not a blank search."
        description="Collections are editorially curated sets of published tools for a specific job. They are not popularity rankings and contain no placeholder cards."
        actions={
          <Link href="/tools" className="button button-primary">
            <Layers size={16} aria-hidden="true" />
            Browse all tools
          </Link>
        }
      />
      <div className="collections-grid collections-grid-3">
        {editorialCollections.map((collection) => (
          <CollectionCard
            key={collection.slug}
            collection={collection}
            toolCount={getToolsForCollection(collection.slug).length}
          />
        ))}
      </div>
      <div style={{ marginTop: 24 }}>
        <Callout title="How collections are chosen" tone="neutral">
          Until real usage analytics exist, collections are curated editorially
          from the canonical registry. Every tool listed is already implemented
          and validated. A collection never links to planned or unavailable
          tools.
        </Callout>
      </div>
      <AdSlot placement="category_below_content" pageType="collection" />
    </div>
  );
}
