# Daily Dashboard

`/daily/dashboard` is a personal, account-free dashboard for the things people check every day. It is `noindex` because it contains only locally stored personal data.

## Widgets

| Widget          | Reads                             | Actions                                    |
| --------------- | --------------------------------- | ------------------------------------------ |
| Current time    | Browser clock                     | Live time, date and time zone.             |
| Today's tasks   | Dashboard-only list               | Add, complete.                             |
| Upcoming events | Interactive Calendar envelope     | Shows the next four future events.         |
| Focus minutes   | Focus history written by Pomodoro | Today's minutes and a seven-day sparkline. |
| Habit progress  | Habit Tracker envelope            | Today's check-ins vs distinct habits.      |
| Quick notes     | Dashboard-only notes              | Add, delete.                               |
| Shopping list   | Shopping List envelope            | Open items and quantities.                 |
| Renewals        | Subscription Tracker envelope     | Renewals in the next 30 days.              |
| Birthdays       | Birthday Tracker envelope         | Next three birthdays with days until.      |
| Favorite tools  | Local favorites                   | Links to starred Daily tools.              |
| Recently used   | Local recents                     | Links to recent Daily tools.               |
| Quick timers    | —                                 | Links to the timer tools.                  |

## Customization

The Customize panel toggles widgets on and off and moves them up or down. The layout is stored under `utilora.daily.setting.dashboard.layout` and restored on load. "Reset layout" restores the default eight widgets.

## Privacy and deletion

- All dashboard data stays in this browser.
- "Clear dashboard data" deletes only the dashboard's own task and note lists after confirmation; other tools' data is untouched.
- Every widget links to the tool that owns its data so it can be cleared there.
- Cross-tool widgets only read envelopes; they never modify another tool's data.

## Limits

The dashboard does not sync between devices or browsers, does not send reminders, and cannot show live data from services that are not configured.
