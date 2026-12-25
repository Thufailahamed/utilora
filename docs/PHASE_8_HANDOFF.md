# Phase 8 Handoff

## What is complete

Phase 7 delivered the conversion platform: a 66-quantity / 445-unit central
registry, exact rational arithmetic, affine and reciprocal units, 150 catalogued
capabilities backed by 93 unique conversion functions, 17 converter tools, a
universal parser, multi-unit/batch/table tools, a registry explorer, currency
adapter, converter workspace, landing page and eight curated pair pages.

## Highest-value next work

1. **Connected converter workflows.** Add workflow definitions for the six
   requested chains only when every step is real: room dimensions → floor area →
   tile quantity; pressure → force → report; recipe scaling → shopping list;
   pixels → print size → image resize; CSV → batch conversion → CSV; distance →
   fuel consumption → fuel cost. The workflow engine already supports typed
   bindings, budgets and partial results; the converter steps should use
   `converterInputSchema` and the shared output.
2. **Embeddable iframe widgets.** The converter workspace is already a
   self-contained client component. Add a minimal embed layout, an origin-safe
   iframe snippet with Utilora attribution, and a copy control on converter
   pages. Validate keyboard access inside the iframe.
3. **More curated pairs.** The eight pairs in `apps/web/lib/converter-pairs.ts`
   are generated into static pages and the sitemap. Expand only where the page
   has original explanation and a genuinely useful search intent.
4. **Live currency verification.** The provider endpoint was reachable during
   Phase 7, but no automated browser test exercises a live rate. Keep manual
   fixtures for deterministic tests and add a network-tagged smoke test rather
   than making CI depend on ECB availability.
5. **Deployment verification.** Run the converter through the real Cloudflare
   staging deployment, including Cache API rate caching. This was not
   authorized in Phase 7; only local Miniflare/Worker checks are available.
6. **Accessibility and device review.** Run a manual VoiceOver/NVDA pass and
   test physical iOS/Android devices. Website-first phases defer native work.
7. **All-tool mobile sweep.** Re-run the 661-page layout sweep at 390 and 320 px
   after any further UI change. Phase 7 has a focused 320 px converter journey
   and a desktop all-tool sweep; see the test report for exactly what was run.

## Gotchas

- Use `PATH="/tmp/utilora-tools/node_modules/.bin:$PATH"` for pnpm.
- Playwright runs against the production build. Rebuild the web app before
  browser tests or you will test stale pages.
- Registry counts now live in several tests and `scripts/verify-workers.mjs`:
  661 registry, 575 API, 664 local MCP, 578 remote MCP.
- After catalog changes run the web-catalog and page-inventory generators, and
  after conversion changes re-run `scripts/generate-converter-docs.mjs` and
  `scripts/generate-example-outputs.mjs`.
- The legacy `unit_converter` keeps its id and `/converters/length` route. Its
  `capability` field is optional for old API callers; the engine infers it from
  the unit pair.
- Currency must never fall back to an invented rate. Keep provider and
  timestamp required on manual rates.
