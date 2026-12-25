# Daily Utility Engine

`@utilora/calculator-engine/daily` is the shared everyday-utility engine. Every function is pure, synchronous, bounded and independent of the clock.

## Modules

| Module           | Responsibility                                                                                                                                                                                                                                                                          |
| ---------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `types.ts`       | Weekday/month names, limits, line and row parsers, number parsing, formatting helpers.                                                                                                                                                                                                  |
| `time.ts`        | Clock parsing/formatting, durations, timestamp-based countdown/stopwatch math, lap statistics, Pomodoro and interval plans, multi-timer plans, IANA zone handling, overlap windows, work-hour tracking, timesheet pay, analog hand angles, digital clock parts and presentation timing. |
| `calendar.ts`    | ISO date parsing, leap years, month grids, recurrence expansion, annual occurrences, ICS escaping/folding/building, US federal holidays, availability windows, meeting slots, weekly load and time-blocked schedules.                                                                   |
| `tasks.ts`       | Task summaries, Eisenhower quadrants, board columns, habit streaks, goal pace, focus statistics, recurring tasks and dashboard scoring.                                                                                                                                                 |
| `planning.ts`    | Packing lists, phased checklists (moving, wedding), cleaning rotation, maintenance schedules, meal-plan templates, event timelines, chore assignment and monthly budget splits.                                                                                                         |
| `budgets.ts`     | Budget summaries, expense rollups, group settlement, subscriptions, budget progress, gift and wedding budgets, renewal dates.                                                                                                                                                           |
| `household.ts`   | Meter-based electricity, bill breakdowns, water, appliance costs, fuel, parking, commute comparison, luggage and meal costs.                                                                                                                                                            |
| `shopping.ts`    | Unit prices, product value, discounts, bulk savings, coupon stacking, total cost of ownership and list totals.                                                                                                                                                                          |
| `cooking.ts`     | Recipe scaling, substitution reference, grocery aggregation, cooking timelines, expiry and pantry status, kitchen volume conversion via the conversion engine.                                                                                                                          |
| `decisions.ts`   | Seeded PRNG and shuffle, weighted activity picker, weighted matrices, pros/cons, priority ranking and Copeland pairwise ranking.                                                                                                                                                        |
| `family.ts`      | Secret Santa with exclusions, guest lists, party quantities, family conflicts, group availability, gift ideas and age-aware chore assignment.                                                                                                                                           |
| `persistence.ts` | Versioned envelopes, import validation, legacy migration, merge, serialization and corruption recovery.                                                                                                                                                                                 |
| `export.ts`      | CSV formula neutralization, TSV, Markdown tables, text sections, printable HTML escaping, multi-event calendars and CSV parsing.                                                                                                                                                        |

## Parsing untrusted text

List-style inputs are plain text rows such as `name | amount | category`. `parseRows` enforces a column range and a 200-row cap; every numeric cell goes through `toNumber`, which tolerates currency symbols and thousands separators but rejects anything non-finite. Nothing is evaluated as code.

## Determinism

No function reads the clock, the network or storage. Functions that need a moment in time take it as an argument (`countdownState(end, now)`, `worldClockTimes(instant, zones)`, `habitStreaks({ dates, today, ... })`). Seeded helpers (`seededRandom`, `shuffleWithSeed`, `pickActivities`, `secretSanta`) take an explicit seed and are documented as reproducible but not secure.

## Internationalization

IANA time zones and daylight saving come from `Intl.DateTimeFormat` with `hourCycle: "h23"`. Calendar dates use UTC midnights so DST can never shift a date. Week starts are explicit (Monday default, Sunday optional).

## Limits

- 200 text rows, 20,000 characters per text field.
- 500 recurrence occurrences, 24 time zones, 50 Pomodoro cycles, 100 interval rounds, 100 participants in settlements/Secret Santa style lists.
- All loops are bounded by input-independent limits.

## Reuse

Kitchen volume conversions call the Phase 7 conversion engine (`convertMeasurement`). Money rounding and formatting reuse the Finance engine's `Decimal` helpers. No parallel unit table or money formatter exists in Daily.
