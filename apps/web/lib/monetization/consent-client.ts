import {
  CONSENT_EVENT,
  CONSENT_STORAGE_KEY,
  LEGACY_AD_CONSENT_KEY,
  consentFromTcf,
  createUnsetConsent,
  parseStoredConsent,
  serializeConsent,
  type AdConsentState,
  type TcfDataLike,
} from "@utilora/product-infrastructure";

export function isGlobalPrivacyControlEnabled(): boolean {
  if (typeof navigator === "undefined") return false;
  const nav = navigator as Navigator & { globalPrivacyControl?: boolean };
  return nav.globalPrivacyControl === true;
}

export function readStoredConsent(): AdConsentState {
  if (typeof window === "undefined") return createUnsetConsent();
  try {
    const raw = window.localStorage.getItem(CONSENT_STORAGE_KEY);
    const legacy = window.localStorage.getItem(LEGACY_AD_CONSENT_KEY);
    return parseStoredConsent(raw, legacy);
  } catch {
    return createUnsetConsent();
  }
}

export function writeStoredConsent(state: AdConsentState) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(CONSENT_STORAGE_KEY, serializeConsent(state));
    // Keep the legacy key in sync for older open tabs/components.
    window.localStorage.setItem(
      LEGACY_AD_CONSENT_KEY,
      state.advertising ? "allowed" : "denied",
    );
  } catch {
    // Storage can be unavailable in strict privacy modes.
  }
  window.dispatchEvent(new CustomEvent(CONSENT_EVENT, { detail: state }));
}

export function notifyConsentChanged(state: AdConsentState) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent(CONSENT_EVENT, { detail: state }));
}

export function getConsentChoiceLabel(state: AdConsentState): string {
  switch (state.status) {
    case "accepted_all":
      return "All optional privacy choices accepted";
    case "rejected_all":
      return "Optional analytics and ads rejected";
    case "withdrawn":
      return "Optional consent withdrawn";
    case "custom":
      return "Custom privacy choices saved";
    default:
      return "No privacy choice made yet";
  }
}

let cmpScriptPromise: Promise<boolean> | null = null;

export function loadExternalCmpScript(url: string): Promise<boolean> {
  if (typeof window === "undefined") return Promise.resolve(false);
  if (cmpScriptPromise) return cmpScriptPromise;
  cmpScriptPromise = new Promise<boolean>((resolve) => {
    const existing = document.querySelector<HTMLScriptElement>(
      'script[data-utilora-cmp="true"]',
    );
    if (existing) {
      if (existing.dataset.loaded === "true") {
        resolve(true);
        return;
      }
      existing.addEventListener("load", () => resolve(true), { once: true });
      existing.addEventListener("error", () => resolve(false), { once: true });
      return;
    }
    const script = document.createElement("script");
    script.async = true;
    script.src = url;
    script.dataset.utiloraCmp = "true";
    script.addEventListener(
      "load",
      () => {
        script.dataset.loaded = "true";
        resolve(true);
      },
      { once: true },
    );
    script.addEventListener(
      "error",
      () => {
        cmpScriptPromise = null;
        resolve(false);
      },
      { once: true },
    );
    document.head.appendChild(script);
  });
  return cmpScriptPromise;
}

type TcfApi = (
  command: string,
  version: number,
  callback: (data: TcfDataLike | null, success: boolean) => void,
  parameter?: unknown,
) => void;

export function readTcfConsent(
  timeoutMs = 2500,
): Promise<AdConsentState | null> {
  if (typeof window === "undefined") return Promise.resolve(null);
  const w = window as Window & { __tcfapi?: TcfApi };
  if (typeof w.__tcfapi !== "function") return Promise.resolve(null);
  return new Promise((resolve) => {
    let settled = false;
    const finish = (value: AdConsentState | null) => {
      if (settled) return;
      settled = true;
      resolve(value);
    };
    const timer = window.setTimeout(() => finish(null), timeoutMs);
    try {
      w.__tcfapi!("getTCData", 2, (data, success) => {
        window.clearTimeout(timer);
        finish(success ? consentFromTcf(data) : null);
      });
    } catch {
      window.clearTimeout(timer);
      finish(null);
    }
  });
}
