import type {
  AdConsentState,
  ConsentDecisionInput,
  ConsentSource,
  LegacyAdConsentChoice,
  MonetizationPrivacyConfig,
  PrivacyRegion,
} from "./types.ts";

export const CONSENT_STORAGE_KEY = "utilora.consent.v2";
export const LEGACY_AD_CONSENT_KEY = "utilora.ads-consent";
export const CONSENT_EVENT = "utilora:consent";

export const CONSENT_VERSION = 2 as const;

export const EEA_COUNTRIES = new Set([
  "AT",
  "BE",
  "BG",
  "HR",
  "CY",
  "CZ",
  "DK",
  "EE",
  "FI",
  "FR",
  "DE",
  "GR",
  "HU",
  "IE",
  "IT",
  "LV",
  "LT",
  "LU",
  "MT",
  "NL",
  "PL",
  "PT",
  "RO",
  "SK",
  "SI",
  "ES",
  "SE",
  "IS",
  "LI",
  "NO",
]);

export function classifyPrivacyRegion(
  countryCode: string | null | undefined,
): PrivacyRegion {
  const code = (countryCode ?? "").trim().toUpperCase();
  if (!/^[A-Z]{2}$/.test(code)) return "global";
  if (code === "GB") return "uk";
  if (code === "CH") return "switzerland";
  if (EEA_COUNTRIES.has(code)) return "eea";
  if (code === "US") return "us";
  return "global";
}

export function regionRequiresExplicitConsent(region: PrivacyRegion): boolean {
  return region === "eea" || region === "uk" || region === "switzerland";
}

export function regionRequiresCertifiedCmp(region: PrivacyRegion): boolean {
  return region === "eea" || region === "uk" || region === "switzerland";
}

export function createUnsetConsent(): AdConsentState {
  return {
    version: CONSENT_VERSION,
    status: "unset",
    analytics: false,
    advertising: false,
    personalization: false,
    decidedAt: null,
    source: "utilora",
  };
}

export function parseLegacyAdConsent(
  value: string | null | undefined,
): LegacyAdConsentChoice {
  return value === "allowed" || value === "denied" ? value : "unset";
}

export function migrateLegacyConsent(
  legacy: string | null | undefined,
): AdConsentState {
  const parsed = parseLegacyAdConsent(legacy);
  if (parsed === "unset") return createUnsetConsent();
  return {
    version: CONSENT_VERSION,
    status: parsed === "allowed" ? "custom" : "rejected_all",
    analytics: false,
    advertising: parsed === "allowed",
    personalization: false,
    decidedAt: null,
    source: "legacy",
  };
}

export function parseStoredConsent(
  raw: string | null | undefined,
  legacyRaw?: string | null,
): AdConsentState {
  if (raw) {
    try {
      const parsed: unknown = JSON.parse(raw);
      if (typeof parsed === "object" && parsed !== null) {
        const record = parsed as Record<string, unknown>;
        if (record.version !== 2) return createUnsetConsent();
        const status = record.status;
        if (
          status !== "unset" &&
          status !== "accepted_all" &&
          status !== "rejected_all" &&
          status !== "custom" &&
          status !== "withdrawn"
        )
          return createUnsetConsent();
        const source: ConsentSource =
          record.source === "cmp" ||
          record.source === "gpc" ||
          record.source === "legacy"
            ? record.source
            : "utilora";
        const advertising = record.advertising === true;
        return {
          version: CONSENT_VERSION,
          status,
          analytics: record.analytics === true,
          advertising,
          personalization: advertising && record.personalization === true,
          decidedAt:
            typeof record.decidedAt === "string" &&
            record.decidedAt.length <= 40
              ? record.decidedAt
              : null,
          source,
        };
      }
    } catch {
      return createUnsetConsent();
    }
  }
  if (legacyRaw !== undefined) return migrateLegacyConsent(legacyRaw);
  return createUnsetConsent();
}

export function serializeConsent(state: AdConsentState): string {
  return JSON.stringify({
    version: CONSENT_VERSION,
    status: state.status,
    analytics: state.analytics,
    advertising: state.advertising,
    personalization: state.personalization,
    decidedAt: state.decidedAt,
    source: state.source,
  });
}

export function createConsentDecision(
  input: ConsentDecisionInput,
  nowIso = new Date().toISOString(),
): AdConsentState {
  const advertising = input.advertising === true;
  const analytics = input.analytics === true;
  const personalization = advertising && input.personalization === true;
  let status = input.status;
  if (!status) {
    if (!advertising && !analytics && !personalization) status = "rejected_all";
    else if (advertising && analytics && personalization)
      status = "accepted_all";
    else status = "custom";
  }
  return {
    version: CONSENT_VERSION,
    status,
    analytics,
    advertising,
    personalization,
    decidedAt: input.decidedAt ?? nowIso,
    source: input.source ?? "utilora",
  };
}

