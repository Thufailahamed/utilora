/** Shared monetization contracts. Pure data + types, safe for browser, Node and Workers. */

export type MonetizationEnvironment = "development" | "staging" | "production";

export type AdProviderId = "adsense" | "placeholder" | "direct";

export type AdDevice = "desktop" | "tablet" | "mobile";

export type PrivacyRegion = "eea" | "uk" | "switzerland" | "us" | "global";

export type PageType =
  | "global"
  | "home"
  | "category"
  | "subcategory"
  | "collection"
  | "directory"
  | "search"
  | "tool"
  | "calculator"
  | "converter"
  | "pdf-tool"
  | "image-tool"
  | "file-tool"
  | "media-tool"
  | "developer-tool"
  | "generator-tool"
  | "finance-tool"
  | "daily-tool"
  | "blog"
  | "article"
  | "help"
  | "docs"
  | "workspace"
  | "settings"
  | "account"
  | "auth"
  | "pricing"
  | "other";

export type PlacementId =
  | "homepage_between_sections"
  | "category_infeed"
  | "category_desktop_sidebar"
  | "category_below_content"
  | "tool_desktop_sidebar"
  | "tool_below_result"
  | "tool_related_content"
  | "article_incontent"
  | "article_end"
  | "mobile_anchor";

export type LegacyAdPlacement =
  "web-display" | "web-sidebar" | "below-results" | "category" | "anchor";

export type AdFormat =
  "responsive-display" | "in-content" | "in-feed" | "sidebar" | "anchor";

export type LegacyAdConsentChoice = "unset" | "allowed" | "denied";

export type ConsentStatus =
  "unset" | "accepted_all" | "rejected_all" | "custom" | "withdrawn";

export type ConsentSource = "utilora" | "cmp" | "gpc" | "legacy";

export type AdConsentState = {
  version: 2;
  status: ConsentStatus;
  analytics: boolean;
  advertising: boolean;
  personalization: boolean;
  decidedAt: string | null;
  source: ConsentSource;
};

export type ConsentDecisionInput = {
  analytics: boolean;
  advertising: boolean;
  personalization: boolean;
  status?: ConsentStatus;
  source?: ConsentSource;
  decidedAt?: string | null;
};

export type AdPlacementRuntime = {
  enabled: boolean;
  desktopEnabled: boolean;
  tabletEnabled: boolean;
  mobileEnabled: boolean;
  minViewportWidth: number;
  minContentLength: number;
  maxPerPage: number;
};

export type AdUnitRuntime = {
  id: string;
  placementId: PlacementId;
  providerId: AdProviderId;
  label: string;
  slotId: string | null;
  format: AdFormat;
  layoutKey: string | null;
  responsive: boolean;
  enabled: boolean;
  reservedHeightDesktop: number;
  reservedHeightMobile: number;
};

export type AutoAdsConfig = {
  enabled: boolean;
  anchor: boolean;
  vignette: boolean;
  sideRail: boolean;
  inPage: boolean;
  multiplex: boolean;
  adIntents: boolean;
  /** Optional AdSense frequency hint; omitted by default. */
  frequencyHintSeconds: number | null;
};

export type DeviceRule = {
  enabled: boolean;
  anchorEnabled: boolean;
  sidebarEnabled: boolean;
  maxPlacements: number;
};

export type CategoryRule = {
  enabled: boolean;
  maxPlacements: number | null;
  allowedPlacements: PlacementId[] | null;
};

export type PageRule = {
  id: string;
  pattern: string;
  mode: "exclude";
  reason: string | null;
};

export type AdSenseReportingConfig = {
  enabled: boolean;
  publisherId: string | null;
  autoAds: AutoAdsConfig;
};

export type MonetizationPrivacyConfig = {
  cmpProvider: "utilora" | "google-funding-choices" | "external";
  cmpScriptUrl: string | null;
  requireCertifiedCmp: boolean;
  honourGpc: boolean;
  gpcEnabled: boolean;
};

export type MonetizationAnalyticsConfig = {
  cloudflareWebAnalyticsToken: string | null;
  firstPartyEnabled: boolean;
};

export type ExperimentOverride = {
  enabled?: boolean;
  unitId?: string;
  maxPerPage?: number;
};

export type ExperimentVariant = {
  id: string;
  label: string;
  weight: number;
  overrides?: ExperimentOverride;
};

export type ExperimentStatus = "draft" | "running" | "paused" | "completed";

export type MonetizationExperiment = {
  id: string;
  name: string;
  status: ExperimentStatus;
  placementId: PlacementId;
  trafficPercent: number;
  variants: ExperimentVariant[];
  metrics: string[];
};

