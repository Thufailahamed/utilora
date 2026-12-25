# Phase 12 Handoff

Phase 11 (Utilora Daily) is complete and verified. This document records what exists, what is deliberately deferred and where the next phase should start.

## What exists now

- **100 everyday capabilities** across ten groups (A–J), published as 99 new Daily tools plus the reused automotive Fuel Cost Calculator.
- **Shared daily engine** in `packages/calculator-engine/daily/` (time, calendar, tasks, planning, budgets, household, shopping, cooking, decisions, family, persistence, export).
- **Interactive workspaces** on tool pages: timers, clocks, collections (planners, boards, trackers, checklists, inventories, lists), a calendar and decision matrices.
- **`/daily` hub** and **`/daily/dashboard`** with reorderable widgets.
- **Eight connected workflows** in the workflow engine and website runner.
- **MCP/API/SDK/CLI exposure** of all stateless Daily calculators through the canonical registry.
- Documentation set, capability matrix, persistent checklist and marketing metadata.

## Deferred on purpose (not hidden failures)

1. **Cross-device sync.** Personal data is local-only. Real sync would need an account-backed, encrypted store and a conflict strategy; the existing account infrastructure is not configured for it in this environment.
2. **Real calendar integrations.** ICS export works; Google/Apple/Outlook two-way sync does not and was not claimed.
3. **Push reminders.** Browser notifications require an open page and permission. Reliable reminders need a push service and a backend scheduler.
4. **More holiday regions.** US federal holidays are computed from statute; other regions need verified official datasets entered as custom holidays.
5. **Richer board interactions.** Drag and drop and reordering work; swimlane filters, bulk actions and saved views are natural next steps.
6. **Monte Carlo retirement / market data.** Finance projections remain deterministic; no market feed is bundled.
7. **Team collaboration.** Group lists are entered by one user; multi-user real-time editing is not implemented.
8. **Native mobile.** Preserved and untouched by design.

## Recommended next phase

1. Start with **verified data packs**: additional holiday regions and more cooking substitution references, each with an official source and verification date.
2. Add **encrypted local backups** (password-protected export) before any sync work.
3. If sync is authorized, design an opt-in encrypted sync with explicit consent, per-device keys and a documented conflict policy.
4. Add **push reminders** only with real infrastructure and clear permission flows.
5. Expand the dashboard with **user-created widgets** backed by the same envelopes.
6. Keep the permanent rules in `AGENTS.md` for every new tool: engine first, canonical registry, honest boundaries, real verification.

## Environment notes for the next agent

- Not a git repository: changes exist only on disk.
- Use `PATH="/tmp/utilora-tools/node_modules/.bin:$PATH"` for pnpm.
- Playwright needs `UTILORA_CHROME_PATH="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"` for Chrome runs; Firefox/WebKit use `playwright.compat.config.ts`.
- After catalog changes regenerate: `scripts/generate-daily-docs.mjs`, `scripts/generate-example-outputs.mjs` (+ Prettier), `scripts/generate-calculator-docs.mjs`, `scripts/generate-tool-catalog.mjs`, `node scripts/generate-page-inventory.mjs`.
- Count assertions to keep in sync: `tests/core.test.ts`, `tests/phase1-domain.test.ts`, `tests/website-first.test.ts`, `apps/api/api.test.ts`, `apps/mcp-server/mcp.test.ts`, `apps/mcp-server/remote.test.ts`, `scripts/verify-workers.mjs`.
