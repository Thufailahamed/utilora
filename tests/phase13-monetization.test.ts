import { describe, expect, it } from "vitest";
import {
  AD_PROVIDER_ADAPTERS,
  PLACEMENT_IDS,
  PLACEMENT_REGISTRY,
  acceptAllConsent,
  adsenseReportUrl,
  adsenseUnitAttributes,
  assignExperimentVariant,
  assignRunningExperiments,
  buildAdsenseApprovalChecklist,
  buildEnvMonetizationConfig,
  classifyPrivacyRegion,
  compareForecastScenarios,
  computeRpmMetrics,
  consentFromTcf,
  createConsentDecision,
  createDefaultMonetizationConfig,
  createUnsetConsent,
  decideAdSlot,
  effectiveConsent,
  evaluateCmpReadiness,
  guestEntitlements,
  inferPageTypeFromPath,
  normalizePlacementId,
  parseAdsenseReport,
  parsePublisherId,
  rejectAllConsent,
  sanitizeAnalyticsPayload,
  sanitizePublicMonetizationConfig,
  toGoogleConsentMode,
  toolPageTypeForCategory,
  validateExperiment,
  validatePageRulePattern,
  withdrawConsent,
  approvalSummary,
  DEFAULT_FORECAST_INPUT,
  PLACEMENT_REGISTRY as registry,
  type AdConsentState,
  type AdSlotContext,
  type MonetizationConfig,
  type MonetizationExperiment,
  type PageType,
  type PlacementId,
} from "../packages/product-infrastructure/index.ts";

function enabledConfig(
  environment: MonetizationConfig["environment"] = "production",
): MonetizationConfig {
  const config = createDefaultMonetizationConfig(environment);
  config.enabled = true;
  config.provider.enabled = true;
  config.provider.publisherId = "ca-pub-1234567890123456";
  for (const unit of Object.values(config.units)) {
    unit.slotId = "1234567890";
    unit.providerId = "adsense";
    unit.enabled = true;
  }
  return config;
}

function context(
  overrides: Partial<AdSlotContext> & {
    placementId?: PlacementId;
    pageType?: PageType;
  } = {},
): AdSlotContext {
  return {
    placementId: "homepage_between_sections",
    pageType: "home",
    pathname: "/",
    contentLength: 2000,
    device: "desktop",
    viewportWidth: 1440,
    config: enabledConfig(),
    consent: acceptAllConsent("2026-12-23T00:00:00.000Z"),
    entitlements: guestEntitlements,
    ...overrides,
  };
}