export type MonetizationConfig = {
  version: 1;
  environment: MonetizationEnvironment;
  managed: boolean;
  enabled: boolean;
  updatedAt: string | null;
  provider: AdSenseReportingConfig;
  units: Record<string, AdUnitRuntime>;
  placements: Record<PlacementId, AdPlacementRuntime>;
  pageRules: PageRule[];
  categoryRules: Record<string, CategoryRule>;
  deviceRules: Record<AdDevice, DeviceRule>;
  experiments: MonetizationExperiment[];
  privacy: MonetizationPrivacyConfig;
  analytics: MonetizationAnalyticsConfig;
};

export type AdEligibilityReason =
  | "eligible"
  | "master_disabled"
  | "provider_not_configured"
  | "placeholder_forbidden"
  | "page_type_not_allowed"
  | "page_excluded"
  | "category_disabled"
  | "category_placement_disallowed"
  | "placement_disabled"
  | "device_disabled"
  | "placement_device_disabled"
  | "anchor_disabled"
  | "sidebar_disabled"
  | "viewport_too_small"
  | "insufficient_content"
  | "consent_missing"
  | "gpc_opt_out"
  | "ad_free"
  | "processing_active"
  | "fullscreen"
  | "modal_open"
  | "certified_cmp_required"
  | "unit_missing_or_disabled"
  | "density_cap"
  | "experiment_disabled"
  | "experiment_not_assigned"
  | "invalid_placement";

export type AdDecision = {
  eligible: boolean;
  reason: AdEligibilityReason;
  placementId: PlacementId;
  providerId: AdProviderId | null;
  unit: AdUnitRuntime | null;
  experiment: { id: string; variantId: string } | null;
  reservedHeight: number;
  /** Selected placement ids on this page for debugging/admin diagnostics. */
  selectedPlacements: PlacementId[];
};

export type AdReportingClassification =
  | "provider-reported-estimated"
  | "provider-reported-final"
  | "first-party-observed"
  | "unavailable";

export type AnalyticsMetricName =
  | "pageview"
  | "session"
  | "unique_visitor"
  | "returning_visitor"
  | "tool_view"
  | "tool_complete"
  | "ad_event"
  | "consent_event"
  | "experiment_exposure"
  | "web_vital_lcp_ms"
  | "web_vital_inp_ms"
  | "web_vital_cls_milli";

export type AnalyticsEventType =
  | "pageview"
  | "tool_view"
  | "session_start"
  | "tool_complete"
  | "ad_event"
  | "consent_event"
  | "experiment_exposure"
  | "web_vital";

export type MonetizationAnalyticsEvent = {
  type: AnalyticsEventType;
  /** Public route path without query string. Never tool inputs or file data. */
  path?: string;
  pageType?: PageType;
  categoryId?: string;
  toolId?: string;
  placementId?: string;
  status?: string;
  choice?: string;
  experimentId?: string;
  variant?: string;
  metric?: "lcp" | "inp" | "cls";
  value?: number;
  device?: AdDevice;
  source?: string;
  experiments?: { id: string; variant: string }[];
};

export type AnalyticsCollectPayload = {
  events: MonetizationAnalyticsEvent[];
  /** Random local identifier; hashed server-side, never stored raw or logged. */
  visitorId?: string;
  sessionStart?: boolean;
};

export type RpmMetrics = {
  pageRpm: number | null;
  impressionRpm: number | null;
  fillRate: number | null;
  ctr: number | null;
};

export type RevenueForecastInput = {
  monthlyVisitors: number;
  pagesPerSession: number;
  monthlyPageviews?: number;
  adImpressionsPerPage: number;
  fillRate: number;
  revenueModel: "page_rpm" | "impression_ecpm";
  pageRpm: number;
  impressionEcpm: number;
  monthlyTrafficGrowthRate: number;
  geographicDistribution: {
    region: string;
    trafficShare: number;
    rpmMultiplier: number;
    ecpmMultiplier?: number;
  }[];
  monthlyInfrastructureCost: number;
  monthlyCostGrowthRate?: number;
};

export type RevenueForecastMonth = {
  month: number;
  visitors: number;
  pageviews: number;
  adImpressions: number;
  filledImpressions: number;
  revenue: number;
  infrastructureCost: number;
  operatingProfit: number;
  cumulativeOperatingProfit: number;
};

export type RevenueForecastResult = {
  input: RevenueForecastInput;
  effectivePageRpm: number;
  effectiveImpressionEcpm: number;
  months: RevenueForecastMonth[];
  annual: {
    visitors: number;
    pageviews: number;
    adImpressions: number;
    filledImpressions: number;
    revenue: number;
    infrastructureCost: number;
    operatingProfit: number;
  };
  assumptions: string[];
  hypothetical: true;
};
