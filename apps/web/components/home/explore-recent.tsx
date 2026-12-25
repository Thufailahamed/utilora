"use client";

import {
  catalogTools,
  getCatalogCategory as getCategory,
  type CatalogCategory as CategoryDefinition,
} from "@utilora/tool-registry/catalog";
import { readRecentCategories, useLocalValue } from "@/lib/local-store";
import { CategoryCard } from "@/components/cards";
import { SectionHeading } from "@/components/ui/primitives";

function toolsInCategory(categoryId: string) {
  return catalogTools.filter((tool) => tool.category === categoryId);
}

export function ExploreRecent() {
  const ids = useLocalValue(readRecentCategories, []);
  const categories = ids
    .map((id) => getCategory(id))
    .filter(
      (category): category is CategoryDefinition =>
        Boolean(category) && category!.published,
    )
    .slice(0, 4);
  if (!categories.length) return null;
  return (
    <section
      className="home-section home-section-compact"
      aria-labelledby="recent-categories-heading"
    >
      <SectionHeading
        id="recent-categories-heading"
        eyebrow="Recently visited"
        title="Pick up where you left off"
      />
      <div className="category-grid-modern category-grid-modern-4">
        {categories.map((category) => (
          <CategoryCard
            key={category.id}
            category={category}
            toolCount={toolsInCategory(category.id).length}
          />
        ))}
      </div>
    </section>
  );
}
