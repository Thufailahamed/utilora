# Consent Management

**Status:** Built-in consent preferences, Consent Mode v2 signalling, GPC handling, withdrawal and external certified CMP adapter are implemented. The built-in UI is **not** a Google-certified CMP. EEA/UK/Switzerland AdSense serving remains blocked unless a certified CMP adapter is configured and supplies TCF consent.

## 1. Data model

Stored locally in `localStorage` under `utilora.consent.v2`:

```json
{
  "version": 2,
  "status": "accepted_all | rejected_all | custom | withdrawn | unset",
  "analytics": true,
  "advertising": true,
  "personalization": true,
  "decidedAt": "ISO timestamp or null",
  "source": "utilora | cmp | gpc | legacy"
}
```

- Legacy `utilora.ads-consent` (`allowed`/`denied`) is migrated and kept in sync for older components/tabs.
- Strictly necessary storage/security remains active.
- No consent data is stored server-side per visitor; only aggregate anonymous choice counts if first-party analytics is enabled.

## 2. Consent UI surfaces

- **Consent banner** (`ConsentBanner`): shown only when an optional provider/analytics is configured and no choice has been made (or a GPC notice is appropriate). Actions: **Accept all**, **Reject non-essential**, **Manage preferences** plus privacy/cookies links. Not shown when everything is unconfigured, preserving the honest default state.
- **Privacy choices page** (`/privacy-choices`): granular toggles for analytics, advertising and personalized advertising; Accept all, Reject non-essential, Save preferences, Withdraw consent; GPC and certified CMP notices; explanatory privacy boundaries.
- **Settings → Advertising** (`AdPreferences`): keeps the honest “No advertising provider is configured in this build.” boundary when unconfigured; when configured shows current status and links to privacy choices.
- **Withdraw consent** sets all optional categories false, stops analytics collection, updates Consent Mode to denied, removes ad slots and clears ad DOM. Scripts already requested in that page view require a reload to clear completely.

## 3. Google Consent Mode v2

Implemented in `apps/web/lib/monetization/adsense-loader.ts` and `packages/product-infrastructure/monetization/consent.ts`:

- Before any AdSense script loads, `gtag('consent', 'default', {...})` is pushed with `ad_storage`, `ad_user_data`, `ad_personalization` and `analytics_storage` **denied**; `functionality_storage` and `security_storage` granted; `personalization_storage` denied.
- On choice or withdrawal, `gtag('consent', 'update', {...})` is pushed:
  - `ad_storage` / `ad_user_data` granted iff advertising consent;
  - `ad_personalization` granted iff advertising **and** personalization consent;
  - `analytics_storage` granted iff analytics consent.
- The loader is centralized; no AdSense script can be injected without the default having been set first.
- External CMP adapter reads TCF v2 via `window.__tcfapi('getTCData', 2, ...)` and maps purposes conservatively:
  - storage: purpose 1;
  - advertising: purpose 1 plus one of 2/3/7;
  - personalization: purpose 1 plus 2;
  - analytics: purpose 1 plus one of 8/9/10.
    A valid TC string can only be produced by a certified CMP; the adapter does not fabricate one.

## 4. Regional requirements

| Region                                  | Implementation                                                                                                                                                                                                                                                                                                                                                                                                         |
| --------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| EEA (EU 27 + IS/LI/NO), UK, Switzerland | Classified from Cloudflare `CF-IPCountry` (or explicit server override for testing). Consent Mode opt-in; for AdSense, a certified CMP adapter (`google-funding-choices` or `external` with HTTPS script URL) must be configured and supply TCF consent. If configured provider is `utilora` built-in, `decideAdSlot` returns `certified_cmp_required` and ads do not load. Consent UI states this limitation clearly. |
| United States                           | Optional analytics/ads off until opt-in; GPC honored as opt-out. Specific state-law disclosures and legal review remain manual; no “sale” or “share” is claimed beyond actual data flows.                                                                                                                                                                                                                              |
| Global                                  | Same opt-in defaults and GPC handling.                                                                                                                                                                                                                                                                                                                                                                                 |

The region is derived server-side from edge headers or configured override; no client geolocation or fingerprinting is used.

## 5. GPC

`navigator.globalPrivacyControl === true` is honored when `privacy.honourGpc` is true (default). Effective consent becomes analytics=false, advertising=false, personalization=false regardless of stored preference; the rule engine returns `gpc_opt_out`; Consent Mode updates to denied; the banner explains the detected signal and does not offer accept buttons.

## 6. CMP evaluation

**Built-in Utilora consent UI**

- Good for: transparency, local preferences, non-EEA opt-in defaults, testing, smaller deployments.
- Limitation: **not** a Google-certified CMP and does not publish an IAB TCF TC string. Cannot satisfy Google's EEA/UK/CH requirement for personalized ads.

**Google Privacy & messaging (Funding Choices / Google CMP)**

- Supported through the `google-funding-choices` adapter option and optional script URL; CSP adds `https://fundingchoicesmessages.google.com` when selected.
- Operator must configure messages in AdSense Privacy & messaging, enable Consent Mode for advertising purposes, and verify actual message/TCF behavior in the target regions before activation.

**Third-party Google-certified CMP (TCF v2)**

- Supported through `external` adapter with an HTTPS script URL; loader reads TCF v2 consent and maps it conservatively.
- Operator must choose a certified CMP, configure it for the site, ensure it sends Consent Mode/TCF signals, and verify in production. This repository does not bundle or endorse a specific vendor and has not verified a live CMP integration.

## 7. Analytics consent

- First-party collector runs only with analytics consent and runtime/env enablement; GPC blocks it.
- Cloudflare Web Analytics beacon loads only with analytics consent and configured site token.
- Sampling includes LCP, CLS and a max-event-duration INP proxy; no tool inputs/files/passwords/financial data/source code are collected.

## 8. Testing coverage

- Unit: consent parse/migrate/decision/withdraw, GPC, Consent Mode mapping, TCF mapping, region classification, CMP readiness.
- E2E: default no banner, reject keeps scripts off and Consent Mode denied, accept updates Consent Mode granted and loads one script, withdrawal stops slots/collection and denies signals, GPC notice/opt-out even with stored acceptance.
- Not claimed: legal compliance certification, live certified CMP verification, or manual screen-reader audit.
