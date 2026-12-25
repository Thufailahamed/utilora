import { Hono } from "hono";
import { z } from "zod";
import { categories } from "@utilora/tool-registry";
import {
  AD_PROVIDER_ADAPTERS,
  AD_PROVIDER_IDS,
  ADSENSE_DATE_RANGES,
  ADSENSE_REPORT_METRICS,
  DEFAULT_PAGE_RULES,
  FUTURE_MONETIZATION_CHANNELS,
  PLACEMENT_IDS,
  PLACEMENT_REGISTRY,
  adsenseReportUrl,
  buildEnvMonetizationConfig,
  classifyPrivacyRegion,
  createDefaultMonetizationConfig,
  describeConfigReadiness,
  getAdProviderAdapter,
  isAdsenseDateRangeKey,
  parseAdSlotId,
  parseAdsenseReport,
  parseLayoutKey,
  parsePublisherId,
  parseSafeHttpsUrl,
  reportingPublisherId,
  sanitizeAnalyticsPayload,
  sanitizePublicMonetizationConfig,
  validateExperiment,
  validatePageRulePattern,
  type AdDevice,
  type AdProviderId,
  type MonetizationConfig,
  type MonetizationEnvironment,
  type MonetizationExperiment,
  type PlacementId,
} from "@utilora/product-infrastructure";
import type { Bindings } from "./index.ts";

type AdminEnv = { Bindings: Bindings };

export const adminMonetization = new Hono<AdminEnv>();

const environmentFrom = (value: string | undefined): MonetizationEnvironment =>
  value === "development" || value === "staging" || value === "production"
    ? value
    : "production";

type SettingsRow = {
  id: number;
  enabled: number;
  environment: string;
  auto_ads_enabled: number;
  auto_ads_anchor: number;
  auto_ads_vignette: number;
  auto_ads_side_rail: number;
  auto_ads_in_page: number;
  auto_ads_multiplex: number;
  auto_ads_ad_intents: number;
  frequency_hint_seconds: number | null;
  cmp_provider: string;
  cmp_script_url: string | null;
  require_certified_cmp: number;
  cf_analytics_token: string | null;
  first_party_analytics: number;
  updated_at: number;
};

type ProviderRow = {
  id: string;
  label: string;
  enabled: number;
  status: string;
  publisher_id: string | null;
  config_json: string;
  updated_at: number;
};

type UnitRow = {
  id: string;
  placement_id: string;
  provider_id: string;
  label: string;
  slot_id: string | null;
  format: string;
  layout_key: string | null;
  responsive: number;
  enabled: number;
  reserved_height_desktop: number;
  reserved_height_mobile: number;
  updated_at: number;
};

type PlacementRow = {
  id: string;
  enabled: number;
  desktop_enabled: number;
  tablet_enabled: number;
  mobile_enabled: number;
  min_viewport: number;
  min_content_chars: number;
  max_per_page: number;
  updated_at: number;
};

type PageRuleRow = {
  id: string;
  pattern: string;
  mode: string;
  reason: string | null;
  created_at: number;
  updated_at: number;
};

type CategoryRuleRow = {
  category_id: string;
  enabled: number;
  max_placements: number | null;
  allowed_placements_json: string | null;
  updated_at: number;
};

type DeviceRuleRow = {
  device: string;
  enabled: number;
  anchor_enabled: number;
  sidebar_enabled: number;
  max_placements: number;
  updated_at: number;
};

type ExperimentRow = {
  id: string;
  name: string;
  status: string;
  placement_id: string;
  traffic_percent: number;
  variants_json: string;
  metrics_json: string;
  created_at: number;
  updated_at: number;
};

type AnalyticsRow = {
  day: string;
  metric: string;
  dimension: string;
  dimension_value: string;
  value: number;
  samples: number;
};

const iso = (ms: number | null | undefined) =>
  typeof ms === "number" && Number.isFinite(ms)
    ? new Date(ms).toISOString()
    : null;

function parseJsonValue(value: string, fallback: unknown) {
  try {
    return JSON.parse(value) as unknown;
  } catch {
    return fallback;
  }
}

export async function loadManagedMonetizationConfig(
  db: D1Database,
): Promise<MonetizationConfig | null> {
  const settings = await db
    .prepare("SELECT * FROM monetization_settings WHERE id=1")
    .first<SettingsRow>();
  if (!settings) return null;
  const environment = environmentFrom(settings.environment);
  const base = createDefaultMonetizationConfig(environment);

  const [
    providers,
    units,
    placements,
    pageRules,
    categoryRules,
    deviceRules,
    experiments,
  ] = await Promise.all([
    db.prepare("SELECT * FROM ad_providers").all<ProviderRow>(),
    db.prepare("SELECT * FROM ad_units").all<UnitRow>(),
    db.prepare("SELECT * FROM ad_placements").all<PlacementRow>(),
    db.prepare("SELECT * FROM ad_page_rules").all<PageRuleRow>(),
    db.prepare("SELECT * FROM ad_category_rules").all<CategoryRuleRow>(),
    db.prepare("SELECT * FROM ad_device_rules").all<DeviceRuleRow>(),
    db.prepare("SELECT * FROM ad_experiments").all<ExperimentRow>(),
  ]);

  const providerRows = providers.results ?? [];
  const adsenseRow = providerRows.find((row) => row.id === "adsense");
  const unitRows = units.results ?? [];
  const placementRows = placements.results ?? [];
  const pageRuleRows = pageRules.results ?? [];
  const categoryRuleRows = categoryRules.results ?? [];
  const deviceRuleRows = deviceRules.results ?? [];
  const experimentRows = experiments.results ?? [];

  const runtimeUnits: Record<string, unknown> = {};
  for (const id of PLACEMENT_IDS) {
    const definition = PLACEMENT_REGISTRY[id];
    const eye = base.units[definition.unitId]!;
    const row = unitRows.find((item) => item.id === definition.unitId);
    runtimeUnits[definition.unitId] = row
      ? {
          id: definition.unitId,
          placementId: id,
          providerId: row.provider_id,
          label: row.label,
          slotId: row.slot_id,
          layoutKey: row.layout_key,
          responsive: row.responsive === 1,
          enabled: row.enabled === 1,
          reservedHeightDesktop: row.reserved_height_desktop,
          reservedHeightMobile: row.reserved_height_mobile,
        }
      : eye;
  }

  const runtimePlacements: Record<string, unknown> = {};
  for (const id of PLACEMENT_IDS) {
    const row = placementRows.find((item) => item.id === id);
    runtimePlacements[id] = row
      ? {
          enabled: row.enabled === 1,
          desktopEnabled: row.desktop_enabled === 1,
          tabletEnabled: row.tablet_enabled === 1,
          mobileEnabled: row.mobile_enabled === 1,
          minViewportWidth: row.min_viewport,
          minContentLength: row.min_content_chars,
          maxPerPage: row.max_per_page,
        }
      : base.placements[id];
  }

  const runtimeCategoryRules: Record<string, unknown> = {};
  for (const row of categoryRuleRows) {
    runtimeCategoryRules[row.category_id] = {
      enabled: row.enabled === 1,
      maxPlacements: row.max_placements,
      allowedPlacements: row.allowed_placements_json
        ? parseJsonValue(row.allowed_placements_json, null)
        : null,
    };
  }

  const runtimeDeviceRules: Record<string, unknown> = {};
  for (const row of deviceRuleRows) {
    runtimeDeviceRules[row.device] = {
      enabled: row.enabled === 1,
      anchorEnabled: row.anchor_enabled === 1,
      sidebarEnabled: row.sidebar_enabled === 1,
      maxPlacements: row.max_placements,
    };
  }

  const runtimeExperiments = experimentRows.map((row) => ({
    id: row.id,
    name: row.name,
    status: row.status,
    placementId: row.placement_id,
    trafficPercent: row.traffic_percent,
    variants: parseJsonValue(row.variants_json, []),
    metrics: parseJsonValue(row.metrics_json, []),
  }));

  const customRules = pageRuleRows.map((rule) => ({
    id: rule.id,
    pattern: rule.pattern,
    mode: "exclude",
    reason: rule.reason,
  }));
  const seenPatterns = new Set(customRules.map((rule) => rule.pattern));
  const mergedPageRules = [
    ...DEFAULT_PAGE_RULES.filter((rule) => !seenPatterns.has(rule.pattern)),
    ...customRules,
  ];

  const raw = {
    version: 1,
    environment,
    managed: true,
    enabled: settings.enabled === 1,
    updatedAt: iso(settings.updated_at),
    provider: {
      enabled: adsenseRow?.enabled === 1,
      publisherId: adsenseRow?.publisher_id ?? null,
      autoAds: {
        enabled: settings.auto_ads_enabled === 1,
        anchor: settings.auto_ads_anchor === 1,
        vignette: settings.auto_ads_vignette === 1,
        sideRail: settings.auto_ads_side_rail === 1,
        inPage: settings.auto_ads_in_page === 1,
        multiplex: settings.auto_ads_multiplex === 1,
        adIntents: settings.auto_ads_ad_intents === 1,
        frequencyHintSeconds: settings.frequency_hint_seconds,
      },
    },
    units: runtimeUnits,
    placements: runtimePlacements,
    pageRules: mergedPageRules,
    categoryRules: runtimeCategoryRules,
    deviceRules: runtimeDeviceRules,
    experiments: runtimeExperiments,
    privacy: {
      cmpProvider: settings.cmp_provider,
      cmpScriptUrl: settings.cmp_script_url,
      requireCertifiedCmp: settings.require_certified_cmp === 1,
      honourGpc: true,
      gpcEnabled: false,
    },
    analytics: {
      cloudflareWebAnalyticsToken: settings.cf_analytics_token,
      firstPartyEnabled: settings.first_party_analytics === 1,
    },
  };
  return sanitizePublicMonetizationConfig(raw, base);
}

