# Template verification report (Phase 15.1)

**Verified on:** 2026-12-24. **Scope:** 127 published templates (37 original + 90 licensed imports), acquisition pipeline/adapters, public directory/detail pages/editor exports, sitemap, admin template acquisition page, API/D1 routes, Worker dry-run and queue handling. Tests ran locally on macOS with Node v24.16.0, pnpm 10.30.0 (via corepack shim), system Google Chrome and Poppler (`pdfinfo`, `pdftotext`). No deployment or remote resource provisioning was performed.

## Reproduction commands

```bash
PATH="/usr/local/lib/node_modules/corepack/shims:$PATH" pnpm typecheck
PATH="/usr/local/lib/node_modules/corepack/shims:$PATH" pnpm lint
PATH="/usr/local/lib/node_modules/corepack/shims:$PATH" pnpm format:check
PATH="/usr/local/lib/node_modules/corepack/shims:$PATH" pnpm check:boundaries
PATH="/usr/local/lib/node_modules/corepack/shims:$PATH" pnpm test
PATH="/usr/local/lib/node_modules/corepack/shims:$PATH" pnpm --filter @utilora/web build
PATH="/usr/local/lib/node_modules/corepack/shims:$PATH" pnpm --filter @utilora/admin build
PATH="/usr/local/lib/node_modules/corepack/shims:$PATH" pnpm --filter @utilora/api build
PATH="/usr/local/lib/node_modules/corepack/shims:$PATH" pnpm verify:workers

UTILORA_CHROME_PATH="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" \
  PATH="/usr/local/lib/node_modules/corepack/shims:$PATH" \
  pnpm exec playwright test e2e/phase15-1.spec.ts --workers=2 --output=/tmp/utilora-phase151

UTILORA_CHROME_PATH="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" \
  PATH="/usr/local/lib/node_modules/corepack/shims:$PATH" \
  pnpm exec playwright test e2e/phase15.spec.ts --workers=2 --output=/tmp/utilora-phase15

node --experimental-strip-types scripts/verify-template-exports.mjs /tmp/utilora-phase15
node --experimental-strip-types scripts/verify-template-exports.mjs /tmp/utilora-phase151
```

Regeneration commands for generated template artifacts are documented in [TEMPLATE_ACQUISITION_PIPELINE.md](TEMPLATE_ACQUISITION_PIPELINE.md).

## Results

### Static checks

