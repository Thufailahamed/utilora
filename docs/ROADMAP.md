# Utilora Development Roadmap (Website-First)

**Strategy:** Utilora currently follows a website-first development strategy. Prioritize the public website, backend, shared tool engines, developer APIs, MCP servers, developer portal and administrative dashboard. Native iOS and Android application development is deferred until explicitly authorized. Preserve cross-platform compatibility and existing mobile code, but do not implement new native mobile functionality during current development phases.

**Public roadmap:** mirrored on the website at `/roadmap` (no delivery dates or commercial promises).

## 1. Live now — website-first foundation (through Phase 10)

- **Utilora Home:** built, tested and deployed to staging, not to production. Library, 2D and 3D planner, 11 calculators and browser-only projects under `/home`. See [HOME_REPORT.md](HOME_REPORT.md).
- **Public website:** homepage, tools directory, URL-backed search, 10 live category pages (PDF, Image, Text, Files, Calculators, Converters, Developer, Generators, Finance, Media), 94 populated subcategory routes, 8 editorial collections, workspace, workflows, settings (temporary files + browser capabilities), pricing/help/blog/company/legal/status/changelog pages.
- **778 validated registry tools:** 80 local-first image tools + 47 PDF tools (46 of 50 target + previewer) + 71 text tools + 40 file tools + 499 calculator tools (398 calculator-directory specs + 100 Finance calculators + the legacy percentage tool) + 41 converter/developer/generator/media tools. All published tool examples execute in Node. Intentionally out-of-scope/unpublished capabilities remain honestly labelled: HEIC encoding, HEIC→PDF, Office→PDF, face recognition/biometrics, generic generative text-to-image/editing, extra OCR languages beyond the installed 12 + OSD.
- **Shared processing foundation:** 26 workspace packages with platform-neutral engines (`image-engine` v2.0.0-phase4, `pdf-engine`, `text-engine`, `data-engine`, `archive-engine`, `calculator-engine`, `media-engine`), upgraded runtime lifecycle/metrics/progress/cancellation, local-first execution router, Web Worker pool, lazy WASM registry, file validation/temp storage/safe downloads, batch engine, tool transfer store, workflow DAG engine with reference + PDF + image domain workflows, tool templates and scaffolding.
- **Finance toolkit (Phase 10):** 100 financial capabilities across eight groups, a shared financial engine (time value of money, loans, mortgages, retirement, stocks, tax, business and personal finance), a versioned tax jurisdiction registry (US federal 2025 plus custom brackets), a finance workspace with sliders, charts, saved scenarios and PDF/CSV/JSON exports, a searchable `/finance` hub, and seven connected finance workflows. Currency selection changes labels and rounding only; no exchange rate is invented.
- **Generator toolkit (Phase 9):** 100 generator capabilities across 10 functional tools (eight group tools plus the existing QR and UUID tools), a shared `text-engine/generator` engine, a `GeneratorWorkspace` with live SVG/HTML previews, document printing and PDF export, template metadata, and a searchable `/generators` toolbox. Two connected generator workflows run in the website workflow runner.
- **Developer toolkit (Phase 8):** 120 developer capabilities across 13 functional tools (nine group tools plus four preserved tools), a shared `text-engine/developer` engine, a code-editor workspace with sandboxed previews, and a searchable `/developer` toolbox with favorites, recents and shortcuts.
- **Converter toolkit (Phase 7):** 150 catalogued capabilities across 12 converter families, backed by 93 unique conversion functions over 66 quantities and 445 units; a central exact-rational unit registry; universal natural-language search; multi-unit, batch and table tools; currency adapter with provider disclosure; converter workspace and 8 curated pair pages.
- **Image toolkit (Phase 4 + limits completion):** dedicated `/image` homepage and 80 tool pages with shared `ImageWorkspace` (zoom/fit/fullscreen/before-after slider/crop drag/region draw/approximate live CSS filter preview), lazy same-origin AVIF/MozJPEG/OxiPNG/libheif WASM, 12-language Tesseract OCR + OSD, local ONNX models (U²-Netp background, MI-GAN inpainting, Swin2SR 2× upscaling) with explicit classical fallbacks, HEIC→JPG/PNG via approved LGPL libheif/libde265 WASM, 6 image workflows with a website runner, 9 CLI `utilora image` commands, admin image monitoring, 80 marketing scenarios (prepared, not published), real codecs/metadata tools and documented algorithms/limits.
- **PDF toolkit (Phase 3):** dedicated `/pdf` homepage, 47 PDF tools, visual organizer/editor/annotate/sign/redact/forms/compare/watermark, compression, AES protect/unlock, OCR searchable PDF (English), repair, inspector, editable Office export, 5 PDF workflows.
- **Developer ecosystem:** developer portal, generated tool contracts, API reference, real API playground, Agent Hub and agent tool directory; local MCP 781 entries (778 tools + 3 discovery), remote MCP 694 entries (691 + 3 discovery), REST API 691 API-listed tools, TypeScript/Python SDK sources, CLI and workflows.
- **REST API:** scoped keys, credits/rate limits, idempotency, optional R2 uploads/jobs with honest `STORAGE_NOT_CONFIGURED` when absent, fake-R2-tested ownership/limits; no production deployment or credentials configured.
- **Admin dashboard:** registry explorers, feature flags, feedback, API key metadata, health, publication audit (778/778 ready), SEO audit (890 entries, 0 errors), PDF and Image processing monitoring tables (registry-derived, no fabricated telemetry).
- **PWA:** manifest with icons/shortcuts and service-worker offline support for visited public routes; responsive website is the current mobile experience; preserved Expo app typechecks/exports.