function adsenseCredentialStatus(env: Bindings) {
  const missing: string[] = [];
  if (!parsePublisherId(env.ADSENSE_PUBLISHER_ID))
    missing.push("ADSENSE_PUBLISHER_ID");
  if (!env.ADSENSE_OAUTH_CLIENT_ID) missing.push("ADSENSE_OAUTH_CLIENT_ID");
  if (!env.ADSENSE_OAUTH_CLIENT_SECRET)
    missing.push("ADSENSE_OAUTH_CLIENT_SECRET");
  if (!env.ADSENSE_REFRESH_TOKEN) missing.push("ADSENSE_REFRESH_TOKEN");
  return {
    configured: missing.length === 0,
    missing,
    oauthConfigured:
      missing.filter((name) => name !== "ADSENSE_PUBLISHER_ID").length === 0,
    publisherConfigured: !missing.includes("ADSENSE_PUBLISHER_ID"),
    note: "Credentials are read from Worker secrets/env only. Values are never stored in D1 or returned by the API.",
  };
}

async function ensureSettingsRow(db: D1Database, env: Bindings, now: number) {
  const environment = environmentFrom(env.MONETIZATION_ENVIRONMENT);
  await db
    .prepare(
      "INSERT OR IGNORE INTO monetization_settings(id,enabled,environment,updated_at) VALUES(1,0,?,?)",
    )
    .bind(environment, now)
    .run();
}

async function touchSettings(db: D1Database, now: number) {
  await db
    .prepare("UPDATE monetization_settings SET updated_at=? WHERE id=1")
    .bind(now)
    .run();
}

async function recordChange(
  db: D1Database,
  action: string,
  target: string,
  summary: Record<string, unknown>,
  now = Date.now(),
) {
  const safeSummary = JSON.stringify(summary).slice(0, 3500);
  await db.batch([
    db
      .prepare(
        "INSERT INTO monetization_config_history(id,actor,action,target,summary,created_at) VALUES(?,?,?,?,?,?)",
      )
      .bind(crypto.randomUUID(), "operator", action, target, safeSummary, now),
    db
      .prepare(
        "INSERT INTO audit_log(id,actor,action,target,created_at) VALUES(?,?,?,?,?)",
      )
      .bind(
        crypto.randomUUID(),
        "operator",
        `monetization.${action}`,
        target,
        now,
      ),
  ]);
}

async function readJson(c: { req: { json: () => Promise<unknown> } }) {
  return c.req.json().catch(() => null);
}

const invalid = (message = "Invalid input") =>
  new Response(JSON.stringify({ error: { code: "INVALID_INPUT", message } }), {
    status: 400,
    headers: { "Content-Type": "application/json" },
  });

async function adminConfig(env: Bindings): Promise<MonetizationConfig> {
  return (
    (await loadManagedMonetizationConfig(env.DB)) ??
    createDefaultMonetizationConfig(
      environmentFrom(env.MONETIZATION_ENVIRONMENT),
    )
  );
}

/* ----------------------------- Public handlers ---------------------------- */

export async function publicMonetizationConfigResponse(
  env: Bindings,
  headers: Headers,
): Promise<Response> {
  const country = (
    headers.get("CF-IPCountry") ??
    headers.get("X-Utilora-Country") ??
    ""
  )
    .trim()
    .toUpperCase();
  const region = classifyPrivacyRegion(country);
  try {
    const config = await loadManagedMonetizationConfig(env.DB);
    if (!config) {
      return new Response(
        JSON.stringify({ configured: false, config: null, region }),
        {
          status: 200,
          headers: {
            "Content-Type": "application/json",
            "Cache-Control": "no-store",
          },
        },
      );
    }
    return new Response(
      JSON.stringify({
        configured: true,
        config: {
          ...config,
          privacy: {
            ...config.privacy,
            gpcEnabled: false,
          },
        },
        region,
      }),
      {
        status: 200,
        headers: {
          "Content-Type": "application/json",
          "Cache-Control": "no-store",
        },
      },
    );
  } catch {
    return new Response(
      JSON.stringify({
        configured: false,
        config: null,
        region,
        error: { code: "CONFIG_UNAVAILABLE" },
      }),
      {
        status: 200,
        headers: {
          "Content-Type": "application/json",
          "Cache-Control": "no-store",
        },
      },
    );
  }
}

const AD_EVENT_STATUSES = new Set([
  "requested",
  "filled",
  "unfilled",
  "failed",
  "blocked",
]);

type MetricAccumulator = {
  value: number;
  samples: number;
};

async function hashString(value: string): Promise<string> {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(value),
  );
  return Array.from(new Uint8Array(digest), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
}

