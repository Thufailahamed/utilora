import {
  AD_DEVICES,
  DEFAULT_CATEGORY_RULE,
  DEFAULT_DEVICE_RULES,
  DEFAULT_PAGE_RULES,
  DEFAULT_PLACEMENT_RUNTIME,
  PLACEMENT_IDS,
  PLACEMENT_REGISTRY,
  validatePageRulePattern,
  type PlacementId,
} from "./placements.ts";
import type {
  AdPlacementRuntime,
  AdProviderId,
  AdUnitRuntime,
  AutoAdsConfig,
  CategoryRule,
  DeviceRule,
  ExperimentVariant,
  MonetizationConfig,
  MonetizationEnvironment,
  MonetizationExperiment,
  PageRule,
} from "./types.ts";

export const PUBLISHER_PATTERN = /^(?:ca-)?pub-(\d{16})$/;
export const AD_SLOT_PATTERN = /^\d{6,20}$/;
export const LAYOUT_KEY_PATTERN = /^[A-Za-z0-9_+-]{1,80}$/;

export function parsePublisherId(
  value: string | null | undefined,
): string | null {
  const match = PUBLISHER_PATTERN.exec((value ?? "").trim());
  return match ? `ca-pub-${match[1]}` : null;
}

export function reportingPublisherId(
  value: string | null | undefined,
): string | null {
  const normalized = parsePublisherId(value);
  return normalized ? normalized.replace("ca-", "") : null;
}

export function parseAdSlotId(value: string | null | undefined): string | null {
  const trimmed = (value ?? "").trim();
  return AD_SLOT_PATTERN.test(trimmed) ? trimmed : null;
}

export function parseLayoutKey(
  value: string | null | undefined,
): string | null {
  const trimmed = (value ?? "").trim();
  return LAYOUT_KEY_PATTERN.test(trimmed) ? trimmed : null;
}

export function parseSafeHttpsUrl(
  value: string | null | undefined,
): string | null {
  const trimmed = (value ?? "").trim();
  if (!trimmed) return null;
  try {
    const url = new URL(trimmed);
    if (url.protocol !== "https:") return null;
    return url.toString();
  } catch {
    return null;
  }
}

export const DEFAULT_AUTO_ADS: AutoAdsConfig = {
  enabled: false,
  anchor: false,
  vignette: false,
  sideRail: false,
  inPage: false,
  multiplex: false,
  adIntents: false,
  frequencyHintSeconds: null,
};

const defaultEnvironment = (): MonetizationEnvironment => "production";

function defaultUnit(
  placementId: PlacementId,
  providerId: AdProviderId,
): AdUnitRuntime {
  const definition = PLACEMENT_REGISTRY[placementId];
  return {
    id: definition.unitId,
    placementId,
    providerId,
    label: definition.label,
    slotId: null,
    format: definition.format,
    layoutKey: null,
    responsive: true,
    enabled: true,
    reservedHeightDesktop: definition.reservedHeightDesktop,
    reservedHeightMobile: definition.reservedHeightMobile,
  };
}

export function createDefaultMonetizationConfig(
  environment: MonetizationEnvironment = defaultEnvironment(),
): MonetizationConfig {
  const units = Object.fromEntries(
    PLACEMENT_IDS.map((id) => [
      PLACEMENT_REGISTRY[id].unitId,
      defaultUnit(id, "adsense"),
    ]),
  ) as Record<string, AdUnitRuntime>;
  return {
    version: 1,
    environment,
    managed: false,
    enabled: false,
    updatedAt: null,
    provider: {
      enabled: false,
      publisherId: null,
      autoAds: { ...DEFAULT_AUTO_ADS },
    },
    units,
    placements: structuredClone(DEFAULT_PLACEMENT_RUNTIME),
    pageRules: structuredClone(DEFAULT_PAGE_RULES),
    categoryRules: {},
    deviceRules: structuredClone(DEFAULT_DEVICE_RULES),
    experiments: [],
    privacy: {
      cmpProvider: "utilora",
      cmpScriptUrl: null,
      requireCertifiedCmp: true,
      honourGpc: true,
      gpcEnabled: false,
    },
    analytics: {
      cloudflareWebAnalyticsToken: null,
      firstPartyEnabled: false,
    },
  };
}