describe("Phase 13 placement registry and configuration", () => {
  it("defines the canonical placement identifiers and safe defaults", () => {
    for (const id of [
      "homepage_between_sections",
      "category_infeed",
      "tool_desktop_sidebar",
      "tool_below_result",
      "tool_related_content",
      "article_incontent",
      "mobile_anchor",
    ] as const) {
      expect(PLACEMENT_IDS).toContain(id);
      expect(PLACEMENT_REGISTRY[id]).toBeTruthy();
    }
    const defaults = createDefaultMonetizationConfig("production");
    expect(defaults.enabled).toBe(false);
    expect(defaults.provider.enabled).toBe(false);
    expect(defaults.provider.publisherId).toBeNull();
    expect(defaults.provider.autoAds).toMatchObject({
      enabled: false,
      anchor: false,
      vignette: false,
      sideRail: false,
      inPage: false,
      multiplex: false,
      adIntents: false,
    });
    expect(defaults.placements.mobile_anchor.enabled).toBe(false);
    expect(defaults.placements.tool_related_content.enabled).toBe(false);
    expect(defaults.placements.category_infeed.enabled).toBe(false);
    expect(defaults.privacy.cmpProvider).toBe("utilora");
    expect(defaults.privacy.requireCertifiedCmp).toBe(true);
    expect(AD_PROVIDER_ADAPTERS.adsense.implemented).toBe(true);
    expect(AD_PROVIDER_ADAPTERS.placeholder.implemented).toBe(true);
    expect(AD_PROVIDER_ADAPTERS.direct.implemented).toBe(false);
  });

  it("builds environment configs with strict publisher, slot, placeholder and Auto Ads gates", () => {
    expect(buildEnvMonetizationConfig({}).enabled).toBe(false);
    expect(
      buildEnvMonetizationConfig({
        adsEnabled: "true",
        environment: "production",
      }).enabled,
    ).toBe(false);
    expect(
      buildEnvMonetizationConfig({
        adsEnabled: "true",
        adsenseClient: "invalid",
        slots: { homepage_between_sections: "1234567890" },
      }).enabled,
    ).toBe(false);
    const enabled = buildEnvMonetizationConfig({
      adsEnabled: "true",
      adsenseClient: "pub-1234567890123456",
      environment: "production",
      slots: {
        homepage_between_sections: "1234567890",
        tool_below_result: "not-a-slot",
      },
    });
    expect(enabled.enabled).toBe(true);
    expect(enabled.provider.publisherId).toBe("ca-pub-1234567890123456");
    expect(enabled.units.homepage_between_sections?.slotId).toBe("1234567890");
    expect(enabled.units.tool_below_result?.slotId).toBeNull();
    expect(enabled.provider.autoAds.vignette).toBe(false);
    expect(enabled.provider.autoAds.anchor).toBe(false);

    const placeholderDev = buildEnvMonetizationConfig({
      adsEnabled: "true",
      placeholder: "true",
      environment: "development",
    });
    expect(placeholderDev.enabled).toBe(true);
    expect(placeholderDev.provider.publisherId).toBeNull();
    expect(
      Object.values(placeholderDev.units).every(
        (unit) => unit.providerId === "placeholder",
      ),
    ).toBe(true);

    const placeholderProd = buildEnvMonetizationConfig({
      adsEnabled: "true",
      placeholder: "true",
      environment: "production",
    });
    expect(placeholderProd.enabled).toBe(false);
    expect(
      Object.values(placeholderProd.units).every(
        (unit) => unit.providerId === "adsense",
      ),
    ).toBe(true);

    const cmp = buildEnvMonetizationConfig({
      cmpProvider: "external",
      cmpScriptUrl: "https://cmp.example.test/script.js",
      cfWebAnalyticsToken: "abc12345xyz",
    });
    expect(cmp.privacy.cmpProvider).toBe("external");
    expect(cmp.privacy.cmpScriptUrl).toBe("https://cmp.example.test/script.js");
    expect(cmp.analytics.cloudflareWebAnalyticsToken).toBe("abc12345xyz");
    expect(
      buildEnvMonetizationConfig({ cmpScriptUrl: "javascript:alert(1)" })
        .privacy.cmpScriptUrl,
    ).toBeNull();
  });

  it("sanitizes untrusted runtime configuration without prototype pollution", () => {
    const raw = JSON.parse(
      '{"enabled":true,"provider":{"enabled":true,"publisherId":"ca-pub-1234567890123456"},"units":{"homepage_between_sections":{"slotId":"1234567890","enabled":true}},"placements":{"homepage_between_sections":{"maxPerPage":99,"minViewportWidth":-4}},"pageRules":[{"pattern":"/ok/*"},{"pattern":"http://bad"},{"pattern":"/**"}],"deviceRules":{"mobile":{"maxPlacements":999}},"experiments":[{"id":"bad id","status":"running","placementId":"mobile_anchor","trafficPercent":100,"variants":[],"metrics":[]}],"__proto__":{"polluted":true}}',
    );
    const sanitized = sanitizePublicMonetizationConfig(raw);
    expect(sanitized.enabled).toBe(true);
    expect(sanitized.provider.publisherId).toBe("ca-pub-1234567890123456");
    expect(sanitized.units.homepage_between_sections?.slotId).toBe(
      "1234567890",
    );
    expect(sanitized.placements.homepage_between_sections?.maxPerPage).toBe(5);
    expect(
      sanitized.placements.homepage_between_sections?.minViewportWidth,
    ).toBe(0);
    expect(sanitized.deviceRules.mobile.maxPlacements).toBe(8);
    expect(sanitized.pageRules.map((rule) => rule.pattern)).toEqual(["/ok/*"]);
    expect(sanitized.experiments).toEqual([]);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(parsePublisherId("pub-1234567890123456")).toBe(
      "ca-pub-1234567890123456",
    );
    expect(parsePublisherId("ca-pub-123")).toBeNull();
    expect(validatePageRulePattern("/promo/*")).toBeNull();
    expect(validatePageRulePattern("promo")).toMatch(/start/);
    expect(validatePageRulePattern("/a/**")).toMatch(/Nested/);
    expect(normalizePlacementId("below-results")).toBe("tool_below_result");
    expect(normalizePlacementId("anchor")).toBe("mobile_anchor");
  });
});

describe("Phase 13 consent and privacy", () => {
  const allowed = acceptAllConsent("2026-12-23T00:00:00.000Z");

  it("supports accept, custom, reject, withdrawal, GPC and Consent Mode v2 mapping", () => {
    expect(allowed).toMatchObject({
      status: "accepted_all",
      analytics: true,
      advertising: true,
      personalization: true,
    });
    const custom = createConsentDecision({
      analytics: true,
      advertising: true,
      personalization: false,
    });
    expect(custom.status).toBe("custom");
    expect(custom.personalization).toBe(false);
    expect(custom.personalization).toBe(false);
    expect(
      createConsentDecision({
        analytics: false,
        advertising: false,
        personalization: true,
      }).personalization,
    ).toBe(false);
    expect(rejectAllConsent().status).toBe("rejected_all");
    expect(withdrawConsent().status).toBe("withdrawn");
    expect(toGoogleConsentMode(allowed)).toMatchObject({
      ad_storage: "granted",
      ad_user_data: "granted",
      ad_personalization: "granted",
      analytics_storage: "granted",
      functionality_storage: "granted",
      security_storage: "granted",
    });
    expect(toGoogleConsentMode(withdrawConsent())).toMatchObject({
      ad_storage: "denied",
      ad_user_data: "denied",
      ad_personalization: "denied",
      analytics_storage: "denied",
      functionality_storage: "granted",
    });
    const gpc = effectiveConsent(allowed, true, true);
    expect(gpc).toMatchObject({
      status: "withdrawn",
      analytics: false,
      advertising: false,
      source: "gpc",
    });
    expect(effectiveConsent(allowed, true, false).advertising).toBe(true);
    expect(createUnsetConsent().status).toBe("unset");
  });

  it("classifies regions, TCF consent and certified CMP readiness conservatively", () => {
    expect(classifyPrivacyRegion("DE")).toBe("eea");
    expect(classifyPrivacyRegion("GB")).toBe("uk");
    expect(classifyPrivacyRegion("CH")).toBe("switzerland");
    expect(classifyPrivacyRegion("US")).toBe("us");
    expect(classifyPrivacyRegion("IN")).toBe("global");
    expect(classifyPrivacyRegion(undefined)).toBe("global");

    expect(consentFromTcf({ gdprApplies: false })).toBeNull();
    expect(
      consentFromTcf({
        gdprApplies: true,
        purpose: { consents: { "1": true, "2": true, "3": true, "7": true } },
      }),
    ).toMatchObject({
      advertising: true,
      personalization: true,
      analytics: false,
      source: "cmp",
    });
    expect(
      consentFromTcf({ gdprApplies: true, purpose: { consents: {} } }),
    ).toMatchObject({ advertising: false, analytics: false });

    const baseConfig = createDefaultMonetizationConfig("production");
    expect(
      evaluateCmpReadiness(baseConfig.privacy, "eea", "adsense").satisfied,
    ).toBe(false);
    expect(
      evaluateCmpReadiness(baseConfig.privacy, "us", "adsense").satisfied,
    ).toBe(true);
    const external = {
      ...baseConfig.privacy,
      cmpProvider: "external" as const,
      cmpScriptUrl: "https://cmp.example.test/cmp.js",
    };
    expect(evaluateCmpReadiness(external, "eea", "adsense").satisfied).toBe(
      true,
    );
    expect(
      evaluateCmpReadiness(baseConfig.privacy, "eea", "placeholder").satisfied,
    ).toBe(true);
  });
});