export async function collectAnalyticsResponse(
  env: Bindings,
  request: Request,
): Promise<Response> {
  const raw = await request.json().catch(() => null);
  const payload = sanitizeAnalyticsPayload(raw);
  if (!payload) return invalid("No valid analytics events.");
  const now = Date.now();
  const day = new Date(now).toISOString().slice(0, 10);
  const countryHeader = (
    request.headers.get("CF-IPCountry") ??
    request.headers.get("X-Utilora-Country") ??
    ""
  )
    .trim()
    .toUpperCase();
  const country = /^[A-Z]{2}$/.test(countryHeader) ? countryHeader : "ZZ";
  const rows = new Map<string, MetricAccumulator>();
  const push = (
    metric: string,
    value: number,
    dimensions: [string, string][] = [["total", ""]],
    samples = 1,
  ) => {
    for (const [dimension, dimensionValue] of dimensions) {
      const key = `${metric}\u0000${dimension}\u0000${dimensionValue}`;
      const current = rows.get(key) ?? { value: 0, samples: 0 };
      current.value += value;
      current.samples += samples;
      rows.set(key, current);
    }
  };
  const eventExperiments = (
    event: (typeof payload.events)[number],
  ): [string, string][] => {
    const experiments =
      event.experiments ??
      (event.experimentId && event.variant
        ? [{ id: event.experimentId, variant: event.variant }]
        : []);
    return experiments.map((item) => [
      "experiment_variant",
      `${item.id}:${item.variant}`,
    ]);
  };

  for (const event of payload.events) {
    const device = event.device ?? "unknown";
    const experimentDims = eventExperiments(event);
    if (event.type === "pageview") {
      const dims: [string, string][] = [
        ["total", ""],
        ["page_type", event.pageType ?? "other"],
        ["category", event.categoryId ?? "none"],
        ["device", device],
        ["country", country],
        ["source", event.source ?? "direct"],
        ...experimentDims,
      ];
      push("pageview", 1, dims);
      if (event.toolId) {
        push("tool_view", 1, [
          ["tool_id", event.toolId],
          ["category", event.categoryId ?? "none"],
          ...experimentDims,
        ]);
      }
    } else if (event.type === "tool_view") {
      if (!event.toolId) continue;
      push("tool_view", 1, [
        ["tool_id", event.toolId],
        ["category", event.categoryId ?? "none"],
        ...experimentDims,
      ]);
    } else if (event.type === "session_start") {
      push("session", 1, [
        ["total", ""],
        ["device", device],
        ["country", country],
        ["source", event.source ?? "direct"],
        ...experimentDims,
      ]);
    } else if (event.type === "tool_complete") {
      if (!event.toolId) continue;
      push("tool_complete", 1, [
        ["total", ""],
        ["tool_id", event.toolId],
        ["category", event.categoryId ?? "none"],
        ["device", device],
        ...experimentDims,
      ]);
    } else if (event.type === "ad_event") {
      if (
        !event.placementId ||
        !event.status ||
        !AD_EVENT_STATUSES.has(event.status)
      )
        continue;
      push("ad_event", 1, [
        ["placement_status", `${event.placementId}:${event.status}`],
        ["placement", event.placementId],
        ["status", event.status],
        ...experimentDims,
      ]);
    } else if (event.type === "consent_event") {
      const choice = event.choice ?? "unknown";
      push("consent_event", 1, [
        ["choice", choice],
        ["choice_region", `${choice}:${country}`],
      ]);
    } else if (event.type === "experiment_exposure") {
      if (!event.experimentId || !event.variant) continue;
      push("experiment_exposure", 1, [
        ["experiment_variant", `${event.experimentId}:${event.variant}`],
      ]);
    } else if (event.type === "web_vital" && event.metric) {
      const value =
        event.metric === "cls"
          ? Math.round((event.value ?? 0) * 1000)
          : Math.round(event.value ?? 0);
      const metricName =
        event.metric === "lcp"
          ? "web_vital_lcp_ms"
          : event.metric === "inp"
            ? "web_vital_inp_ms"
            : "web_vital_cls_milli";
      push(
        metricName,
        value,
        [
          ["total", ""],
          ["device", device],
          ["page_type", event.pageType ?? "other"],
          ...experimentDims,
        ],
        1,
      );
    }
  }

  // Unique and returning visitors use a random local identifier hashed with
  // SHA-256. Raw identifiers are never stored or logged.
  if (payload.visitorId) {
    const hash = await hashString(`utilora-analytics:${payload.visitorId}`);
    const prior = await env.DB.prepare(
      "SELECT 1 AS found FROM analytics_visitors WHERE visitor_hash=? AND day<? LIMIT 1",
    )
      .bind(hash, day)
      .first<{ found: number }>();
    const insert = await env.DB.prepare(
      "INSERT OR IGNORE INTO analytics_visitors(day,visitor_hash,first_seen_at) VALUES(?,?,?)",
    )
      .bind(day, hash, now)
      .run();
    const experimentDims = payload.events[0]
      ? eventExperiments(payload.events[0])
      : [];
    if (prior?.found) {
      push("returning_visitor", 1, [["total", ""], ...experimentDims]);
    }
    if (insert.meta?.changes) {
      push("unique_visitor", 1, [["total", ""], ...experimentDims]);
    }
  }

  if (rows.size > 0) {
    const statements = [...rows.entries()].map(([key, accumulator]) => {
      const [metric, dimension, dimensionValue] = key.split("\u0000");
      return env.DB.prepare(
        "INSERT INTO analytics_daily(day,metric,dimension,dimension_value,value,samples,updated_at) VALUES(?,?,?,?,?,?,?) ON CONFLICT(day,metric,dimension,dimension_value) DO UPDATE SET value=value+excluded.value, samples=samples+excluded.samples, updated_at=excluded.updated_at",
      ).bind(
        day,
        metric,
        dimension,
        dimensionValue,
        accumulator.value,
        accumulator.samples,
        now,
      );
    });
    await env.DB.batch(statements);
  }
  return new Response(
    JSON.stringify({
      accepted: payload.events.length,
      recorded: rows.size > 0,
    }),
    { status: 202, headers: { "Content-Type": "application/json" } },
  );
}

/* --------------------------- Admin read endpoints ------------------------- */

adminMonetization.get("/overview", async (c) => {
  const config = await adminConfig(c.env);
  const managed = await c.env.DB.prepare(
    "SELECT id FROM monetization_settings WHERE id=1",
  ).first<{ id: number }>();
  return c.json({
    managed: Boolean(managed),
    config,
    readiness: describeConfigReadiness(config),
    region: classifyPrivacyRegion(c.req.header("CF-IPCountry")),
    adsenseReporting: adsenseCredentialStatus(c.env),
    adapters: Object.values(AD_PROVIDER_ADAPTERS),
    futureChannels: FUTURE_MONETIZATION_CHANNELS,
    analytics: {
      cloudflareWebAnalyticsConfigured: Boolean(
        config.analytics.cloudflareWebAnalyticsToken,
      ),
      firstPartyEnabled: config.analytics.firstPartyEnabled,
    },
    adsTxtReady: Boolean(parsePublisherId(config.provider.publisherId)),
    environment: environmentFrom(c.env.MONETIZATION_ENVIRONMENT),
  });
});

adminMonetization.get("/providers", async (c) => {
  const config = await adminConfig(c.env);
  const rows =
    (await c.env.DB.prepare("SELECT * FROM ad_providers").all<ProviderRow>())
      .results ?? [];
  const managed = await c.env.DB.prepare(
    "SELECT id FROM monetization_settings WHERE id=1",
  ).first<{ id: number }>();
  return c.json({
    managed: Boolean(managed),
    providers: Object.values(AD_PROVIDER_ADAPTERS).map((adapter) => {
      const row = rows.find((item) => item.id === adapter.id);
      return {
        adapter,
        row: row
          ? {
              id: row.id,
              label: row.label,
              enabled: row.enabled === 1,
              status: row.status,
              publisherId: row.publisher_id,
              updatedAt: iso(row.updated_at),
            }
          : null,
      };
    }),
    runtimeProvider: config.provider,
    credentialStatus: adsenseCredentialStatus(c.env),
    futureChannels: FUTURE_MONETIZATION_CHANNELS,
  });
});

adminMonetization.get("/units", async (c) => {
  const config = await adminConfig(c.env);
  return c.json({
    units: Object.values(config.units),
    environment: config.environment,
  });
});

adminMonetization.get("/placements", async (c) => {
  const config = await adminConfig(c.env);
  return c.json({
    placements: config.placements,
    definitions: PLACEMENT_IDS.map((id) => PLACEMENT_REGISTRY[id]),
  });
});

