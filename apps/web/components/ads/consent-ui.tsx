"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  acceptAllConsent,
  createConsentDecision,
  evaluateCmpReadiness,
  rejectAllConsent,
  withdrawConsent,
} from "@utilora/product-infrastructure";
import { useMonetization, hasOptionalProviders } from "./monetization-provider";
import { getConsentChoiceLabel } from "@/lib/monetization/consent-client";

export function ConsentBanner() {
  const { ready, config, consent, region, gpcEnabled, updateConsent } =
    useMonetization();
  if (!ready) return null;
  if (!hasOptionalProviders(config)) return null;
  if (consent.status !== "unset") return null;
  const honourGpc = gpcEnabled && config.privacy.honourGpc;
  const cmp = evaluateCmpReadiness(config.privacy, region, "adsense");
  return (
    <section
      className="ad-consent-banner"
      aria-label="Privacy consent"
      role="region"
    >
      <div className="ad-consent-copy">
        <strong>
          {honourGpc
            ? "Global Privacy Control detected"
            : "Choose how ZappyKit may use optional data"}
        </strong>
        <p>
          {honourGpc
            ? "Your browser sent a Global Privacy Control signal. Optional analytics and advertising are off. "
            : config.enabled
              ? "ZappyKit can show ads from Google AdSense and measure aggregate usage to keep tools free. Optional scripts load only after you choose. "
              : "ZappyKit offers optional privacy choices for analytics and advertising. Optional scripts load only after you choose. "}
          <Link href="/privacy-choices">Manage preferences</Link> ·{" "}
          <Link href="/cookies">Cookies</Link> ·{" "}
          <Link href="/privacy">Privacy</Link>
          {cmp.requiresCertifiedCmp && !cmp.satisfied
            ? " · EEA/UK/Swiss ad serving requires a Google-certified CMP; ads stay off there until configured."
            : ""}
        </p>
      </div>
      <div className="ad-consent-actions">
        {!honourGpc && (
          <>
            <button
              type="button"
              className="button button-primary button-small"
              onClick={() => updateConsent(acceptAllConsent())}
            >
              Accept all
            </button>
            <button
              type="button"
              className="button button-secondary button-small"
              onClick={() => updateConsent(rejectAllConsent())}
            >
              Reject non-essential
            </button>
          </>
        )}
        <Link
          href="/privacy-choices"
          className="button button-ghost button-small"
        >
          Manage preferences
        </Link>
      </div>
    </section>
  );
}

