"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { usePathname } from "next/navigation";
import {
  CONSENT_EVENT,
  assignRunningExperiments,
  createDefaultMonetizationConfig,
  createUnsetConsent,
  deviceForViewport,
  effectiveConsent,
  evaluateCmpReadiness,
  guestEntitlements,
  inferPageTypeFromPath,
  isPathExcluded,
  sanitizePublicMonetizationConfig,
  type AdConsentState,
  type AdDecision,
  type AdDevice,
  type AdSlotContext,
  type Entitlements,
  type ExperimentAssignments,
  type MonetizationAnalyticsEvent,
  type MonetizationConfig,
  type PageType,
  type PlacementId,
  type PrivacyRegion,
  decideAdSlot,
} from "@utilora/product-infrastructure";
import {
  getPersistentVisitorId,
  getSessionId,
  isNewSession,
  postAnalyticsPayload,
  currentReferrerSource,
} from "@/lib/monetization/analytics-client";
import {
  clearRenderedAdSlots,
  ensureConsentModeDefault,
  loadAdSenseScript,
  loadCloudflareWebAnalytics,
  markAutoAdsInitialized,
  updateGoogleConsentMode,
} from "@/lib/monetization/adsense-loader";
import {
  isGlobalPrivacyControlEnabled,
  loadExternalCmpScript,
  notifyConsentChanged,
  readStoredConsent,
  readTcfConsent,
  writeStoredConsent,
} from "@/lib/monetization/consent-client";

type MonetizationContextValue = {
  ready: boolean;
  config: MonetizationConfig;
  region: PrivacyRegion;
  consent: AdConsentState;
  effectiveConsentState: AdConsentState;
  gpcEnabled: boolean;
  device: AdDevice;
  viewportWidth: number;
  fullscreen: boolean;
  modalOpen: boolean;
  processing: boolean;
  entitlements: Entitlements;
  experimentAssignments: ExperimentAssignments;
  updateConsent: (state: AdConsentState) => void;
  trackEvent: (
    event: Omit<MonetizationAnalyticsEvent, "experiments" | "device">,
    basis?: "analytics" | "advertising" | "necessary",
  ) => void;
  decide: (input: {
    placementId: PlacementId;
    index?: number;
    pageType?: PageType;
    categoryId?: string;
    contentLength?: number;
  }) => AdDecision;
  reportAdEvent: (
    placementId: PlacementId,
    status: "requested" | "filled" | "unfilled" | "failed" | "blocked",
    context: { pageType?: PageType; categoryId?: string },
  ) => void;
};

const MonetizationContext = createContext<MonetizationContextValue | null>(
  null,
);

const disabledConfig = () => createDefaultMonetizationConfig("production");
const fallbackDecision = (placementId: PlacementId): AdDecision => ({
  eligible: false,
  reason: "master_disabled",
  placementId,
  providerId: null,
  unit: null,
  experiment: null,
  reservedHeight: 0,
  selectedPlacements: [],
});

export function useMonetization(): MonetizationContextValue {
  const context = useContext(MonetizationContext);
  if (context) return context;
  return {
    ready: false,
    config: disabledConfig(),
    region: "global",
    consent: createUnsetConsent(),
    effectiveConsentState: createUnsetConsent(),
    gpcEnabled: false,
    device: "desktop",
    viewportWidth: 1280,
    fullscreen: false,
    modalOpen: false,
    processing: false,
    entitlements: guestEntitlements,
    experimentAssignments: {},
    updateConsent: () => {},
    trackEvent: () => {},
    decide: ({ placementId }) => fallbackDecision(placementId),
    reportAdEvent: () => {},
  };
}

export function hasOptionalProviders(config: MonetizationConfig): boolean {
  return (
    config.enabled ||
    Boolean(config.analytics.cloudflareWebAnalyticsToken) ||
    config.analytics.firstPartyEnabled
  );
}