describe("Phase 13 rule-based placement engine", () => {
  it("suppresses ads for missing consent, GPC, ad-free entitlement and disabled config", () => {
    expect(
      decideAdSlot(
        context({ config: createDefaultMonetizationConfig("production") }),
      ).reason,
    ).toBe("master_disabled");
    expect(
      decideAdSlot(context({ consent: createUnsetConsent() })).reason,
    ).toBe("consent_missing");
    expect(decideAdSlot(context({ consent: rejectAllConsent() })).reason).toBe(
      "consent_missing",
    );
    expect(decideAdSlot(context({ gpcEnabled: true })).reason).toBe(
      "gpc_opt_out",
    );
    expect(
      decideAdSlot(
        context({
          entitlements: { ...guestEntitlements, adFree: true, plan: "pro" },
        }),
      ).reason,
    ).toBe("ad_free");
  });

  it("excludes sensitive pages, custom page rules and disabled categories", () => {
    expect(decideAdSlot(context({ pageType: "settings" })).reason).toBe(
      "page_type_not_allowed",
    );
    expect(
      decideAdSlot(context({ pathname: "/settings/advertising" })).reason,
    ).toBe("page_excluded");
    expect(decideAdSlot(context({ pathname: "/workspace/saved" })).reason).toBe(
      "page_excluded",
    );
    expect(
      decideAdSlot(
        context({
          pathname: "/roadmap",
          config: (() => {
            const config = enabledConfig();
            config.pageRules.push({
              id: "roadmap",
              pattern: "/roadmap",
              mode: "exclude",
              reason: "test",
            });
            return config;
          })(),
        }),
      ).reason,
    ).toBe("page_excluded");
    const categoryDisabled = enabledConfig();
    categoryDisabled.categoryRules.calculators = {
      enabled: false,
      maxPlacements: null,
      allowedPlacements: null,
    };
    expect(
      decideAdSlot(
        context({
          placementId: "tool_below_result",
          pageType: "calculator",
          categoryId: "calculators",
          pathname: "/calculators/percentage",
          config: categoryDisabled,
        }),
      ).reason,
    ).toBe("category_disabled");
    const restricted = enabledConfig();
    restricted.categoryRules.calculators = {
      enabled: true,
      maxPlacements: null,
      allowedPlacements: ["tool_related_content"],
    };
    expect(
      decideAdSlot(
        context({
          placementId: "tool_below_result",
          pageType: "calculator",
          categoryId: "calculators",
          pathname: "/calculators/percentage",
          config: restricted,
        }),
      ).reason,
    ).toBe("category_placement_disallowed");
  });

  it("applies viewport, device, sidebar, content, processing, fullscreen and modal rules", () => {
    const config = enabledConfig();
    config.placements.mobile_anchor.enabled = true;
    config.deviceRules.mobile.anchorEnabled = true;
    expect(
      decideAdSlot(
        context({
          placementId: "tool_desktop_sidebar",
          pageType: "calculator",
          categoryId: "calculators",
          pathname: "/calculators/percentage",
          config,
          device: "mobile",
          viewportWidth: 390,
        }),
      ).reason,
    ).toBe("placement_device_disabled");
    expect(
      decideAdSlot(
        context({
          placementId: "tool_desktop_sidebar",
          pageType: "calculator",
          categoryId: "calculators",
          pathname: "/calculators/percentage",
          config,
          viewportWidth: 1000,
        }),
      ).reason,
    ).toBe("viewport_too_small");
    expect(
      decideAdSlot(
        context({
          placementId: "tool_desktop_sidebar",
          pageType: "calculator",
          categoryId: "calculators",
          pathname: "/calculators/percentage",
          config,
          viewportWidth: 1920,
        }),
      ).eligible,
    ).toBe(true);
    const sidebarOff = enabledConfig();
    sidebarOff.deviceRules.desktop.sidebarEnabled = false;
    expect(
      decideAdSlot(
        context({
          placementId: "tool_desktop_sidebar",
          pageType: "calculator",
          categoryId: "calculators",
          pathname: "/calculators/percentage",
          config: sidebarOff,
          viewportWidth: 1920,
        }),
      ).reason,
    ).toBe("sidebar_disabled");

    const related = enabledConfig();
    related.placements.tool_related_content.enabled = true;
    expect(
      decideAdSlot(
        context({
          placementId: "tool_related_content",
          pageType: "calculator",
          categoryId: "calculators",
          pathname: "/calculators/percentage",
          config: related,
          contentLength: 200,
        }),
      ).reason,
    ).toBe("insufficient_content");
    expect(
      decideAdSlot(
        context({
          placementId: "tool_related_content",
          pageType: "calculator",
          categoryId: "calculators",
          pathname: "/calculators/percentage",
          config: related,
          contentLength: 900,
        }),
      ).eligible,
    ).toBe(true);

    expect(
      decideAdSlot(
        context({
          placementId: "tool_below_result",
          pageType: "calculator",
          categoryId: "calculators",
          pathname: "/calculators/percentage",
          processing: true,
        }),
      ).reason,
    ).toBe("processing_active");
    expect(
      decideAdSlot(
        context({
          placementId: "tool_desktop_sidebar",
          pageType: "calculator",
          categoryId: "calculators",
          pathname: "/calculators/percentage",
          processing: true,
          viewportWidth: 1920,
        }),
      ).eligible,
    ).toBe(true);
    expect(decideAdSlot(context({ fullscreen: true })).reason).toBe(
      "fullscreen",
    );
    expect(decideAdSlot(context({ modalOpen: true })).reason).toBe(
      "modal_open",
    );
    expect(
      decideAdSlot(
        context({
          placementId: "mobile_anchor",
          device: "mobile",
          viewportWidth: 390,
          pageType: "home",
          config,
        }),
      ).eligible,
    ).toBe(true);
    const anchorOff = enabledConfig();
    anchorOff.placements.mobile_anchor.enabled = true;
    expect(
      decideAdSlot(
        context({
          placementId: "mobile_anchor",
          device: "mobile",
          viewportWidth: 390,
          config: anchorOff,
        }),
      ).reason,
    ).toBe("anchor_disabled");
  });

  it("enforces content density caps with priority ordering and daily exclusions", () => {
    const config = enabledConfig();
    config.placements.category_infeed.enabled = true;
    config.placements.category_below_content.enabled = true;
    const eligible = decideAdSlot(
      context({
        placementId: "category_infeed",
        pageType: "category",
        categoryId: "pdf",
        pathname: "/pdf",
        contentLength: 5000,
        config,
      }),
    );
    expect(eligible.eligible).toBe(true);
    expect(eligible.selectedPlacements).toContain("category_infeed");
    expect(eligible.selectedPlacements).toContain("category_below_content");
    const capped = structuredClone(config);
    capped.deviceRules.desktop.maxPlacements = 1;
    const lowerPriority = decideAdSlot(
      context({
        placementId: "category_below_content",
        pageType: "category",
        categoryId: "pdf",
        pathname: "/pdf",
        contentLength: 5000,
        config: capped,
      }),
    );
    expect(lowerPriority.reason).toBe("density_cap");
    const sidebar = decideAdSlot(
      context({
        placementId: "category_desktop_sidebar",
        pageType: "category",
        categoryId: "pdf",
        pathname: "/pdf",
        contentLength: 5000,
        config: capped,
      }),
    );
    expect(sidebar.reason).toBe("density_cap");

    const homeMax = decideAdSlot(
      context({ placementId: "homepage_between_sections", index: 2 }),
    );
    expect(homeMax.reason).toBe("density_cap");
    expect(decideAdSlot(context({ index: 1 })).eligible).toBe(true);

    expect(
      decideAdSlot(
        context({
          placementId: "tool_below_result",
          pageType: "daily-tool",
          categoryId: "daily",
          pathname: "/daily/timer",
          contentLength: 900,
        }),
      ).reason,
    ).toBe("page_type_not_allowed");
    const dailyRelated = enabledConfig();
    dailyRelated.placements.tool_related_content.enabled = true;
    expect(
      decideAdSlot(
        context({
          placementId: "tool_related_content",
          pageType: "daily-tool",
          categoryId: "daily",
          pathname: "/daily/timer",
          contentLength: 900,
          config: dailyRelated,
        }),
      ).eligible,
    ).toBe(true);
  });

  it("enforces units, certified CMP region gates, placeholders and experiments", () => {
    const noSlot = enabledConfig();
    noSlot.units.homepage_between_sections!.slotId = null;
    expect(decideAdSlot(context({ config: noSlot })).reason).toBe(
      "unit_missing_or_disabled",
    );

    const eea = decideAdSlot(
      context({ region: "eea", consent: acceptAllConsent() }),
    );
    expect(eea.reason).toBe("certified_cmp_required");
    const cmpConfig = enabledConfig();
    cmpConfig.privacy.cmpProvider = "external";
    cmpConfig.privacy.cmpScriptUrl = "https://cmp.example.test/cmp.js";
    expect(
      decideAdSlot(
        context({
          region: "eea",
          config: cmpConfig,
          consent: acceptAllConsent(),
        }),
      ).reason,
    ).toBe("consent_missing");
    expect(
      decideAdSlot(
        context({
          region: "eea",
          config: cmpConfig,
          consent: {
            ...acceptAllConsent(),
            source: "cmp",
          } satisfies AdConsentState,
        }),
      ).eligible,
    ).toBe(true);

    const devPlaceholder = createDefaultMonetizationConfig("development");
    devPlaceholder.enabled = true;
    devPlaceholder.provider.enabled = true;
    for (const unit of Object.values(devPlaceholder.units)) {
      unit.providerId = "placeholder";
      unit.slotId = null;
    }
    const placeholder = decideAdSlot(
      context({ config: devPlaceholder, pathname: "/", pageType: "home" }),
    );
    expect(placeholder.eligible).toBe(true);
    expect(placeholder.providerId).toBe("placeholder");
    const forbidden = structuredClone(devPlaceholder);
    forbidden.environment = "production";
    expect(decideAdSlot(context({ config: forbidden })).reason).toBe(
      "provider_not_configured",
    );

    const experiment: MonetizationExperiment = {
      id: "homepage_test",
      name: "Homepage test",
      status: "running",
      placementId: "homepage_between_sections",
      trafficPercent: 100,
      variants: [
        {
          id: "control",
          label: "Control",
          weight: 50,
          overrides: { enabled: true },
        },
        {
          id: "treatment",
          label: "Treatment",
          weight: 50,
          overrides: { enabled: false },
        },
      ],
      metrics: ["page_rpm"],
    };
    const expConfig = enabledConfig();
    expConfig.experiments = [experiment];
    const control = decideAdSlot(
      context({
        config: expConfig,
        experimentAssignments: {
          homepage_test: { variantId: "control", overrides: { enabled: true } },
        },
      }),
    );
    expect(control.eligible).toBe(true);
    expect(control.experiment).toEqual({
      id: "homepage_test",
      variantId: "control",
    });
    expect(
      decideAdSlot(
        context({
          config: expConfig,
          experimentAssignments: {
            homepage_test: {
              variantId: "treatment",
              overrides: { enabled: false },
            },
          },
        }),
      ).reason,
    ).toBe("experiment_disabled");
  });

  it("maps page types and ad unit attributes correctly", () => {
    expect(toolPageTypeForCategory("calculators")).toBe("calculator");
    expect(toolPageTypeForCategory("finance")).toBe("finance-tool");
    expect(toolPageTypeForCategory("pdf")).toBe("pdf-tool");
    expect(toolPageTypeForCategory("image")).toBe("image-tool");
    expect(toolPageTypeForCategory("files")).toBe("file-tool");
    expect(toolPageTypeForCategory("video")).toBe("media-tool");
    expect(toolPageTypeForCategory("audio")).toBe("media-tool");
    expect(toolPageTypeForCategory("developer")).toBe("developer-tool");
    expect(toolPageTypeForCategory("generators")).toBe("generator-tool");
    expect(toolPageTypeForCategory("daily")).toBe("daily-tool");
    expect(inferPageTypeFromPath("/")).toEqual({ pageType: "home" });
    expect(inferPageTypeFromPath("/calculators/percentage")).toEqual({
      pageType: "calculator",
      categoryId: "calculators",
    });
    expect(inferPageTypeFromPath("/blog/guide")).toEqual({
      pageType: "article",
    });
    expect(inferPageTypeFromPath("/settings")).toEqual({
      pageType: "settings",
    });
    expect(inferPageTypeFromPath("/design")).toEqual({ pageType: "directory" });
    expect(inferPageTypeFromPath("/design/icons")).toEqual({
      pageType: "category",
    });
    expect(inferPageTypeFromPath("/design/collections/variable-fonts")).toEqual(
      { pageType: "collection" },
    );
    expect(inferPageTypeFromPath("/home/calculators")).toEqual({
      pageType: "calculator",
    });
    expect(inferPageTypeFromPath("/tech/gpus")).toEqual({
      pageType: "category",
    });
    expect(inferPageTypeFromPath("/tech/guides/best-gpu")).toEqual({
      pageType: "article",
    });
    expect(inferPageTypeFromPath("/tech/products/rtx-4090")).toEqual({
      pageType: "directory",
    });
    expect(inferPageTypeFromPath("/deals")).toEqual({ pageType: "directory" });
    expect(inferPageTypeFromPath("/deals/category/electronics")).toEqual({
      pageType: "category",
    });
    expect(inferPageTypeFromPath("/deals/some-offer")).toEqual({
      pageType: "article",
    });
    expect(inferPageTypeFromPath("/play")).toEqual({ pageType: "directory" });
    expect(inferPageTypeFromPath("/play/chess")).toEqual({ pageType: "tool" });
    expect(inferPageTypeFromPath("/gradients")).toEqual({
      pageType: "directory",
    });
    expect(inferPageTypeFromPath("/templates/resume-basic")).toEqual({
      pageType: "directory",
    });
    expect(inferPageTypeFromPath("/folders/studio")).toEqual({
      pageType: "directory",
    });
    expect(inferPageTypeFromPath("/discover")).toEqual({
      pageType: "directory",
    });
    expect(inferPageTypeFromPath("/opensource")).toEqual({
      pageType: "directory",
    });
    expect(inferPageTypeFromPath("/agents/tools")).toEqual({
      pageType: "docs",
    });
    expect(inferPageTypeFromPath("/workflows/run/image-web")).toEqual({
      pageType: "tool",
    });
    expect(inferPageTypeFromPath("/converters/pairs/km-to-mi")).toEqual({
      pageType: "converter",
      categoryId: "converters",
    });
    expect(inferPageTypeFromPath("/about")).toEqual({ pageType: "article" });
    expect(inferPageTypeFromPath("/faq")).toEqual({ pageType: "help" });
    for (const excludedPath of [
      "/design/favorites",
      "/design/search",
      "/home/search",
      "/home/compare",
      "/home/projects",
      "/tech/saved",
      "/tech/search",
      "/tech/embed/rtx-4090",
      "/deals/saved",
      "/deals/search",
      "/deals/profile",
      "/deals/alerts",
      "/deals/desk",
      "/deals/submit",
      "/deals/merchant",
      "/play/favorites",
      "/play/profile",
      "/play/recent",
      "/privacy",
      "/privacy-choices",
      "/cookies",
      "/terms",
    ]) {
      expect(decideAdSlot(context({ pathname: excludedPath })).reason).toBe(
        "page_excluded",
      );
    }
    const unit = createDefaultMonetizationConfig().units.tool_below_result!;
    expect(adsenseUnitAttributes(unit)["data-ad-slot"]).toBe("");
    expect(
      adsenseUnitAttributes({ ...unit, slotId: "1234567890" })[
        "data-ad-format"
      ],
    ).toBe("auto");
    expect(Object.keys(AD_PROVIDER_ADAPTERS).sort()).toEqual([
      "adsense",
      "direct",
      "placeholder",
    ]);
    expect(registry.homepage_between_sections.format).toBe(
      "responsive-display",
    );
  });
});

