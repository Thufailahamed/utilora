import type {
  AdDevice,
  AdPlacementRuntime,
  AdProviderAdapter,
  AdUnitRuntime,
  CategoryRule,
  ConfigReadiness,
  DeviceRule,
  FutureMonetizationChannel,
  MonetizationConfig,
  MonetizationExperiment,
  PageRule,
  PlacementId,
  PrivacyRegion,
} from "@utilora/product-infrastructure";

export type AdminOverview = {
  managed: boolean;
  config: MonetizationConfig;
  readiness: ConfigReadiness;
  region: PrivacyRegion;
  adsenseReporting: {
    configured: boolean;
    missing: string[];
    oauthConfigured: boolean;
    publisherConfigured: boolean;
    note: string;
  };
  adapters: AdProviderAdapter[];
  futureChannels: FutureMonetizationChannel[];
  analytics: {
    cloudflareWebAnalyticsConfigured: boolean;
    firstPartyEnabled: boolean;
  };
  adsTxtReady: boolean;
  environment: string;
};

export type AdminProviderRow = {
  id: string;
  label: string;
  enabled: boolean;
  status: string;
  publisherId: string | null;
  updatedAt: string | null;
};

export type AdminProviders = {
  managed: boolean;
  providers: {
    adapter: AdProviderAdapter;
    row: AdminProviderRow | null;
  }[];
  runtimeProvider: MonetizationConfig["provider"];
  credentialStatus: AdminOverview["adsenseReporting"];
  futureChannels: FutureMonetizationChannel[];
};

export type AdminHistoryRow = {
  id: string;
  actor: string;
  action: string;
  target: string;
  summary: string;
  created_at: number;
};

export type AdminPerformance = {
  days: number;
  fromDay: string;
  toDay: string;
  hasData: boolean;
  classification: string;
  totals: {
    pageviews: number;
    sessions: number;
    uniqueVisitors: number;
    returningVisitors: number;
    toolViews: number;
    toolCompletions: number;
    adRequestsObserved: number;
    adsFilledObserved: number;
    consentEvents: number;
  };
  breakdowns: {
    byCategory: Record<string, number>;
    byCountry: Record<string, number>;
    byDevice: Record<string, number>;
    bySource: Record<string, number>;
    byPageType: Record<string, number>;
    byTool: Record<string, number>;
    byToolCompletion: Record<string, number>;
    byPlacementStatus: Record<string, number>;
    byAdStatus: Record<string, number>;
    byConsentChoice: Record<string, number>;
    byConsentRegion: Record<string, number>;
  };
  experimentMetrics: Record<string, Record<string, number>>;
  trends: {
    day: string;
    pageviews: number;
    sessions: number;
    toolCompletions: number;
  }[];
  webVitals: { lcpMs: number | null; inpMs: number | null; cls: number | null };
  adObservation: {
    requested: number;
    filled: number;
    unfilled: number;
    failed: number;
    blocked: number;
    observedFillRate: number | null;
    note: string;
  };
  note: string;
  generatedAt: string;
};

export type AdminRevenue = {
  configured: boolean;
  ok?: boolean;
  code?: string;
  classification: string;
  range?: string;
  dimensions?: string[];
  metricsRequested?: string[];
  report?: {
    headers: { name: string; type: string; currencyCode: string | null }[];
    rows: {
      dimensions: Record<string, string>;
      metrics: Record<string, number | string>;
    }[];
    totals: Record<string, number | string>;
    averages: Record<string, number | string>;
    currencyCode: string | null;
    startDate: string | null;
    endDate: string | null;
    parseWarnings: string[];
    metrics: {
      estimatedEarnings: number | null;
      pageviews: number | null;
      impressions: number | null;
      adRequests: number | null;
      matchedAdRequests: number | null;
      clicks: number | null;
      pageRpm: number | null;
      impressionRpm: number | null;
      fillRate: number | null;
      ctr: number | null;
    };
  };
  fetchedAt?: string;
  cached?: boolean;
  missing?: string[];
  message?: string;
  status?: number;
};

export type AdminUnits = {
  units: AdUnitRuntime[];
  environment: string;
};

export type AdminPlacements = {
  placements: Record<PlacementId, AdPlacementRuntime>;
};

export type AdminPageRules = { rules: PageRule[] };

export type AdminCategoryRules = {
  categoryRules: Record<string, CategoryRule>;
};

export type AdminDeviceRules = { deviceRules: Record<AdDevice, DeviceRule> };

export type AdminExperiments = { experiments: MonetizationExperiment[] };

export function formatNumber(value: number | null | undefined, digits = 0) {
  if (value === null || value === undefined || !Number.isFinite(value))
    return "—";
  return new Intl.NumberFormat("en-US", {
    maximumFractionDigits: digits,
    minimumFractionDigits: digits,
  }).format(value);
}

export function formatCurrency(
  value: number | null | undefined,
  currency = "USD",
) {
  if (value === null || value === undefined || !Number.isFinite(value))
    return "—";
  try {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency,
      maximumFractionDigits: 2,
    }).format(value);
  } catch {
    return `${value.toFixed(2)} ${currency}`;
  }
}

export function formatPercent(value: number | null | undefined, digits = 1) {
  if (value === null || value === undefined || !Number.isFinite(value))
    return "—";
  return `${(value * 100).toFixed(digits)}%`;
}

export function formatDateTime(ms: number | string | null | undefined) {
  if (ms === null || ms === undefined) return "—";
  const date = typeof ms === "number" ? new Date(ms) : new Date(ms);
  if (Number.isNaN(date.getTime())) return String(ms);
  return date.toISOString().replace("T", " ").slice(0, 19) + " UTC";
}

export function formatMetricValue(value: number) {
  if (Math.abs(value) >= 1_000_000) return `${(value / 1_000_000).toFixed(2)}M`;
  if (Math.abs(value) >= 10_000) return `${(value / 1_000).toFixed(1)}k`;
  return formatNumber(value, Number.isInteger(value) ? 0 : 2);
}
