"use client";

import Link from "next/link";
import {
  acceptAllConsent,
  rejectAllConsent,
} from "@utilora/product-infrastructure";
import { Badge } from "@/components/ui/primitives";
import { useMonetization } from "@/components/ads/monetization-provider";
import { getConsentChoiceLabel } from "@/lib/monetization/consent-client";

export function AdPreferences() {
  const { ready, config, consent, updateConsent } = useMonetization();
  const configured =
    config.enabled &&
    config.provider.enabled &&
    Boolean(config.provider.publisherId);

  if (!configured) {
    return (
      <div className="setting-row">
        <div className="setting-row-copy">
          <strong>Advertising</strong>
          <span>
            No advertising provider is configured in this build. ZappyKit does
            not load third-party ad scripts or set ad cookies. The consent-aware
            AdSense integration stays inactive until an operator configures a
            publisher ID and ad unit IDs.{" "}
            <Link href="/cookies" style={{ textDecoration: "underline" }}>
              Cookie details
            </Link>{" "}
            ·{" "}
            <Link
              href="/privacy-choices"
              style={{ textDecoration: "underline" }}
            >
              Privacy choices
            </Link>
          </span>
        </div>
        <div className="setting-row-control">
          <Badge tone="outline">Not configured</Badge>
        </div>
      </div>
    );
  }

  return (
    <div className="setting-row">
      <div className="setting-row-copy">
        <strong>Google AdSense</strong>
        <span>
          {ready
            ? `${getConsentChoiceLabel(consent)}. Ads load only when advertising consent is active.`
            : "Reading your local preference…"}{" "}
          <Link href="/privacy-choices" style={{ textDecoration: "underline" }}>
            Manage privacy choices
          </Link>
        </span>
      </div>
      <div className="setting-row-control ad-preferences-actions">
        <button
          type="button"
          className={`button button-small ${consent.advertising ? "button-primary" : "button-secondary"}`}
          aria-pressed={consent.advertising}
          onClick={() => updateConsent(acceptAllConsent())}
        >
          Accept all
        </button>
        <button
          type="button"
          className={`button button-small ${!consent.advertising ? "button-primary" : "button-secondary"}`}
          aria-pressed={!consent.advertising}
          onClick={() => updateConsent(rejectAllConsent())}
        >
          Reject non-essential
        </button>
      </div>
    </div>
  );
}