export function MonetizationProvider({
  children,
  initialConfig,
  entitlements = guestEntitlements,
}: {
  children: ReactNode;
  initialConfig: MonetizationConfig;
  entitlements?: Entitlements;
}) {
  const pathname = usePathname() ?? "/";
  const [ready, setReady] = useState(false);
  const [config, setConfig] = useState<MonetizationConfig>(initialConfig);
  const [region, setRegion] = useState<PrivacyRegion>("global");
  const [storedConsent, setStoredConsent] =
    useState<AdConsentState>(createUnsetConsent());
  const [cmpConsent, setCmpConsent] = useState<AdConsentState | null>(null);
  const [gpcEnabled, setGpcEnabled] = useState(false);
  const [viewportWidth, setViewportWidth] = useState(1280);
  const [fullscreen, setFullscreen] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [processing, setProcessing] = useState(false);

  const configRef = useRef(config);
  configRef.current = config;
  const consentRef = useRef(storedConsent);
  consentRef.current = storedConsent;
  const effectiveRef = useRef(storedConsent);
  const gpcRef = useRef(gpcEnabled);
  gpcRef.current = gpcEnabled;
  const regionRef = useRef(region);
  regionRef.current = region;
  const viewportRef = useRef(viewportWidth);
  viewportRef.current = viewportWidth;

  const [sessionId, setSessionId] = useState("");
  const effectiveConsentState = useMemo(
    () =>
      gpcEnabled
        ? effectiveConsent(storedConsent, true, config.privacy.honourGpc)
        : cmpConsent?.source === "cmp"
          ? cmpConsent
          : storedConsent,
    [cmpConsent, config.privacy.honourGpc, gpcEnabled, storedConsent],
  );
  effectiveRef.current = effectiveConsentState;

  const experimentAssignments = useMemo(
    () => assignRunningExperiments(config.experiments, sessionId || null),
    [config.experiments, sessionId],
  );
  const assignmentsRef = useRef(experimentAssignments);
  assignmentsRef.current = experimentAssignments;

  const device = useMemo(
    () => deviceForViewport(viewportWidth),
    [viewportWidth],
  );

  /* Hydration: consent, GPC, viewport, session id */
  useEffect(() => {
    setReady(true);
    setStoredConsent(readStoredConsent());
    setGpcEnabled(isGlobalPrivacyControlEnabled());
    setViewportWidth(window.innerWidth);
    setSessionId(getSessionId());
    setFullscreen(Boolean(document.fullscreenElement));
    setModalOpen(document.body.classList.contains("has-modal"));
    const syncConsent = () => setStoredConsent(readStoredConsent());
    const onFullscreen = () =>
      setFullscreen(Boolean(document.fullscreenElement));
    const onModal = (event: Event) => {
      const detail = (event as CustomEvent<{ open?: boolean }>).detail;
      setModalOpen(
        typeof detail?.open === "boolean"
          ? detail.open
          : document.body.classList.contains("has-modal"),
      );
    };
    const onActivity = (event: Event) => {
      const detail = (event as CustomEvent<{ active?: boolean }>).detail;
      if (typeof detail?.active === "boolean") setProcessing(detail.active);
    };
    window.addEventListener(CONSENT_EVENT, syncConsent);
    window.addEventListener("storage", syncConsent);
    document.addEventListener("fullscreenchange", onFullscreen);
    window.addEventListener("utilora:modal-change", onModal);
    window.addEventListener("utilora:ad-activity", onActivity);
    let frame = 0;
    const onResize = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => setViewportWidth(window.innerWidth));
    };
    window.addEventListener("resize", onResize, { passive: true });
    return () => {
      window.removeEventListener(CONSENT_EVENT, syncConsent);
      window.removeEventListener("storage", syncConsent);
      document.removeEventListener("fullscreenchange", onFullscreen);
      window.removeEventListener("utilora:modal-change", onModal);
      window.removeEventListener("utilora:ad-activity", onActivity);
      window.removeEventListener("resize", onResize);
      cancelAnimationFrame(frame);
    };
  }, []);

  /* Runtime config (admin-managed overrides without rebuilding tool pages) */
  useEffect(() => {
    let cancelled = false;
    const controller = new AbortController();
    fetch("/api/monetization/config", {
      cache: "no-store",
      signal: controller.signal,
      headers: { Accept: "application/json" },
    })
      .then((response) => (response.ok ? response.json() : null))
      .then((body: unknown) => {
        if (cancelled || !body || typeof body !== "object") return;
        const record = body as {
          config?: unknown;
          region?: unknown;
          managed?: unknown;
          runtimeEnabled?: unknown;
        };
        if (record.config) {
          const sanitized = sanitizePublicMonetizationConfig(
            record.config,
            initialConfig,
          );
          setConfig(sanitized);
        }
        if (
          record.region === "eea" ||
          record.region === "uk" ||
          record.region === "switzerland" ||
          record.region === "us" ||
          record.region === "global"
        )
          setRegion(record.region);
      })
      .catch(() => {
        // Keep the server-provided initial configuration.
      });
    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [initialConfig]);

  /* Consent Mode v2 default and updates */
  useEffect(() => {
    ensureConsentModeDefault();
    updateGoogleConsentMode(effectiveConsentState);
  }, [effectiveConsentState]);

  /* External certified CMP adapter (TCF v2) when configured */
  useEffect(() => {
    const privacy = config.privacy;
    if (
      !config.enabled ||
      privacy.cmpProvider === "utilora" ||
      !privacy.cmpScriptUrl
    )
      return;
    let cancelled = false;
    let retry: number | undefined;
    const load = async () => {
      const loaded = await loadExternalCmpScript(privacy.cmpScriptUrl!);
      if (!loaded || cancelled) return;
      const read = async () => {
        const state = await readTcfConsent();
        if (cancelled) return;
        if (state) {
          setCmpConsent(state);
          updateGoogleConsentMode(state);
        } else {
          retry = window.setTimeout(read, 2500);
        }
      };
      await read();
    };
    void load();
    return () => {
      cancelled = true;
      if (retry) window.clearTimeout(retry);
    };
  }, [config.enabled, config.privacy]);

  const trackEvent = useCallback(
    (
      event: Omit<MonetizationAnalyticsEvent, "experiments" | "device">,
      basis: "analytics" | "advertising" | "necessary" = "analytics",
    ) => {
      const cfg = configRef.current;
      if (!cfg.analytics.firstPartyEnabled) return;
      const consent = effectiveRef.current;
      if (gpcRef.current && cfg.privacy.honourGpc) return;
      const allowed =
        basis === "necessary"
          ? true
          : basis === "advertising"
            ? consent.advertising
            : consent.analytics;
      if (!allowed) return;
      const experiments =
        event.type === "consent_event"
          ? []
          : Object.entries(assignmentsRef.current).map(([id, assignment]) => ({
              id,
              variant: assignment.variantId,
            }));
      const full: MonetizationAnalyticsEvent = {
        ...event,
        ...(event.type === "consent_event"
          ? {}
          : {
              device: deviceForViewport(viewportRef.current),
              experiments: experiments.length > 0 ? experiments : undefined,
              source: event.source ?? currentReferrerSource(),
            }),
      };
      const visitorId =
        basis !== "necessary" && consent.analytics
          ? (getPersistentVisitorId() ?? undefined)
          : undefined;
      void postAnalyticsPayload({
        events: [full],
        ...(visitorId ? { visitorId } : {}),
      });
    },
    [],
  );

  const updateConsent = useCallback(
    (nextState: AdConsentState) => {
      const cfg = configRef.current;
      const shouldApplyGpc =
        cfg.privacy.honourGpc && isGlobalPrivacyControlEnabled();
      const state = shouldApplyGpc
        ? {
            ...nextState,
            analytics: false,
            advertising: false,
            personalization: false,
          }
        : nextState;
      writeStoredConsent(state);
      setStoredConsent(state);
      const effective = effectiveConsent(
        state,
        isGlobalPrivacyControlEnabled(),
        cfg.privacy.honourGpc,
      );
      updateGoogleConsentMode(effective);
      if (!effective.advertising) clearRenderedAdSlots();
      trackEvent(
        {
          type: "consent_event",
          choice: effective.status === "unset" ? "unset" : effective.status,
        },
        "necessary",
      );
      notifyConsentChanged(state);
    },
    [trackEvent],
  );

  const decide = useCallback(
    (input: {
      placementId: PlacementId;
      index?: number;
      pageType?: PageType;
      categoryId?: string;
      contentLength?: number;
    }): AdDecision => {
      const cfg = configRef.current;
      const inferred = inferPageTypeFromPath(pathname);
      const pageType = input.pageType ?? inferred.pageType;
      const categoryId = input.categoryId ?? inferred.categoryId;
      const context: AdSlotContext = {
        placementId: input.placementId,
        index: input.index,
        pageType,
        pathname,
        categoryId,
        contentLength: input.contentLength,
        device: deviceForViewport(viewportRef.current),
        viewportWidth: viewportRef.current,
        config: cfg,
        consent: effectiveRef.current,
        entitlements,
        processing,
        fullscreen,
        modalOpen,
        region: regionRef.current,
        gpcEnabled: gpcRef.current,
        experimentAssignments: assignmentsRef.current,
      };
      return decideAdSlot(context);
    },
    [entitlements, fullscreen, modalOpen, pathname, processing],
  );

  const reportAdEvent = useCallback(
    (
      placementId: PlacementId,
      status: "requested" | "filled" | "unfilled" | "failed" | "blocked",
      context: { pageType?: PageType; categoryId?: string },
    ) => {
      trackEvent(
        {
          type: "ad_event",
          path: pathname,
          pageType:
            context.pageType ?? inferPageTypeFromPath(pathname).pageType,
          categoryId:
            context.categoryId ?? inferPageTypeFromPath(pathname).categoryId,
          placementId,
          status,
        },
        "advertising",
      );
    },
    [pathname, trackEvent],
  );

  /* Pageviews and sessions (first-party, analytics consent only) */
  const lastPageviewRef = useRef<string | null>(null);
  const sessionSentRef = useRef(false);
  useEffect(() => {
    if (!ready) return;
    const cfg = configRef.current;
    const consent = effectiveRef.current;
    if (!cfg.analytics.firstPartyEnabled) return;
    if (!consent.analytics || (gpcEnabled && cfg.privacy.honourGpc)) return;
    const inferred = inferPageTypeFromPath(pathname);
    if (!sessionSentRef.current) {
      sessionSentRef.current = true;
      if (isNewSession()) {
        trackEvent({
          type: "session_start",
          path: pathname,
          source: currentReferrerSource(),
        });
      }
    }
    if (lastPageviewRef.current === pathname) return;
    lastPageviewRef.current = pathname;
    trackEvent({
      type: "pageview",
      path: pathname,
      pageType: inferred.pageType,
      categoryId: inferred.categoryId,
      source: currentReferrerSource(),
    });
  }, [
    config.analytics.firstPartyEnabled,
    effectiveConsentState,
    gpcEnabled,
    pathname,
    ready,
    trackEvent,
  ]);

  /* Tool view signals emitted by tool page client wrapper */
  useEffect(() => {
    const onToolView = (event: Event) => {
      const detail = (
        event as CustomEvent<{ toolId?: string; categoryId?: string }>
      ).detail;
      if (!detail?.toolId) return;
      const cfg = configRef.current;
      const consent = effectiveRef.current;
      if (
        !cfg.analytics.firstPartyEnabled ||
        !consent.analytics ||
        (gpcRef.current && cfg.privacy.honourGpc)
      )
        return;
      const inferred = inferPageTypeFromPath(pathname);
      trackEvent({
        type: "tool_view",
        path: pathname,
        pageType: detail.categoryId
          ? (inferred.pageType as PageType)
          : inferred.pageType,
        categoryId: detail.categoryId,
        toolId: detail.toolId,
      });
    };
    const onToolComplete = (event: Event) => {
      const detail = (
        event as CustomEvent<{ toolId?: string; categoryId?: string }>
      ).detail;
      if (!detail?.toolId) return;
      const cfg = configRef.current;
      const consent = effectiveRef.current;
      if (
        !cfg.analytics.firstPartyEnabled ||
        !consent.analytics ||
        (gpcRef.current && cfg.privacy.honourGpc)
      )
        return;
      const inferred = inferPageTypeFromPath(pathname);
      trackEvent({
        type: "tool_complete",
        path: pathname,
        pageType: inferred.pageType,
        categoryId: detail.categoryId,
        toolId: detail.toolId,
      });
    };
    window.addEventListener("utilora:tool-view", onToolView);
    window.addEventListener("utilora:tool-complete", onToolComplete);
    return () => {
      window.removeEventListener("utilora:tool-view", onToolView);
      window.removeEventListener("utilora:tool-complete", onToolComplete);
    };
  }, [pathname, trackEvent]);

  /* Experiment exposures (once per experiment per session) */
  useEffect(() => {
    const cfg = configRef.current;
    const consent = effectiveRef.current;
    if (
      !cfg.analytics.firstPartyEnabled ||
      !consent.analytics ||
      (gpcEnabled && cfg.privacy.honourGpc)
    )
      return;
    for (const experiment of cfg.experiments) {
      if (experiment.status !== "running") continue;
      const assignment = experimentAssignments[experiment.id];
      if (!assignment) continue;
      const key = `utilora.exp:${experiment.id}:${assignment.variantId}`;
      try {
        if (window.sessionStorage.getItem(key) === "1") continue;
        window.sessionStorage.setItem(key, "1");
      } catch {
        // Ignore unavailable session storage; exposure may repeat once.
      }
      trackEvent({
        type: "experiment_exposure",
        path: pathname,
        experimentId: experiment.id,
        variant: assignment.variantId,
        pageType: inferPageTypeFromPath(pathname).pageType,
      });
    }
  }, [
    configRef,
    effectiveConsentState,
    experimentAssignments,
    gpcEnabled,
    pathname,
    ready,
    trackEvent,
  ]);

  /* Cloudflare Web Analytics (analytics consent only) */
  useEffect(() => {
    const cfg = configRef.current;
    const consent = effectiveRef.current;
    const token = cfg.analytics.cloudflareWebAnalyticsToken;
    if (!token || !consent.analytics) return;
    if (gpcEnabled && cfg.privacy.honourGpc) return;
    void loadCloudflareWebAnalytics(token);
  }, [
    config.analytics.cloudflareWebAnalyticsToken,
    effectiveConsentState,
    gpcEnabled,
    ready,
  ]);

  /* Auto Ads script initialization, gated by consent and page exclusions */
  useEffect(() => {
    const cfg = configRef.current;
    const consent = effectiveRef.current;
    const publisher = cfg.provider.publisherId;
    if (
      !cfg.enabled ||
      !cfg.provider.enabled ||
      !cfg.provider.autoAds.enabled ||
      !publisher ||
      !consent.advertising ||
      (gpcEnabled && cfg.privacy.honourGpc)
    )
      return;
    if (isPathExcluded(pathname, cfg.pageRules).excluded) return;
    if (regionRef.current !== "global" && regionRef.current !== "us") {
      const cmp = evaluateCmpReadiness(
        cfg.privacy,
        regionRef.current,
        "adsense",
      );
      if (!cmp.satisfied) return;
      if (cfg.privacy.cmpProvider !== "utilora" && consent.source !== "cmp")
        return;
    }
    loadAdSenseScript(publisher)
      .then(() => {
        markAutoAdsInitialized(publisher);
      })
      .catch(() => {
        // Auto Ads failure must never affect page functionality.
      });
  }, [config, effectiveConsentState, gpcEnabled, pathname, ready]);

  /* LCP / INP proxy / CLS sampling (analytics consent only) */
  useEffect(() => {
    if (!ready) return;
    const cfg = configRef.current;
    const consent = effectiveRef.current;
    if (
      !cfg.analytics.firstPartyEnabled ||
      !consent.analytics ||
      (gpcEnabled && cfg.privacy.honourGpc)
    )
      return;
    if (typeof PerformanceObserver === "undefined") return;
    let lcp = 0;
    let cls = 0;
    let inp = 0;
    const observers: PerformanceObserver[] = [];
    const observe = (
      type: string,
      callback: (entry: PerformanceEntry) => void,
    ) => {
      try {
        const observer = new PerformanceObserver((list) => {
          for (const entry of list.getEntries()) callback(entry);
        });
        observer.observe({ type, buffered: true } as PerformanceObserverInit);
        observers.push(observer);
      } catch {
        // Unsupported entry type; skip.
      }
    };
    observe("largest-contentful-paint", (entry) => {
      lcp = Math.max(lcp, entry.startTime);
    });
    observe("layout-shift", (entry) => {
      const shift = entry as PerformanceEntry & {
        value?: number;
        hadRecentInput?: boolean;
      };
      if (!shift.hadRecentInput && typeof shift.value === "number")
        cls += shift.value;
    });
    observe("event", (entry) => {
      const eventEntry = entry as PerformanceEntry & { duration?: number };
      if (typeof eventEntry.duration === "number" && eventEntry.duration > 0)
        inp = Math.max(inp, eventEntry.duration);
    });
    let sent = false;
    const send = () => {
      if (sent) return;
      sent = true;
      for (const observer of observers) observer.disconnect();
      if (lcp > 0)
        trackEvent({
          type: "web_vital",
          metric: "lcp",
          value: Math.round(lcp),
          pageType: inferPageTypeFromPath(pathname).pageType,
        });
      if (cls >= 0)
        trackEvent({
          type: "web_vital",
          metric: "cls",
          value: Number(cls.toFixed(4)),
          pageType: inferPageTypeFromPath(pathname).pageType,
        });
      if (inp > 0)
        trackEvent({
          type: "web_vital",
          metric: "inp",
          value: Math.round(inp),
          pageType: inferPageTypeFromPath(pathname).pageType,
        });
    };
    const timer = window.setTimeout(send, 8000);
    const onVisibility = () => {
      if (document.visibilityState === "hidden") send();
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisibility);
      for (const observer of observers) observer.disconnect();
    };
  }, [
    config.analytics.firstPartyEnabled,
    effectiveConsentState,
    gpcEnabled,
    pathname,
    ready,
    trackEvent,
  ]);

  const value: MonetizationContextValue = {
    ready,
    config,
    region,
    consent: storedConsent,
    effectiveConsentState,
    gpcEnabled,
    device,
    viewportWidth,
    fullscreen,
    modalOpen,
    processing,
    entitlements,
    experimentAssignments,
    updateConsent,
    trackEvent,
    decide,
    reportAdEvent,
  };

  return (
    <MonetizationContext.Provider value={value}>
      {children}
    </MonetizationContext.Provider>
  );
}
