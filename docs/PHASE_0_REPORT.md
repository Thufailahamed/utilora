# Utilora Phase 0 engineering report

## Executive summary

The initially empty directory now contains an installable pnpm/Turborepo monorepo, five application entry points, eight shared packages and twelve registry-driven reference tools. Local web, native Expo bundles, local and remote MCP, REST, CLI, SDK and workflow paths have working implementations. The website and administration OpenNext Worker bundles build successfully. The foundation is **partially complete against the full Phase 0 acceptance criteria**. This assessment distinguishes verified functionality from production readiness and external configuration.

## Architecture and repository

```text
apps/
  web/          Next.js site and developer portal
  mobile/       Expo Router native iOS and Android app
  api/          Hono Worker and D1 migrations
  admin/        Protected Next.js administrative interface
  mcp-server/   Official SDK stdio and Streamable HTTP servers
packages/
  tool-registry/           Canonical category, metadata, schemas, tools
  tool-runtime/            Shared execution lifecycle and limits
  design-tokens/           Shared visual primitives
  platform-adapters/      Platform and file contracts
  product-infrastructure/ Entitlement, advertising, analytics, localization
  workflow-engine/        Sequential JSON checksum reference workflow
  sdk-typescript/         REST client
  cli/                    Local and remote command line
sdks/python/              Python client and tests
scripts/                 Boundary checker and disposable Worker verification
apps/api/migrations/     D1 accounting, identity and idempotency schema
infrastructure/          Resource and environment guidance
e2e/ tests/              Browser and domain/security automated tests
.github/workflows/       CI and manual, environment-gated staging
```

Shared schemas and pure computations flow from the registry through the runtime to web, native, REST, MCP and CLI. Account authorization and atomic credit/quota reservation remain at the remote gateway. Native and browser file selection stays local by default. Remote MCP delegates execution to the same API instead of bypassing authorization. No live ads, payments, paid processing, cloud deployments, app-store publications or package publications were performed.

## Technology versions

| Component           | Resolved version          |
| ------------------- | ------------------------- |
| Node                | 24.16.0 (local)           |
| pnpm                | 10.30.0                   |
| Turborepo           | 2.11.17                   |
| TypeScript          | 5.9.3                     |
| Next.js             | 16.5.3                    |
| React / React DOM   | 19.3.0 (application pins) |
| Expo                | 58.1.4                    |
| React Native        | 0.88.2                    |
| Expo Router         | 58.1.1                    |
| Hono                | 4.13.27                   |
| Drizzle ORM         | 0.45.4                    |
| Wrangler            | 4.176.0                   |
| OpenNext Cloudflare | 1.21.2                    |
| Zod                 | 4.6.7 (registry)          |
| Vitest              | 4.1.12                    |
| Playwright          | 1.66.1                    |
| Python              | 3.15.2 (local)            |

