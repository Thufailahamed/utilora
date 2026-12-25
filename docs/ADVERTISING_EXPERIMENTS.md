# Advertising Experiments

**Status:** Controlled experimentation framework implemented in the shared engine, runtime config, admin dashboard, analytics collector and API. Experiments are inactive unless an operator creates and starts one; no experiments are running by default.

## 1. Model

`MonetizationExperiment` in `packages/product-infrastructure/monetization/types.ts`:

```ts
{
  id: string;
  name: string;
  status: "draft" | "running" | "paused" | "completed";
  placementId: PlacementId;
  trafficPercent: 0–100;
  variants: [{
    id: string;
    label: string;
    weight: number;
    overrides?: { enabled?: boolean; unitId?: string; maxPerPage?: number };
  }];
  metrics: string[];
}
```

- Stored in D1 `ad_experiments`; exposed in runtime config only while `running` (all experiment definitions are returned; assignment only for running).
- Admin can create/edit, **Run**, **Pause immediately** and **Complete** experiments. Every change is audited and recorded in configuration history.
- Validation enforces id formats, 1–6 variants, positive weights, traffic 0–100 and at least one metric.

## 2. Assignment

`assignExperimentVariant()` and `assignRunningExperiments()` use deterministic FNV-1a hashing of `${experimentId}:${sessionId}`:

- The session id is a random value in `sessionStorage` (not a fingerprint, cookie or persistent cross-site identifier).
- Sessions hash to 0–9999. Those beyond `trafficPercent × 100` are not assigned and keep normal control placement behavior.
- Assigned sessions map into weighted variants deterministically, so the same session sees the same variant while the tab session lasts.
- No visitor is assigned to paused/draft/completed experiments.

## 3. Placement overrides

During `decideAdSlot`, a matching experiment assignment can:

- disable the placement for that variant (`overrides.enabled=false`), yielding `experiment_disabled`;
- cap instances (`overrides.maxPerPage`);
- select another configured unit id (`overrides.unitId`).

Experiments **never** bypass eligibility: master switch, exclusions, consent, GPC, ad-free entitlements, certified CMP gates, density/device/category rules and unit/script validation still apply. Experiments cannot force ads for non-consented or ad-free users.

## 4. Testable configurations

The framework supports controlled tests for:

- placement on/off or unit variants (`homepage_between_sections`, `tool_desktop_sidebar`, `tool_below_result`, `tool_related_content`, `article_incontent`, `mobile_anchor`, `category_infeed`);
- density via `maxPerPage` or device/page rules;
- in-content vs sidebar layouts;
- mobile anchor on/off;
- manual placements vs Auto Ads (Auto Ads enable/guardrail settings are global config, not per-visitor in Phase 13 — compare across deployment periods or future experiment config; document honestly);
- category-specific configurations via category rules.

## 5. Metrics

`EXPERIMENT_METRICS` lists:

- Revenue per session, page RPM — require provider-reported revenue or ad-unit-level attribution; not fabricated when unavailable.
- Tool completion rate — first-party `tool_complete` / `tool_view` events where instrumented.
- Returning visitor rate — first-party hashed returning visitor metric.
- Engagement — pageviews per session from first-party counts.
- Page performance (LCP) and layout stability (CLS) — sampled first-party Web Vitals.
- Ad lifecycle events — client-observed requested/filled/unfilled/failed/blocked by variant.

Client events include active experiment assignments (`experiments: [{id, variant}]`), and the API stores per-variant aggregate rows (`dimension='experiment_variant'`, value `experimentId:variantId`). The admin experiments page displays actual observed exposures/pageviews/tool completions/ad events/LCP sums per variant when data exists; otherwise it states none were collected. Provider revenue by variant is only possible with unit-level mapping or separate reporting and is not invented.

## 6. Policy and privacy compliance

- Experiments respect consent, GPC, certified CMP, ad-free entitlements and all placement exclusions.
- No auto-refresh, forced clicks, artificial delays, fake traffic or impression manipulation.
- Assignment identifiers are session-scoped random values; exposure events are sent only when first-party analytics and analytics consent are active.
- Pausing an experiment immediately stops new assignment; existing sessions keep their normal placement rules since paused experiments are not applied.

## 7. Verification

- Unit tests: deterministic assignment, paused/traffic-zero returns null, weight/validation errors, disabled variant leads to `experiment_disabled`, control variant eligible.
- API tests: create experiment, invalid experiment rejection, status pause, persistence and public config inclusion.
- E2E: ad lifecycle/consent flows exercise the same analytics pipeline; experiments are not enabled in default E2E configs beyond unit coverage.
