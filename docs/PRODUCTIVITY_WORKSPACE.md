# Productivity Workspace

Every Daily tool page pairs the canonical calculation form with an interactive workspace. The workspace is a set of small, reusable panels configured per tool in `apps/web/lib/daily-data.ts`.

## Panels

| Panel      | Used for                                                                              | What it does                                                                                                                                                            |
| ---------- | ------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Timer      | stopwatch, countdown, alarm, Pomodoro, interval, multiple, lap, presentation, kitchen | Timestamp-based timers, laps, phase schedules, sounds, notifications, fullscreen, keyboard shortcuts.                                                                   |
| Clock      | world clock, digital clock, analog clock, meeting planner                             | Live clocks, DST-aware zones, analog hand angles, business-hour table.                                                                                                  |
| Collection | planners, boards, trackers, checklists, inventories, lists, notes                     | Local CRUD with inline editing, search, filters, sorting, grouping, drag/drop reordering, completion, progress, presets, derived values, metrics, rankings and actions. |
| Calendar   | Interactive Calendar                                                                  | Month grid, category colours, events, day selection, ICS export, printing.                                                                                              |
| Matrix     | Weighted Decision Matrix, Priority Ranking, Choice Comparison                         | Criteria weights, option scores, priority factors and pairwise wins with live rankings.                                                                                 |

## Collection behavior

- Add, edit, delete, duplicate through edit/save, complete and reorder (buttons or drag and drop).
- Group by any field or derived value (for example Eisenhower quadrant), filter by group, search across all fields, sort by name or numeric field, hide completed.
- Derived values such as line totals, hours, ends, percentages and bag weight are computed by the engine, never guessed in the UI.
- Templates add a starting set of items; metrics summarize count, completed, sums and averages.
- Optional ranking and actions call the same engine functions as the published calculators.
- Undo/redo keeps the last 50 states; every mutation is persisted immediately.

## Accessibility

- Every field is a labelled control; icon-only buttons have `aria-label`s.
- Progress uses `role="progressbar"` with real values.
- Status messages use `aria-live="polite"`.
- Rows remain operable by keyboard (reorder buttons, focusable controls); drag and drop is an enhancement.
- Touch targets stay at least 38–44 px and layouts reflow to 320 px.
- Reduced-motion preferences remove animations.

## Dashboard widgets

The dashboard reuses the same local data: tasks and notes have their own small lists; events, habits, focus minutes, shopping items, renewals and birthdays read the envelopes written by their tools. Widgets can be added, removed and reordered and the layout persists.

## What the workspace does not do

It does not sync across devices, share lists with other people, access the network, or read browser bookmarks/files without an explicit user paste or file selection.
