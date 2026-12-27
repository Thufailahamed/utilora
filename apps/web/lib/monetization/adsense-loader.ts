import {
  adsenseScriptUrl,
  defaultGoogleConsentMode,
  toGoogleConsentMode,
  type AdConsentState,
} from "@utilora/product-infrastructure";

declare global {
  interface Window {
    adsbygoogle?: unknown[];
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
  }
}

let consentModeInitialized = false;
let autoAdsInitializedFor: string | null = null;
let cloudflareBeaconLoadedFor: string | null = null;
const scriptPromises = new Map<string, Promise<void>>();

export function ensureConsentModeDefault() {
  if (typeof window === "undefined" || consentModeInitialized) return;
  window.dataLayer = window.dataLayer || [];
  window.gtag =
    window.gtag ||
    function gtag() {
      // Google Consent Mode expects the Arguments object in dataLayer.
      // eslint-disable-next-line prefer-rest-params
      window.dataLayer!.push(arguments);
    };
  window.gtag("consent", "default", defaultGoogleConsentMode());
  consentModeInitialized = true;
}

export function updateGoogleConsentMode(consent: AdConsentState) {
  if (typeof window === "undefined") return;
  ensureConsentModeDefault();
  window.gtag?.("consent", "update", toGoogleConsentMode(consent));
}

/** Single centralized AdSense script loader; prevents duplicate initialization. */
export function loadAdSenseScript(publisherId: string): Promise<void> {
  if (typeof window === "undefined") return Promise.resolve();
  ensureConsentModeDefault();
  const existingPromise = scriptPromises.get(publisherId);
  if (existingPromise) return existingPromise;
  const promise = new Promise<void>((resolve, reject) => {
    const selector = `script[data-utilora-adsense="true"][data-utilora-publisher="${publisherId}"]`;
    const existing = document.querySelector<HTMLScriptElement>(selector);
    if (existing) {
      if (existing.dataset.loaded === "true") {
        resolve();
        return;
      }
      existing.addEventListener("load", () => resolve(), { once: true });
      existing.addEventListener(
        "error",
        () => reject(new Error("AdSense script failed to load.")),
        { once: true },
      );
      return;
    }
    const script = document.createElement("script");
    script.async = true;
    script.crossOrigin = "anonymous";
    script.dataset.utiloraAdsense = "true";
    script.dataset.utiloraPublisher = publisherId;
    script.src = adsenseScriptUrl(publisherId);
    script.addEventListener(
      "load",
      () => {
        script.dataset.loaded = "true";
        resolve();
      },
      { once: true },
    );
    script.addEventListener(
      "error",
      () => {
        scriptPromises.delete(publisherId);
        reject(new Error("AdSense script failed to load."));
      },
      { once: true },
    );
    document.head.appendChild(script);
  });
  scriptPromises.set(publisherId, promise);
  return promise;
}

export function markAutoAdsInitialized(publisherId: string): boolean {
  if (autoAdsInitializedFor === publisherId) return false;
  autoAdsInitializedFor = publisherId;
  return true;
}

export function getAdSenseQueue(): unknown[] {
  if (typeof window === "undefined") return [];
  window.adsbygoogle = window.adsbygoogle || [];
  return window.adsbygoogle;
}

export function pushAdSenseSlot(): boolean {
  if (typeof window === "undefined") return false;
  try {
    getAdSenseQueue().push({});
    return true;
  } catch {
    return false;
  }
}

/** Cloudflare Web Analytics beacon loader; only called after analytics consent. */
export function loadCloudflareWebAnalytics(token: string): Promise<void> {
  if (typeof window === "undefined" || !token) return Promise.resolve();
  if (cloudflareBeaconLoadedFor === token) return Promise.resolve();
  const existing = document.querySelector<HTMLScriptElement>(
    'script[data-utilora-cf-analytics="true"]',
  );
  if (existing) {
    cloudflareBeaconLoadedFor = token;
    return Promise.resolve();
  }
  return new Promise<void>((resolve) => {
    const script = document.createElement("script");
    // Cloudflare publishes the beacon as a module.
    script.type = "module";
    script.src = "https://static.cloudflareinsights.com/beacon.min.js";
    script.dataset.utiloraCfAnalytics = "true";
    script.dataset.cfBeacon = JSON.stringify({ token });
    script.addEventListener("load", () => resolve(), { once: true });
    script.addEventListener("error", () => resolve(), { once: true });
    document.head.appendChild(script);
    cloudflareBeaconLoadedFor = token;
  });
}

/** Remove ad DOM on consent withdrawal; the script tag is not re-injected twice. */
export function clearRenderedAdSlots() {
  if (typeof document === "undefined") return;
  document
    .querySelectorAll<HTMLElement>("ins.adsbygoogle")
    .forEach((element) => {
      element.replaceChildren();
      element.removeAttribute("data-ad-status");
    });
  window.adsbygoogle = [];
}
