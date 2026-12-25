# Calculator SEO

Calculators use the existing registry-driven tool page template. No new SEO
system was introduced.

## What every calculator page gets

- A unique `<title>` (`<Calculator name> | Utilora`) and a unique meta
  description from the spec description.
- Canonical URL `/calculators/<slug>` and breadcrumbs
  Home → Calculators → topic → calculator.
- The shared JSON-LD structured data emitted for every indexable tool page.
- FAQ content derived from the formula, assumptions, precision and interfaces.
- Internal links to related tools in the same category and topic, plus the
  subcategory page.
- Sitemap inclusion because the tool is published in the registry.
- An agent page under `/agents/tools/<id>` and developer documentation from the
  same contract.

## Anti-thin-page policy

- The percentage-difference catalog entry is served by the existing percentage
  calculator's `difference` mode instead of a duplicate page.
- Every other entry has distinct fields, formulas and outputs; related
  calculators share engine helpers but not identical functionality.
- No calculator page claims a rating, popularity, user count or benchmark that
  was not measured.
- Unsupported capabilities (for example symbolic integrals outside the bounded
  engine) fail honestly rather than generating filler text.

## Verification

`buildSeoAudit()` is asserted by `tests/website-first.test.ts`: after Phase 6 it
covers 714 entries (645 tools, 9 published categories, 52 populated
subcategories, 8 collections) with zero errors and unique titles and
descriptions. The production build generated 2,118 static pages, all from the
registry.

## Deliberately not done

- No keyword-volume research or fabricated search estimates.
- No mass-generated doorway pages, hidden text or unrelated FAQs.
- No separate microsite for calculators; they live in the canonical
  `/calculators` division so navigation, search and the sitemap stay coherent.