export type EnvMonetizationInput = {
  environment?: string | undefined;
  nodeEnv?: string | undefined;
  adsEnabled?: string | undefined;
  adsenseClient?: string | undefined;
  placeholder?: string | undefined;
  slots?: Partial<Record<PlacementId, string | undefined>>;
  autoAdsEnabled?: string | undefined;
  autoAdsAnchor?: string | undefined;
  autoAdsVignette?: string | undefined;
  autoAdsSideRail?: string | undefined;
  autoAdsInPage?: string | undefined;
  autoAdsMultiplex?: string | undefined;
  autoAdsAdIntents?: string | undefined;
  autoAdsFrequencyHint?: string | undefined;
  cmpProvider?: string | undefined;
  cmpScriptUrl?: string | undefined;
  requireCertifiedCmp?: string | undefined;
  cfWebAnalyticsToken?: string | undefined;
  firstPartyAnalytics?: string | undefined;
  runtimeConfig?: string | undefined;
};

function parseEnvironment(
  input: EnvMonetizationInput,
): MonetizationEnvironment {
  const explicit = (input.environment ?? "").trim().toLowerCase();
  if (
    explicit === "development" ||
    explicit === "staging" ||
    explicit === "production"
  )
    return explicit;
  if (input.nodeEnv === "development") return "development";
  if (input.nodeEnv === "test") return "development";
  return "production";
}

const isOn = (value: string | undefined) => value === "true";

export function buildEnvMonetizationConfig(
  input: EnvMonetizationInput,
): MonetizationConfig {
  const environment = parseEnvironment(input);
  const config = createDefaultMonetizationConfig(environment);
  const publisher = parsePublisherId(input.adsenseClient);
  const placeholder =
    isOn(input.placeholder) &&
    isOn(input.adsEnabled) &&
    environment === "development";
  const providerId: AdProviderId = placeholder ? "placeholder" : "adsense";

  const autoAds: AutoAdsConfig = {
    enabled: isOn(input.autoAdsEnabled),
    anchor: isOn(input.autoAdsAnchor),
    vignette: isOn(input.autoAdsVignette),
    sideRail: isOn(input.autoAdsSideRail),
    inPage: isOn(input.autoAdsInPage),
    multiplex: isOn(input.autoAdsMultiplex),
    adIntents: isOn(input.autoAdsAdIntents),
    frequencyHintSeconds: (() => {
      const value = Number.parseInt(input.autoAdsFrequencyHint ?? "", 10);
      return Number.isFinite(value) && value >= 30 && value <= 3600
        ? value
        : null;
    })(),
  };

  const slots = input.slots ?? {};
  const units: Record<string, AdUnitRuntime> = {};
  for (const id of PLACEMENT_IDS) {
    const definition = PLACEMENT_REGISTRY[id];
    const slotId = parseAdSlotId(slots[id]);
    units[definition.unitId] = {
      ...defaultUnit(id, providerId),
      slotId: placeholder ? null : slotId,
      enabled: true,
    };
  }

  const providerConfigured =
    placeholder || (Boolean(publisher) && isOn(input.adsEnabled));
  config.managed = true;
  config.provider = {
    enabled: providerConfigured,
    publisherId: publisher,
    autoAds,
  };
  config.enabled = providerConfigured && isOn(input.adsEnabled);
  config.units = units;
  config.updatedAt = null;

  const cmpProviderInput = (input.cmpProvider ?? "").trim();
  const cmpProvider =
    cmpProviderInput === "google-funding-choices" ||
    cmpProviderInput === "external"
      ? cmpProviderInput
      : "utilora";
  config.privacy = {
    cmpProvider,
    cmpScriptUrl: parseSafeHttpsUrl(input.cmpScriptUrl),
    requireCertifiedCmp: input.requireCertifiedCmp !== "false",
    honourGpc: true,
    gpcEnabled: false,
  };
  config.analytics = {
    cloudflareWebAnalyticsToken: (() => {
      const token = (input.cfWebAnalyticsToken ?? "").trim();
      return /^[A-Za-z0-9_-]{8,128}$/.test(token) ? token : null;
    })(),
    firstPartyEnabled: isOn(input.firstPartyAnalytics),
  };
  return config;
}

const clampNumber = (
  value: unknown,
  min: number,
  max: number,
  fallback: number,
) => {
  const number = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(number)) return fallback;
  return Math.min(max, Math.max(min, number));
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

