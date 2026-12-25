# Testing (Website-First Focus)

Current testing focuses on the public website, responsive layouts, browser compatibility, tool execution, backend APIs, MCP servers, SDKs/CLI, auth boundaries, security, SEO/structured data, accessibility, performance, navigation and administrative functionality. Native mobile tests are preserved but not expanded during website-first phases.

## Root commands

```sh
pnpm typecheck
pnpm lint
pnpm format:check
pnpm check:boundaries
pnpm test
pnpm --filter @utilora/web build
pnpm --filter @utilora/admin build
UTILORA_CHROME_PATH="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" pnpm exec playwright test
```

- `pnpm test` runs Vitest across packages/apps/tests (core, Phase 1 domain, website-first subcategory/ads/admin-audit tests, API, MCP, CLI, SDK, product infrastructure, workflow).
- Playwright runs `e2e/web.spec.ts` (core flows, axe, offline tool, directory URL state, command palette, drawer, search, empty categories, workflow), `e2e/phase1.spec.ts` (route sweep including 16 subcategory pages, unknown/noindex semantics, workspace CRUD, settings, developer/Agent content, auth boundary, internal link crawl, axe scans), `e2e/website-first.spec.ts` (subcategory canonical/404/sitemap, category↔subcategory↔tool navigation, JSON-LD validation, PWA manifest/service worker/offline subcategory, ads-inactive boundary & CSP, roadmap/mobile strategy copy) and `e2e/responsive.spec.ts` (11 representative pages × 9 widths × 2 projects, no horizontal overflow).
- Shared registry/runtime changes must also run `pnpm --filter @utilora/mobile typecheck` and `pnpm --filter @utilora/mobile build` (Expo export) to protect cross-platform compatibility, even though native work is deferred.
- Python SDK/accounting tests: `PYTHONPATH=sdks/python python3 -m unittest discover -s sdks/python/tests` and `python3 -m unittest discover -s tests -p 'test_*.py'`.
- Registry validation runs in `tests/phase1-domain.test.ts` and `tests/website-first.test.ts` via `validateRegistry()`.
- Admin QA: build + typecheck + unit tests for `lib/registry-audit.ts`; browser admin QA against local API Worker/D1 is recorded in the phase test report when performed (requires `ADMIN_ACCESS_TOKEN` and `UTILORA_API_URL`).

The latest recorded results, performance measurements and unverified items live in [PHASE_1_TEST_REPORT.md](PHASE_1_TEST_REPORT.md). Historical Phase 0 test details remain in [PHASE_0_REPORT.md](PHASE_0_REPORT.md).
