import {
  buildEnvMonetizationConfig,
  classifyPrivacyRegion,
  createDefaultMonetizationConfig,
  sanitizePublicMonetizationConfig,
  type MonetizationConfig,
  type PrivacyRegion,
} from "@utilora/product-infrastructure";

export type PublicConfigResponse = {
  config: MonetizationConfig;
  region: PrivacyRegion;
  managed: boolean;
  runtimeEnabled: boolean;
  source: "env" | "runtime";
};

function envConfig(): MonetizationConfig {
  const env = process.env;
  return buildEnvMonetizationConfig({
    environment:
      env.NEXT_PUBLIC_MONETIZATION_ENV ?? env.NEXT_PUBLIC_APP_ENV ?? undefined,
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
    runtimeConfig: env.NEXT_PUBLIC_MONETIZATION_RUNTIME_CONFIG,
  });
}

export function runtimeConfigEnabled(): boolean {
  return process.env.NEXT_PUBLIC_MONETIZATION_RUNTIME_CONFIG === "true";
}

export function initialWebMonetizationConfig(): MonetizationConfig {
  return envConfig();
}

function regionFromHeaders(headers: Headers): PrivacyRegion {
  const override = (process.env.UTILORA_PRIVACY_REGION ?? "").trim();
  if (
    override === "eea" ||
    override === "uk" ||
    override === "switzerland" ||
    override === "us" ||
    override === "global"
  )
    return override;
  const header =
    headers.get("cf-ipcountry") ??
    headers.get("CF-IPCountry") ??
    headers.get("x-utilora-country") ??
    headers.get("X-Utilora-Country");
  return classifyPrivacyRegion(header);
}

async function fetchRuntimeConfig(): Promise<{
  config: MonetizationConfig;
  region: PrivacyRegion | null;
} | null> {
  const base = (
    process.env.UTILORA_API_URL ??
    process.env.NEXT_PUBLIC_API_URL ??
    "http://localhost:8787"
  ).replace(/\/$/, "");
  try {
    const response = await fetch(`${base}/api/v1/monetization/config`, {
      cache: "no-store",
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(1500),
    });
    if (!response.ok) return null;
    const body = (await response.json()) as {
      configured?: unknown;
      config?: unknown;
      region?: unknown;
    };
    if (body.configured !== true || !body.config) return null;
    const environment =
      typeof (body.config as { environment?: unknown }).environment === "string"
        ? ((body.config as { environment: string }).environment as
            "development" | "staging" | "production")
        : "production";
    const fallback = createDefaultMonetizationConfig(environment);
    const config = sanitizePublicMonetizationConfig(body.config, fallback);
    const region =
      body.region === "eea" ||
      body.region === "uk" ||
      body.region === "switzerland" ||
      body.region === "us" ||
      body.region === "global"
        ? body.region
        : null;
    return { config, region };
  } catch {
    return null;
  }
}

export async function getPublicMonetizationConfigForRequest(
  headers: Headers,
): Promise<PublicConfigResponse> {
  const fallback = envConfig();
  const headerRegion = regionFromHeaders(headers);
  if (runtimeConfigEnabled()) {
    const runtime = await fetchRuntimeConfig();
    if (runtime) {
      return {
        config: runtime.config,
        region:
          headerRegion !== "global"
            ? headerRegion
            : (runtime.region ?? headerRegion),
        managed: true,
        runtimeEnabled: true,
        source: "runtime",
      };
    }
  }
  return {
    config: fallback,
    region: headerRegion,
    managed: fallback.managed,
    runtimeEnabled: runtimeConfigEnabled(),
    source: "env",
  };
}
