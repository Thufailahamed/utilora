import type { Entitlements } from "../index.ts";
import {
  categoryRuleFor,
  isExperimentalPlaceholderAllowed,
  parseAdSlotId,
  parsePublisherId,
} from "./config.ts";
import { evaluateCmpReadiness, regionRequiresCertifiedCmp } from "./consent.ts";
import {
  PLACEMENT_IDS,
  PLACEMENT_REGISTRY,
  isPathExcluded,
  type PlacementDefinition,
} from "./placements.ts";
import type {
  AdConsentState,
  AdDecision,
  AdDevice,
  AdEligibilityReason,
  AdUnitRuntime,
  ExperimentOverride,
  MonetizationConfig,
  PageType,
  PlacementId,
  PrivacyRegion,
} from "./types.ts";

export type ExperimentAssignments = Record<
  string,
  { variantId: string; overrides?: ExperimentOverride }
>;

export type AdSlotContext = {
  placementId: PlacementId;
  index?: number;
  pageType: PageType;
  pathname: string;
  categoryId?: string;
  contentLength?: number;
  device: AdDevice;
  viewportWidth: number;
  config: MonetizationConfig;
  consent: AdConsentState;
  entitlements: Pick<Entitlements, "adFree">;
  processing?: boolean;
  fullscreen?: boolean;
  modalOpen?: boolean;
  region?: PrivacyRegion;
  gpcEnabled?: boolean;
  experimentAssignments?: ExperimentAssignments;
};

const HARD_EXCLUDED_PAGE_TYPES = new Set<PageType>([
  "workspace",
  "settings",
  "account",
  "auth",
  "search",
  "pricing",
  "other",
]);

type BaseEvaluation = {
  reason: AdEligibilityReason;
  providerId: "adsense" | "placeholder" | null;
  unit: AdUnitRuntime | null;
  experiment: { id: string; variantId: string } | null;
  definition: PlacementDefinition;
  maxPerPage: number;
};

function placeholderMode(config: MonetizationConfig): boolean {
  return (
    config.environment === "development" &&
    Object.values(config.units).some(
      (unit) => unit.providerId === "placeholder",
    )
  );
}

function findExperimentOverride(
  context: AdSlotContext,
  placementId: PlacementId,
): {
  experiment: { id: string; variantId: string } | null;
  override: ExperimentOverride | undefined;
  disabled: boolean;
} {
  const assignments = context.experimentAssignments ?? {};
  for (const experiment of context.config.experiments) {
    if (experiment.status !== "running") continue;
    if (experiment.placementId !== placementId) continue;
    const assignment = assignments[experiment.id];
    if (!assignment) continue;
    const variant = experiment.variants.find(
      (item) => item.id === assignment.variantId,
    );
    if (!variant) continue;
    const override = variant.overrides ?? assignment.overrides;
    return {
      experiment: { id: experiment.id, variantId: variant.id },
      override,
      disabled: override?.enabled === false,
    };
  }
  return { experiment: null, override: undefined, disabled: false };
}

