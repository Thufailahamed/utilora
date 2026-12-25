# Advertising Policies and Guardrails

This document records the policy guardrails implemented in Phase 13 and the operator responsibilities that cannot be enforced by code. It is not legal advice. Official Google policy pages change; verify them before activation.

## 1. Official policies reviewed

- AdSense eligibility requirements: https://support.google.com/adsense/answer/9724
- AdSense Program policies: https://support.google.com/adsense/answer/48182
- Google Publisher Policies: https://support.google.com/adsense/answer/9335564
- Google Publisher Restrictions: https://support.google.com/adsense/answer/9335567
- Site ownership and ad code: https://support.google.com/adsense/answer/91205
- AdSense site review/connection: https://support.google.com/adsense/answer/7584263
- Auto Ads settings (overlay/in-page formats): https://support.google.com/adsense/answer/9305577
- Vignette ads: https://support.google.com/adsense/answer/16531962
- Anchor ads: https://support.google.com/adsense/answer/15484692
- EU user consent policy / certified CMP: https://support.google.com/adsense/answer/13554116
- Google Consent Mode: https://support.google.com/adsense/answer/10961068
- Better Ads Standards: https://betterads.org/standards/

## 2. Implemented compliance guardrails

| Risk                                           | Implementation                                                                                                                                                                                        |
| ---------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Accidental live ads / unapproved provider      | Master switch off by default; provider off by default; valid publisher ID required; valid numeric slot required; default build CSP excludes AdSense and `/ads.txt` returns 404                        |
| Ads disguised as controls or results           | Slots are separate labelled `<aside>` containers outside tool workbenches, result action rows and navigation; never styled as buttons/downloads/results                                               |
| Forced/accidental clicks or artificial traffic | No auto-clicks, overlays over controls, forced navigation, automatic refresh, artificial waits or reward gates; automated tests intercept provider network                                            |
| Intrusive formats                              | Vignette, anchor, side-rail, multiplex and ad-intent Auto Ads flags default false; manual mobile anchor defaults off; anchor hidden in fullscreen/dialogs/processing and session-dismissible          |
| Excess density                                 | Per-page device budget, per-placement max instances, content-length thresholds, category max/allowed rules, fixed priorities; anchor budgeted separately                                              |
| Sensitive workflows                            | Immutable exclusions for settings, workspace, account/auth, checkout/pricing, search, developer playground/dashboards, admin/API/MCP, daily dashboard; tool data never passed to ads                  |
| EEA/UK/CH consent requirements                 | Consent Mode v2 default denied; certified CMP requirement enforced for AdSense in EEA/UK/CH; built-in UI not claimed as certified; ads blocked if CMP requirement unmet                               |
| GPC / US state opt-outs                        | Global Privacy Control honored as opt-out; optional analytics/ads off until opt-in; no sale/share claims beyond actual implementation                                                                 |
| Cross-border/tracking surprises                | Plain consent banner/categories; withdrawal; privacy choices page; localStorage preference; no hidden scripts before consent                                                                          |
| Misleading or prohibited content               | Public content is utility/tool/educational; no adult, hateful, deceptive, gambling, pharmaceutical or fake-download content added; unpublished categories remain noindex and show honest empty states |
| Ad code in API/MCP/SDK/CLI                     | None. Ad components exist only in `apps/web`; API responses never include ad markup                                                                                                                   |

## 3. Explicitly prohibited implementation patterns (none present)

- Fake download buttons, fake result panels or ads styled as tool output.
- Mandatory rewarded ads for ordinary browser tools.
- Reward opt-in ads on web.
- Ads that block, overlay or delay file selection, processing, calculation, copy, download or navigation.
- Auto-clicks, synthetic traffic, impression/click manipulation, refresh loops or bot traffic.
- Injecting third-party ad scripts on pages without consent or on excluded flows.
- Claiming Auto Ads account-side formats are controlled solely by code (account settings remain authoritative and must match config).

## 4. Operator responsibilities before activation

1. Obtain AdSense account/site approval and your actual publisher ID; never use another publisher's ID.
2. Finalize legal review of privacy, cookie and terms pages, including data processing terms and contact details.
3. Configure a Google-certified CMP integrated with IAB TCF for EEA/UK/Switzerland traffic (Google Privacy & messaging or a certified partner). The built-in consent UI alone does not satisfy this requirement.
4. Validate Consent Mode v2 and TCF signals in production with tag/consent debugging.
5. Ensure AdSense account Auto Ads settings match runtime guardrail flags, keeping vignette/anchor/side rail off unless deliberately evaluated for UX and Better Ads Standards.
6. Run a full production link crawl, mobile/desktop QA, legal/content licensing review and Core Web Vitals measurement with live ads.
7. Add ad unit slot IDs only from the approved account; verify `/ads.txt` matches the authorized publisher.
8. Keep ad content independent from tool execution and never place provider code in API, MCP, SDK, CLI or native app code in this phase.

## 5. Reporting and review

- Report policy issues or misleading placements immediately by disabling the placement/provider in the admin dashboard (effective on next config fetch/runtime) or disabling the master switch.
- The Admin → AdSense readiness page and `docs/ADSENSE_APPROVAL_CHECKLIST.md` track repository-verifiable facts and manual checks. They do not guarantee approval.