adminMonetization.get("/page-rules", async (c) => {
  const config = await adminConfig(c.env);
  return c.json({ rules: config.pageRules });
});

adminMonetization.get("/category-rules", async (c) => {
  const config = await adminConfig(c.env);
  return c.json({ categoryRules: config.categoryRules });
});

adminMonetization.get("/device-rules", async (c) => {
  const config = await adminConfig(c.env);
  return c.json({ deviceRules: config.deviceRules });
});

adminMonetization.get("/experiments", async (c) => {
  const config = await adminConfig(c.env);
  return c.json({ experiments: config.experiments });
});

adminMonetization.get("/history", async (c) => {
  const rows =
    (
      await c.env.DB.prepare(
        "SELECT id,actor,action,target,summary,created_at FROM monetization_config_history ORDER BY created_at DESC LIMIT 100",
      ).all<{
        id: string;
        actor: string;
        action: string;
        target: string;
        summary: string;
        created_at: number;
      }>()
    ).results ?? [];
  return c.json({ history: rows });
});

adminMonetization.get("/performance", async (c) => {
  const daysParam = Number.parseInt(c.req.query("days") ?? "7", 10);
  const days = Math.min(
    90,
    Math.max(1, Number.isFinite(daysParam) ? daysParam : 7),
  );
  const now = new Date();
  const toDay = now.toISOString().slice(0, 10);
  const from = new Date(now.getTime() - (days - 1) * 86_400_000);
  const fromDay = from.toISOString().slice(0, 10);
  const rows =
    (
      await c.env.DB.prepare(
        "SELECT day,metric,dimension,dimension_value,value,samples FROM analytics_daily WHERE day>=? AND day<=? ORDER BY day ASC",
      )
        .bind(fromDay, toDay)
        .all<AnalyticsRow>()
    ).results ?? [];
  const sumFor = (metric: string, dimension = "total", dimensionValue = "") =>
    rows
      .filter(
        (row) =>
          row.metric === metric &&
          row.dimension === dimension &&
          row.dimension_value === dimensionValue,
      )
      .reduce((total, row) => total + (row.value ?? 0), 0);
  const breakdown = (metric: string, dimension: string) => {
    const values: Record<string, number> = {};
    for (const row of rows) {
      if (row.metric !== metric || row.dimension !== dimension) continue;
      values[row.dimension_value || "unknown"] =
        (values[row.dimension_value || "unknown"] ?? 0) + (row.value ?? 0);
    }
    return values;
  };
  const averageFor = (metric: string) => {
    const matching = rows.filter(
      (row) => row.metric === metric && row.dimension === "total",
    );
    const value = matching.reduce((total, row) => total + row.value, 0);
    const samples = matching.reduce((total, row) => total + row.samples, 0);
    return samples > 0 ? value / samples : null;
  };
  const adStatus = breakdown("ad_event", "status");
  const adRequests = adStatus.requested ?? 0;
  const adFilled = adStatus.filled ?? 0;
  const experimentMetrics: Record<string, Record<string, number>> = {};
  for (const row of rows) {
    if (row.dimension !== "experiment_variant") continue;
    const bucket = (experimentMetrics[row.dimension_value] ??= {});
    bucket[row.metric] = (bucket[row.metric] ?? 0) + (row.value ?? 0);
  }
  const trendsMap = new Map<
    string,
    {
      day: string;
      pageviews: number;
      sessions: number;
      toolCompletions: number;
    }
  >();
  for (const row of rows) {
    if (row.dimension !== "total") continue;
    const entry = trendsMap.get(row.day) ?? {
      day: row.day,
      pageviews: 0,
      sessions: 0,
      toolCompletions: 0,
    };
    if (row.metric === "pageview") entry.pageviews += row.value;
    if (row.metric === "session") entry.sessions += row.value;
    if (row.metric === "tool_complete") entry.toolCompletions += row.value;
    trendsMap.set(row.day, entry);
  }
  return c.json({
    days,
    fromDay,
    toDay,
    hasData: rows.length > 0,
    classification: "first-party-observed",
    totals: {
      pageviews: sumFor("pageview"),
      sessions: sumFor("session"),
      uniqueVisitors: sumFor("unique_visitor"),
      returningVisitors: sumFor("returning_visitor"),
      toolViews: Object.values(breakdown("tool_view", "tool_id")).reduce(
        (sum, value) => sum + value,
        0,
      ),
      toolCompletions: sumFor("tool_complete"),
      adRequestsObserved: adRequests,
      adsFilledObserved: adFilled,
      consentEvents: Object.values(breakdown("consent_event", "choice")).reduce(
        (sum, value) => sum + value,
        0,
      ),
    },
    breakdowns: {
      byCategory: breakdown("pageview", "category"),
      byCountry: breakdown("pageview", "country"),
      byDevice: breakdown("pageview", "device"),
      bySource: breakdown("pageview", "source"),
      byPageType: breakdown("pageview", "page_type"),
      byTool: breakdown("tool_view", "tool_id"),
      byToolCompletion: breakdown("tool_complete", "tool_id"),
      byPlacementStatus: breakdown("ad_event", "placement_status"),
      byAdStatus: adStatus,
      byConsentChoice: breakdown("consent_event", "choice"),
      byConsentRegion: breakdown("consent_event", "choice_region"),
    },
    experimentMetrics,
    trends: [...trendsMap.values()].sort((a, b) => a.day.localeCompare(b.day)),
    webVitals: {
      lcpMs: averageFor("web_vital_lcp_ms"),
      inpMs: averageFor("web_vital_inp_ms"),
      cls: (() => {
        const milli = averageFor("web_vital_cls_milli");
        return milli === null ? null : milli / 1000;
      })(),
    },
    adObservation: {
      requested: adRequests,
      filled: adFilled,
      unfilled: adStatus.unfilled ?? 0,
      failed: adStatus.failed ?? 0,
      blocked: adStatus.blocked ?? 0,
      observedFillRate:
        adRequests > 0 ? Math.min(1, adFilled / adRequests) : null,
      note: "Client-observed lifecycle events only. Revenue is reported separately from AdSense when credentials are configured.",
    },
    note:
      rows.length === 0
        ? "No first-party analytics events have been collected for this range. No data is fabricated."
        : "First-party aggregate analytics only; no raw page paths, inputs, file contents or IP addresses are stored.",
    generatedAt: new Date().toISOString(),
  });
});

/* ----------------------- Admin revenue reporting -------------------------- */

type RevenuePayload = {
  configured: boolean;
  ok?: boolean;
  code?: string;
  classification: string;
  range?: string;
  dimensions?: string[];
  metricsRequested?: string[];
  report?: ReturnType<typeof parseAdsenseReport>;
  fetchedAt?: string;
  cached?: boolean;
  missing?: string[];
  message?: string;
  status?: number;
};