export function acceptAllConsent(nowIso?: string): AdConsentState {
  return createConsentDecision(
    {
      analytics: true,
      advertising: true,
      personalization: true,
      status: "accepted_all",
      source: "utilora",
    },
    nowIso,
  );
}

export function rejectAllConsent(nowIso?: string): AdConsentState {
  return createConsentDecision(
    {
      analytics: false,
      advertising: false,
      personalization: false,
      status: "rejected_all",
      source: "utilora",
    },
    nowIso,
  );
}

export function withdrawConsent(nowIso?: string): AdConsentState {
  return createConsentDecision(
    {
      analytics: false,
      advertising: false,
      personalization: false,
      status: "withdrawn",
      source: "utilora",
    },
    nowIso,
  );
}

export function effectiveConsent(
  state: AdConsentState,
  gpcEnabled: boolean,
  honourGpc: boolean,
): AdConsentState {
  if (!gpcEnabled || !honourGpc) return state;
  return {
    version: CONSENT_VERSION,
    status: state.status === "unset" ? "unset" : "withdrawn",
    analytics: false,
    advertising: false,
    personalization: false,
    decidedAt: state.decidedAt,
    source: "gpc",
  };
}

export type GoogleConsentSignal =
  | "ad_storage"
  | "ad_user_data"
  | "ad_personalization"
  | "analytics_storage"
  | "functionality_storage"
  | "personalization_storage"
  | "security_storage";

export type GoogleConsentModeState = Record<
  GoogleConsentSignal,
  "granted" | "denied"
>;

export function toGoogleConsentMode(
  consent: AdConsentState,
): GoogleConsentModeState {
  const granted = (value: boolean): "granted" | "denied" =>
    value ? "granted" : "denied";
  return {
    ad_storage: granted(consent.advertising),
    ad_user_data: granted(consent.advertising),
    ad_personalization: granted(consent.advertising && consent.personalization),
    analytics_storage: granted(consent.analytics),
    functionality_storage: "granted",
    personalization_storage: "denied",
    security_storage: "granted",
  };
}

export function defaultGoogleConsentMode(): GoogleConsentModeState {
  return {
    ad_storage: "denied",
    ad_user_data: "denied",
    ad_personalization: "denied",
    analytics_storage: "denied",
    functionality_storage: "granted",
    personalization_storage: "denied",
    security_storage: "granted",
  };
}

export type TcfDataLike = {
  gdprApplies?: boolean;
  tcString?: string;
  purpose?: { consents?: Record<string, boolean> };
  vendor?: { consents?: Record<string, boolean> };
};

/**
 * Conservative TCF v2 mapping. Only explicit purpose consents are treated as
 * granted. Ad storage/ads measurement need purpose 1 plus one of 2/3/7;
 * personalization needs purpose 2; analytics needs purpose 1 plus 8/9/10.
 * Operators still need a Google-certified CMP to publish a valid TC string.
 */
export function consentFromTcf(
  tcData: TcfDataLike | null,
): AdConsentState | null {
  if (!tcData || tcData.gdprApplies !== true) return null;
  const p = tcData.purpose?.consents ?? {};
  const has = (id: number) => p[String(id)] === true;
  const storage = has(1);
  const advertising = storage && (has(2) || has(3) || has(7));
  const personalization = storage && has(2);
  const analytics = storage && (has(8) || has(9) || has(10));
  return {
    version: CONSENT_VERSION,
    status:
      advertising && analytics && personalization
        ? "accepted_all"
        : !advertising && !analytics
          ? "rejected_all"
          : "custom",
    analytics,
    advertising,
    personalization,
    decidedAt: new Date().toISOString(),
    source: "cmp",
  };
}

export type CmpReadiness = {
  requiresCertifiedCmp: boolean;
  certifiedCmpConfigured: boolean;
  satisfied: boolean;
  reason: string;
};

export function evaluateCmpReadiness(
  privacy: MonetizationPrivacyConfig,
  region: PrivacyRegion,
  providerId: "adsense" | "placeholder" | "direct" = "adsense",
): CmpReadiness {
  const required =
    regionRequiresCertifiedCmp(region) && providerId === "adsense";
  if (!required) {
    return {
      requiresCertifiedCmp: false,
      certifiedCmpConfigured: privacy.cmpProvider !== "utilora",
      satisfied: true,
      reason: "Region does not require a certified CMP for this provider.",
    };
  }
  const configured =
    (privacy.cmpProvider === "google-funding-choices" ||
      privacy.cmpProvider === "external") &&
    Boolean(privacy.cmpScriptUrl);
  return {
    requiresCertifiedCmp: true,
    certifiedCmpConfigured: configured,
    satisfied: configured || !privacy.requireCertifiedCmp,
    reason: configured
      ? "A certified CMP is configured; TCF consent must be present before ads load."
      : privacy.requireCertifiedCmp
        ? "EEA/UK/Swiss traffic requires a Google-certified CMP integrated with TCF. The built-in consent UI alone is not a certified CMP."
        : "Certified CMP enforcement was explicitly disabled in configuration.",
  };
}
