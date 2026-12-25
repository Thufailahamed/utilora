# Calendar Engine

The calendar engine is shared by the Interactive Calendar, birthday and anniversary trackers, holiday lists, recurring events, meeting scheduling, availability planning, ICS building and guest lists.

## Date arithmetic

- Dates are `YYYY-MM-DD` strings handled as UTC midnights, so daylight-saving changes never move a date by a day.
- `daysInMonth` and `isLeapYear` implement the Gregorian rules (divisible by 4, not by 100, unless by 400).
- `addMonths` clamps to the last valid day (`2026-01-31 + 1 month = 2026-02-28`).
- `monthGrid(month, firstDay)` returns whole Monday-first (or Sunday-first) weeks with in-month flags and weekend markers.

## Recurrence

`recurrenceDates` expands daily, weekly, monthly and yearly rules with an interval, a count or an end date, and weekly weekday selection. It is bounded to 500 occurrences. Monthly and yearly rules clamp short months. Weekly-with-weekdays walks whole weeks from the week containing the start date, so the order is always chronological.

## Time zones

Zone math lives in `time.ts`: IANA zones through Intl, DST-aware offsets, wall-clock → UTC resolution (two-pass offset settling) and shared business-hour windows. The meeting planner shows a 24-hour table of local times and highlights hours where everyone is inside 09:00–17:00.

## ICS export

`buildIcsEvent` produces RFC 5545 VELEMENT lines with CRLF endings, `DTSTAMP`/`DTSTART`/`DTEND` in UTC, an escaped summary, location and description, and 75-octet line folding. Multi-event calendars reuse the same folding. The tool page imports into any calendar app; Utilora never sends invitations.

## Holidays

US federal holidays are computed from the statutory rules of 5 U.S.C. § 6103 for any year, including the observed-date shift (Saturday → Friday, Sunday → Monday) and long weekends. Other regions are entered as custom holidays; no other country's dataset is invented.

## Availability

- `freeBlocks` subtracts merged busy blocks from a working window.
- `sharedAvailability` intersects attendees' windows.
- `meetingSlots` lists start times where a meeting of a given length fits.

## Honest limits

Weekend and holiday rules in the meeting planner are not enforced; ICS times are converted from the entered zone but the file itself contains UTC times; guest invitations are not sent.