Compatibility was checked against official [Next.js installation](https://nextjs.org/docs/pages/getting-started/installation), [Expo SDK](https://docs.expo.dev/versions/latest/), [OpenNext integration](https://developers.cloudflare.com/workers/framework-guides/web-apps/opennext/) and [MCP SDK](https://ts.sdk.modelcontextprotocol.io/server) documentation, and the installed Expo SDK native-module map. The lockfile pins transitive dependencies. A remaining optional peer warning in API dependency resolution concerns React DOM, a peer outside the Worker request code path.

## Implemented product functionality

- **Web:** responsive catalog, category and static individual tool routes, local search and command shortcut, favorites and recent tools, light/dark theme, IndexedDB saved results, service worker and manifest, developer contracts, API playground and usage interface, workflow interface, privacy/help/feedback and SEO metadata/sitemap. Browser calculations run locally. A visited public tool can be reopened offline.
- **Mobile:** Expo Router native screens and five tabs, local execution, bounded document selection, QR preview/export, result sharing, persisted SQLite favorites, recent tools, theme preferences and saved results, guest profile and app configuration. Android and iOS Hermes bundles exported. The actual iOS Release binary was installed on an iPhone 17 Pro simulator and tested with Maestro.
- **Backend:** versioned Hono routes, health/status, discovery, generated OpenAPI, scoped random API keys, operator account/key creation and revocation, quota/credit checks and settlement, account-bound execution metadata, idempotency, feature flag control and feedback.
- **MCP:** official SDK stdio and Streamable HTTP, canonical tool registration, search, category listing and tool details. Remote Worker authenticates and delegates real execution to REST. Local MCP accepts structured inputs and does not expose arbitrary file paths or shell execution.
- **Developer:** TypeScript and Python REST clients, CLI local/remote execution and MCP start, sequential format-and-checksum workflow, developer portal examples and playground.
- **Admin:** protected operator login, registry inspection, operational feature flag management and feedback listing through real API calls. No production analytics fabricated.
- **Business:** guest entitlement defaults, plan model, consent/placement eligibility and analytics event contracts; live provider integration and commercial pricing are pending.

## Twelve reference tools

| Tool            | Supported local and remote logic                                       |
| --------------- | ---------------------------------------------------------------------- |
| Percentage      | Percentage of number, change, difference                               |
| Unit converter  | Length, mass and temperature                                           |
| Word counter    | Unicode code-point count, words, paragraphs and estimated reading time |
| JSON formatter  | Format, minify and validate                                            |
| QR generator    | Text/URL, SVG and matrix, size                                         |
| Image inspector | PNG/GIF/JPEG header dimensions, bytes, type and aspect ratio           |
| SHA-256         | UTF-8 strings and explicit bytes                                       |
| UUID            | Version 4, secure adapter randomness and batch                         |
| Base64          | UTF-8 encode/decode and binary decoding                                |
| URL             | Component encode/decode with invalid-input handling                    |
| CSV inspector   | Quoted parsing, row/column counts, header mode and missing values      |
| Text difference | Line additions and deletions, structured changes                       |

Every reference input and output is schema-validated. All twelve examples were executed in Node; web and mobile forms derive from the same registry. Limits include 4 MB serialized execution input/output, 1 MB file bytes, bounded text and synchronous timeouts. Image inspection is metadata-only. A dedicated modification grouping for diff results, complete binary Base64 encoding UI, richer file UI, localized formatting and exhaustive cross-platform result checks remain partial.

## Database and security

Migrations `0001_foundation.sql`, `0002_accounting.sql`, `0003_idempotency.sql` and `0004_key_lifecycle.sql` create keys, accounts, quota reservations, execution metadata, feedback, flags and audit events. SQL triggers charge one development credit and enforce account daily/monthly/minute limits atomically, with a conditional failure refund. Idempotency keys reject duplicate invocation without retaining private outputs; a cleanup cron releases expired reserved credits. The API rejects missing/revoked credentials and scopes execution status by account. Remote MCP does not bypass REST. D1 production IDs are intentionally placeholders pending authorized configuration.

A local SQLite concurrent test launched 12 reservation attempts against a 2-execution quota and admitted exactly two. Failed reservation settlement refunded one credit and was idempotent. Three moderate registry advisories were addressed with targeted dependency overrides; the subsequent `pnpm audit` reported no known vulnerabilities. Audit is point-in-time. Threat modeling, account OAuth/session flows, distributed edge abuse tuning, full CSP nonce policy, self-service, file ownership for remote R2 and broader security tests remain outstanding. Production deployment requires configuration and review.

## Verification results

| Verification                                                          | Status                                                                                                           |
| --------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| Workspace installation and pnpm lockfile                              | Passed                                                                                                           |
| TypeScript strict type checks                                         | Passed across 12 configured package tasks                                                                        |
| ESLint and Prettier                                                   | Passed                                                                                                           |
| Registry validation, reference execution, boundary tests              | Passed                                                                                                           |
| Vitest (core, API, CLI, TS SDK, product rules and MCP)                | 43 tests passed in 7 test files                                                                                  |
| Python SDK and SQLite accounting                                      | 3 tests passed                                                                                                   |
| Playwright on desktop and mobile-width Chrome                         | 8 passed including accessibility, local persistence and offline visited-tool behavior                            |
| Web production build                                                  | Passed (webpack)                                                                                                 |
| Web and admin OpenNext Worker bundles                                 | Passed                                                                                                           |
| Mobile Hermes exports                                                 | iOS and Android passed                                                                                           |
| Local API D1 migration                                                | Passed initial migrations; all four verified in the updated disposable Worker run                                |
| API Worker build and actual local D1-authenticated execution          | Passed                                                                                                           |
| Local MCP SDK initialization/list/execute and Inspector tool call     | Passed                                                                                                           |
| Remote MCP Worker initialization/list/execute with real local gateway | Passed                                                                                                           |
| Dependency audit                                                      | No known advisories after overrides                                                                              |
| iOS simulator binary and Maestro                                      | Release build and installation passed; native calculation and favorite/result persistence across relaunch passed |
| Android installed-device run                                          | Unverified, no attached Android device                                                                           |
| Live staging and production                                           | Unconfigured, no authorization or credentials used                                                               |

The first Maestro run encountered the operating system deep-link confirmation. The second revealed the native accessibility label combines the card title and description. The corrected flow passed native execution, favorite and result-saving assertions, including persistence across a complete stop and relaunch. The first browser test run inadvertently reused an unrelated local port. The test server is now isolated at port 5487 with reuse disabled, and all eight tests passed against Utilora. The default Turbopack build worker could not bind a local port inside the sandbox; webpack and the actual OpenNext production build succeeded outside it.

## Performance and cost

See [PERFORMANCE.md](PERFORMANCE.md) for measured local timings, assumptions and illustrative Cloudflare cost model. No production cost measurements or runtime latency figures are invented.

## Local commands

```sh
pnpm install --frozen-lockfile
pnpm check:boundaries
pnpm typecheck
pnpm lint
pnpm format:check
pnpm test
pnpm --filter @utilora/web dev
pnpm --filter @utilora/mobile dev
pnpm --filter @utilora/api migrate
pnpm --filter @utilora/api dev
pnpm --filter @utilora/web build:worker
pnpm --filter @utilora/admin build:worker
pnpm verify:workers
pnpm --filter @utilora/mobile build
pnpm exec playwright install chromium
pnpm --filter @utilora/web build
pnpm test:e2e
PYTHONPATH=sdks/python python3 -m unittest discover -s sdks/python/tests
python3 -m unittest discover -s tests -p 'test_*.py'
```

The user's machine had a stale/broken pnpm launcher. The final workspace installed successfully with `--frozen-lockfile --offline`. To verify the implementation, a working pnpm was installed in `/tmp/utilora-tools/node_modules/.bin`; use a functioning pnpm 10.30.0 on the PATH. Build and local browser/Worker verification required sandbox permission for local ports. The repository was initially empty without Git metadata, so no commits were created.

## Remaining and external configuration

- Complete optional email/social account login, secure sessions, OAuth MCP authorization/PKCE and token audience validation. Better Auth's current Expo and MCP integrations are suitable candidates but require configured providers and a version-2 MCP authorization migration. The current v1 protocol server and opaque API-key auth were verified separately.
- Add self-service scoped key lifecycle, rotation, detailed metering/credit ledger, per-key limits, stronger role-based admin controls and production edge rate-limit tuning.
- Complete remote-owned R2 file handling, full adapters, secure native credential usage, synchronization and consent management; provision resources only when justified and authorized.
- Complete full NativeWind and shared UI component library, shadcn/ui integration where applicable, bundled fonts, Zustand/TanStack Query integration, richer developer documentation and localized interfaces.
- Implement and test the complete workflow definition/mapping system, advanced publication controls and gated entitlements. Extend reference tool specialized UX, progress/cancellation controls, full standalone native validation and React Native Testing Library coverage.
- Configure provisional verified domains, Apple/Android identifiers and link-association documents, EAS account/project, staging D1 IDs, operator secrets, API origin and deployment credentials. Use environment approval policies and avoid production sharing.
- No ads or subscriptions are initialized; consent providers, commercial eligibility and payment providers require separate business configuration.

## Web catalog redesign

The homepage and catalog now use the existing toolkit artwork and bundled Geist font, category navigation and filters, live results, and grid and list views. Recent tools use the favorites list for their star state. The catalog still contains 12 validated tools across seven published categories.

Verification passed for the production web build, all 12 workspace type checks, lint, 43 unit tests, a separate registry validation run and 10 desktop and mobile browser tests including automated accessibility and offline checks. Chrome showed no horizontal overflow at 320, 390, 820 and 1360 pixels. Playwright used a temporary configuration on port 5571 because 5487 was occupied.

Outstanding verification includes physical devices and Safari and Firefox. No deployment was performed.

## Motion and homepage verification

Added animated headings, scroll-driven scenes for search and favorites, workflow and API links, and pointer feedback on tool cards. Scroll effects use native CSS timelines with a static fallback. Reduced motion disables the animations.

The production build, workspace type checks, lint, 43 unit tests, registry validation and 12 desktop/mobile Chrome tests passed. The preview on port 5571 was checked at 320, 390 and 1280 pixels for overflow, scroll reveals and reduced motion. Safari, Firefox and physical device checks remain outstanding. No deployment was performed.

## Landing page and navigation

The homepage now introduces Utilora and links to seven category pages. Search, filters and individual tools live in the library at /tools. The header, footer, About, Help, workspace navigation and sitemap were updated. All 24 distinct homepage link targets responded successfully. Chrome layout checks showed no horizontal overflow at 320, 390, 761, 820, 901, 1024 and 1360 pixels.

Removed the low-opacity stage of the card animation after a contrast finding. The final production build, 12 workspace type checks, lint, 43 unit tests, registry validation and all 12 desktop and mobile Chrome tests passed, including accessibility checks. Preview used port 5571. Physical devices, Safari and Firefox remain unverified. No deployment was performed.

## Phase 1 handoff

Finish and verify remaining Phase 0 criteria first. Then refine visual design and reusable component system, harden the security/authorization architecture, instrument representative workloads and progressively expand catalog coverage based on product priorities. See [IMPLEMENTATION_CHECKLIST.md](IMPLEMENTATION_CHECKLIST.md) and [PHASE_1_HANDOFF.md](PHASE_1_HANDOFF.md).

## Phase 1 follow-up (2026-12-21)

Phase 1 preserved the verified Phase 0 execution architecture and tool logic while replacing the product UI and information architecture. Final Phase 1 verification (12/12 typechecks, lint, format, boundaries, 52 unit tests, Python tests, web/admin builds, mobile export, iOS Release simulator build + Maestro, 50 Playwright tests, admin QA and screenshots) is recorded in `docs/PHASE_1_TEST_REPORT.md` and `docs/PHASE_1_REPORT.md`. Outstanding Phase 0 items such as production auth/OAuth, self-service key management, remote R2 files, localization, Android physical-device verification and production deployment remain outstanding and are carried into `docs/PHASE_2_HANDOFF.md`.

## Website-first strategy update (2026-12-21)

Utilora adopted a website-first strategy: public website, backend, canonical registry, shared engines, MCP, developer portal, Agent Hub, SDKs/CLI, admin dashboard, advertising infrastructure and SEO are active priorities; native iOS/Android development is deferred and `apps/mobile` preserved. Phase 0 execution architecture and all 12 tool contracts remain intact; the registry now lazily imports QR/CSV/diff libraries only on tool execution (initial route JS −44.4 to −44.5 KB raw / −16.3 to −16.4 KB gzip on 10 measured routes).

Verification after this update: 12/12 typechecks, lint, format, boundaries (13 packages), 60 unit/integration tests (9 files), web build (177 static pages), admin build (32 pages), API Worker dry-run bundle, mobile typecheck + Expo iOS/Android export, 66/66 Playwright tests (desktop + mobile), admin browser QA for `/publication` and `/seo`, and deterministic bundle measurement. Full evidence, remaining blockers and unverified items are recorded in `docs/PHASE_1_REPORT.md` §18 and `docs/PHASE_1_TEST_REPORT.md` §6. Phase 0 outstanding items (production auth/OAuth, self-service keys, remote R2 files, localization, Android physical verification, production deployment) remain outstanding in `docs/PHASE_2_HANDOFF.md`; native mobile work is a separate deferred track in `docs/FUTURE_MOBILE_DEVELOPMENT.md`. No deployment, package publication, live ads or app-store submission was performed.

## Web tool layout review

The shared web tool layout changed without modifying registry contracts or execution engines. See the [verification record](PHASE_1_TEST_REPORT.md#web-tool-layout-review) for checks and remaining coverage.

## Phase 6 calculator platform verification (2026-12-22)

Phase 6 extended `@utilora/calculator-engine` into a spec-driven platform and published 398 new calculators (399 calculator tools including the pre-existing percentage calculator, covering all 400 catalog entries with one documented percentage-difference preset). The canonical registry grew from 247 to 645 tools, the REST API to 559 tools, local MCP to 648 entries and remote MCP to 562 entries; the website build generated 2,118 static pages.

Verification: 25/25 workspace typechecks, lint and Prettier clean, boundaries clean for 26 packages, 930 unit/integration tests passed, calculator catalog validation 398/398, registry validation 645/645, web and admin production builds succeeded, `pnpm verify:workers` passed (local D1 API plus remote MCP Worker executing a calculator), Phase 6 Playwright 12/12 in Chrome and 12/12 in each of Firefox and WebKit, and the all-tool layout sweep passed 645/645 pages at desktop (1366/940 px) and mobile (390/320 px) widths. A Node benchmark measured 6.72 ms for a full calculator catalog pass.

Outstanding and unverified: physical iOS/Android devices, manual screen-reader audit, real staging deployment (the Worker check runs locally under Miniflare), and browser benchmarks for calculator pages. No deployment, package publication, live ads or paid infrastructure was performed. Full evidence is in `docs/PHASE_6_REPORT.md`, `docs/CALCULATOR_TEST_REPORT.md` and `docs/CALCULATOR_BENCHMARKS.md`.

## Phase 7 conversion platform verification (2026-12-22)

Phase 7 extended the existing converter into a shared conversion platform: 150 catalogued capabilities across 12 converter families, backed by 93 unique conversion functions over 66 quantities and 445 units. It added a central exact-rational unit registry, universal natural-language search, multi-unit/batch/table tools, a unit-registry explorer, a currency adapter with provider and timestamp disclosure, a converter workspace, eight curated pair pages and 150 marketing metadata entries. The canonical registry grew to 661 tools (17 converter tools including the preserved `unit_converter` at `/converters/length`), the REST API to 575 tools, local MCP to 664 entries and remote MCP to 578 entries; the website build generated 2,189 static pages.

Verification: typecheck, lint, Prettier and boundaries passed; 965 Vitest tests passed across 27 files; the registry validated 661/661 tools and all 17 converter examples executed; all 150 capability examples executed; web and admin production builds succeeded; `pnpm verify:workers` passed with converter execution through the Worker-backed API; Phase 7 Playwright passed on Chrome desktop and mobile and on Firefox and WebKit; the all-tool layout sweep passed 661/661 pages at desktop widths 1366 and 940 px and 661/661 at mobile widths 390 and 320 px. A Node benchmark measured 23.17 ms for a full converter catalog pass.

Outstanding and unverified: connected converter workflows, embeddable iframe widgets, real staging deployment, automated live-currency browser testing, physical mobile devices and a manual screen-reader audit. No deployment, package publication, live ad or paid infrastructure was performed. Full evidence is in `docs/PHASE_7_REPORT.md`, `docs/CONVERTER_TEST_REPORT.md` and `docs/CONVERTER_BENCHMARKS.md`.

## Shared website header · 2026-12-22

The header uses neutral surfaces, a lime active-page underline and compact menus with a separate footer for collection links. Desktop menus now center within the header and scroll on short screens. See the Chrome results and remaining verification issues in the [test report](PHASE_1_TEST_REPORT.md#shared-website-header--2026-12-22).

## Website icon motion · 2026-12-22

The homepage now links to six published categories with colored icons, a desktop pause control and a compact layout on narrow screens. Shared tool and category icons respond to hover and keyboard focus. See [the website test report](PHASE_1_TEST_REPORT.md#website-icon-motion--2026-12-22) for checks and outstanding issues. No deployment or native app changes.

## Homepage gallery update

The homepage and shared desktop header were refreshed. The gallery links to live categories and supports keyboard access and reduced motion. Chrome responsive and accessibility checks passed. See the [verification notes](PHASE_1_TEST_REPORT.md#homepage-gallery-verification) for build settings, test reruns and remaining browser coverage.

## Phase 15 follow-up

The dedicated template directory replaces the original empty gallery. See [Phase 15 verification](TEMPLATE_TEST_REPORT.md) and [remaining work](PHASE_16_HANDOFF.md) for current evidence and limits.

## Open source discovery, December 2026

The Developers menu links to `/opensource`. Public project routes use a constrained GitHub catalog. The workspace links to local repository favorites and follows. See the [implementation and verification report](OPEN_SOURCE_REPORT.md) and [architecture](OPEN_SOURCE_PLATFORM.md) for coverage and outstanding work.

### Open Source Batch 1 · 24 December 2026

The local snapshot now has 2,060 repositories and 100 guides. The [verification ledger](opensource-guide-evidence.json) distinguishes 113 project examples from 186 release-derived pip commands. All guides remain documentation-only. The [Batch 1 report](OPEN_SOURCE_REPORT.md#verification) records the local checks, limitations and remaining work. No deployment or paid integration was enabled.

## Folder Studio · 24 December 2026

`/folders` publishes 622 distinct original folder designs (1,464 icons, because 191 of the designs also come in several finishes or colours) rendered from `scripts/art/render-folders.py` and the `folders_*.py` files beside it. The gallery shows one card per design. Folders come with recolouring, symbols and local ICNS, ICO, PNG and ZIP export. See [Folder Studio](FOLDER_STUDIO.md). The website build, type checking, lint, unit tests for the catalog and icon writers, and Chrome desktop and mobile journeys with axe were run. Firefox, Safari, physical phones and applying an ICO on Windows are unverified. Registry count assertions elsewhere in the suite (920 expected, 931 found) fail independently of this work. No deployment.

## Discover · December 2026

The website header, universal search and workspace link to /discover. The reviewed resource registry drives static profiles, local filters, curated collections and REST and MCP discovery. See [Discover](DISCOVER.md) for the source registry, publication instructions and outstanding work.

## Discover gallery refresh

The directory uses a three-column gallery with a compact filter bar, responsive grid, masonry and list views. Editorial subjects can overlap. The original resource categories remain available in Filters. Three entries have sourced project previews and the other 71 use illustrated covers. The [Discover report](DISCOVER.md) records the preview credits, licensing and remaining work.

## Discover homepage thumbnails

The local review server shows 59 homepage screenshots in place of the illustrated covers. Fifteen destinations returned HTTP errors and now show a domain label with a visit link. The [Discover report](DISCOVER.md) lists the affected sites and how to add reviewed captures. The files remain private pending publication permission.
