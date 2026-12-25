# Timer Engine

Timers are the part of Daily that must survive real browsers: background tabs are throttled, phones sleep and intervals drift. Utilora never counts ticks.

## Timestamp-based accuracy

- A countdown stores an **end timestamp**. Every render computes `remaining = end − Date.now()` (`countdownState`).
- A stopwatch stores a **start timestamp** and paused spans; elapsed time is `now − start − paused` (`stopwatchElapsedMs`).
- A Pomodoro or interval phase stores the phase **end timestamp**; when the tab wakes up, the same computation reports the truth (including overrun).
- The UI ticks every 250 ms only to refresh the display and recomputes immediately on `visibilitychange`.

A throttled tab can therefore show a late refresh, but never a wrong remaining time, and a paused timer cannot gain time.

## Modes

| Mode               | Tools                          | Behaviour                                                                                      |
| ------------------ | ------------------------------ | ---------------------------------------------------------------------------------------------- |
| Stopwatch          | Online Stopwatch               | Start/pause/resume/reset, laps with splits, fastest/slowest, consistency.                      |
| Lap timer          | Lap Timer                      | Stopwatch plus per-lap pace and best/worst highlighting.                                       |
| Countdown          | Countdown Timer                | Presets, minute/second inputs, progress bar, finish alarm.                                     |
| Alarm              | Online Alarm Clock             | Time + repeat rule; shows the next occurrence and countdown.                                   |
| Pomodoro           | Pomodoro Timer                 | Configurable focus/short/long breaks, cycles before a long break, auto-start, session history. |
| Interval           | Interval Timer                 | Rounds, work, rest, warm-up, cool-down.                                                        |
| Multiple / kitchen | Multiple Timers, Kitchen Timer | Independent labelled timers, each with its own end timestamp.                                  |
| Presentation       | Presentation Timer             | Agenda items with per-slide budgets, remaining/overrun and next/previous controls.             |

## Sounds and notifications

- Alarms use a short WebAudio tone (880/660 Hz). Sound can be muted and the preference persists locally.
- Browser notifications are only requested after an explicit button click, and only used if permission is granted.
- The UI states clearly that a browser cannot ring a closed tab, and that OS sleep pauses everything.

## Keyboard and display

- Panel-scoped shortcuts (ignored while typing): Space start/pause, R reset, L lap, N skip, F fullscreen.
- Fullscreen uses the Fullscreen API on the timer container.
- Reduced-motion preferences disable the blinking colon animation.
- Big tabular numerals keep the display readable at 320 px.

## Stateless parity

Each timer tool also has a registry calculator that computes the same schedule from text inputs (for example `pomodoroPlan` or `intervalPlan`), so the API/MCP contract returns the schedule even though live ticking is a browser experience.
