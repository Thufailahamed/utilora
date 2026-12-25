# Phase 15.1 implementation plan

## Research and registry

- [ ] Verify terms and license signals for all candidate sources.
- [ ] Write source registry records with status, method, limits, verification date.
- [ ] Record rejected / research-only sources with reasons.

## Acquisition package and adapters

- [ ] Add `@utilora/template-acquisition` with types, licenses, lifecycle, quality, duplicates, fingerprints.
- [ ] Implement ODF, OOXML, SVG, HTML, Markdown, JSON Resume, LaTeX, Typst, raster/PDF adapters.
- [ ] Enforce archive, XML, macro, SVG/HTML sanitization and conversion limits.
- [ ] Add unit tests for adapters, license conflicts, security, quality and dedupe.

## Pipeline and collection

- [ ] Build discovery + license review + download + validation + conversion + quality + publish gate.
- [ ] Discover LibreOffice Templates, Typst, GitHub and other approved sources.
- [ ] Download and convert verified templates; quarantine conflicts and failures.
- [ ] Generate original Utilora templates for remaining gaps.
- [ ] Generate previews, catalogs, attribution files, collection manifest and reports.

## Website and admin integration

- [ ] Add published designs to canonical registry, summary catalog and directory filters.
- [ ] Show attribution, license, source, editable features and limitations on detail pages.
- [ ] Add template sitemap, search, collections and public previews.
- [ ] Add admin template acquisition page, API endpoints, D1 migration, R2/queue/cron wiring.

## Verification and reports

- [ ] Run typecheck, lint, format, boundaries, tests, builds, export checks and Playwright.
- [ ] Write required Phase 15.1 docs with measured evidence and honest blockers.
