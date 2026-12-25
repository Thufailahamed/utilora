import type {
  AdDevice,
  AnalyticsCollectPayload,
  AdUnitRuntime,
  MonetizationAnalyticsEvent,
  PageType,
  RpmMetrics,
} from "./types.ts";

export type AdEventSubmission = MonetizationAnalyticsEvent & {
  type: "ad_event";
  placementId: string;
  status: "requested" | "filled" | "unfilled" | "failed" | "blocked";
};

export const ADSENSE_REPORT_METRICS = [
  "ESTIMATED_EARNINGS",
  "IMPRESSIONS",
  "PAGE_VIEWS",
  "AD_REQUESTS",
  "MATCHED_AD_REQUESTS",
  "AD_REQUESTS_COVERAGE",
  "CLICKS",
  "AD_REQUESTS_CTR",
  "PAGE_VIEWS_RPM",
  "AD_REQUESTS_RPM",
  "IMPRESSIONS_RPM",
] as const;

export const ADSENSE_REPORT_DIMENSIONS = [
  "DATE",
  "WEEK",
  "MONTH",
  "COUNTRY_CODE",
  "COUNTRY_NAME",
  "PLATFORM_TYPE_CODE",
  "PLATFORM_TYPE_NAME",
  "AD_UNIT_ID",
  "AD_UNIT_NAME",
  "AD_FORMAT_CODE",
  "AD_FORMAT_NAME",
  "PAGE_URL",
  "TRAFFIC_SOURCE_CODE",
  "TRAFFIC_SOURCE_NAME",
] as const;

export const ADSENSE_DATE_RANGES = {
  "7d": "LAST_7_DAYS",
  "30d": "LAST_30_DAYS",
  mtd: "MONTH_TO_DATE",
  ytd: "YEAR_TO_DATE",
  yesterday: "YESTERDAY",
  today: "TODAY",
} as const;

export type AdsenseDateRangeKey = keyof typeof ADSENSE_DATE_RANGES;

export function isAdsenseDateRangeKey(
  value: string,
): value is AdsenseDateRangeKey {
  return Object.prototype.hasOwnProperty.call(ADSENSE_DATE_RANGES, value);
}

export function safeNumber(value: number, fallback = 0): number {
  return Number.isFinite(value) ? value : fallback;
}

export function computeRpmMetrics(input: {
  revenue?: number | null;
  pageviews?: number | null;
  impressions?: number | null;
  adRequests?: number | null;
  matchedRequests?: number | null;
  clicks?: number | null;
}): RpmMetrics {
  const revenue =
    typeof input.revenue === "number" && Number.isFinite(input.revenue)
      ? input.revenue
      : null;
  const pageviews =
    typeof input.pageviews === "number" &&
    Number.isFinite(input.pageviews) &&
    input.pageviews > 0
      ? input.pageviews
      : null;
  const impressions =
    typeof input.impressions === "number" &&
    Number.isFinite(input.impressions) &&
    input.impressions > 0
      ? input.impressions
      : null;
  const adRequests =
    typeof input.adRequests === "number" &&
    Number.isFinite(input.adRequests) &&
    input.adRequests > 0
      ? input.adRequests
      : null;
  const matched =
    typeof input.matchedRequests === "number" &&
    Number.isFinite(input.matchedRequests) &&
    input.matchedRequests >= 0
      ? input.matchedRequests
      : null;
  const clicks =
    typeof input.clicks === "number" &&
    Number.isFinite(input.clicks) &&
    input.clicks >= 0
      ? input.clicks
      : null;
  return {
    pageRpm:
      revenue !== null && pageviews !== null
        ? (revenue / pageviews) * 1000
        : null,
    impressionRpm:
      revenue !== null && impressions !== null
        ? (revenue / impressions) * 1000
        : null,
    fillRate:
      adRequests !== null && matched !== null
        ? Math.min(1, matched / adRequests)
        : null,
    ctr: clicks !== null && impressions !== null ? clicks / impressions : null,
  };
}

