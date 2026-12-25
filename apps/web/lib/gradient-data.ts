// Server-only: the full catalog must not enter a client bundle.
import catalog from "@utilora/tool-registry/gradients/catalog.json";
import report from "@utilora/tool-registry/gradients/report.json";
import type { Gradient } from "@utilora/tool-registry/gradients";

export const gradients = catalog as unknown as Gradient[];
export const gradientReport = report;
export const gradientSources = report.sources.map((s) => ({
  id: s.id,
  name: s.name,
}));
/** Plain fades stay usable but are not offered to search engines. */
export const indexable = gradients.filter((g) => g.rich);
