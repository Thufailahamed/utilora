# Phase 11 Handoff

**From:** Phase 10, Finance calculator platform
**Next focus:** depth, jurisdiction coverage and richer financial workspaces

## What is complete

- 100 financial capabilities in eight groups, published under `/finance/<slug>`.
- One shared Finance engine in `@utilora/calculator-engine/finance`.
- Versioned tax registry with US federal 2025 and user-supplied custom brackets.
- Finance hub, finance-aware calculator workspace, sliders, SVG charts, accessible tables, saved scenarios, local history, CSV/JSON/PDF exports and PDF reports.
- Seven connected finance workflows in the engine and website runner.
- Full registry exposure to REST API, local/remote MCP, SDK and CLI.
- Finance documentation set, marketing metadata and a persistent 100-item checklist.

## Recommended next work

### 1. Jurisdiction depth

Only US federal 2025 is built in. Add jurisdictions only with official sources, an effective date, brackets, deductions, statutory contributions and a verification date:

- United Kingdom PAYE and National Insurance;
- Canada federal and provincial;
- Australia federal tax and Medicare levy;
- India new/old regimes;
- UAE and Saudi Arabia (where income tax rules are limited and must be stated accurately);
- Sri Lanka, Singapore and Malaysia.

Do not copy a bracket table from a secondary blog. Keep state, provincial and local taxes separate from federal rules.

### 2. Interactive amortization table

The Loan Amortization calculator returns a CSV schedule and chart series. A richer workspace table could paginate the rows, show a yearly summary, highlight the extra-principal effect and export the full schedule. Reuse the existing result panel rather than adding a second uploader.

### 3. Scenario workflow

Saved scenarios currently compare the first metric and store inputs plus summary metrics. A next iteration could:

- reload a saved scenario into the form;
- compare several metrics side by side;
- name and pin scenarios across sessions;
- include the scenario table in the PDF report;
- support conservative/moderate/optimistic presets without implying a forecast.

### 4. Chart interaction

The inline SVG charts support series toggles and SVG download. Add keyboard-accessible point inspection, a year/payment axis, stacked principal-versus-interest views and a print stylesheet. Keep the accessible data table as the source of truth.

### 5. Mortgage realism

The mortgage tools accept user-entered tax, insurance, HOA and PMI. Future work could add an explicit PMI-removal threshold, escrow breakdown, ARM scenarios (clearly labelled), and extra-payment schedules that distinguish principal from escrow.

### 6. Retirement risk

The current retirement path is deterministic. If a probabilistic model is added, label it clearly, disclose its assumptions and never present a success probability as advice. Historical sequence-of-returns analysis needs a verified, licensed data source.

### 7. Data providers

No live market, inflation or cost-of-living feed is bundled. If one is added, use a legitimate provider with disclosure, a timestamp, secret handling outside the client bundle, a no-fabricated-fallback error path and a privacy review.

### 8. Marketing demonstrations

`docs/finance-marketing.json` contains 100 demonstration entries with inputs, verified calculated outputs, a question, a hook, a tutorial title, a caption and a visualization configuration. Videos are not recorded yet. Use hypothetical examples and the disclaimer text in each entry.

## Known boundaries to carry forward

- Projections use constant returns; markets vary and can lose value.
- Loan results are estimates, not approvals or offers.
- US federal 2025 tax rules exclude state/local tax, credits, dependents, self-employment tax and AMT.
- Currency selection changes labels and minor-unit rounding only; no exchange rate is implied.
- Cost-of-living indices and inflation are user supplied.
- All-tool layout sweeps run in Chrome; Firefox and WebKit cover focused Phase 10 journeys and axe checks.
- Physical devices, a manual screen-reader audit and real deployment remain unverified until actually run.

## Verify before continuing

```bash
pnpm typecheck
pnpm lint
pnpm format:check
pnpm check:boundaries
pnpm test
node --experimental-strip-types scripts/generate-finance-docs.mjs
node --experimental-strip-types scripts/generate-example-outputs.mjs
node --experimental-strip-types scripts/generate-tool-catalog.mjs
node scripts/generate-page-inventory.mjs
pnpm --filter @utilora/web build
pnpm --filter @utilora/admin build
pnpm verify:workers
```