function sanitizePlacement(
  value: unknown,
  fallback: AdPlacementRuntime,
): AdPlacementRuntime {
  if (!isRecord(value)) return { ...fallback };
  return {
    enabled:
      typeof value.enabled === "boolean" ? value.enabled : fallback.enabled,
    desktopEnabled:
      typeof value.desktopEnabled === "boolean"
        ? value.desktopEnabled
        : fallback.desktopEnabled,
    tabletEnabled:
      typeof value.tabletEnabled === "boolean"
        ? value.tabletEnabled
        : fallback.tabletEnabled,
    mobileEnabled:
      typeof value.mobileEnabled === "boolean"
        ? value.mobileEnabled
        : fallback.mobileEnabled,
    minViewportWidth: Math.round(
      clampNumber(value.minViewportWidth, 0, 4000, fallback.minViewportWidth),
    ),
    minContentLength: Math.round(
      clampNumber(value.minContentLength, 0, 100000, fallback.minContentLength),
    ),
    maxPerPage: Math.round(
      clampNumber(value.maxPerPage, 0, 5, fallback.maxPerPage),
    ),
  };
}

function sanitizeDeviceRule(value: unknown, fallback: DeviceRule): DeviceRule {
  if (!isRecord(value)) return { ...fallback };
  return {
    enabled:
      typeof value.enabled === "boolean" ? value.enabled : fallback.enabled,
    anchorEnabled:
      typeof value.anchorEnabled === "boolean"
        ? value.anchorEnabled
        : fallback.anchorEnabled,
    sidebarEnabled:
      typeof value.sidebarEnabled === "boolean"
        ? value.sidebarEnabled
        : fallback.sidebarEnabled,
    maxPlacements: Math.round(
      clampNumber(value.maxPlacements, 0, 8, fallback.maxPlacements),
    ),
  };
}

function sanitizeExperiment(value: unknown): MonetizationExperiment | null {
  if (!isRecord(value)) return null;
  const id = typeof value.id === "string" ? value.id.trim() : "";
  if (!/^[a-z0-9_-]{2,60}$/.test(id)) return null;
  if (!PLACEMENT_IDS.includes(value.placementId as PlacementId)) return null;
  const status = value.status;
  if (!["draft", "running", "paused", "completed"].includes(String(status)))
    return null;
  if (!Array.isArray(value.variants) || value.variants.length === 0)
    return null;
  const variants: ExperimentVariant[] = [];
  for (const raw of value.variants) {
    if (!isRecord(raw)) continue;
    const variantId = typeof raw.id === "string" ? raw.id.trim() : "";
    if (!/^[a-z0-9_-]{1,40}$/.test(variantId)) continue;
    const weight = clampNumber(raw.weight, 0, 100, 0);
    if (weight <= 0) continue;
    const overrides = isRecord(raw.overrides)
      ? {
          ...(typeof raw.overrides.enabled === "boolean"
            ? { enabled: raw.overrides.enabled }
            : {}),
          ...(typeof raw.overrides.unitId === "string" &&
          /^[a-z0-9_]{1,60}$/.test(raw.overrides.unitId)
            ? { unitId: raw.overrides.unitId }
            : {}),
          ...(raw.overrides.maxPerPage !== undefined
            ? {
                maxPerPage: Math.round(
                  clampNumber(raw.overrides.maxPerPage, 0, 3, 1),
                ),
              }
            : {}),
        }
      : undefined;
    variants.push({
      id: variantId,
      label:
        typeof raw.label === "string" && raw.label.trim()
          ? raw.label.trim().slice(0, 80)
          : variantId,
      weight,
      ...(overrides && Object.keys(overrides).length > 0 ? { overrides } : {}),
    });
  }
  if (variants.length === 0) return null;
  return {
    id,
    name:
      typeof value.name === "string" && value.name.trim()
        ? value.name.trim().slice(0, 120)
        : id,
    status: status as MonetizationExperiment["status"],
    placementId: value.placementId as PlacementId,
    trafficPercent: Math.round(clampNumber(value.trafficPercent, 0, 100, 100)),
    variants,
    metrics: Array.isArray(value.metrics)
      ? value.metrics
          .filter((metric): metric is string => typeof metric === "string")
          .map((metric) => metric.slice(0, 80))
          .slice(0, 20)
      : [],
  };
}

/**
 * Sanitize untrusted runtime config (from the API/D1) over a known fallback.
 * Unknown keys are dropped; numbers are clamped; never prototype-pollute.
 */
