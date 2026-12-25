# Revenue Forecasting

**Status:** Implemented as an internal, client-side admin calculator at **Admin → Monetization → Forecasting** (`/monetization/forecasting`). All outputs are clearly labelled **hypothetical estimates**. No traffic, revenue, cost or market data is fetched or persisted.

## 1. Inputs

Located in `packages/product-infrastructure/monetization/forecast.ts` and `apps/admin/app/monetization/forecasting/forecast-calculator.tsx`:

- Monthly visitors.
- Pages per session.
- Optional monthly pageviews override (blank = visitors × pages per session).
- Ad impressions per page.
- Ad fill rate (0–100% UI, 0–1 model).
- Revenue model: **Page RPM** or **Impression eCPM** (mutually exclusive).
- Page RPM (USD per 1,000 pageviews).
- Impression eCPM (USD per 1,000 filled impressions).
- Monthly traffic growth rate.
- Geographic traffic distribution: region name, traffic share %, RPM multiplier, eCPM multiplier.
- Monthly infrastructure cost (USD) and optional monthly cost growth rate.

Inputs are normalized: negative values clamp to 0, fill rate clamps to 0–1, growth clamps sanely, shares are normalized when weighting regional multipliers. All numbers remain finite; no `NaN`/`Infinity`.

## 2. Formulas

Let `m = 0..11` (12-month projection):

```
trafficFactor_m = (1 + monthlyTrafficGrowthRate)^m
costFactor_m    = (1 + monthlyCostGrowthRate)^m

basePageviews   = monthlyPageviews ?? monthlyVisitors × pagesPerSession

visitors_m      = monthlyVisitors × trafficFactor_m
pageviews_m     = basePageviews × trafficFactor_m
adImpressions_m = pageviews_m × adImpressionsPerPage
filledImpressions_m = adImpressions_m × fillRate
infraCost_m     = monthlyInfrastructureCost × costFactor_m

effectivePageRpm  = pageRpm × Σ(normalizedShare_r × rpmMultiplier_r)
effectiveEcpm     = impressionEcpm × Σ(normalizedShare_r × ecpmMultiplier_r)

if revenueModel == "page_rpm":
    revenue_m = (pageviews_m / 1000) × effectivePageRpm
else:
    revenue_m = (filledImpressions_m / 1000) × effectiveEcpm

operatingProfit_m = revenue_m − infraCost_m
annual totals     = Σ over 12 months
break-even month  = first month where cumulative operating profit ≥ 0
```

**No double counting:** page RPM and impression eCPM are separate revenue models. The inactive rate is retained in form state for comparison but never added to revenue. In page-RPM mode, ad/filled impression counts are shown only as supporting projections and do not drive revenue.

## 3. Scenario comparison

- Administrators can save the current form as named scenarios, load a saved scenario and remove scenarios.
- Comparison table shows annual revenue, annual infrastructure cost, annual operating profit, annual filled impressions, effective page RPM, year-end monthly revenue and break-even month; the highest annual operating profit scenario is marked **Highest profit**.
- Scenarios exist only in page memory and are lost on reload (no silent localStorage/server persistence of business assumptions).

## 4. Interpretation and limitations

- Forecasts do not predict actual AdSense revenue, auction dynamics, seasonality, invalid-traffic adjustments, policy changes, payment fees, taxes, currency exchange, refunds or ad network deductions.
- Geographic weighting is a simplified multiplier model, not country-specific demand forecasting.
- Infrastructure cost is operator input only; actual Cloudflare/API usage costs are not read from billing APIs.
- The 12-month growth model is deterministic compounding, not a Monte Carlo simulation and not financial advice.

## 5. Verification

Unit tests in `tests/phase13-monetization.test.ts` cover:

- Page RPM example (100k visitors × 2 pages/session × $5 RPM = $1,000/month, $12,000/year at zero growth; cost $100/month → $10,800 annual operating profit).
- Impression eCPM example (200,000 pageviews × 2 impressions/page × 50% fill = 200,000 filled × $4 eCPM = $800/month; page RPM field ignored).
- Monthly pageviews override.
- Traffic growth and cost growth compounding.
- Geographic multiplier weighting with normalized shares.
- Zero traffic/RPM/cost finite outputs.
- Negative operating profit when costs exceed revenue.
- Highest annual profit scenario selection and break-even null case.