export function adsenseReportUrl(input: {
  accountId: string;
  dateRange: string;
  dimensions: string[];
  metrics: string[];
  orderBy?: string[];
  currencyCode?: string;
  languageCode?: string;
}): string {
  const params = new URLSearchParams();
  for (const dimension of input.dimensions)
    params.append("dimensions", dimension);
  for (const metric of input.metrics) params.append("metrics", metric);
  params.set("dateRange", input.dateRange);
  for (const order of input.orderBy ?? []) params.append("orderBy", order);
  if (input.currencyCode) params.set("currencyCode", input.currencyCode);
  if (input.languageCode) params.set("languageCode", input.languageCode);
  const account = input.accountId.startsWith("accounts/")
    ? input.accountId
    : `accounts/${input.accountId}`;
  return `https://adsense.googleapis.com/v2/${account}/reports:generate?${params.toString()}`;
}

type ReportCell = { value?: string | number | null };
type ReportRowLike = { cells?: ReportCell[] } | ReportCell[];

export type ParsedAdsenseRow = {
  dimensions: Record<string, string>;
  metrics: Record<string, number | string>;
};

export type ParsedAdsenseReport = {
  headers: {
    name: string;
    type: string;
    currencyCode: string | null;
  }[];
  rows: ParsedAdsenseRow[];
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

function cellsOfRow(row: ReportRowLike | undefined): ReportCell[] {
  if (!row) return [];
  if (Array.isArray(row)) return row;
  return Array.isArray(row.cells) ? row.cells : [];
}

function parseCellValue(
  raw: string | number | null | undefined,
): number | string | null {
  if (raw === null || raw === undefined) return null;
  if (typeof raw === "number") return Number.isFinite(raw) ? raw : null;
  const trimmed = raw.trim();
  if (trimmed === "") return "";
  if (/^-?\d+(?:\.\d+)?$/.test(trimmed)) {
    const numeric = Number(trimmed);
    return Number.isFinite(numeric) ? numeric : trimmed;
  }
  return trimmed;
}

function dateString(value: unknown): string | null {
  if (typeof value !== "object" || value === null) return null;
  const date = value as { year?: unknown; month?: unknown; day?: unknown };
  if (
    typeof date.year !== "number" ||
    typeof date.month !== "number" ||
    typeof date.day !== "number"
  )
    return null;
  return `${date.year}-${String(date.month).padStart(2, "0")}-${String(date.day).padStart(2, "0")}`;
}

/** Normalizes an AdSense Management API v2 reports.generate response. */
export function parseAdsenseReport(raw: unknown): ParsedAdsenseReport {
  const warnings: string[] = [];
  const empty: ParsedAdsenseReport = {
    headers: [],
    rows: [],
    totals: {},
    averages: {},
    currencyCode: null,
    startDate: null,
    endDate: null,
    parseWarnings: warnings,
    metrics: {
      estimatedEarnings: null,
      pageviews: null,
      impressions: null,
      adRequests: null,
      matchedAdRequests: null,
      clicks: null,
      pageRpm: null,
      impressionRpm: null,
      fillRate: null,
      ctr: null,
    },
  };
  if (typeof raw !== "object" || raw === null) {
    warnings.push("AdSense report response was not an object.");
    return empty;
  }
  const record = raw as Record<string, unknown>;
  const headers = Array.isArray(record.headers)
    ? record.headers
        .filter(
          (item): item is Record<string, unknown> =>
            typeof item === "object" && item !== null,
        )
        .map((item) => ({
          name: typeof item.name === "string" ? item.name : "",
          type: typeof item.type === "string" ? item.type : "",
          currencyCode:
            typeof item.currencyCode === "string" ? item.currencyCode : null,
        }))
        .filter((header) => header.name)
    : [];

  const headerNames = headers.map((header) => header.name);
  const currencyCode =
    headers.find((header) => header.currencyCode)?.currencyCode ?? null;

  const rows: ParsedAdsenseRow[] = [];
  if (Array.isArray(record.rows)) {
    for (const rawRow of record.rows) {
      const cells = cellsOfRow(rawRow as ReportRowLike);
      const dimensions: Record<string, string> = {};
      const metrics: Record<string, number | string> = {};
      headerNames.forEach((name, index) => {
        const cell = cells[index] as ReportCell | undefined;
        const value = parseCellValue(cell?.value);
        if (value === null) return;
        if (headers[index]?.type === "DIMENSION") {
          dimensions[name] = String(value);
        } else {
          metrics[name] = value;
        }
      });
      rows.push({ dimensions, metrics });
    }
  }

  const parseKeyedRow = (value: unknown): Record<string, number | string> => {
    const result: Record<string, number | string> = {};
    if (typeof value !== "object" || value === null) return result;
    const cells = cellsOfRow(value as ReportRowLike);
    headerNames.forEach((name, index) => {
      const cell = cells[index] as ReportCell | undefined;
      const parsed = parseCellValue(cell?.value);
      if (parsed !== null && parsed !== "") result[name] = parsed;
    });
    return result;
  };

  const totals = parseKeyedRow(record.totals);
  const averages = parseKeyedRow(record.averages);

  const sumMetric = (name: string): number | null => {
    let found = false;
    let sum = 0;
    for (const row of rows) {
      const value = row.metrics[name];
      if (typeof value === "number") {
        found = true;
        sum += value;
      }
    }
    return found ? sum : null;
  };

  const metricNumber = (key: string, fallbackName: string): number | null => {
    const fromTotals = totals[key];
    if (typeof fromTotals === "number") return fromTotals;
    const fromAverages = averages[key];
    if (typeof fromAverages === "number") return fromAverages;
    return sumMetric(fallbackName);
  };

  const estimatedEarnings = metricNumber(
    "ESTIMATED_EARNINGS",
    "ESTIMATED_EARNINGS",
  );
  const pageviews = metricNumber("PAGE_VIEWS", "PAGE_VIEWS");
  const impressions = metricNumber("IMPRESSIONS", "IMPRESSIONS");
  const adRequests = metricNumber("AD_REQUESTS", "AD_REQUESTS");
  const matchedAdRequests = metricNumber(
    "MATCHED_AD_REQUESTS",
    "MATCHED_AD_REQUESTS",
  );
  const clicks = metricNumber("CLICKS", "CLICKS");
  const computed = computeRpmMetrics({
    revenue: estimatedEarnings,
    pageviews,
    impressions,
    adRequests,
    matchedRequests: matchedAdRequests,
    clicks,
  });

  return {
    headers,
    rows,
    totals,
    averages,
    currencyCode,
    startDate: dateString(record.startDate),
    endDate: dateString(record.endDate),
    parseWarnings: warnings,
    metrics: {
      estimatedEarnings,
      pageviews,
      impressions,
      adRequests,
      matchedAdRequests,
      clicks,
      pageRpm:
        typeof totals.PAGE_VIEWS_RPM === "number"
          ? totals.PAGE_VIEWS_RPM
          : computed.pageRpm,
      impressionRpm:
        typeof totals.IMPRESSIONS_RPM === "number"
          ? totals.IMPRESSIONS_RPM
          : computed.impressionRpm,
      fillRate: computed.fillRate,
      ctr: computed.ctr,
    },
  };
}

const SAFE_PAGE_TYPE = /^[a-z-]{1,30}$/;
const SAFE_ID = /^[A-Za-z0-9_-]{1,120}$/;
const SAFE_PATH = /^\/[A-Za-z0-9/_-]{0,160}$/;
const SAFE_SOURCE = /^[a-z0-9.-]{1,80}$/;

export function normalizeAnalyticsPath(
  pathname: string | undefined,
): string | undefined {
  if (!pathname) return undefined;
  const clean = pathname.split("?")[0]?.split("#")[0] ?? "/";
  if (!SAFE_PATH.test(clean)) return undefined;
  return clean.length > 160 ? clean.slice(0, 160) : clean;
}

export function sanitizeReferrerSource(referrer: string | undefined): string {
  if (!referrer) return "direct";
  try {
    const host = new URL(referrer).hostname.toLowerCase().replace(/^www\./, "");
    if (!SAFE_SOURCE.test(host)) return "other";
    return host.slice(0, 80);
  } catch {
    return "direct";
  }
}

export function sanitizeAnalyticsEvent(
  raw: unknown,
): MonetizationAnalyticsEvent | null {
  if (typeof raw !== "object" || raw === null) return null;
  const input = raw as Record<string, unknown>;
  const type = input.type;
  if (
    type !== "pageview" &&
    type !== "tool_view" &&
    type !== "session_start" &&
    type !== "tool_complete" &&
    type !== "ad_event" &&
    type !== "consent_event" &&
    type !== "experiment_exposure" &&
    type !== "web_vital"
  )
    return null;
  const event: MonetizationAnalyticsEvent = { type };
  if (typeof input.path === "string") {
    const path = normalizeAnalyticsPath(input.path);
    if (path) event.path = path;
  }
  if (typeof input.pageType === "string" && SAFE_PAGE_TYPE.test(input.pageType))
    event.pageType = input.pageType as PageType;
  if (
    typeof input.categoryId === "string" &&
    /^[a-z-]{1,30}$/.test(input.categoryId)
  )
    event.categoryId = input.categoryId;
  if (typeof input.toolId === "string" && SAFE_ID.test(input.toolId))
    event.toolId = input.toolId;
  if (typeof input.placementId === "string" && SAFE_ID.test(input.placementId))
    event.placementId = input.placementId;
  if (
    typeof input.status === "string" &&
    ["requested", "filled", "unfilled", "failed", "blocked"].includes(
      input.status,
    )
  )
    event.status = input.status;
  if (
    typeof input.choice === "string" &&
    [
      "accepted_all",
      "rejected_all",
      "custom",
      "withdrawn",
      "unset",
      "gpc_opt_out",
    ].includes(input.choice)
  )
    event.choice = input.choice;
  if (
    typeof input.experimentId === "string" &&
    SAFE_ID.test(input.experimentId)
  )
    event.experimentId = input.experimentId;
  if (typeof input.variant === "string" && SAFE_ID.test(input.variant))
    event.variant = input.variant;
  if (
    input.metric === "lcp" ||
    input.metric === "inp" ||
    input.metric === "cls"
  )
    event.metric = input.metric;
  if (typeof input.value === "number" && Number.isFinite(input.value))
    event.value = Math.max(0, Math.min(600_000, input.value));
  if (
    input.device === "desktop" ||
    input.device === "tablet" ||
    input.device === "mobile"
  )
    event.device = input.device as AdDevice;
  if (typeof input.source === "string" && SAFE_SOURCE.test(input.source))
    event.source = input.source.slice(0, 80);
  if (Array.isArray(input.experiments)) {
    const experiments = input.experiments
      .filter(
        (item): item is { id: string; variant: string } =>
          typeof item === "object" &&
          item !== null &&
          typeof (item as { id?: unknown }).id === "string" &&
          typeof (item as { variant?: unknown }).variant === "string" &&
          SAFE_ID.test((item as { id: string }).id) &&
          SAFE_ID.test((item as { variant: string }).variant),
      )
      .slice(0, 8);
    if (experiments.length > 0) event.experiments = experiments;
  }
  return event;
}

export function sanitizeAnalyticsPayload(
  raw: unknown,
): AnalyticsCollectPayload | null {
  if (typeof raw !== "object" || raw === null) return null;
  const input = raw as Record<string, unknown>;
  if (!Array.isArray(input.events)) return null;
  const events = input.events
    .slice(0, 25)
    .map(sanitizeAnalyticsEvent)
    .filter((event): event is MonetizationAnalyticsEvent => event !== null);
  if (events.length === 0) return null;
  const payload: AnalyticsCollectPayload = { events };
  if (
    typeof input.visitorId === "string" &&
    /^[A-Za-z0-9_-]{16,80}$/.test(input.visitorId)
  )
    payload.visitorId = input.visitorId;
  if (input.sessionStart === true) payload.sessionStart = true;
  return payload;
}

export function adsenseUnitAttributes(
  unit: AdUnitRuntime,
): Record<string, string> {
  const attributes: Record<string, string> = {
    "data-ad-client": "",
    "data-ad-slot": unit.slotId ?? "",
    "data-ad-format":
      unit.format === "in-feed" && unit.layoutKey
        ? "fluid"
        : unit.format === "in-content"
          ? "fluid"
          : "auto",
    "data-full-width-responsive": unit.responsive ? "true" : "false",
  };
  if (unit.format === "in-content") {
    if (unit.layoutKey) attributes["data-ad-layout-key"] = unit.layoutKey;
    else attributes["data-ad-layout"] = "in-article";
  }
  if (unit.format === "in-feed" && unit.layoutKey) {
    attributes["data-ad-layout"] = "in-feed";
    attributes["data-ad-layout-key"] = unit.layoutKey;
  }
  return attributes;
}

export function adsenseScriptUrl(publisherId: string): string {
  return `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(publisherId)}`;
}

export function adEventTypeForStatus(
  status: "requested" | "filled" | "unfilled" | "failed" | "blocked",
): string {
  return `ad_${status}`;
}
