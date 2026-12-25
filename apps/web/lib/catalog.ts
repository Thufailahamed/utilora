// Server-side catalog helpers backed by the full canonical registry.
// Client components should import pure helpers from "@/lib/format" and
// lightweight data/search from "@utilora/tool-registry/catalog".
import {
  categories,
  productCategories,
  registry,
  type RegisteredTool,
} from "@utilora/tool-registry";
import {
  TOOL_PAGE_SIZE,
  categoryHref,
  categoryTone,
  formatBytes,
  formatDateTime,
  formatShortDate,
  highlightParts,
  platformLabels,
  popularSearchSuggestions,
  quickToolIds,
  subcategoryHref,
  toolAvailability,
  toolHref,
  toolRunsLocally,
} from "@/lib/format";

export {
  TOOL_PAGE_SIZE,
  categoryHref,
  categoryTone,
  formatBytes,
  formatDateTime,
  formatShortDate,
  highlightParts,
  platformLabels,
  popularSearchSuggestions,
  quickToolIds,
  subcategoryHref,
  toolAvailability,
  toolHref,
  toolRunsLocally,
};

export function toolsInCategory(categoryId: string) {
  return registry.filter((tool) => tool.category === categoryId);
}

export function toolsByCategoryCount() {
  const counts = new Map<string, number>();
  for (const tool of registry)
    counts.set(tool.category, (counts.get(tool.category) ?? 0) + 1);
  return counts;
}

export function publishedCategoryGroups() {
  return productCategories
    .filter((category) => category.published)
    .map((category) => ({
      ...category,
      toolCount: toolsInCategory(category.id).length,
    }));
}

export function quickTools() {
  return quickToolIds
    .map((id) => registry.find((tool) => tool.id === id))
    .filter((tool): tool is RegisteredTool => Boolean(tool));
}

export function categoryCounts(): Map<string, number> {
  const counts = new Map<string, number>();
  for (const category of categories) counts.set(category.id, 0);
  for (const tool of registry) {
    counts.set(tool.category, (counts.get(tool.category) ?? 0) + 1);
  }
  return counts;
}
