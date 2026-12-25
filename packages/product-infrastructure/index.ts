export * from "./monetization/index.ts";

export type Plan =
  "free" | "plus" | "pro" | "developer" | "business" | "enterprise";
export interface Entitlements {
  plan: Plan;
  adFree: boolean;
  advancedTools: boolean;
  workflow: boolean;
  cloudWorkspace: boolean;
  apiCredits: number;
}
export const guestEntitlements: Entitlements = {
  plan: "free",
  adFree: false,
  advancedTools: false,
  workflow: false,
  cloudWorkspace: false,
  apiCredits: 0,
};
export interface EntitlementProvider {
  get(accountId: string): Promise<Entitlements>;
}
export type Placement =
  | "web-display"
  | "web-sidebar"
  | "web-in-content"
  | "web-category"
  | "web-anchor"
  | "mobile-banner"
  | "mobile-rewarded";
export interface AdConsent {
  allowed: boolean;
  personalized: boolean;
  rewardOptIn: boolean;
}
export interface AdContext {
  platform: "web" | "ios" | "android" | "api" | "mcp";
  placement: Placement;
  eligible: boolean;
  consent: AdConsent;
  entitlements: Entitlements;
  configured: boolean;
  criticalOperation: boolean;
  lastImpression?: number;
}
export function adEligible(c: AdContext, now = Date.now()) {
  return (
    c.configured &&
    c.eligible &&
    c.consent.allowed &&
    !c.entitlements.adFree &&
    !c.criticalOperation &&
    ["web", "ios", "android"].includes(c.platform) &&
    (c.placement !== "mobile-rewarded" || c.consent.rewardOptIn) &&
    (!c.lastImpression || now - c.lastImpression >= 60000)
  );
}
export interface AdAdapter {
  initialize(consent: AdConsent): Promise<void>;
  show(placement: Placement): Promise<"shown" | "unavailable" | "failed">;
}
export type AnalyticsEvent =
  | {
      name:
        | "tool_viewed"
        | "tool_execution_started"
        | "tool_execution_completed"
        | "tool_execution_failed";
      toolId: string;
      platform: string;
      durationMs?: number;
      executionId?: string;
    }
  | { name: "search_opened" | "feedback_submitted"; platform: string };
export interface AnalyticsAdapter {
  track(event: AnalyticsEvent): Promise<void>;
}
export const disabledAnalytics: AnalyticsAdapter = { async track() {} };
export const en = {
  home: "Home",
  explore: "Explore",
  search: "Search",
  workspace: "Workspace",
  profile: "Profile",
  run: "Run tool",
  result: "Result",
  offline: "Available offline",
} as const;
export type LocalizationKey = keyof typeof en;