async function fetchAdsenseRevenueReport(
  c: { env: Bindings },
  range: string,
  dimensionKey: string,
  refresh: boolean,
): Promise<RevenuePayload> {
  const env = c.env;
  const config = await adminConfig(env);
  const publisher =
    parsePublisherId(env.ADSENSE_PUBLISHER_ID) ??
    parsePublisherId(config.provider.publisherId);
  const missing: string[] = [];
  if (!publisher) missing.push("ADSENSE_PUBLISHER_ID");
  if (!env.ADSENSE_OAUTH_CLIENT_ID) missing.push("ADSENSE_OAUTH_CLIENT_ID");
  if (!env.ADSENSE_OAUTH_CLIENT_SECRET)
    missing.push("ADSENSE_OAUTH_CLIENT_SECRET");
  if (!env.ADSENSE_REFRESH_TOKEN) missing.push("ADSENSE_REFRESH_TOKEN");
  if (missing.length > 0) {
    return {
      configured: false,
      ok: false,
      code: "ADSENSE_REPORTING_NOT_CONFIGURED",
      classification: "unavailable",
      missing,
      message:
        "Google AdSense reporting credentials are not configured. No revenue figures are shown or fabricated.",
    };
  }
  const accountId = reportingPublisherId(publisher);
  if (!accountId) {
    return {
      configured: false,
      ok: false,
      code: "ADSENSE_REPORTING_NOT_CONFIGURED",
      classification: "unavailable",
      message: "The configured AdSense publisher ID is invalid.",
    };
  }
  const dateRangeKey = isAdsenseDateRangeKey(range) ? range : "30d";
  const dateRange = ADSENSE_DATE_RANGES[dateRangeKey];
  const dimensionMap: Record<
    string,
    { dimensions: string[]; orderBy: string[] }
  > = {
    date: { dimensions: ["DATE"], orderBy: ["+DATE"] },
    country: { dimensions: ["COUNTRY_NAME"], orderBy: ["-ESTIMATED_EARNINGS"] },
    device: {
      dimensions: ["PLATFORM_TYPE_NAME"],
      orderBy: ["-ESTIMATED_EARNINGS"],
    },
    ad_unit: { dimensions: ["AD_UNIT_NAME"], orderBy: ["-ESTIMATED_EARNINGS"] },
    format: {
      dimensions: ["AD_FORMAT_NAME"],
      orderBy: ["-ESTIMATED_EARNINGS"],
    },
    overview: { dimensions: [], orderBy: [] },
  };
  const selected = dimensionMap[dimensionKey] ?? dimensionMap.date!;
  const metrics = [...ADSENSE_REPORT_METRICS];
  const cacheKey = `${accountId}:${dateRange}:${selected.dimensions.join(",")}:${metrics.join(",")}`;
  const cachedRow = await env.DB.prepare(
    "SELECT payload_json,fetched_at,expires_at FROM monetization_revenue_cache WHERE cache_key=?",
  )
    .bind(cacheKey)
    .first<{ payload_json: string; fetched_at: number; expires_at: number }>();
  if (!refresh && cachedRow && cachedRow.expires_at > Date.now()) {
    const parsed = parseJsonValue(cachedRow.payload_json, null);
    if (parsed && typeof parsed === "object") {
      return { ...(parsed as RevenuePayload), cached: true };
    }
  }

  let accessToken: string | null = null;
  try {
    const tokenResponse = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: env.ADSENSE_OAUTH_CLIENT_ID!,
        client_secret: env.ADSENSE_OAUTH_CLIENT_SECRET!,
        refresh_token: env.ADSENSE_REFRESH_TOKEN!,
        grant_type: "refresh_token",
      }),
    });
    if (!tokenResponse.ok) {
      return {
        configured: true,
        ok: false,
        code: "ADSENSE_AUTH_FAILED",
        classification: "unavailable",
        status: tokenResponse.status,
        message:
          "Google OAuth token exchange failed. Check the AdSense reporting credentials and refresh token.",
      };
    }
    const tokenJson = (await tokenResponse.json().catch(() => null)) as {
      access_token?: unknown;
    } | null;
    if (typeof tokenJson?.access_token !== "string") {
      return {
        configured: true,
        ok: false,
        code: "ADSENSE_AUTH_FAILED",
        classification: "unavailable",
        message: "Google OAuth token exchange returned no access token.",
      };
    }
    accessToken = tokenJson.access_token;
  } catch {
    return {
      configured: true,
      ok: false,
      code: "ADSENSE_AUTH_FAILED",
      classification: "unavailable",
      message: "Google OAuth token endpoint was unreachable.",
    };
  }

  try {
    const url = adsenseReportUrl({
      accountId,
      dateRange,
      dimensions: selected.dimensions,
      metrics,
      orderBy: selected.orderBy,
    });
    const reportResponse = await fetch(url, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    if (!reportResponse.ok) {
      return {
        configured: true,
        ok: false,
        code: "ADSENSE_REPORT_FAILED",
        classification: "unavailable",
        status: reportResponse.status,
        message:
          "AdSense reporting API request failed. No revenue data is shown.",
      };
    }
    const raw = await reportResponse.json().catch(() => null);
    const report = parseAdsenseReport(raw);
    const payload: RevenuePayload = {
      configured: true,
      ok: true,
      classification: "provider-reported-estimated",
      range: dateRangeKey,
      dimensions: selected.dimensions,
      metricsRequested: metrics,
      report,
      fetchedAt: new Date().toISOString(),
      cached: false,
      message:
        "ESTIMATED_EARNINGS is provider-reported estimated earnings, not a finalized payment. Rows without activity may be omitted by AdSense.",
    };
    const expiresAt = Date.now() + 10 * 60 * 1000;
    await env.DB.prepare(
      "INSERT INTO monetization_revenue_cache(cache_key,payload_json,fetched_at,expires_at) VALUES(?,?,?,?) ON CONFLICT(cache_key) DO UPDATE SET payload_json=excluded.payload_json, fetched_at=excluded.fetched_at, expires_at=excluded.expires_at",
    )
      .bind(cacheKey, JSON.stringify(payload), Date.now(), expiresAt)
      .run();
    return payload;
  } catch {
    return {
      configured: true,
      ok: false,
      code: "ADSENSE_REPORT_FAILED",
      classification: "unavailable",
      message:
        "AdSense reporting API was unreachable. No revenue data is shown.",
    };
  }
}

adminMonetization.get("/revenue", async (c) => {
  const range = c.req.query("range") ?? "30d";
  const dimension = c.req.query("dimension") ?? "date";
  const refresh = c.req.query("refresh") === "1";
  const payload = await fetchAdsenseRevenueReport(c, range, dimension, refresh);
  return c.json(payload);
});

/* ----------------------------- Admin mutations ---------------------------- */

const providerSchema = z.object({
  enabled: z.boolean(),
  status: z.enum(["pending", "approved", "rejected", "paused"]),
  publisherId: z.string().trim().max(60).nullable().optional(),
  label: z.string().trim().min(1).max(80).optional(),
});

adminMonetization.post("/providers/:id", async (c) => {
  const id = c.req.param("id");
  const adapter = getAdProviderAdapter(id);
  if (!adapter) return invalid("Unknown advertising provider.");
  const parsed = providerSchema.safeParse(await readJson(c));
  if (!parsed.success) return invalid();
  const body = parsed.data;
  if (body.enabled && !adapter.implemented)
    return invalid(
      "This provider adapter is not implemented and cannot be enabled.",
    );
  let publisherId: string | null = null;
  if (body.publisherId) {
    publisherId = parsePublisherId(body.publisherId);
    if (!publisherId)
      return invalid("Publisher ID must be ca-pub- followed by 16 digits.");
  }
  const now = Date.now();
  await ensureSettingsRow(c.env.DB, c.env, now);
  const environment = environmentFrom(c.env.MONETIZATION_ENVIRONMENT);
  if (id === "placeholder" && body.enabled && environment !== "development")
    return invalid("Development placeholders are only allowed in development.");
  await c.env.DB.prepare(
    "INSERT INTO ad_providers(id,label,enabled,status,publisher_id,config_json,updated_at) VALUES(?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET label=excluded.label, enabled=excluded.enabled, status=excluded.status, publisher_id=excluded.publisher_id, updated_at=excluded.updated_at",
  )
    .bind(
      id,
      body.label ?? adapter.label,
      body.enabled ? 1 : 0,
      body.status,
      publisherId,
      "{}",
      now,
    )
    .run();
  await touchSettings(c.env.DB, now);
  await recordChange(
    c.env.DB,
    "provider.update",
    id,
    {
      enabled: body.enabled,
      status: body.status,
      publisherConfigured: Boolean(publisherId),
    },
    now,
  );
  return c.json({
    id,
    enabled: body.enabled,
    status: body.status,
    publisherId,
  });
});