describe("Phase 13 experiments, analytics, revenue reports and forecasting", () => {
  it("assigns deterministic experiment variants and validates definitions", () => {
    const experiment: MonetizationExperiment = {
      id: "density_test",
      name: "Density test",
      status: "running",
      placementId: "mobile_anchor",
      trafficPercent: 100,
      variants: [
        { id: "control", label: "Control", weight: 50 },
        { id: "treatment", label: "Treatment", weight: 50 },
      ],
      metrics: ["page_rpm"],
    };
    const first = assignExperimentVariant(experiment, "visitor_1234567890");
    const second = assignExperimentVariant(experiment, "visitor_1234567890");
    expect(first?.id).toBe(second?.id);
    expect(["control", "treatment"]).toContain(first?.id);
    expect(
      assignExperimentVariant({ ...experiment, status: "paused" }, "x"),
    ).toBeNull();
    expect(
      assignExperimentVariant({ ...experiment, trafficPercent: 0 }, "x"),
    ).toBeNull();
    expect(
      assignRunningExperiments([experiment], "visitor_1234567890").density_test
        ?.variantId,
    ).toBe(first?.id);
    expect(validateExperiment(experiment)).toEqual([]);
    expect(
      validateExperiment({
        ...experiment,
        variants: [{ id: "a", label: "A", weight: 0 }],
        metrics: [],
      }).length,
    ).toBeGreaterThan(0);
  });

  it("computes RPM metrics safely and parses official AdSense report responses", () => {
    expect(
      computeRpmMetrics({
        revenue: 12,
        pageviews: 3000,
        impressions: 4000,
        adRequests: 5000,
        matchedRequests: 4000,
        clicks: 40,
      }),
    ).toEqual({
      pageRpm: 4,
      impressionRpm: 3,
      fillRate: 0.8,
      ctr: 0.01,
    });
    expect(
      computeRpmMetrics({
        revenue: 0,
        pageviews: 0,
        impressions: 0,
        adRequests: 0,
      }),
    ).toEqual({
      pageRpm: null,
      impressionRpm: null,
      fillRate: null,
      ctr: null,
    });
    const url = adsenseReportUrl({
      accountId: "pub-1234567890123456",
      dateRange: "LAST_30_DAYS",
      dimensions: ["DATE", "COUNTRY_NAME"],
      metrics: ["ESTIMATED_EARNINGS", "PAGE_VIEWS"],
      orderBy: ["+DATE"],
    });
    expect(url).toContain(
      "https://adsense.googleapis.com/v2/accounts/pub-1234567890123456/reports:generate?",
    );
    expect(url).toContain("dimensions=DATE&dimensions=COUNTRY_NAME");
    expect(url).toContain("metrics=ESTIMATED_EARNINGS&metrics=PAGE_VIEWS");
    expect(url).toContain("dateRange=LAST_30_DAYS");

    const parsed = parseAdsenseReport({
      headers: [
        { name: "DATE", type: "DIMENSION" },
        {
          name: "ESTIMATED_EARNINGS",
          type: "METRIC_CURRENCY",
          currencyCode: "USD",
        },
        { name: "PAGE_VIEWS", type: "METRIC_TALLY" },
        { name: "IMPRESSIONS", type: "METRIC_TALLY" },
        { name: "AD_REQUESTS", type: "METRIC_TALLY" },
        { name: "MATCHED_AD_REQUESTS", type: "METRIC_TALLY" },
        { name: "CLICKS", type: "METRIC_TALLY" },
        {
          name: "PAGE_VIEWS_RPM",
          type: "METRIC_CURRENCY",
          currencyCode: "USD",
        },
      ],
      rows: [
        {
          cells: [
            { value: "2026-12-20" },
            { value: "10.50" },
            { value: "3000" },
            { value: "4000" },
            { value: "5000" },
            { value: "4000" },
            { value: "40" },
            { value: "3.50" },
          ],
        },
        {
          cells: [
            { value: "2026-12-21" },
            { value: "2.00" },
            { value: "1000" },
            { value: "1000" },
            { value: "1200" },
            { value: "900" },
            { value: "5" },
            { value: "2.00" },
          ],
        },
      ],
      totals: {
        cells: [
          {},
          { value: "12.50" },
          { value: "4000" },
          { value: "5000" },
          { value: "6200" },
          { value: "4900" },
          { value: "45" },
          { value: "3.125" },
        ],
      },
      startDate: { year: 2026, month: 12, day: 20 },
      endDate: { year: 2026, month: 12, day: 21 },
    });
    expect(parsed.currencyCode).toBe("USD");
    expect(parsed.rows).toHaveLength(2);
    expect(parsed.rows[0]?.dimensions.DATE).toBe("2026-12-20");
    expect(parsed.rows[0]?.metrics.ESTIMATED_EARNINGS).toBe(10.5);
    expect(parsed.metrics).toMatchObject({
      estimatedEarnings: 12.5,
      pageviews: 4000,
      impressions: 5000,
      adRequests: 6200,
      matchedAdRequests: 4900,
      clicks: 45,
      pageRpm: 3.125,
    });
    expect(parsed.metrics.fillRate).toBeCloseTo(4900 / 6200);
    expect(parsed.startDate).toBe("2026-12-20");
    expect(parsed.endDate).toBe("2026-12-21");
  });

  it("sanitizes analytics payloads and strips private or unsafe fields", () => {
    const payload = sanitizeAnalyticsPayload({
      visitorId: "visitor_1234567890abcdef",
      sessionStart: true,
      events: [
        {
          type: "pageview",
          path: "/calculators/percentage?secret=1",
          pageType: "calculator",
          categoryId: "calculators",
          device: "desktop",
          source: "search.example",
          input: "private value",
          experiments: [{ id: "exp", variant: "control" }],
        },
        { type: "tool_complete", toolId: "percentage_calculator", value: 30 },
        {
          type: "ad_event",
          placementId: "tool_below_result",
          status: "requested",
        },
        { type: "not_real", path: "/" },
        { type: "pageview", path: "javascript:alert(1)" },
        { type: "web_vital", metric: "cls", value: 0.02 },
      ],
    });
    expect(payload?.events).toHaveLength(5);
    expect(payload?.events[0]).toMatchObject({
      type: "pageview",
      path: "/calculators/percentage",
      pageType: "calculator",
      device: "desktop",
    });
    expect(payload?.events[0]).not.toHaveProperty("input");
    expect(JSON.stringify(payload)).not.toContain("secret=1");
    expect(
      payload?.events.some(
        (event) => event.type === "pageview" && event.path === undefined,
      ),
    ).toBe(true);
    expect(
      sanitizeAnalyticsPayload({ events: [{ type: "pageview", path: "/" }] })
        ?.visitorId,
    ).toBeUndefined();
    expect(
      sanitizeAnalyticsPayload({
        events: [{ type: "ad_event", status: "fake_status" }],
      })?.events[0]?.status,
    ).toBeUndefined();
  });

  it("calculates forecasts with mutually exclusive page RPM and impression eCPM models", () => {
    const base = {
      ...DEFAULT_FORECAST_INPUT,
      monthlyVisitors: 100_000,
      pagesPerSession: 2,
      adImpressionsPerPage: 2,
      fillRate: 0.5,
      pageRpm: 5,
      impressionEcpm: 999,
      monthlyTrafficGrowthRate: 0,
      monthlyInfrastructureCost: 100,
      monthlyCostGrowthRate: 0,
      geographicDistribution: [],
    };
    const pageModel = (() => {
      return import("../packages/product-infrastructure/index.ts").then((mod) =>
        mod.calculateRevenueForecast({ ...base, revenueModel: "page_rpm" }),
      );
    })();
    return pageModel.then((result) => {
      expect(result.months[0]?.pageviews).toBe(200_000);
      expect(result.months[0]?.revenue).toBe(1000);
      expect(result.months[0]?.adImpressions).toBe(400_000);
      expect(result.months[0]?.filledImpressions).toBe(200_000);
      expect(result.annual.revenue).toBe(12_000);
      expect(result.annual.infrastructureCost).toBe(1200);
      expect(result.annual.operatingProfit).toBe(10_800);
      expect(result.hypothetical).toBe(true);
    });
  });

  it("handles eCPM mode, growth, geo weighting, costs and scenario comparisons", async () => {
    const { calculateRevenueForecast } =
      await import("../packages/product-infrastructure/index.ts");
    const base = {
      ...DEFAULT_FORECAST_INPUT,
      monthlyVisitors: 100_000,
      pagesPerSession: 2,
      adImpressionsPerPage: 2,
      fillRate: 0.5,
      pageRpm: 999,
      impressionEcpm: 4,
      monthlyTrafficGrowthRate: 0,
      monthlyInfrastructureCost: 100,
      monthlyCostGrowthRate: 0,
      geographicDistribution: [],
      revenueModel: "impression_ecpm" as const,
    };
    const result = calculateRevenueForecast(base);
    expect(result.months[0]?.pageviews).toBe(200_000);
    expect(result.months[0]?.filledImpressions).toBe(200_000);
    expect(result.months[0]?.revenue).toBe(800);
    expect(result.annual.revenue).toBe(9600);

    const overridePageviews = calculateRevenueForecast({
      ...base,
      revenueModel: "page_rpm",
      pageRpm: 5,
      monthlyPageviews: 50_000,
    });
    expect(overridePageviews.months[0]?.pageviews).toBe(50_000);
    expect(overridePageviews.months[0]?.revenue).toBe(250);

    const growth = calculateRevenueForecast({
      ...base,
      revenueModel: "page_rpm",
      pageRpm: 5,
      monthlyTrafficGrowthRate: 0.1,
      monthlyCostGrowthRate: 0.02,
    });
    expect(growth.months[1]?.pageviews).toBeCloseTo(220_000);
    expect(growth.months[1]?.revenue).toBeCloseTo(1100);
    expect(growth.months[1]?.infrastructureCost).toBeCloseTo(102);
    expect(growth.annual.revenue).toBeGreaterThan(12_000);

    const geo = calculateRevenueForecast({
      ...base,
      revenueModel: "page_rpm",
      pageRpm: 4,
      geographicDistribution: [
        { region: "US", trafficShare: 50, rpmMultiplier: 2 },
        { region: "EU", trafficShare: 50, rpmMultiplier: 1 },
      ],
    });
    expect(geo.effectivePageRpm).toBeCloseTo(6);
    expect(geo.months[0]?.revenue).toBeCloseTo(1200);

    const expensive = calculateRevenueForecast({
      ...base,
      revenueModel: "page_rpm",
      pageRpm: 0.1,
      monthlyInfrastructureCost: 500,
    });
    expect(expensive.months[0]?.operatingProfit).toBeLessThan(0);
    expect(Number.isFinite(expensive.annual.operatingProfit)).toBe(true);

    const zero = calculateRevenueForecast({
      ...base,
      monthlyVisitors: 0,
      pageRpm: 0,
      monthlyInfrastructureCost: 0,
    });
    expect(zero.annual.revenue).toBe(0);
    expect(Number.isFinite(zero.annual.operatingProfit)).toBe(true);

    const comparison = compareForecastScenarios([
      {
        id: "low",
        name: "Low",
        input: { ...base, monthlyInfrastructureCost: 12_000 },
      },
      { id: "high", name: "High", input: base },
    ]);
    expect(comparison.bestAnnualProfitScenarioId).toBe("high");
    expect(
      comparison.scenarios.find((item) => item.id === "low")?.breakEvenMonth,
    ).toBeNull();
  });

  it("builds an honest approval checklist with official references", () => {
    const checklist = buildAdsenseApprovalChecklist({
      publishedTools: 931,
      liveCategories: 12,
      blogPosts: 3,
      helpArticles: 6,
      seoErrors: 0,
      publicationNotReady: 0,
      hasAboutPage: true,
      hasContactPage: true,
      hasPrivacyPage: true,
      hasTermsPage: true,
      hasCookiePage: true,
      hasPrivacyChoicesPage: true,
      hasFaqPage: true,
      legalDraftReviewed: false,
      certifiedCmpConfigured: false,
      consentModeConfigured: true,
      publisherConfigured: false,
      adsTxtRouteReady: false,
      ownershipVerificationReady: false,
      accountApproved: false,
      manualLinkCrawlComplete: false,
      contentRightsReviewed: false,
      mobileQaComplete: false,
      adsEnabled: false,
    });
    const summary = approvalSummary(checklist);
    expect(summary.guaranteedApproval).toBe(false);
    expect(summary.blockers).toBe(0);
    expect(summary.manual).toBeGreaterThan(0);
    expect(
      checklist.every((item) => item.officialReference.startsWith("https://")),
    ).toBe(true);
    expect(checklist.find((item) => item.id === "consent-cmp")?.status).toBe(
      "manual",
    );
    expect(checklist.find((item) => item.id === "consent-mode")?.status).toBe(
      "satisfied",
    );
    expect(
      buildAdsenseApprovalChecklist({
        publishedTools: 0,
        liveCategories: 0,
        blogPosts: 0,
        helpArticles: 0,
        seoErrors: 5,
        publicationNotReady: 1,
        hasAboutPage: false,
        hasContactPage: false,
        hasPrivacyPage: false,
        hasTermsPage: false,
        hasCookiePage: false,
        hasPrivacyChoicesPage: false,
        hasFaqPage: false,
        legalDraftReviewed: false,
        certifiedCmpConfigured: false,
        consentModeConfigured: false,
        publisherConfigured: false,
        adsTxtRouteReady: false,
        ownershipVerificationReady: false,
        accountApproved: false,
        manualLinkCrawlComplete: false,
        contentRightsReviewed: false,
        mobileQaComplete: false,
        adsEnabled: false,
      }).some((item) => item.status === "blocker"),
    ).toBe(true);
  });
});