export function sanitizePublicMonetizationConfig(
  input: unknown,
  fallback: MonetizationConfig = createDefaultMonetizationConfig(),
): MonetizationConfig {
  if (!isRecord(input)) return structuredClone(fallback);
  const next = structuredClone(fallback);
  next.managed = input.managed === true;
  next.enabled = input.enabled === true;
  next.updatedAt =
    typeof input.updatedAt === "string" ? input.updatedAt.slice(0, 40) : null;
  const environment = input.environment;
  if (
    environment === "development" ||
    environment === "staging" ||
    environment === "production"
  )
    next.environment = environment;

  if (isRecord(input.provider)) {
    const provider = input.provider;
    next.provider.enabled = provider.enabled === true;
    next.provider.publisherId = parsePublisherId(
      typeof provider.publisherId === "string" ? provider.publisherId : null,
    );
    if (isRecord(provider.autoAds)) {
      const autoAds = provider.autoAds;
      next.provider.autoAds = {
        enabled: autoAds.enabled === true,
        anchor: autoAds.anchor === true,
        vignette: autoAds.vignette === true,
        sideRail: autoAds.sideRail === true,
        inPage: autoAds.inPage === true,
        multiplex: autoAds.multiplex === true,
        adIntents: autoAds.adIntents === true,
        frequencyHintSeconds:
          autoAds.frequencyHintSeconds === null ||
          autoAds.frequencyHintSeconds === undefined
            ? null
            : Math.round(
                clampNumber(autoAds.frequencyHintSeconds, 30, 3600, 600),
              ),
      };
    }
  }

  if (isRecord(input.units)) {
    for (const id of PLACEMENT_IDS) {
      const definition = PLACEMENT_REGISTRY[id];
      const raw = input.units[definition.unitId];
      const base = next.units[definition.unitId] ?? defaultUnit(id, "adsense");
      if (!isRecord(raw)) {
        next.units[definition.unitId] = base;
        continue;
      }
      const providerId: AdProviderId =
        raw.providerId === "placeholder" || raw.providerId === "direct"
          ? raw.providerId
          : "adsense";
      next.units[definition.unitId] = {
        id: definition.unitId,
        placementId: id,
        providerId,
        label:
          typeof raw.label === "string" && raw.label.trim()
            ? raw.label.trim().slice(0, 80)
            : base.label,
        slotId:
          providerId === "placeholder"
            ? null
            : parseAdSlotId(typeof raw.slotId === "string" ? raw.slotId : null),
        format: definition.format,
        layoutKey: parseLayoutKey(
          typeof raw.layoutKey === "string" ? raw.layoutKey : null,
        ),
        responsive: raw.responsive !== false,
        enabled: raw.enabled !== false,
        reservedHeightDesktop: Math.round(
          clampNumber(
            raw.reservedHeightDesktop,
            80,
            900,
            base.reservedHeightDesktop,
          ),
        ),
        reservedHeightMobile: Math.round(
          clampNumber(
            raw.reservedHeightMobile,
            80,
            600,
            base.reservedHeightMobile,
          ),
        ),
      };
    }
  }

  if (isRecord(input.placements)) {
    for (const id of PLACEMENT_IDS) {
      next.placements[id] = sanitizePlacement(
        input.placements[id],
        next.placements[id],
      );
    }
  }

  if (Array.isArray(input.pageRules)) {
    const rules: PageRule[] = [];
    const seen = new Set<string>();
    for (const raw of input.pageRules.slice(0, 100)) {
      if (!isRecord(raw)) continue;
      const pattern = typeof raw.pattern === "string" ? raw.pattern.trim() : "";
      if (validatePageRulePattern(pattern) !== null) continue;
      if (seen.has(pattern)) continue;
      seen.add(pattern);
      const id =
        typeof raw.id === "string" && /^[a-z0-9_-]{1,60}$/.test(raw.id)
          ? raw.id
          : `rule_${rules.length + 1}`;
      rules.push({
        id,
        pattern,
        mode: "exclude",
        reason:
          typeof raw.reason === "string" && raw.reason.trim()
            ? raw.reason.trim().slice(0, 160)
            : null,
      });
    }
    next.pageRules = rules;
  }

  if (isRecord(input.categoryRules)) {
    const rules: Record<string, CategoryRule> = {};
    for (const [categoryId, raw] of Object.entries(input.categoryRules)) {
      if (!/^[a-z0-9_-]{1,40}$/.test(categoryId) || !isRecord(raw)) continue;
      const allowed = Array.isArray(raw.allowedPlacements)
        ? raw.allowedPlacements.filter(
            (item): item is PlacementId =>
              typeof item === "string" &&
              PLACEMENT_IDS.includes(item as PlacementId),
          )
        : null;
      rules[categoryId] = {
        enabled: raw.enabled !== false,
        maxPlacements:
          raw.maxPlacements === null || raw.maxPlacements === undefined
            ? null
            : Math.round(clampNumber(raw.maxPlacements, 0, 8, 3)),
        allowedPlacements: allowed,
      };
    }
    next.categoryRules = rules;
  }

  if (isRecord(input.deviceRules)) {
    for (const device of AD_DEVICES) {
      next.deviceRules[device] = sanitizeDeviceRule(
        input.deviceRules[device],
        next.deviceRules[device] ?? DEFAULT_DEVICE_RULES[device],
      );
    }
  }

  if (Array.isArray(input.experiments)) {
    next.experiments = input.experiments
      .slice(0, 40)
      .map(sanitizeExperiment)
      .filter((item): item is MonetizationExperiment => item !== null);
  }

  if (isRecord(input.privacy)) {
    const privacy = input.privacy;
    next.privacy = {
      cmpProvider:
        privacy.cmpProvider === "google-funding-choices" ||
        privacy.cmpProvider === "external"
          ? privacy.cmpProvider
          : "utilora",
      cmpScriptUrl: parseSafeHttpsUrl(
        typeof privacy.cmpScriptUrl === "string" ? privacy.cmpScriptUrl : null,
      ),
      requireCertifiedCmp: privacy.requireCertifiedCmp !== false,
      honourGpc: privacy.honourGpc !== false,
      gpcEnabled: privacy.gpcEnabled === true,
    };
  }

  if (isRecord(input.analytics)) {
    const analytics = input.analytics;
    next.analytics = {
      cloudflareWebAnalyticsToken:
        typeof analytics.cloudflareWebAnalyticsToken === "string" &&
        /^[A-Za-z0-9_-]{8,128}$/.test(analytics.cloudflareWebAnalyticsToken)
          ? analytics.cloudflareWebAnalyticsToken
          : null,
      firstPartyEnabled: analytics.firstPartyEnabled === true,
    };
  }

  return next;
}