adminMonetization.post("/settings", async (c) => {
  const parsed = z
    .object({ enabled: z.boolean() })
    .safeParse(await readJson(c));
  if (!parsed.success) return invalid();
  const now = Date.now();
  await ensureSettingsRow(c.env.DB, c.env, now);
  await c.env.DB.prepare(
    "UPDATE monetization_settings SET enabled=?, updated_at=? WHERE id=1",
  )
    .bind(parsed.data.enabled ? 1 : 0, now)
    .run();
  await recordChange(
    c.env.DB,
    "settings.enabled",
    "master",
    { enabled: parsed.data.enabled },
    now,
  );
  return c.json({ enabled: parsed.data.enabled });
});

const autoAdsSchema = z.object({
  enabled: z.boolean(),
  anchor: z.boolean(),
  vignette: z.boolean(),
  sideRail: z.boolean(),
  inPage: z.boolean(),
  multiplex: z.boolean(),
  adIntents: z.boolean(),
  frequencyHintSeconds: z.number().int().min(30).max(3600).nullable(),
});

adminMonetization.post("/settings/auto-ads", async (c) => {
  const parsed = autoAdsSchema.safeParse(await readJson(c));
  if (!parsed.success) return invalid();
  const body = parsed.data;
  const now = Date.now();
  await ensureSettingsRow(c.env.DB, c.env, now);
  await c.env.DB.prepare(
    "UPDATE monetization_settings SET auto_ads_enabled=?, auto_ads_anchor=?, auto_ads_vignette=?, auto_ads_side_rail=?, auto_ads_in_page=?, auto_ads_multiplex=?, auto_ads_ad_intents=?, frequency_hint_seconds=?, updated_at=? WHERE id=1",
  )
    .bind(
      body.enabled ? 1 : 0,
      body.anchor ? 1 : 0,
      body.vignette ? 1 : 0,
      body.sideRail ? 1 : 0,
      body.inPage ? 1 : 0,
      body.multiplex ? 1 : 0,
      body.adIntents ? 1 : 0,
      body.frequencyHintSeconds,
      now,
    )
    .run();
  await recordChange(c.env.DB, "settings.auto_ads", "auto_ads", body, now);
  return c.json({ autoAds: body });
});

const privacySettingsSchema = z
  .object({
    cmpProvider: z.enum(["utilora", "google-funding-choices", "external"]),
    cmpScriptUrl: z.string().trim().max(500).nullable(),
    requireCertifiedCmp: z.boolean(),
    cloudflareWebAnalyticsToken: z.string().trim().max(128).nullable(),
    firstPartyAnalytics: z.boolean(),
  })
  .superRefine((value, ctx) => {
    if (value.cmpScriptUrl && !parseSafeHttpsUrl(value.cmpScriptUrl)) {
      ctx.addIssue({
        code: "custom",
        path: ["cmpScriptUrl"],
        message: "CMP script URL must be an https URL.",
      });
    }
    if (
      value.cmpProvider !== "utilora" &&
      !parseSafeHttpsUrl(value.cmpScriptUrl)
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["cmpScriptUrl"],
        message: "External CMP providers require an https script URL.",
      });
    }
    if (
      value.cloudflareWebAnalyticsToken &&
      !/^[A-Za-z0-9_-]{8,128}$/.test(value.cloudflareWebAnalyticsToken)
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["cloudflareWebAnalyticsToken"],
        message: "Cloudflare Web Analytics token format is invalid.",
      });
    }
  });

adminMonetization.post("/settings/privacy", async (c) => {
  const parsed = privacySettingsSchema.safeParse(await readJson(c));
  if (!parsed.success) return invalid("Privacy settings are invalid.");
  const body = parsed.data;
  const now = Date.now();
  await ensureSettingsRow(c.env.DB, c.env, now);
  await c.env.DB.prepare(
    "UPDATE monetization_settings SET cmp_provider=?, cmp_script_url=?, require_certified_cmp=?, cf_analytics_token=?, first_party_analytics=?, updated_at=? WHERE id=1",
  )
    .bind(
      body.cmpProvider,
      parseSafeHttpsUrl(body.cmpScriptUrl),
      body.requireCertifiedCmp ? 1 : 0,
      body.cloudflareWebAnalyticsToken || null,
      body.firstPartyAnalytics ? 1 : 0,
      now,
    )
    .run();
  await recordChange(
    c.env.DB,
    "settings.privacy",
    "privacy",
    {
      cmpProvider: body.cmpProvider,
      cmpScriptUrlConfigured: Boolean(body.cmpScriptUrl),
      requireCertifiedCmp: body.requireCertifiedCmp,
      cloudflareAnalyticsConfigured: Boolean(body.cloudflareWebAnalyticsToken),
      firstPartyAnalytics: body.firstPartyAnalytics,
    },
    now,
  );
  return c.json({ saved: true });
});

const unitSchema = z.object({
  slotId: z.string().trim().max(30).nullable(),
  layoutKey: z.string().trim().max(80).nullable(),
  responsive: z.boolean(),
  enabled: z.boolean(),
  label: z.string().trim().min(1).max(80).optional(),
  reservedHeightDesktop: z.number().int().min(80).max(900),
  reservedHeightMobile: z.number().int().min(80).max(600),
  providerId: z.enum(["adsense", "placeholder"]).optional(),
});

adminMonetization.post("/units/:id", async (c) => {
  const unitId = c.req.param("id");
  const placementId = PLACEMENT_IDS.find(
    (id) => PLACEMENT_REGISTRY[id].unitId === unitId,
  );
  if (!placementId) return invalid("Unknown advertisement unit.");
  const parsed = unitSchema.safeParse(await readJson(c));
  if (!parsed.success) return invalid();
  const body = parsed.data;
  const environment = environmentFrom(c.env.MONETIZATION_ENVIRONMENT);
  const providerId: AdProviderId = body.providerId ?? "adsense";
  if (providerId === "placeholder" && environment !== "development")
    return invalid("Placeholder units are only allowed in development.");
  const slotId = body.slotId ? parseAdSlotId(body.slotId) : null;
  if (body.slotId && !slotId)
    return invalid("Ad unit slot ID must be 6–20 digits.");
  if (providerId === "adsense" && !slotId && body.enabled) {
    // Saving an enabled AdSense unit without a slot is allowed while setting
    // up, but it will never serve until a valid slot is present.
  }
  const layoutKey = body.layoutKey ? parseLayoutKey(body.layoutKey) : null;
  if (body.layoutKey && !layoutKey)
    return invalid("Layout key format is invalid.");
  const now = Date.now();
  await ensureSettingsRow(c.env.DB, c.env, now);
  const definition = PLACEMENT_REGISTRY[placementId];
  await c.env.DB.prepare(
    "INSERT INTO ad_units(id,placement_id,provider_id,label,slot_id,format,layout_key,responsive,enabled,reserved_height_desktop,reserved_height_mobile,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET provider_id=excluded.provider_id, label=excluded.label, slot_id=excluded.slot_id, layout_key=excluded.layout_key, responsive=excluded.responsive, enabled=excluded.enabled, reserved_height_desktop=excluded.reserved_height_desktop, reserved_height_mobile=excluded.reserved_height_mobile, updated_at=excluded.updated_at",
  )
    .bind(
      unitId,
      placementId,
      providerId,
      body.label ?? definition.label,
      providerId === "placeholder" ? null : slotId,
      definition.format,
      layoutKey,
      body.responsive ? 1 : 0,
      body.enabled ? 1 : 0,
      body.reservedHeightDesktop,
      body.reservedHeightMobile,
      now,
    )
    .run();
  await touchSettings(c.env.DB, now);
  await recordChange(
    c.env.DB,
    "unit.update",
    unitId,
    {
      enabled: body.enabled,
      slotConfigured: Boolean(slotId),
      providerId,
      responsive: body.responsive,
    },
    now,
  );
  return c.json({ id: unitId, saved: true });
});