function evaluatePlacementBase(
  context: AdSlotContext,
  placementId: PlacementId,
): BaseEvaluation {
  const definition = PLACEMENT_REGISTRY[placementId];
  const fail = (
    reason: AdEligibilityReason,
    extras: Partial<BaseEvaluation> = {},
  ): BaseEvaluation => ({
    reason,
    providerId: null,
    unit: null,
    experiment: null,
    definition,
    maxPerPage:
      context.config.placements[placementId]?.maxPerPage ??
      definition.maxPerPage,
    ...extras,
  });
  if (!definition) return fail("invalid_placement");

  const runtime = context.config.placements[placementId];
  const isPlaceholder = placeholderMode(context.config);
  const providerId: "adsense" | "placeholder" = isPlaceholder
    ? "placeholder"
    : "adsense";

  if (!context.config.enabled) return fail("master_disabled");
  if (!context.config.provider.enabled) return fail("provider_not_configured");
  if (isPlaceholder) {
    if (!isExperimentalPlaceholderAllowed(context.config))
      return fail("placeholder_forbidden");
  } else if (!parsePublisherId(context.config.provider.publisherId)) {
    return fail("provider_not_configured");
  }

  const excluded = isPathExcluded(context.pathname, context.config.pageRules);
  if (excluded.excluded) return fail("page_excluded");
  if (HARD_EXCLUDED_PAGE_TYPES.has(context.pageType))
    return fail("page_type_not_allowed");
  if (!definition.pageTypes.includes(context.pageType as never))
    return fail("page_type_not_allowed");

  const categoryRule = categoryRuleFor(context.config, context.categoryId);
  if (context.categoryId && categoryRule.enabled === false)
    return fail("category_disabled");
  if (
    categoryRule.allowedPlacements &&
    !categoryRule.allowedPlacements.includes(placementId)
  )
    return fail("category_placement_disallowed");

  if (!runtime || !runtime.enabled) return fail("placement_disabled");
  if (
    (context.device === "desktop" && !runtime.desktopEnabled) ||
    (context.device === "tablet" && !runtime.tabletEnabled) ||
    (context.device === "mobile" && !runtime.mobileEnabled)
  )
    return fail("placement_device_disabled");

  const deviceRule = context.config.deviceRules[context.device];
  if (!deviceRule || !deviceRule.enabled) return fail("device_disabled");
  if (!definition.devices.includes(context.device))
    return fail("placement_device_disabled");
  if (definition.anchor && !deviceRule.anchorEnabled)
    return fail("anchor_disabled");
  if (definition.format === "sidebar" && !deviceRule.sidebarEnabled)
    return fail("sidebar_disabled");
  if (context.viewportWidth < runtime.minViewportWidth)
    return fail("viewport_too_small");

  const contentLength = context.contentLength ?? 0;
  if (contentLength < runtime.minContentLength)
    return fail("insufficient_content");

  if (context.fullscreen) return fail("fullscreen");
  if (context.modalOpen) return fail("modal_open");
  if (context.processing && definition.suppressWhileProcessing)
    return fail("processing_active");

  const experiment = findExperimentOverride(context, placementId);
  if (context.gpcEnabled && context.config.privacy.honourGpc)
    return fail("gpc_opt_out");
  if (!context.consent.advertising) return fail("consent_missing");

  const region = context.region ?? "global";
  if (!isPlaceholder && regionRequiresCertifiedCmp(region)) {
    const cmp = evaluateCmpReadiness(context.config.privacy, region, "adsense");
    if (!cmp.satisfied) return fail("certified_cmp_required");
    if (
      context.config.privacy.cmpProvider !== "utilora" &&
      context.consent.source !== "cmp"
    )
      return fail("consent_missing");
  }

  if (context.entitlements.adFree) return fail("ad_free");
  if (experiment.disabled) {
    return fail("experiment_disabled", {
      experiment: experiment.experiment,
      providerId,
    });
  }

  const unitId = experiment.override?.unitId ?? definition.unitId;
  const unit =
    context.config.units[unitId] ??
    context.config.units[definition.unitId] ??
    null;
  if (!unit || !unit.enabled) return fail("unit_missing_or_disabled");
  if (isPlaceholder) {
    if (unit.providerId !== "placeholder")
      return fail("unit_missing_or_disabled");
  } else if (!parseAdSlotId(unit.slotId)) {
    return fail("unit_missing_or_disabled");
  }

  const maxPerPage = Math.max(
    0,
    Math.min(5, experiment.override?.maxPerPage ?? runtime.maxPerPage),
  );
  return {
    reason: "eligible",
    providerId,
    unit,
    experiment: experiment.experiment,
    definition,
    maxPerPage,
  };
}