export function ConsentCenter() {
  const {
    ready,
    config,
    consent,
    effectiveConsentState,
    region,
    gpcEnabled,
    updateConsent,
  } = useMonetization();
  const [analytics, setAnalytics] = useState(false);
  const [advertising, setAdvertising] = useState(false);
  const [personalization, setPersonalization] = useState(false);

  useEffect(() => {
    setAnalytics(effectiveConsentState.analytics);
    setAdvertising(effectiveConsentState.advertising);
    setPersonalization(effectiveConsentState.personalization);
  }, [
    effectiveConsentState.advertising,
    effectiveConsentState.analytics,
    effectiveConsentState.personalization,
  ]);

  if (!ready) {
    return (
      <div className="panel panel-flat" role="status">
        Loading privacy preferences…
      </div>
    );
  }

  const optionalConfigured = hasOptionalProviders(config);
  const honourGpc = gpcEnabled && config.privacy.honourGpc;
  const cmp = evaluateCmpReadiness(config.privacy, region, "adsense");
  const saveCustom = () => {
    updateConsent(
      createConsentDecision({
        analytics,
        advertising,
        personalization: advertising && personalization,
        status: "custom",
      }),
    );
  };

  return (
    <div className="consent-center">
      <section className="panel panel-flat">
        <p className="eyebrow">Current status</p>
        <h2 style={{ marginTop: 6 }}>{getConsentChoiceLabel(consent)}</h2>
        <p className="muted small" style={{ marginTop: 8 }}>
          {optionalConfigured
            ? "Your choice is stored only in this browser and is sent to Google Consent Mode before any ad script loads."
            : "No optional analytics or advertising provider is configured in this build. Your choice is remembered for when one is enabled."}
          {consent.decidedAt
            ? ` Last updated ${consent.decidedAt.slice(0, 10)}.`
            : ""}
        </p>
        {honourGpc && (
          <div className="callout callout-warning" style={{ marginTop: 12 }}>
            <div>
              <strong>Global Privacy Control is active.</strong> Optional
              analytics, advertising and personalization stay off and cannot be
              switched on from this screen.
            </div>
          </div>
        )}
        {cmp.requiresCertifiedCmp && !cmp.satisfied && (
          <div className="callout callout-warning" style={{ marginTop: 12 }}>
            <div>
              <strong>Certified CMP required for ads in this region.</strong>{" "}
              {cmp.reason}
            </div>
          </div>
        )}
      </section>

      <section
        className="panel panel-flat"
        aria-labelledby="consent-categories"
      >
        <p className="eyebrow">Categories</p>
        <h2 id="consent-categories" style={{ marginTop: 6 }}>
          Choose optional data uses
        </h2>
        <div className="consent-category-list">
          <div className="consent-category-row">
            <div>
              <strong>Strictly necessary</strong>
              <p>
                Required for the site, local workspace security and your saved
                consent choice. Always active.
              </p>
            </div>
            <span className="badge badge-neutral">Always on</span>
          </div>
          <label className="consent-category-row">
            <div>
              <strong>Analytics</strong>
              <p>
                Aggregate pageviews, sessions, device type, referrer host,
                approximate country (from Cloudflare edge headers), tool views
                and Core Web Vitals. No inputs, files, searches or precise
                location are collected. Enables Cloudflare Web Analytics only
                when configured.
              </p>
            </div>
            <input
              type="checkbox"
              checked={analytics && !honourGpc}
              disabled={honourGpc}
              onChange={(event) => setAnalytics(event.target.checked)}
              aria-label="Allow optional analytics"
            />
          </label>
          <label className="consent-category-row">
            <div>
              <strong>Advertising</strong>
              <p>
                Load Google AdSense, store/access ad-related identifiers and
                measure ad delivery. Ad slots still require a configured
                publisher and unit, and never see tool inputs or files.
              </p>
            </div>
            <input
              type="checkbox"
              checked={advertising && !honourGpc}
              disabled={honourGpc}
              onChange={(event) => {
                setAdvertising(event.target.checked);
                if (!event.target.checked) setPersonalization(false);
              }}
              aria-label="Allow optional advertising"
            />
          </label>
          <label className="consent-category-row">
            <div>
              <strong>Personalized advertising</strong>
              <p>
                Allows Google to personalize ads using ad interaction data. When
                off, ads may still be requested in non-personalized mode with ad
                personalization consent denied.
              </p>
            </div>
            <input
              type="checkbox"
              checked={advertising && personalization && !honourGpc}
              disabled={!advertising || honourGpc}
              onChange={(event) => setPersonalization(event.target.checked)}
              aria-label="Allow personalized advertising"
            />
          </label>
        </div>
        <div className="ad-consent-actions" style={{ marginTop: 16 }}>
          <button
            type="button"
            className="button button-primary button-small"
            disabled={honourGpc}
            onClick={() => updateConsent(acceptAllConsent())}
          >
            Accept all
          </button>
          <button
            type="button"
            className="button button-secondary button-small"
            disabled={honourGpc}
            onClick={() => updateConsent(rejectAllConsent())}
          >
            Reject non-essential
          </button>
          <button
            type="button"
            className="button button-secondary button-small"
            disabled={honourGpc}
            onClick={saveCustom}
          >
            Save preferences
          </button>
          <button
            type="button"
            className="button button-ghost button-small"
            disabled={honourGpc}
            onClick={() => updateConsent(withdrawConsent())}
          >
            Withdraw consent
          </button>
        </div>
        <p className="muted small" style={{ marginTop: 12 }}>
          Withdrawing consent stops analytics collection, updates Google Consent
          Mode to denied and removes ad slots from the page. A page reload
          clears third-party scripts already requested during this page view.
        </p>
      </section>
    </div>
  );
}
