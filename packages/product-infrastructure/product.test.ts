import { it, expect } from "vitest";
import { adEligible, guestEntitlements } from "./index";
const context = {
  platform: "web" as const,
  placement: "web-display" as const,
  eligible: true,
  configured: true,
  criticalOperation: false,
  entitlements: guestEntitlements,
  consent: { allowed: true, personalized: false, rewardOptIn: false },
};
it("suppresses ads for agents, premium users, missing consent and frequency cap", () => {
  expect(adEligible(context)).toBe(true);
  expect(adEligible({ ...context, platform: "mcp" })).toBe(false);
  expect(
    adEligible({
      ...context,
      entitlements: { ...guestEntitlements, adFree: true },
    }),
  ).toBe(false);
  expect(
    adEligible({ ...context, consent: { ...context.consent, allowed: false } }),
  ).toBe(false);
  expect(adEligible({ ...context, lastImpression: Date.now() })).toBe(false);
  for (const placement of [
    "web-sidebar",
    "web-in-content",
    "web-category",
    "web-anchor",
  ] as const) {
    expect(adEligible({ ...context, placement })).toBe(true);
  }
  expect(
    adEligible({
      ...context,
      platform: "ios",
      placement: "mobile-rewarded",
    }),
  ).toBe(false);
  expect(
    adEligible({
      ...context,
      platform: "ios",
      placement: "mobile-rewarded",
      consent: { ...context.consent, rewardOptIn: true },
    }),
  ).toBe(true);
});