function selectedCountsForPage(context: AdSlotContext): {
  counts: Map<PlacementId, number>;
  inPage: PlacementId[];
  anchor: PlacementId | null;
} {
  const evaluations = new Map<PlacementId, BaseEvaluation>();
  for (const placementId of PLACEMENT_IDS) {
    evaluations.set(placementId, evaluatePlacementBase(context, placementId));
  }
  const deviceRule = context.config.deviceRules[context.device];
  const categoryRule = categoryRuleFor(context.config, context.categoryId);
  let budget = deviceRule?.maxPlacements ?? 0;
  if (
    categoryRule.maxPlacements !== null &&
    categoryRule.maxPlacements !== undefined
  )
    budget = Math.min(budget, categoryRule.maxPlacements);
  budget = Math.max(0, budget);

  const counts = new Map<PlacementId, number>();
  let anchor: PlacementId | null = null;
  const maxPerPage = (id: PlacementId) => evaluations.get(id)?.maxPerPage ?? 0;

  const candidates = [...PLACEMENT_IDS]
    .filter((id) => {
      const evaluation = evaluations.get(id);
      return (
        evaluation?.reason === "eligible" &&
        !PLACEMENT_REGISTRY[id].anchor &&
        maxPerPage(id) > 0
      );
    })
    .sort(
      (a, b) =>
        PLACEMENT_REGISTRY[b].priority - PLACEMENT_REGISTRY[a].priority ||
        PLACEMENT_IDS.indexOf(a) - PLACEMENT_IDS.indexOf(b),
    );

  for (const id of candidates) {
    if (budget <= 0) break;
    const allowed = Math.min(maxPerPage(id), budget);
    if (allowed <= 0) continue;
    counts.set(id, allowed);
    budget -= allowed;
  }

  const anchorEvaluation = evaluations.get("mobile_anchor");
  if (
    anchorEvaluation?.reason === "eligible" &&
    maxPerPage("mobile_anchor") > 0
  ) {
    anchor = "mobile_anchor";
    counts.set("mobile_anchor", Math.min(1, maxPerPage("mobile_anchor")));
  }

  return {
    counts,
    inPage: [...counts.keys()].filter((id) => id !== "mobile_anchor"),
    anchor,
  };
}

export function decideAdSlot(context: AdSlotContext): AdDecision {
  const definition = PLACEMENT_REGISTRY[context.placementId];
  const base: BaseEvaluation = definition
    ? evaluatePlacementBase(context, context.placementId)
    : {
        reason: "invalid_placement",
        providerId: null,
        unit: null,
        experiment: null,
        definition: undefined as unknown as PlacementDefinition,
        maxPerPage: 0,
      };
  const selection = definition ? selectedCountsForPage(context) : null;
  const selectedPlacements = selection
    ? [...selection.inPage, ...(selection.anchor ? [selection.anchor] : [])]
    : [];

  const reject = (reason: AdEligibilityReason): AdDecision => ({
    eligible: false,
    reason,
    placementId: context.placementId,
    providerId: base.providerId,
    unit: null,
    experiment: base.experiment,
    reservedHeight: 0,
    selectedPlacements,
  });

  if (base.reason !== "eligible") return reject(base.reason);
  if (!base.unit || !base.providerId) return reject("unit_missing_or_disabled");

  if (definition.anchor) {
    if (selection?.anchor !== context.placementId) return reject("density_cap");
    const index = context.index ?? 0;
    if (index !== 0) return reject("density_cap");
  } else {
    const index = context.index ?? 0;
    const allowed = selection?.counts.get(context.placementId) ?? 0;
    if (index < 0 || index >= allowed) return reject("density_cap");
  }

  const reservedHeight =
    context.device === "desktop"
      ? base.unit.reservedHeightDesktop
      : base.unit.reservedHeightMobile;
  return {
    eligible: true,
    reason: "eligible",
    placementId: context.placementId,
    providerId: base.providerId,
    unit: base.unit,
    experiment: base.experiment,
    reservedHeight,
    selectedPlacements,
  };
}

export function listSelectedPlacements(
  context: Omit<AdSlotContext, "placementId">,
): PlacementId[] {
  const selection = selectedCountsForPage({
    ...context,
    placementId: "homepage_between_sections",
  });
  return [...selection.inPage, ...(selection.anchor ? [selection.anchor] : [])];
}
