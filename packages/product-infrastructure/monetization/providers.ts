import { parsePublisherId } from "./config.ts";
import type { AdFormat, AdProviderId } from "./types.ts";

export type AdProviderAdapter = {
  id: AdProviderId;
  label: string;
  description: string;
  implemented: boolean;
  primary: boolean;
  requiresPublisherId: boolean;
  allowedEnvironments: ("development" | "staging" | "production")[];
  formats: AdFormat[];
  supportsAutoAds: boolean;
  supportsConsentMode: boolean;
  docsUrl: string | null;
  validatePublisherId: (value: string | null | undefined) => string | null;
};

export const AD_PROVIDER_ADAPTERS: Record<AdProviderId, AdProviderAdapter> = {
  adsense: {
    id: "adsense",
    label: "Google AdSense",
    description:
      "Primary provider. Official adsbygoogle.js loader, responsive display, in-article, in-feed, sidebar and optional anchor units.",
    implemented: true,
    primary: true,
    requiresPublisherId: true,
    allowedEnvironments: ["development", "staging", "production"],
    formats: [
      "responsive-display",
      "in-content",
      "in-feed",
      "sidebar",
      "anchor",
    ],
    supportsAutoAds: true,
    supportsConsentMode: true,
    docsUrl: "https://support.google.com/adsense/answer/9274634",
    validatePublisherId: parsePublisherId,
  },
  placeholder: {
    id: "placeholder",
    label: "Development placeholder",
    description:
      "Local layout preview for development only. Never loads a provider script and never creates ad impressions.",
    implemented: true,
    primary: false,
    requiresPublisherId: false,
    allowedEnvironments: ["development"],
    formats: [
      "responsive-display",
      "in-content",
      "in-feed",
      "sidebar",
      "anchor",
    ],
    supportsAutoAds: false,
    supportsConsentMode: false,
    docsUrl: null,
    validatePublisherId: () => null,
  },
  direct: {
    id: "direct",
    label: "Direct sponsorships & future networks",
    description:
      "Extensible adapter placeholder for direct sponsorships and future advertising networks. Not implemented; cannot serve ads.",
    implemented: false,
    primary: false,
    requiresPublisherId: false,
    allowedEnvironments: ["development", "staging", "production"],
    formats: ["responsive-display", "in-content"],
    supportsAutoAds: false,
    supportsConsentMode: false,
    docsUrl: null,
    validatePublisherId: () => null,
  },
};

export const AD_PROVIDER_IDS = Object.keys(
  AD_PROVIDER_ADAPTERS,
) as AdProviderId[];

export function getAdProviderAdapter(id: string): AdProviderAdapter | null {
  return Object.prototype.hasOwnProperty.call(AD_PROVIDER_ADAPTERS, id)
    ? AD_PROVIDER_ADAPTERS[id as AdProviderId]
    : null;
}

export type FutureMonetizationChannel = {
  id: string;
  label: string;
  status: "planned" | "foundation";
  description: string;
  entitlementHook: string;
  disclosureRequired: boolean;
  activated: false;
};

/** Extensible future monetization interfaces; none are activated in Phase 13. */
export const FUTURE_MONETIZATION_CHANNELS: FutureMonetizationChannel[] = [
  {
    id: "ad_free_premium",
    label: "Advertisement-free premium subscription",
    status: "foundation",
    description:
      "Entitlement field adFree already suppresses every web ad placement when a future entitlement provider returns it.",
    entitlementHook: "Entitlements.adFree",
    disclosureRequired: false,
    activated: false,
  },
  {
    id: "advanced_tools_subscription",
    label: "Advanced tools subscription",
    status: "planned",
    description:
      "Plan and advancedTools entitlement fields exist; no payment provider or paid gating is active.",
    entitlementHook: "Entitlements.plan / advancedTools",
    disclosureRequired: false,
    activated: false,
  },
  {
    id: "developer_api_credits",
    label: "Developer API credits",
    status: "foundation",
    description:
      "Atomic D1 credits and quota reservations exist for operator-issued API keys; no purchase flow is active.",
    entitlementHook: "accounts.credit_balance / apiCredits",
    disclosureRequired: false,
    activated: false,
  },
  {
    id: "mcp_usage_plans",
    label: "MCP usage plans",
    status: "planned",
    description:
      "Remote MCP delegates to API quota and credit enforcement. Paid MCP plans are not implemented.",
    entitlementHook: "API key scopes + account quotas",
    disclosureRequired: false,
    activated: false,
  },
  {
    id: "sponsored_collections",
    label: "Sponsored tool collections",
    status: "planned",
    description:
      "Editorial collections are curated in the registry. Any future sponsorship requires a visible sponsored label and policy review.",
    entitlementHook: "Editorial collection metadata",
    disclosureRequired: true,
    activated: false,
  },
  {
    id: "sponsored_content",
    label: "Sponsored educational content",
    status: "planned",
    description:
      "Blog and help content is versioned source. Sponsored articles require explicit sponsorship disclosure.",
    entitlementHook: "Article sponsorship metadata",
    disclosureRequired: true,
    activated: false,
  },
  {
    id: "affiliate",
    label: "Affiliate partnerships",
    status: "planned",
    description:
      "No affiliate links are injected. Future links must disclose the relationship and pass the same URL safety checks.",
    entitlementHook: "Disclosed outbound link attributes",
    disclosureRequired: true,
    activated: false,
  },
  {
    id: "direct_ads",
    label: "Direct advertising",
    status: "planned",
    description:
      "The provider adapter contract reserves a direct provider id; no direct sales or creative serving is implemented.",
    entitlementHook: "AdProviderAdapter",
    disclosureRequired: true,
    activated: false,
  },
  {
    id: "enterprise_plans",
    label: "Enterprise plans",
    status: "planned",
    description:
      "Business and enterprise plan types exist in the entitlement model only; no contracts, billing or SSO are active.",
    entitlementHook: "Entitlements.plan",
    disclosureRequired: false,
    activated: false,
  },
];
