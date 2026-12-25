# Daily Test Report

**Phase 11 · final verification**

## Results

| Check                                                | Result                                     |
| ---------------------------------------------------- | ------------------------------------------ |
| `pnpm test`                                          | **1,374 passed** in 30 files               |
| Phase 11 Daily suite (`tests/phase11-daily.test.ts`) | **39 passed**                              |
| `pnpm typecheck`                                     | Passed (25 tasks)                          |
| `pnpm lint`                                          | Passed                                     |
| `pnpm format:check`                                  | Passed                                     |
| `pnpm check:boundaries`                              | 26 packages, no leakage or cycles          |
| Web production build                                 | **2,892 static pages**                     |
| Admin production build                               | Passed                                     |
| `pnpm verify:workers`                                | Passed (local D1 API + remote MCP Worker)  |
| Phase 11 Playwright, Chrome desktop                  | **9 passed** (includes axe)                |
| Phase 11 Playwright, Chrome mobile emulation         | **9 passed** (includes axe)                |
| Phase 11 Playwright, Firefox + WebKit                | **18 passed** (9 per engine, includes axe) |
| Phase 10 Playwright regression, Chrome desktop       | **6 passed**                               |
| All-tool desktop sweep                               | **877 / 877 pages** at 1366 and 940 px     |
| Daily engine benchmark                               | **44.53 ms** full pass; slowest 21.17 ms   |

## What the Phase 11 suite covers

- **Catalog:** exactly 100 capabilities, group splits 15/15/10/10/10/10/10/10/5/5, unique capability ids, unique spec ids and slugs, ten Daily topics, and the reused Fuel Cost Calculator pointing at `/calculators/fuel-cost`.
- **Registry:** every Daily spec is a published tool in the `daily` category; the total is 99 new tools plus the reused one.
- **Website UI:** every Daily spec has a calculator UI configuration with matching outputs, examples and FAQs; every capability resolves to a workspace kind (timer, clock, collection, calendar, matrix or an explicit form-only choice).
- **Engine references:**
  - Countdown and stopwatch values are computed from timestamps, including paused spans and overrun.
  - Lap splits and consistency statistics.
  - Pomodoro totals (100 focus + 15 break = 115 minutes for four 25/5 cycles with a long-break rule) and interval totals (465 seconds for 8×30/15 with warm-up and cool-down).
  - Next-alarm across midnight and weekday-only repeats.
  - DST: New York is UTC−04:00 in June and UTC−05:00 in January; wall-clock conversion resolves both sides.
  - Shared business-hour windows across zones; unknown IANA zones produce a readable error.
  - Month grids in a leap February (29 in-month days), Monday and Sunday starts.
  - Weekly recurrence with chosen weekdays; monthly clamping (`Jan 31 → Feb 28`); leap-day birthdays.
  - US federal holidays by statute with observed-date shifts.
  - ICS export with escaped text, UTC timestamps and folded lines.
  - Habit streaks, goal pace, family chore minimum ages.
  - Secret Santa across 25 seeds: no self-assignment, no exclusion broken, all receivers unique.
  - Group settlement balances and transfers sum to the overpaid amount.
  - Weighted matrix totals; seeded picker reproducibility; recipe scaling (`200 g × 1.5 = 300 g`, `1 × 1.5 = 1 1/2`); unit prices including shipping; electricity bill breakdown.
- **Persistence:** legacy bare-array migration, rejection of newer schemas, prototype-pollution key removal, CSV formula neutralization and quoted CSV round-trips.
- **Workflows:** eight workflows validate and run to completion with their defaults, and every declared output resolves.

## Browser coverage

The Phase 11 Playwright scenarios are deterministic and cover:

- the `/daily` hub with search and group filtering;
- stopwatch start, lap, pause and reset;
- countdown start, pause, resume and reset with a changing display;
- to-do list add, complete, progress, CSV download, reload persistence and confirmed deletion;
- shopping list totals from quantity × price;
- calendar event creation in the month grid and ICS download;
- weighted decision matrix with criteria, options and a live winner;
- dashboard widget customization that persists across reloads;
- 320 px overflow checks on the hub, Pomodoro, meal planner, calendar and dashboard.

Firefox and WebKit run the same nine scenarios through `playwright.compat.config.ts`. Axe scans run in all three engines on representative pages.

## Benchmark

`node --experimental-strip-types scripts/daily-benchmarks.ts` runs every Daily spec 25 times after warm-up:

| Group                      | Average ms |
| -------------------------- | ---------: |
| A. Time                    |      25.12 |
| B. Productivity            |       4.33 |
| C. Calendar                |       4.13 |
| D. Travel                  |       0.19 |
| E. Shopping                |       2.37 |
| F. Household               |       0.23 |
| G. Cooking                 |       7.41 |
| H. Family                  |       0.60 |
| I. Decisions               |       0.06 |
| J. Digital                 |       0.10 |
| **Full Daily engine pass** |  **44.53** |

The Time Zone Meeting Planner is the slowest at 21.17 ms because it formats 24 hours in every zone; all results are far below the 10-second tool timeout. The 100th capability reuses the automotive Fuel Cost Calculator, which is covered by the calculator suite.

## Honest boundaries

- Physical mobile devices, a manual screen-reader audit and real staging deployment are not claimed.
- Holiday rules cover United States federal holidays from statute; other regions are custom entries.
- Expiry dates and culinary substitutions are guidance, not food-safety or medical advice.
- Timers are accurate by timestamp, but a browser cannot ring a closed tab or during OS sleep.
- Seeded pickers and Secret Santa draws are reproducible, not cryptographically secure.
- The Dashboard reads only local envelopes; no sync exists.