const placementSchema = z.object({
  enabled: z.boolean(),
  desktopEnabled: z.boolean(),
  tabletEnabled: z.boolean(),
  mobileEnabled: z.boolean(),
  minViewportWidth: z.number().int().min(0).max(4000),
  minContentLength: z.number().int().min(0).max(100000),
  maxPerPage: z.number().int().min(0).max(5),
});

adminMonetization.post("/placements/:id", async (c) => {
  const placementId = c.req.param("id") as PlacementId;
  if (!PLACEMENT_IDS.includes(placementId))
    return invalid("Unknown placement.");
  const parsed = placementSchema.safeParse(await readJson(c));
  if (!parsed.success) return invalid();
  const body = parsed.data;
  const now = Date.now();
  await ensureSettingsRow(c.env.DB, c.env, now);
  await c.env.DB.prepare(
    "INSERT INTO ad_placements(id,enabled,desktop_enabled,tablet_enabled,mobile_enabled,min_viewport,min_content_chars,max_per_page,updated_at) VALUES(?,?,?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET enabled=excluded.enabled, desktop_enabled=excluded.desktop_enabled, tablet_enabled=excluded.tablet_enabled, mobile_enabled=excluded.mobile_enabled, min_viewport=excluded.min_viewport, min_content_chars=excluded.min_content_chars, max_per_page=excluded.max_per_page, updated_at=excluded.updated_at",
  )
    .bind(
      placementId,
      body.enabled ? 1 : 0,
      body.desktopEnabled ? 1 : 0,
      body.tabletEnabled ? 1 : 0,
      body.mobileEnabled ? 1 : 0,
      body.minViewportWidth,
      body.minContentLength,
      body.maxPerPage,
      now,
    )
    .run();
  await touchSettings(c.env.DB, now);
  await recordChange(c.env.DB, "placement.update", placementId, body, now);
  return c.json({ id: placementId, saved: true });
});

const pageRuleSchema = z.object({
  pattern: z.string().trim().min(1).max(160),
  reason: z.string().trim().max(160).nullable().optional(),
});

adminMonetization.post("/page-rules", async (c) => {
  const parsed = pageRuleSchema.safeParse(await readJson(c));
  if (!parsed.success) return invalid();
  const patternError = validatePageRulePattern(parsed.data.pattern);
  if (patternError) return invalid(patternError);
  const now = Date.now();
  await ensureSettingsRow(c.env.DB, c.env, now);
  const existing = await c.env.DB.prepare(
    "SELECT id FROM ad_page_rules WHERE pattern=?",
  )
    .bind(parsed.data.pattern)
    .first<{ id: string }>();
  if (existing) return invalid("That page rule already exists.");
  const id = `rule_${crypto.randomUUID().slice(0, 8)}`;
  await c.env.DB.prepare(
    "INSERT INTO ad_page_rules(id,pattern,mode,reason,created_at,updated_at) VALUES(?,?,?,?,?,?)",
  )
    .bind(
      id,
      parsed.data.pattern,
      "exclude",
      parsed.data.reason ?? null,
      now,
      now,
    )
    .run();
  await touchSettings(c.env.DB, now);
  await recordChange(
    c.env.DB,
    "page_rule.create",
    id,
    { pattern: parsed.data.pattern },
    now,
  );
  return c.json({ id, pattern: parsed.data.pattern });
});

adminMonetization.post("/page-rules/:id/delete", async (c) => {
  const id = c.req.param("id");
  if (!/^[a-z0-9_-]{1,60}$/.test(id)) return invalid();
  const now = Date.now();
  const existing = await c.env.DB.prepare(
    "SELECT pattern FROM ad_page_rules WHERE id=?",
  )
    .bind(id)
    .first<{ pattern: string }>();
  if (!existing)
    return new Response(JSON.stringify({ error: { code: "NOT_FOUND" } }), {
      status: 404,
      headers: { "Content-Type": "application/json" },
    });
  await c.env.DB.prepare("DELETE FROM ad_page_rules WHERE id=?").bind(id).run();
  await touchSettings(c.env.DB, now);
  await recordChange(
    c.env.DB,
    "page_rule.delete",
    id,
    { pattern: existing.pattern },
    now,
  );
  return c.json({ id, deleted: true });
});

const categoryRuleSchema = z.object({
  enabled: z.boolean(),
  maxPlacements: z.number().int().min(0).max(8).nullable(),
  allowedPlacements: z
    .array(z.enum(PLACEMENT_IDS as [PlacementId, ...PlacementId[]]))
    .nullable(),
});

adminMonetization.post("/category-rules/:categoryId", async (c) => {
  const categoryId = c.req.param("categoryId");
  if (!categories.some((category) => category.id === categoryId))
    return invalid("Unknown category.");
  const parsed = categoryRuleSchema.safeParse(await readJson(c));
  if (!parsed.success) return invalid();
  const body = parsed.data;
  const now = Date.now();
  await ensureSettingsRow(c.env.DB, c.env, now);
  await c.env.DB.prepare(
    "INSERT INTO ad_category_rules(category_id,enabled,max_placements,allowed_placements_json,updated_at) VALUES(?,?,?,?,?) ON CONFLICT(category_id) DO UPDATE SET enabled=excluded.enabled, max_placements=excluded.max_placements, allowed_placements_json=excluded.allowed_placements_json, updated_at=excluded.updated_at",
  )
    .bind(
      categoryId,
      body.enabled ? 1 : 0,
      body.maxPlacements,
      body.allowedPlacements ? JSON.stringify(body.allowedPlacements) : null,
      now,
    )
    .run();
  await touchSettings(c.env.DB, now);
  await recordChange(c.env.DB, "category_rule.update", categoryId, body, now);
  return c.json({ categoryId, saved: true });
});

const deviceRuleSchema = z.object({
  enabled: z.boolean(),
  anchorEnabled: z.boolean(),
  sidebarEnabled: z.boolean(),
  maxPlacements: z.number().int().min(0).max(8),
});

adminMonetization.post("/device-rules/:device", async (c) => {
  const device = c.req.param("device") as AdDevice;
  if (device !== "desktop" && device !== "tablet" && device !== "mobile")
    return invalid("Unknown device.");
  const parsed = deviceRuleSchema.safeParse(await readJson(c));
  if (!parsed.success) return invalid();
  const body = parsed.data;
  if ((device === "mobile" || device === "tablet") && body.sidebarEnabled)
    return invalid("Sidebars are desktop-only.");
  const now = Date.now();
  await ensureSettingsRow(c.env.DB, c.env, now);
  await c.env.DB.prepare(
    "INSERT INTO ad_device_rules(device,enabled,anchor_enabled,sidebar_enabled,max_placements,updated_at) VALUES(?,?,?,?,?,?) ON CONFLICT(device) DO UPDATE SET enabled=excluded.enabled, anchor_enabled=excluded.anchor_enabled, sidebar_enabled=excluded.sidebar_enabled, max_placements=excluded.max_placements, updated_at=excluded.updated_at",
  )
    .bind(
      device,
      body.enabled ? 1 : 0,
      body.anchorEnabled ? 1 : 0,
      body.sidebarEnabled ? 1 : 0,
      body.maxPlacements,
      now,
    )
    .run();
  await touchSettings(c.env.DB, now);
  await recordChange(c.env.DB, "device_rule.update", device, body, now);
  return c.json({ device, saved: true });
});

