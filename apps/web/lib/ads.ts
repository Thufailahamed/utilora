/**
 * Consent-aware Google AdSense configuration.
 *
 * Ads are inactive by default. A build serves an ad slot only when all of the
 * following are true:
 *   1. NEXT_PUBLIC_ADS_ENABLED is exactly "true".
 *   2. NEXT_PUBLIC_ADSENSE_CLIENT is a valid ca-pub-<16 digits> publisher ID.
 *   3. The slot has its own numeric AdSense unit ID configured.
 *   4. The visitor has explicitly chosen "allowed" in the local consent prompt.
 */
export const AD_PLACEMENTS = [
  "web-display",
  "web-sidebar",
  "below-results",
  "category",
  "anchor",
] as const;

export type AdPlacement = (typeof AD_PLACEMENTS)[number];

export const AD_SLOT_ENV_KEYS: Record<AdPlacement, string> = {
  "web-display": "NEXT_PUBLIC_ADSENSE_SLOT_DISPLAY",
  "web-sidebar": "NEXT_PUBLIC_ADSENSE_SLOT_SIDEBAR",
  "below-results": "NEXT_PUBLIC_ADSENSE_SLOT_IN_CONTENT",
  category: "NEXT_PUBLIC_ADSENSE_SLOT_CATEGORY",
  anchor: "NEXT_PUBLIC_ADSENSE_SLOT_ANCHOR",
};

export type AdsConfig = {
  enabled: boolean;
  client: string | null;
  slots: Record<AdPlacement, string | null>;
};

export type AdsEnvInput = {
  enabled?: string;
  client?: string;
  slots?: Partial<Record<AdPlacement, string | undefined>>;
};

export const AD_CONSENT_KEY = "utilora.ads-consent";
export const AD_CONSENT_EVENT = "utilora:ads-consent";
export const AD_ANCHOR_DISMISSED_KEY = "utilora.ads-anchor-dismissed";

export type AdConsentChoice = "unset" | "allowed" | "denied";

const publisherPattern = /^(?:ca-)?pub-(\d{16})$/;
const slotPattern = /^\d{6,20}$/;

export function parsePublisherId(value: string | null | undefined) {
  const match = publisherPattern.exec((value ?? "").trim());
  return match ? `ca-pub-${match[1]}` : null;
}

export function parseAdSlotId(value: string | null | undefined) {
  const trimmed = (value ?? "").trim();
  return slotPattern.test(trimmed) ? trimmed : null;
}

export function parseAdsConfig(input: AdsEnvInput): AdsConfig {
  const client = parsePublisherId(input.client);
  const slots = Object.fromEntries(
    AD_PLACEMENTS.map((placement) => [
      placement,
      parseAdSlotId(input.slots?.[placement]),
    ]),
  ) as Record<AdPlacement, string | null>;
  // A publisher ID is mandatory: a flag alone never results in an ad request.
  return {
    enabled: input.enabled === "true" && client !== null,
    client,
    slots,
  };
}

export function readAdsConfig(): AdsConfig {
  return parseAdsConfig({
    enabled: process.env.NEXT_PUBLIC_ADS_ENABLED,
    client: process.env.NEXT_PUBLIC_ADSENSE_CLIENT,
    slots: {
      "web-display": process.env.NEXT_PUBLIC_ADSENSE_SLOT_DISPLAY,
      "web-sidebar": process.env.NEXT_PUBLIC_ADSENSE_SLOT_SIDEBAR,
      "below-results": process.env.NEXT_PUBLIC_ADSENSE_SLOT_IN_CONTENT,
      category: process.env.NEXT_PUBLIC_ADSENSE_SLOT_CATEGORY,
      anchor: process.env.NEXT_PUBLIC_ADSENSE_SLOT_ANCHOR,
    },
  });
}

export function resolveAdSlot(
  config: AdsConfig,
  placement: AdPlacement,
  consent: AdConsentChoice,
): { client: string; slot: string } | null {
  if (!config.enabled || !config.client || consent !== "allowed") return null;
  const slot = config.slots[placement];
  if (!slot) return null;
  return { client: config.client, slot };
}

export function parseAdConsent(
  value: string | null | undefined,
): AdConsentChoice {
  return value === "allowed" || value === "denied" ? value : "unset";
}

export function readAdConsent(): AdConsentChoice {
  if (typeof window === "undefined") return "unset";
  try {
    return parseAdConsent(window.localStorage.getItem(AD_CONSENT_KEY));
  } catch {
    return "unset";
  }
}

export function writeAdConsent(choice: "allowed" | "denied") {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(AD_CONSENT_KEY, choice);
  } catch {
    // Storage can be unavailable in strict privacy modes; the in-memory event
    // still updates open components for this page view only.
  }
  window.dispatchEvent(new Event(AD_CONSENT_EVENT));
}

/** ads.txt record for an authorized publisher; null keeps /ads.txt a 404. */
export function adsTxtRecord(client: string | null | undefined) {
  const publisher = parsePublisherId(client);
  return publisher
    ? `google.com, ${publisher.replace("ca-", "")}, DIRECT, f08c47fec0942fa0\n`
    : null;
}
