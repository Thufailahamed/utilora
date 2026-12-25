# Phase 11 Report

**Project:** Utilora
**Phase:** 11, Everyday Utilities and Productivity Platform
**Status:** Implemented and verified on the current tree
**Scope:** Website-first; native mobile development remains deferred

## Outcome

Phase 11 adds Utilora Daily: a shared everyday-utility engine, **100 capabilities** across ten groups, a Daily division in the canonical registry, interactive local-first workspaces, a `/daily` hub, a personal dashboard, eight connected workflows and MCP/API/SDK/CLI exposure through the existing contracts.

The existing neutral-ink + lime theme, calculator runtime, registry and all previous phases are preserved.

## Totals

| Measure                              |                                                             Result |
| ------------------------------------ | -----------------------------------------------------------------: |
| Implemented capabilities             |                                                            **100** |
| Unique functional utilities          | **100** (no alias pages; overlapping ideas share engine functions) |
| New Daily tools published this phase |                                                             **99** |
| Reused existing tools                |                            **1** (automotive Fuel Cost Calculator) |
| Daily groups                         |                                                       **10** (A–J) |
| Published capability pages           |         **100** (99 under `/daily`, 1 at `/calculators/fuel-cost`) |
| Daily hub                            |                                                   **1** (`/daily`) |
| Populated Daily subcategory pages    |                                                             **10** |
| Personal dashboard                   |                                         **1** (`/daily/dashboard`) |
| Daily workflow runner pages          |                                                              **8** |
| Registry tools                       |                                                            **877** |
| REST API tools                       |                                                            **790** |
| Local MCP entries                    |                                                            **880** |
| Remote MCP entries                   |                                                            **793** |
| Web static pages                     |                                                          **2,892** |
| Marketing metadata entries           |                                                            **100** |

The 100 capabilities share engine functions, but each has its own stable id, slug, formula id, fields and declared outputs. Planners, trackers and checklists reuse the collection engine rather than duplicating UI logic, and the Fuel Cost Calculator is linked rather than cloned.

## Shared everyday-utility engine

`@utilora/calculator-engine/daily` contains:

- time and timer math (clock parsing, durations, timestamp countdowns/stopwatches, laps, Pomodoro, intervals, multi-timers, IANA zones, work hours);
- calendar arithmetic (ISO dates, leap years, month grids, recurrence, annual occurrences, ICS, US federal holidays, availability);
- task, habit, goal and focus statistics;
- planning templates (packing, moving, wedding, cleaning, maintenance, meal plans, event timelines, chore assignment);
- budgets, expense rollups, group settlement, subscriptions, gift and wedding budgets;
- household cost estimates (electricity, water, appliances, parking, commute, luggage, meals);
- shopping comparisons (unit price, product value, discounts, bulk, coupons, TCO);
- cooking helpers (recipe scaling via the conversion engine, substitutions, grocery aggregation, timelines, pantry and expiry);
- decision scoring (seeded PRNG, weighted matrix, pros/cons, priority ranking, Copeland pairwise);
- family organization (Secret Santa with exclusions, guest lists, parties, conflicts, availability, gifts);
- versioned persistence envelopes and safe exports (CSV formula neutralization, TSV, Markdown, printable HTML, ICS, CSV parsing).

Everything is pure: no network, filesystem, clock, randomness or storage inside a `compute`. "Now" always arrives as an input.

## Interactive workspaces

Each Daily tool page pairs the canonical calculation form with one of five lazy-loaded workspace panels:

- **Timer:** timestamp-based stopwatch, lap timer, countdown, alarm, Pomodoro, interval, multiple/kitchen timers and presentation pacing, with sounds, optional notifications, fullscreen, keyboard shortcuts and persisted preferences.
- **Clock:** world clock, fullscreen digital clock, analog clock and a time-zone meeting planner with a 24-hour business-hours table.
- **Collection:** planners, boards, trackers, checklists, inventories and lists with add/edit/delete, drag and drop or button reordering, search, filters, grouping, sorting, completion, progress, templates, derived values, metrics, rankings, actions, undo/redo, import and JSON/CSV/TXT/ICS/print exports.
- **Calendar:** a real month grid with category colours, events, ICS export and printing.
- **Matrix:** weighted criteria scoring, priority ranking and pairwise comparison with live results.

The workspaces are configuration-driven from `apps/web/lib/daily-data.ts`, so a new utility reuses the same accessible components instead of a new uploader or editor.

## Personal dashboard

`/daily/dashboard` offers twelve widgets: current time, today's tasks, upcoming events, focus minutes with a seven-day sparkline, habit progress, quick notes, shopping list, subscription renewals, birthdays, favorite tools, recently used utilities and quick timers. Widgets can be added, removed and reordered; the layout is stored locally. Cross-tool widgets only read local envelopes, and the dashboard's own data can be cleared with one confirmed action. It requires no account and is `noindex`.