- **Workspace type checking** (`pnpm typecheck`): **passed** — 26/26 Turbo tasks successful, including `@utilora/template-acquisition`, `@utilora/tool-registry`, `@utilora/web`, `@utilora/admin`, `@utilora/api`, `@utilora/mcp-server`, `@utilora/cli`, `@utilora/mobile` and shared engines.
- **ESLint**: scoped ESLint over all Phase 15.1 packages/apps/scripts/tests **passed**. Repo-wide `pnpm lint` at the final check reported one unrelated concurrent-work unused `_rank` binding in `scripts/home/commons.ts` (outside this phase's files, line number shifting as that concurrent work evolves); Phase 15.1 files are clean.
- **Prettier format check**: all Phase 15.1 authored files pass `prettier --check` (scoped run passed). An earlier repo-wide `pnpm format:check` passed; final repo-wide checks report formatter warnings only in unrelated concurrent-work `scripts/home/data/*.json` files (file list changes as that work evolves). Generated large Phase 15.1 artifacts are listed in `.prettierignore`.
- **Workspace boundaries** (`pnpm check:boundaries`): **passed** — 27 workspace packages validated, no application dependency leakage or workspace cycles.
- **API Wrangler dry-run build** (`pnpm --filter @utilora/api build`): **passed**; output shows `TEMPLATE_IMPORT_QUEUE` Queue, `TEMPLATE_FILES` R2 bucket and D1 bindings. Dry-run does not prove production deployment limits.

### Unit / integration tests

- **Template acquisition tests** (`packages/template-acquisition/acquisition.test.ts`): **17 passed** — source registry completeness, license normalization/conflict detection, attribution, lifecycle/transitions, publication gates, duplicate fingerprints (minor color variant detected, distinct layout kept), ODF OTT/OTS conversion/rejection, OOXML DOCX/PPTX/XLSX + macro rejection, SVG safety, Markdown/HTML/JSON Resume/LaTeX/Typst/CSS, PDF/raster honesty, and manifest/licensing consistency.
- **Focused template/API/MCP tests:** 44 tests passed across 5 files (including `tests/templates.test.ts`, API and remote/local MCP suites).
- **Full workspace test suite** (`pnpm test`): **passed all 45 test files / 1,642 tests** in the final run (26.86s). An initial cold parallel run under concurrent repository activity hit five timeouts in pre-existing heavy image/CLI suites; each failed file passed when rerun individually and the subsequent full serial and plain runs passed with no template/API failures.
- **Worker verification** (`pnpm verify:workers`): **passed** — local D1 migrations (including `0007_template_acquisition.sql`) applied, D1-protected API execution/idempotency verified, remote MCP initialized, listed tools (current registry count 848) and executed through the local API. Our acquisition package/API routes were tested separately via the API unit suite (19 passed in `apps/api/api.test.ts`, including source sync, lifecycle transitions, metadata edit, queue jobs, storage listing, takedown and queue consumer).

### Builds

- **Web production build** (`@utilora/web build` with system `next build --webpack`): **passed**, generating all static routes including `/templates` and `/templates/<id>` for all 127 templates. Existing webpack AVIF/circular warnings remain unrelated to templates.
- **Admin production build** (`@utilora/admin build`): **passed**, including new dynamic route `/template-acquisition`.
- **API Worker dry-run:** passed as above.

### Browser / accessibility / rendering

- **Playwright Phase 15.1** (`e2e/phase15-1.spec.ts`, desktop Chrome + emulated iPhone 13, system Chrome, 2 workers): **6 passed, 4 skipped by design** in 22.1s.
  - Full directory count 127, all generated preview SVGs fetched and checked for safe SVG content, search/filter flows (query, Category, Subcategory, Collection, Language), preview image load, Axe scan on library (desktop), mobile library/representative pages overflow and Axe.
  - Full sweep of all **127 published detail pages** on desktop: HTTP 200, expected page count, no clipped text outside the SVG page bounds, canonical URLs, CreativeWork JSON-LD, author/license/source/attribution presence and `noopener` link relationships, conversion notes present for imports.
  - Sitemap: `/sitemap.xml` includes `/sitemaps/templates.xml`; `templates.xml` includes `/templates`, `lo-gantt-chart`, `studio-cover-letter`, `gh-billryan-resume`; `core.xml` does not duplicate template detail URLs.
  - 6 representative templates across formats/sources/originals (`lo-gantt-chart` ODS, `typst-charged-ieee` Typst, `typst-dudi-colorful-slides` Typst presentation, `gh-billryan-resume` LaTeX, `gh-markdown-cv` Markdown, `studio-cover-letter` original) edited, undone and exported to PDF/PNG/JPEG/SVG/JSON; byte signatures, page JSON equality, PNG dimensions and SVG safety checked; Axe scan on the editor passed.
- **Playwright Phase 15 regression** (`e2e/phase15.spec.ts`, desktop + emulated iPhone, system Chrome): **50 passed** in 1.5m — all 22 original designs edit/undo/raster/export/autosave, library count now 127, batch certificates, resizing, image consent and untrusted JSON/collection checks.
- **Independent export verification (Poppler):** `verify-template-exports.mjs /tmp/utilora-phase15` verified **22 designs / 28 PDF pages / 53,006 bytes**; `verify-template-exports.mjs /tmp/utilora-phase151` verified **6 designs / 10 PDF pages / 33,034 bytes**. `pdfinfo` checked page counts, `pdftotext` confirmed text, PNG dimensions matched page dimensions, JPEG SOI/PNG signatures, SVG viewBox/safety, JSON parsed via `parseProject`.
- **Admin render smoke:** production admin server with operator cookie (API intentionally unreachable) rendered `/template-acquisition` with 200 status, heading "Template acquisition", 12 summary stat cards (28 sources, 789 discovered, 309 downloaded, 269 converted, 90 imported published, 37 originals, 127 published, 136 quarantined, etc.), 28 source rows, 24 candidate cards on page 1 (363 matched), and an honest API-unavailable callout. No page errors. The API/DB actions themselves are covered by `apps/api/api.test.ts` against in-memory SQLite D1.

### Security and data-protection checks

- ODF macro/Basic/event-listener files rejected (33 of 335 LibreOffice candidates) and DOCX/PPTX/XLSX `vbaProject.bin`/ActiveX/OLE paths rejected in unit tests.
- SVG and HTML unsafe content tests passed (scripts/events/external URLs/DTD/foreignObject/HTML scripts).
- Project parsing validates all fields, page/layer/text/image bounds and 4 MB JSON limit; no external URLs, scripts, fonts or macros are accepted.
- No tool/template payloads, file bytes or secrets are logged by the pipeline or API; admin actions require operator auth and write audit/license events.

## Honest limits of this verification

- Browser tests ran in Chrome desktop and Chrome emulated iPhone viewport only; **Firefox, WebKit, physical mobile devices, manual screen-reader pass and physical print output were not verified for Phase 15.1**.
- TypeScript/build/lint/format outputs reflect the state of the shared workspace at execution time; concurrent unrelated repository work (e.g. OpenSource/design/gradient additions) was present and is not part of this phase's verification claims.
- Conversion fidelity is structural reconstruction; the editor/export checks validate the converted Utilora projects, not original Office/Typst/LaTeX layout fidelity. No real Office application opened the exports in this phase.
- Admin page render was smoke-tested without a live Cloudflare API/D1/R2/Queue deployment; those endpoints are covered by in-memory D1 API tests and Worker dry-run only.
- D1 seed SQL (28 sources, 90 published candidates, 90 license/import events) applied successfully in local `node:sqlite` with migrations 0001–0007; it was not applied to any remote database.
- No deployment, paid infrastructure, store publication or ads activation was performed.
