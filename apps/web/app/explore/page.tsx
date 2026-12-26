import { designs } from "@utilora/tool-registry/templates";
import type { Metadata } from "next";
import Link from "next/link";
import type { CSSProperties } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  Compass,
  Layers,
  Sparkles,
} from "lucide-react";
import {
  categoryGroups,
  editorialCollections,
  getToolsForCollection,
  productCategories,
  registry,
} from "@utilora/tool-registry";
import {
  Badge,
  Breadcrumbs,
  Callout,
  PageHeader,
  SectionHeading,
} from "@/components/ui/primitives";
import { AdSlot } from "@/components/ads/ad-slot";
import { CategoryCard, CollectionCard, ToolCard } from "@/components/cards";
import { ExploreRecent } from "@/components/home/explore-recent";
import { getCategoryIcon } from "@/lib/tool-icons";
import { quickTools, toolsInCategory } from "@/lib/catalog";

export const metadata: Metadata = {
  title: "Explore all product divisions",
  description:
    "See every ZappyKit product division, what is live today, and what is being prepared. Every live division links to validated, published tools.",
  alternates: { canonical: "/explore" },
};

export default function ExplorePage() {
  const live = productCategories.filter((category) => category.published);
  const quick = quickTools().slice(0, 4);

  return (
    <div className="content-page">
      <Breadcrumbs
        items={[{ label: "Home", href: "/" }, { label: "Explore" }]}
      />
      <PageHeader
        eyebrow="Product map"
        title="Explore the ZappyKit ecosystem."
        description="ZappyKit is organized into clear product divisions. Live divisions contain validated tools; divisions in development show their planned structure without fake tools or dead controls."
        actions={
          <>
            <Link href="/tools" className="button button-primary">
              Browse all {registry.length} tools
              <ArrowRight size={16} aria-hidden="true" />
            </Link>
            <Link href="/collections" className="button button-secondary">
              <Layers size={16} aria-hidden="true" />
              Collections
            </Link>
          </>
        }
      />

      <ExploreRecent />

      <section
        className="home-section home-section-compact"
        aria-labelledby="live-divisions-heading"
      >
        <SectionHeading
          id="live-divisions-heading"
          eyebrow="Live now"
          title={`${live.length} divisions with published tools`}
          description="Every card below opens a category page with real, working tools."
        />
        <div className="category-grid-modern">
          {live.map((category) => (
            <CategoryCard
              key={category.id}
              category={category}
              toolCount={toolsInCategory(category.id).length}
            />
          ))}
        </div>
      </section>

      <section
        className="home-section home-section-compact"
        aria-labelledby="map-heading"
      >
        <SectionHeading
          id="map-heading"
          eyebrow="Complete product map"
          title="All divisions by group"
          description="Product divisions are grouped for browsing now and for navigation as ZappyKit grows past thousands of tools."
        />
        {categoryGroups.map((group) => {
          const categories = productCategories.filter(
            (category) => category.group === group.id,
          );
          return (
            <div className="explore-group" key={group.id}>
              <div className="explore-group-head">
                <div>
                  <h2>{group.name}</h2>
                  <p className="muted small" style={{ marginTop: 3 }}>
                    {group.description}
                  </p>
                </div>
                <Badge tone="outline">
                  {
                    categories.filter(
                      (category) =>
                        category.published || category.id === "templates",
                    ).length
                  }{" "}
                  live ·{" "}
                  {
                    categories.filter(
                      (category) =>
                        !category.published && category.id !== "templates",
                    ).length
                  }{" "}
                  planned
                </Badge>
              </div>
              <div className="explore-division-grid">
                {categories.map((category) => {
                  const Icon = getCategoryIcon(category.id);
                  const count = toolsInCategory(category.id).length;
                  return (
                    <Link
                      key={category.id}
                      href={`/${category.slug}`}
                      className={`division-card${category.published || category.id === "templates" ? "" : " is-planned"}`}
                    >
                      <span
                        className="tool-icon"
                        style={{ "--tone": category.color } as CSSProperties}
                        aria-hidden="true"
                      >
                        <Icon size={18} />
                      </span>
                      <span className="division-card-copy">
                        <strong>
                          {category.name}
                          {category.id === "templates" ? (
                            <Badge tone="success">
                              {designs.length} designs
                            </Badge>
                          ) : category.published ? (
                            <Badge tone="success">{count}</Badge>
                          ) : (
                            <Badge tone="outline">In development</Badge>
                          )}
                        </strong>
                        <span>{category.summary}</span>
                      </span>
                      <ArrowUpRight size={16} aria-hidden="true" />
                    </Link>
                  );
                })}
              </div>
            </div>
          );
        })}
      </section>

      <section
        className="home-section home-section-compact"
        aria-labelledby="explore-collections-heading"
      >
        <SectionHeading
          id="explore-collections-heading"
          eyebrow="Curated starting points"
          title={`${editorialCollections.length} actionable collections`}
          description="Each collection contains real published tools only."
          action={
            <Link
              href="/collections"
              className="button button-ghost button-small"
            >
              All collections
              <ArrowRight size={15} aria-hidden="true" />
            </Link>
          }
        />
        <div className="collections-grid">
          {editorialCollections.slice(0, 4).map((collection) => (
            <CollectionCard
              key={collection.slug}
              collection={collection}
              toolCount={getToolsForCollection(collection.slug).length}
            />
          ))}
        </div>
      </section>

      <section
        className="home-section home-section-compact"
        aria-labelledby="explore-quick-heading"
      >
        <SectionHeading
          id="explore-quick-heading"
          eyebrow="Editor’s picks"
          title="Useful right now"
          action={
            <Link
              href="/workspace/favorites"
              className="button button-ghost button-small"
            >
              <Sparkles size={15} aria-hidden="true" />
              Your favorites
            </Link>
          }
        />
        <div className="quick-tools-grid">
          {quick.map((tool) => (
            <ToolCard key={tool.id} tool={tool} />
          ))}
        </div>
      </section>

      <div style={{ marginTop: 28 }}>
        <Callout title="Why some divisions are empty" tone="neutral">
          ZappyKit only publishes validated, implemented tools. Divisions such
          as Studio and Games remain visible here as transparent roadmap
          previews, excluded from search indexing until they contain real tools.
          See the{" "}
          <Link href="/roadmap" style={{ textDecoration: "underline" }}>
            roadmap
          </Link>{" "}
          for the current plan.
        </Callout>
      </div>
      <AdSlot
        placement="category_infeed"
        pageType="directory"
        contentLength={3000}
      />
      <div className="row" style={{ marginTop: 28 }}>
        <Link href="/tools" className="button button-secondary">
          <Compass size={16} aria-hidden="true" />
          Open the tools directory
        </Link>
      </div>
    </div>
  );
}