export function categoryRuleFor(
  config: MonetizationConfig,
  categoryId: string | undefined,
): CategoryRule {
  if (!categoryId) return { ...DEFAULT_CATEGORY_RULE };
  return config.categoryRules[categoryId] ?? DEFAULT_CATEGORY_RULE;
}

export type ConfigReadiness = {
  masterEnabled: boolean;
  providerEnabled: boolean;
  publisherConfigured: boolean;
  configuredUnits: number;
  enabledUnits: number;
  enabledPlacements: number;
  canServeAdsense: boolean;
  blockers: string[];
};

export function describeConfigReadiness(
  config: MonetizationConfig,
): ConfigReadiness {
  const units = Object.values(config.units);
  const adsenseUnits = units.filter(
    (unit) => unit.providerId === "adsense" && unit.enabled && unit.slotId,
  );
  const placeholderUnits = units.filter(
    (unit) => unit.providerId === "placeholder" && unit.enabled,
  );
  const publisherConfigured = Boolean(config.provider.publisherId);
  const placeholdersAllowed =
    config.environment === "development" &&
    units.some((unit) => unit.providerId === "placeholder");
  const canServeAdsense =
    config.enabled &&
    config.provider.enabled &&
    publisherConfigured &&
    adsenseUnits.length > 0;
  const blockers: string[] = [];
  if (!config.enabled) blockers.push("Master advertising switch is off.");
  if (!config.provider.enabled)
    blockers.push("Google AdSense provider is disabled.");
  if (!publisherConfigured)
    blockers.push("A valid AdSense publisher ID is not configured.");
  if (adsenseUnits.length === 0)
    blockers.push("No enabled AdSense unit has a valid numeric slot ID.");
  const placeholderReady =
    config.enabled && config.provider.enabled && placeholderUnits.length > 0;
  return {
    masterEnabled: config.enabled,
    providerEnabled: config.provider.enabled,
    publisherConfigured,
    configuredUnits: units.filter((unit) => Boolean(unit.slotId)).length,
    enabledUnits: units.filter((unit) => unit.enabled).length,
    enabledPlacements: PLACEMENT_IDS.filter(
      (id) => config.placements[id].enabled,
    ).length,
    canServeAdsense:
      canServeAdsense ||
      (!config.provider.publisherId && placeholderReady && placeholdersAllowed),
    blockers:
      canServeAdsense || (placeholderReady && placeholdersAllowed)
        ? []
        : blockers,
  };
}

export function isExperimentalPlaceholderAllowed(
  config: MonetizationConfig,
): boolean {
  return (
    config.environment === "development" &&
    config.enabled &&
    config.provider.enabled &&
    Object.values(config.units).some(
      (unit) => unit.providerId === "placeholder" && unit.enabled,
    )
  );
}