const experimentInputSchema = z.object({
  name: z.string().trim().min(1).max(120),
  status: z.enum(["draft", "running", "paused", "completed"]),
  placementId: z.enum(PLACEMENT_IDS as [PlacementId, ...PlacementId[]]),
  trafficPercent: z.number().int().min(0).max(100),
  variants: z
    .array(
      z.object({
        id: z.string().trim().min(1).max(40),
        label: z.string().trim().min(1).max(80),
        weight: z.number().min(0.01).max(100),
        overrides: z
          .object({
            enabled: z.boolean().optional(),
            unitId: z.string().trim().max(60).optional(),
            maxPerPage: z.number().int().min(0).max(3).optional(),
          })
          .optional(),
      }),
    )
    .min(1)
    .max(6),
  metrics: z.array(z.string().trim().min(1).max(80)).min(1).max(20),
});

async function saveExperiment(
  c: { env: Bindings; req: { json: () => Promise<unknown> } },
  id: string,
) {
  if (!/^[a-z0-9_-]{2,60}$/.test(id)) return invalid("Invalid experiment id.");
  const parsed = experimentInputSchema.safeParse(await readJson(c));
  if (!parsed.success) return invalid();
  const experiment: MonetizationExperiment = {
    id,
    ...parsed.data,
  };
  const errors = validateExperiment(experiment);
  if (errors.length > 0) return invalid(errors.join(" "));
  const now = Date.now();
  await ensureSettingsRow(c.env.DB, c.env, now);
  const existing = await c.env.DB.prepare(
    "SELECT created_at FROM ad_experiments WHERE id=?",
  )
    .bind(id)
    .first<{ created_at: number }>();
  await c.env.DB.prepare(
    "INSERT INTO ad_experiments(id,name,status,placement_id,traffic_percent,variants_json,metrics_json,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET name=excluded.name, status=excluded.status, placement_id=excluded.placement_id, traffic_percent=excluded.traffic_percent, variants_json=excluded.variants_json, metrics_json=excluded.metrics_json, updated_at=excluded.updated_at",
  )
    .bind(
      id,
      experiment.name,
      experiment.status,
      experiment.placementId,
      experiment.trafficPercent,
      JSON.stringify(experiment.variants),
      JSON.stringify(experiment.metrics),
      existing?.created_at ?? now,
      now,
    )
    .run();
  await touchSettings(c.env.DB, now);
  await recordChange(
    c.env.DB,
    "experiment.save",
    id,
    {
      status: experiment.status,
      placementId: experiment.placementId,
      trafficPercent: experiment.trafficPercent,
      variants: experiment.variants.map((variant) => variant.id),
    },
    now,
  );
  return new Response(JSON.stringify({ id, experiment }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
}

adminMonetization.post("/experiments", async (c) => {
  const body = (await readJson(c)) as { id?: unknown } | null;
  if (!body || typeof body.id !== "string")
    return invalid("An experiment id is required.");
  return saveExperiment(c, body.id);
});

adminMonetization.post("/experiments/:id", async (c) =>
  saveExperiment(c, c.req.param("id")),
);

adminMonetization.post("/experiments/:id/status", async (c) => {
  const id = c.req.param("id");
  if (!/^[a-z0-9_-]{2,60}$/.test(id)) return invalid("Invalid experiment id.");
  const parsed = z
    .object({ status: z.enum(["draft", "running", "paused", "completed"]) })
    .safeParse(await readJson(c));
  if (!parsed.success) return invalid();
  const now = Date.now();
  const existing = await c.env.DB.prepare(
    "SELECT id FROM ad_experiments WHERE id=?",
  )
    .bind(id)
    .first<{ id: string }>();
  if (!existing)
    return new Response(JSON.stringify({ error: { code: "NOT_FOUND" } }), {
      status: 404,
      headers: { "Content-Type": "application/json" },
    });
  await c.env.DB.prepare(
    "UPDATE ad_experiments SET status=?, updated_at=? WHERE id=?",
  )
    .bind(parsed.data.status, now, id)
    .run();
  await touchSettings(c.env.DB, now);
  await recordChange(c.env.DB, "experiment.status", id, parsed.data, now);
  return c.json({ id, status: parsed.data.status });
});

/* ---------------------------- Shared helpers ------------------------------ */

export function buildEnvFallbackConfig(
  env: Record<string, string | undefined>,
): MonetizationConfig {
  return buildEnvMonetizationConfig({
    environment: env.NEXT_PUBLIC_MONETIZATION_ENV,
    nodeEnv: env.NODE_ENV,
    adsEnabled: env.NEXT_PUBLIC_ADS_ENABLED,
    adsenseClient: env.NEXT_PUBLIC_ADSENSE_CLIENT,
    placeholder: env.NEXT_PUBLIC_ADS_DEV_PLACEHOLDER,
    slots: {
      homepage_between_sections:
        env.NEXT_PUBLIC_ADSENSE_SLOT_HOMEPAGE ??
        env.NEXT_PUBLIC_ADSENSE_SLOT_DISPLAY,
      category_infeed: env.NEXT_PUBLIC_ADSENSE_SLOT_CATEGORY,
      category_desktop_sidebar:
        env.NEXT_PUBLIC_ADSENSE_SLOT_CATEGORY_SIDEBAR ??
        env.NEXT_PUBLIC_ADSENSE_SLOT_SIDEBAR,
      category_below_content: env.NEXT_PUBLIC_ADSENSE_SLOT_CATEGORY_BELOW,
      tool_desktop_sidebar: env.NEXT_PUBLIC_ADSENSE_SLOT_SIDEBAR,
      tool_below_result: env.NEXT_PUBLIC_ADSENSE_SLOT_IN_CONTENT,
      tool_related_content: env.NEXT_PUBLIC_ADSENSE_SLOT_RELATED,
      article_incontent: env.NEXT_PUBLIC_ADSENSE_SLOT_ARTICLE,
      article_end: env.NEXT_PUBLIC_ADSENSE_SLOT_ARTICLE_END,
      mobile_anchor: env.NEXT_PUBLIC_ADSENSE_SLOT_ANCHOR,
    },
    autoAdsEnabled: env.NEXT_PUBLIC_ADSENSE_AUTO_ADS,
    autoAdsAnchor: env.NEXT_PUBLIC_ADSENSE_AUTO_ANCHOR,
    autoAdsVignette: env.NEXT_PUBLIC_ADSENSE_AUTO_VIGNETTE,
    autoAdsSideRail: env.NEXT_PUBLIC_ADSENSE_AUTO_SIDE_RAIL,
    autoAdsInPage: env.NEXT_PUBLIC_ADSENSE_AUTO_IN_PAGE,
    autoAdsMultiplex: env.NEXT_PUBLIC_ADSENSE_AUTO_MULTIPLEX,
    autoAdsAdIntents: env.NEXT_PUBLIC_ADSENSE_AUTO_AD_INTENTS,
    autoAdsFrequencyHint: env.NEXT_PUBLIC_ADSENSE_AUTO_FREQUENCY_HINT,
    cmpProvider: env.NEXT_PUBLIC_CMP_PROVIDER,
    cmpScriptUrl: env.NEXT_PUBLIC_CMP_SCRIPT_URL,
    requireCertifiedCmp: env.NEXT_PUBLIC_CMP_REQUIRE_CERTIFIED,
    cfWebAnalyticsToken: env.NEXT_PUBLIC_CF_WEB_ANALYTICS_TOKEN,
    firstPartyAnalytics: env.NEXT_PUBLIC_FIRST_PARTY_ANALYTICS,
  });
}

export { AD_PROVIDER_IDS };
