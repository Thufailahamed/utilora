# Advertising

**Status:** Phase 13 implements the comprehensive, consent-aware monetization infrastructure. Google AdSense remains **inactive by default**: no publisher ID, ad unit IDs, live ad requests, impressions, revenue data or approval exist in this repository. No ads render and `/ads.txt` returns 404 unless an operator explicitly configures and authorizes a valid publisher.

Phase 13 supersedes this original overview. Start with:

- [MONETIZATION_ARCHITECTURE.md](MONETIZATION_ARCHITECTURE.md) — system design, configuration modes, environment variables, rule engine and data boundaries
- [ADSENSE_INTEGRATION.md](ADSENSE_INTEGRATION.md) — official AdSense loader, formats, Auto Ads guardrails, CSP, ads.txt and duplicate prevention
- [ADVERTISEMENT_PLACEMENT_MATRIX.md](ADVERTISEMENT_PLACEMENT_MATRIX.md) — canonical placement registry, page templates and density rules
- [ADVERTISING_POLICIES.md](ADVERTISING_POLICIES.md) — policy guardrails and operator responsibilities
- [CONSENT_MANAGEMENT.md](CONSENT_MANAGEMENT.md) — Consent Mode v2, consent UI, GPC, regional CMP requirements and evaluation
- [REVENUE_ANALYTICS.md](REVENUE_ANALYTICS.md) — first-party analytics, AdSense Reporting API integration and metric separation
- [REVENUE_FORECASTING.md](REVENUE_FORECASTING.md) — hypothetical forecasting formulas and scenarios
- [ADVERTISING_EXPERIMENTS.md](ADVERTISING_EXPERIMENTS.md) — controlled experiments and measurement
- [ADSENSE_APPROVAL_CHECKLIST.md](ADSENSE_APPROVAL_CHECKLIST.md) — manual approval readiness checklist (no guarantee)
- [MONETIZATION_TEST_REPORT.md](MONETIZATION_TEST_REPORT.md), [PHASE_13_REPORT.md](PHASE_13_REPORT.md), [PHASE_14_HANDOFF.md](PHASE_14_HANDOFF.md)

## Quick safety summary

- Ads off by default; build-time or runtime configuration gates; valid publisher + numeric slot + explicit advertising consent required.
- Consent Mode v2 defaults denied before scripts; GPC opt-out honored; withdrawal supported.
- EEA/UK/CH AdSense serving requires a configured Google-certified CMP adapter with TCF consent; built-in consent UI is not certified.
- Tool inputs/files/financial data/passwords/source code/workspace content never go to ad or analytics providers.
- API, MCP, SDK and CLI execution remain advertisement-free.
- Legacy helpers in `apps/web/lib/ads.ts` (`parseAdsConfig`, `resolveAdSlot`, `parseAdConsent`, `adsTxtRecord`) remain for backward compatibility and tests; new code uses `@utilora/product-infrastructure`.
