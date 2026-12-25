import type { ExperimentVariant, MonetizationExperiment } from "./types.ts";

/** Deterministic 32-bit FNV-1a hash; no crypto or ambient capabilities needed. */
export function stableHash(value: string): number {
  let hash = 0x811c9dc5;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

export function assignmentBucket(
  visitorId: string,
  experimentId: string,
): number {
  return stableHash(`${experimentId}:${visitorId}`) % 10000;
}

export function assignExperimentVariant(
  experiment: MonetizationExperiment,
  visitorId: string | null | undefined,
): ExperimentVariant | null {
  if (experiment.status !== "running") return null;
  if (!visitorId || experiment.trafficPercent <= 0) return null;
  const bucket = assignmentBucket(visitorId, experiment.id);
  const trafficBps = Math.min(100, experiment.trafficPercent) * 100;
  if (bucket >= trafficBps) return null;
  const totalWeight = experiment.variants.reduce(
    (total, variant) => total + Math.max(0, variant.weight),
    0,
  );
  if (totalWeight <= 0) return null;
  const inExperiment = (bucket / trafficBps) * totalWeight;
  let cursor = 0;
  for (const variant of experiment.variants) {
    cursor += Math.max(0, variant.weight);
    if (inExperiment < cursor) return variant;
  }
  return experiment.variants[experiment.variants.length - 1] ?? null;
}

export function assignRunningExperiments(
  experiments: MonetizationExperiment[],
  visitorId: string | null | undefined,
): Record<
  string,
  { variantId: string; overrides?: ExperimentVariant["overrides"] }
> {
  const assignments: Record<
    string,
    { variantId: string; overrides?: ExperimentVariant["overrides"] }
  > = {};
  for (const experiment of experiments) {
    if (experiment.status !== "running") continue;
    const variant = assignExperimentVariant(experiment, visitorId);
    if (!variant) continue;
    assignments[experiment.id] = {
      variantId: variant.id,
      ...(variant.overrides ? { overrides: variant.overrides } : {}),
    };
  }
  return assignments;
}

export function validateExperiment(
  experiment: MonetizationExperiment,
): string[] {
  const errors: string[] = [];
  if (!/^[a-z0-9_-]{2,60}$/.test(experiment.id))
    errors.push("Experiment id must use lowercase letters, digits, _ or -.");
  if (!experiment.name.trim()) errors.push("Experiment name is required.");
  if (experiment.trafficPercent < 0 || experiment.trafficPercent > 100)
    errors.push("Traffic percent must be between 0 and 100.");
  if (experiment.variants.length < 1 || experiment.variants.length > 6)
    errors.push("Experiments need between 1 and 6 variants.");
  const seen = new Set<string>();
  let total = 0;
  for (const variant of experiment.variants) {
    if (!/^[a-z0-9_-]{1,40}$/.test(variant.id))
      errors.push(`Variant id "${variant.id}" is invalid.`);
    if (seen.has(variant.id))
      errors.push(`Duplicate variant id "${variant.id}".`);
    seen.add(variant.id);
    if (!Number.isFinite(variant.weight) || variant.weight <= 0)
      errors.push(`Variant "${variant.id}" needs a positive weight.`);
    total += variant.weight;
  }
  if (total <= 0) errors.push("Variant weights must sum to more than zero.");
  if (experiment.metrics.length === 0)
    errors.push("Select at least one metric to observe.");
  return errors;
}

export function normalizeVariantWeights(
  variants: ExperimentVariant[],
): ExperimentVariant[] {
  const total = variants.reduce(
    (sum, variant) => sum + Math.max(0, variant.weight),
    0,
  );
  if (total <= 0) return variants;
  return variants.map((variant) => ({
    ...variant,
    weight: Math.round((Math.max(0, variant.weight) / total) * 10000) / 100,
  }));
}

export const EXPERIMENT_METRICS = [
  {
    id: "revenue_per_session",
    label: "Revenue per session (provider data required)",
  },
  { id: "page_rpm", label: "Page RPM (provider data required)" },
  { id: "tool_completion_rate", label: "Tool completion rate" },
  { id: "returning_visitor_rate", label: "Returning visitor rate" },
  { id: "engagement", label: "Engagement (pageviews per session)" },
  { id: "page_performance_lcp", label: "Page performance (LCP)" },
  { id: "layout_stability_cls", label: "Layout stability (CLS)" },
] as const;