## 2. Current priority order — website-first

1. Complete website organization and UI/UX polish across public, developer, Agent Hub and admin surfaces.
2. Shared execution and file-processing engines (platform-neutral contracts and adapters).
3. PDF tools.
4. Image tools.
5. Text tools and file tools.
6. Calculators.
7. Converters.
8. Developer utilities.
9. Generators.
10. Financial tools.
11. Daily utilities.
12. Video tools and audio tools.
13. Website advertising infrastructure (consent-aware, configuration-gated; live ads only with explicit approval).
14. SEO and organic traffic acquisition.
15. Website testing and public launch readiness.
16. Continued website product expansion.
17. MCP and API ecosystem expansion.

**Immediate Phase 6 candidates:** real staging deployment + real R2/D1/Worker verification for API-listed tools, broader cross-browser/manual accessibility/performance validation, Office→PDF isolated conversion decision, connected text/file workflows, advanced calculator workspaces (interactive graphing, symbolic step-by-step depth), additional video/audio tools and content growth. The 400-entry calculator catalog (399 published calculator tools plus one documented percentage-difference preset) is complete (see [PHASE_7_HANDOFF.md](PHASE_7_HANDOFF.md)).

**Deals (December 2026):** built and tested locally, not deployed. The next steps are deployment approval and affiliate network accounts. See [progress](deals/PROGRESS.md).

## 3. Deferred track — native mobile

Native iOS and Android development is deferred until explicitly authorized. The existing Expo application remains preserved under `apps/mobile` (no deletion, no native redesign, no AdMob, no store configuration). Future requirements, adapters, sync, monetization and release phases are documented in [FUTURE_MOBILE_DEVELOPMENT.md](FUTURE_MOBILE_DEVELOPMENT.md). The responsive website and installable PWA are the current mobile experience.

## 4. Quality gates for every website increment

- `pnpm typecheck`, `pnpm lint`, `pnpm format:check`, `pnpm check:boundaries`, `pnpm test`.
- Registry validation and web/admin production builds.
- Mobile typecheck/export when shared registry/runtime packages change; native tests are not a website-first priority.
- Playwright desktop + mobile Chromium E2E: route sweep, axe accessibility, responsive overflow, offline/PWA, structured data, ads-disabled boundary, admin checks.
- Update `docs/PAGE_INVENTORY.md` (`node scripts/generate-page-inventory.mjs`), phase reports and architecture docs.
- No deployment, package publication or live ad activation without explicit approval.