## Offline support and local persistence

The existing PWA service worker caches every published tool route, including all Daily pages. Personal data is stored in `localStorage` under versioned `utilora-daily` envelopes (and the shared IndexedDB workspace for files/results). Imports are validated, migrated, capped and stripped of prototype-pollution keys; corrupted data is recovered as far as possible and reported; every workspace can delete its data.

## Supported export formats

| Format      | Where                                                                                     |
| ----------- | ----------------------------------------------------------------------------------------- |
| JSON        | Every collection and matrix (versioned envelope)                                          |
| CSV         | Every collection, with spreadsheet-formula neutralization                                 |
| TXT         | Every collection                                                                          |
| ICS         | Calendar events and the calendar event file builder                                       |
| PDF / print | Collections and calendars through the shared print path and the PDF engine report builder |
| SVG         | Analog clock rendering and shared chart exports where a chart exists                      |

PNG is not offered for list data because there is no meaningful raster artifact; printable PDF output covers sharing and printing.

## Connected workflows

Eight workflows chain real tools with typed bindings, budgets and permission allow-lists:

1. Appliance running cost → electricity bill.
2. Fuel cost → commute comparison.
3. Salary → monthly budget → savings goal.
4. Event planner → guest list → party quantities.
5. Guest list → wedding budget → wedding checklist.
6. Packing checklist → travel budget → luggage weight.
7. Grocery quantities → meal cost → shopping budget.
8. Daily planner → Pomodoro → productivity score.

Every workflow validates and runs to completion with its documented defaults.

## MCP, REST API, SDK and CLI compatibility

All 99 new Daily tools are pure JavaScript and worker compatible, so they are exposed on the website, REST API, remote MCP, local MCP, SDK and CLI with the same typed contracts. Finance and Daily calculators share the same runtime path. Personal workspace data is browser-only and is deliberately not reachable by agents or remote tools.

## Security and privacy

- Calculations are pure with bounded inputs (200 rows, 20,000 characters, documented numeric limits).
- Personal lists, budgets, journals and family details are stored locally only and never uploaded.
- Imports are schema-validated, size-capped and prototype-pollution protected.
- CSV exports neutralize formula injection; printable HTML is escaped; ICS text is escaped and folded.
- Notification permission is requested only from an explicit click.
- No secrets, notes or budgets are logged, and no analytics read local data.
- Destructive clears require confirmation.
- No bank credentials, account connections or unauthorized integrations exist.

## Performance

`scripts/daily-benchmarks.ts` measured **44.53 ms** for a full Daily engine pass (99 specs × 25 runs after warm-up). The slowest utility is the Time Zone Meeting Planner at **21.17 ms** because it formats 24 hours in every zone; every utility is far below the 10-second tool timeout. The interactive panels are lazy loaded per tool, and the workspace chunk only loads on Daily pages.

## Marketing readiness

`docs/daily-marketing.json` contains 100 entries, each with the real-world question, example inputs, the verified calculated output, a video hook, tutorial title, social caption and canonical URL. The deterministic Playwright scenarios above double as recording scripts for the priority utilities. Videos are not recorded. Ad slots reuse the existing advertising components and remain inert without approval.

## Verification

- `pnpm test`: **1,374 passed** in 30 files.
- Phase 11 Daily suite: **39 passed**.
- Typecheck, lint, format and boundary checks pass.
- Web build: **2,892 static pages**; admin build passes.
- `pnpm verify:workers` passes.
- Phase 11 Playwright: **9** Chrome desktop, **9** Chrome mobile, **18** Firefox + WebKit, with axe checks.
- Phase 10 regression Playwright: **6 passed**.
- All-tool layout sweep: **877/877** pages on desktop (1366/940 px) and **877/877** on mobile (390/320 px), in Chrome.
- Daily engine benchmark: 44.53 ms full pass.

Full evidence is in [DAILY_TEST_REPORT.md](DAILY_TEST_REPORT.md).

## Remaining blockers and deferred functionality

- Cross-device sync for personal lists is not implemented; data is local to one browser.
- Two-way calendar integration and push reminders need external services that are not configured.
- Built-in holiday datasets are US federal only; other regions are custom entries.
- More cooking substitutions and tax jurisdictions need verified official sources.
- Group collaboration is single-user entry, not real-time multi-user editing.
- Physical mobile devices, a manual screen-reader audit and real staging deployment remain unverified.

See [PHASE_12_HANDOFF.md](PHASE_12_HANDOFF.md) for the next steps.
