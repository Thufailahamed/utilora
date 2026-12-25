/**
 * Calendar arithmetic, recurrence and ICS export.
 *
 * Calendar dates are handled as UTC midnights so daylight-saving shifts can
 * never move a date by a day. Time-zone-aware wall-clock values go through
 * Intl in `time.ts`.
 */
import {
  MONTH_NAMES,
  MONTH_SHORT,
  WEEKDAY_NAMES,
  WEEKDAY_SHORT,
  DAILY_LIMITS,
  formatMinutes,
  round,
} from "./types.ts";
import { formatClock, parseClock, zonedTimeToUtc } from "./time.ts";

export type DateParts = { year: number; month: number; day: number };

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

export function parseIsoDate(text: string): DateParts {
  const match = ISO_DATE.exec(text.trim());
  if (!match) throw new Error(`“${text}” is not a YYYY-MM-DD date.`);
  const parts = {
    year: Number(match[1]),
    month: Number(match[2]),
    day: Number(match[3]),
  };
  if (
    parts.month < 1 ||
    parts.month > 12 ||
    parts.day < 1 ||
    parts.day > daysInMonth(parts.year, parts.month)
  )
    throw new Error(`“${text}” is not a real calendar date.`);
  return parts;
}

export function isoDate(parts: DateParts): string {
  return `${String(parts.year).padStart(4, "0")}-${String(parts.month).padStart(2, "0")}-${String(parts.day).padStart(2, "0")}`;
}

function utc(parts: DateParts): number {
  return Date.UTC(parts.year, parts.month - 1, parts.day);
}

function fromUtc(ms: number): DateParts {
  const date = new Date(ms);
  return {
    year: date.getUTCFullYear(),
    month: date.getUTCMonth() + 1,
    day: date.getUTCDate(),
  };
}

export function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

export function daysInMonth(year: number, month: number): number {
  if (month < 1 || month > 12) throw new Error("Month must be 1–12.");
  return [
    31,
    isLeapYear(year) ? 29 : 28,
    31,
    30,
    31,
    30,
    31,
    31,
    30,
    31,
    30,
    31,
  ][month - 1]!;
}

export function addDays(iso: string, days: number): string {
  return isoDate(
    fromUtc(utc(parseIsoDate(iso)) + Math.round(days) * 86_400_000),
  );
}

export function addMonths(iso: string, months: number): string {
  const parts = parseIsoDate(iso);
  const monthIndex = parts.month - 1 + Math.round(months);
  const year = parts.year + Math.floor(monthIndex / 12);
  const month = (((monthIndex % 12) + 12) % 12) + 1;
  const day = Math.min(parts.day, daysInMonth(year, month));
  return isoDate({ year, month, day });
}

export function addYears(iso: string, years: number): string {
  const parts = parseIsoDate(iso);
  const year = parts.year + Math.round(years);
  const day = Math.min(parts.day, daysInMonth(year, parts.month));
  return isoDate({ year, month: parts.month, day });
}

export function daysBetween(fromIso: string, toIso: string): number {
  return Math.round(
    (utc(parseIsoDate(toIso)) - utc(parseIsoDate(fromIso))) / 86_400_000,
  );
}

/** Monday–Friday count between two dates; negative when the range is reversed. */
export function weekdaysBetween(fromIso: string, toIso: string): number {
  const start = utc(parseIsoDate(fromIso));
  const end = utc(parseIsoDate(toIso));
  const direction = end >= start ? 1 : -1;
  let count = 0;
  for (
    let cursor = Math.min(start, end);
    cursor < Math.max(start, end);
    cursor += 86_400_000
  ) {
    const day = new Date(cursor).getUTCDay();
    if (day !== 0 && day !== 6) count += 1;
  }
  return count * direction;
}

/** 0 = Sunday … 6 = Saturday. */
export function weekdayIndex(iso: string): number {
  return new Date(utc(parseIsoDate(iso))).getUTCDay();
}

export function weekdayName(iso: string): string {
  return new Date(utc(parseIsoDate(iso))).toLocaleDateString("en-US", {
    weekday: "long",
    timeZone: "UTC",
  });
}

export function compareIso(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

export function todayFromParts(parts: DateParts): string {
  return isoDate(parts);
}

/* -------------------------------- month grid ------------------------------- */

export type CalendarDay = {
  iso: string;
  day: number;
  inMonth: boolean;
  weekday: number;
  weekend: boolean;
};

/**
 * A month as weeks. `firstDay` 1 = Monday (default) or 0 = Sunday.
 * The grid always contains whole weeks covering the month.
 */
export function monthGrid(
  monthIso: string,
  firstDay: 0 | 1 = 1,
): { days: CalendarDay[]; weeks: CalendarDay[][]; headers: string[] } {
  const match = /^(\d{4})-(\d{2})$/.exec(monthIso.trim());
  if (!match) throw new Error(`“${monthIso}” is not a YYYY-MM month.`);
  const year = Number(match[1]);
  const month = Number(match[2]);
  if (month < 1 || month > 12) throw new Error("Month must be 01–12.");
  const first = isoDate({ year, month, day: 1 });
  const total = daysInMonth(year, month);
  const firstWeekday = weekdayIndex(first);
  const lead = (firstWeekday - firstDay + 7) % 7;
  const start = addDays(first, -lead);
  const cells = Math.ceil((lead + total) / 7) * 7;
  const days: CalendarDay[] = [];
  for (let index = 0; index < cells; index += 1) {
    const iso = addDays(start, index);
    const parts = parseIsoDate(iso);
    const weekday = weekdayIndex(iso);
    days.push({
      iso,
      day: parts.day,
      inMonth: parts.month === month && parts.year === year,
      weekday,
      weekend: weekday === 0 || weekday === 6,
    });
  }
  const weeks: CalendarDay[][] = [];
  for (let index = 0; index < days.length; index += 7)
    weeks.push(days.slice(index, index + 7));
  const sundayFirst = ["Sun", ...WEEKDAY_SHORT.slice(0, 6)];
  const headers = Array.from(
    { length: 7 },
    (_, index) => sundayFirst[(index + firstDay) % 7]!,
  );
  return { days, weeks, headers };
}

export function monthLabel(monthIso: string): string {
  const match = /^(\d{4})-(\d{2})$/.exec(monthIso.trim());
  if (!match) throw new Error("Enter a month as YYYY-MM.");
  return `${MONTH_NAMES[Number(match[2]) - 1]} ${match[1]}`;
}

/* ------------------------------- recurrence ------------------------------- */

export const RECURRENCE_FREQUENCIES = [
  "daily",
  "weekly",
  "monthly",
  "yearly",
] as const;
export type RecurrenceFrequency = (typeof RECURRENCE_FREQUENCIES)[number];

export type RecurrenceRule = {
  start: string;
  frequency: RecurrenceFrequency;
  interval: number;
  count?: number;
  until?: string;
  weekdays?: readonly number[]; // 0 Sunday … 6 Saturday, weekly only
};

/** Expand a recurrence rule into dates (bounded by DAILY_LIMITS.occurrences). */
export function recurrenceDates(rule: RecurrenceRule): string[] {
  const interval = Math.round(rule.interval);
  if (!(interval >= 1) || interval > 99)
    throw new Error("Repeat interval must be between 1 and 99.");
  parseIsoDate(rule.start);
  if (rule.until) {
    parseIsoDate(rule.until);
    if (compareIso(rule.until, rule.start) < 0)
      throw new Error("The end date is before the start date.");
  }
  const count = rule.count === undefined ? undefined : Math.round(rule.count);
  if (count !== undefined && (count < 1 || count > DAILY_LIMITS.occurrences))
    throw new Error(
      `Occurrences must be between 1 and ${DAILY_LIMITS.occurrences}.`,
    );
  const weekdays = (rule.weekdays ?? [])
    .map((day) => Math.round(day))
    .filter((day) => day >= 0 && day <= 6);
  const dates: string[] = [];
  const cap = count ?? DAILY_LIMITS.occurrences;

  if (rule.frequency === "weekly" && weekdays.length > 0) {
    // Walk whole weeks from the week containing the start date.
    const startWeekday = weekdayIndex(rule.start);
    const mondayOffset = (startWeekday + 6) % 7;
    let weekStart = addDays(rule.start, -mondayOffset);
    for (let week = 0; week < 600 && dates.length < cap; week += 1) {
      if (week % interval !== 0) continue;
      for (let day = 0; day < 7 && dates.length < cap; day += 1) {
        const iso = addDays(weekStart, day);
        if (compareIso(iso, rule.start) < 0) continue;
        if (!weekdays.includes(weekdayIndex(iso))) continue;
        if (rule.until && compareIso(iso, rule.until) > 0) return dates;
        dates.push(iso);
      }
      if (rule.until && compareIso(addDays(weekStart, 7), rule.until) > 0)
        break;
      weekStart = addDays(weekStart, 7);
    }
    return dates;
  }

  for (
    let step = 0;
    step < DAILY_LIMITS.occurrences * 4 && dates.length < cap;
    step += 1
  ) {
    const offset = step * interval;
    const iso =
      rule.frequency === "daily"
        ? addDays(rule.start, offset)
        : rule.frequency === "weekly"
          ? addDays(rule.start, offset * 7)
          : rule.frequency === "monthly"
            ? addMonths(rule.start, offset)
            : addYears(rule.start, offset);
    if (rule.until && compareIso(iso, rule.until) > 0) break;
    dates.push(iso);
    if (count === undefined && rule.until === undefined && step > 600) break;
  }
  return dates;
}

/** Next yearly occurrence (birthday, anniversary) from a reference date. */
export function nextAnnualOccurrence(
  annualIso: string,
  todayIso: string,
): { nextDate: string; daysUntil: number; years: number; turning: number } {
  const birth = parseIsoDate(annualIso);
  const today = parseIsoDate(todayIso);
  let year = today.year;
  let candidate = isoDate({
    year,
    month: birth.month,
    day: Math.min(birth.day, daysInMonth(year, birth.month)),
  });
  if (compareIso(candidate, todayIso) < 0) {
    year += 1;
    candidate = isoDate({
      year,
      month: birth.month,
      day: Math.min(birth.day, daysInMonth(year, birth.month)),
    });
  }
  return {
    nextDate: candidate,
    daysUntil: daysBetween(todayIso, candidate),
    years: year - birth.year,
    turning: year - birth.year,
  };
}

/* ---------------------------------- ICS ---------------------------------- */

export function icsEscape(text: string): string {
  return text
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\r?\n/g, "\\n");
}

/** Fold an ICS content line at 75 octets (RFC 5545). */
export function foldIcsLine(line: string): string {
  if (new TextEncoder().encode(line).length <= 75) return line;
  const pieces: string[] = [];
  let current = "";
  let bytes = 0;
  for (const char of line) {
    const charBytes = new TextEncoder().encode(char).length;
    if (bytes + charBytes > 74) {
      pieces.push(current);
      current = char;
      bytes = charBytes;
    } else {
      current += char;
      bytes += charBytes;
    }
  }
  if (current) pieces.push(current);
  return pieces.join("\r\n ");
}

function icsStamp(epochMs: number): string {
  return new Date(epochMs)
    .toISOString()
    .replace(/[-:]/g, "")
    .replace(/\.\d{3}/, "");
}

export function buildIcsEvent(options: {
  title: string;
  date: string;
  startTime: string;
  endTime?: string;
  durationMinutes?: number;
  timeZone?: string;
  location?: string;
  description?: string;
  uidSeed?: string;
}): {
  ics: string;
  uid: string;
  durationMinutes: number;
  startUtc: string;
  endUtc: string;
} {
  const timeZone = options.timeZone ?? "UTC";
  const startSeconds = parseClock(options.startTime);
  let durationMinutes: number;
  if (options.endTime) {
    const endSeconds = parseClock(options.endTime);
    durationMinutes = round(
      ((endSeconds - startSeconds + 86_400) % 86_400) / 60,
      0,
    );
    if (durationMinutes === 0)
      throw new Error("The end time must differ from the start time.");
  } else {
    durationMinutes = Math.round(options.durationMinutes ?? 60);
    if (!(durationMinutes > 0)) throw new Error("Duration must be positive.");
  }
  const startMs = zonedTimeToUtc(options.date, options.startTime, timeZone);
  const endMs = startMs + durationMinutes * 60_000;
  const title = options.title.trim();
  if (!title) throw new Error("The event needs a title.");
  if (title.length > 200)
    throw new Error("Keep the event title under 200 characters.");
  const seed =
    options.uidSeed ?? `${title}-${options.date}-${options.startTime}`;
  const uid = `${seed
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 60)}@utilora.tools`;
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Utilora//Daily Utilities//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:${icsEscape(uid)}`,
    `DTSTAMP:${icsStamp(startMs)}`,
    `DTSTART:${icsStamp(startMs)}`,
    `DTEND:${icsStamp(endMs)}`,
    `SUMMARY:${icsEscape(title)}`,
    ...(options.location ? [`LOCATION:${icsEscape(options.location)}`] : []),
    ...(options.description
      ? [`DESCRIPTION:${icsEscape(options.description)}`]
      : []),
    "END:VEVENT",
    "END:VCALENDAR",
  ];
  return {
    ics: lines.map(foldIcsLine).join("\r\n") + "\r\n",
    uid,
    durationMinutes,
    startUtc: new Date(startMs).toISOString(),
    endUtc: new Date(endMs).toISOString(),
  };
}

/* -------------------------------- holidays -------------------------------- */

export type Holiday = {
  date: string;
  name: string;
  observed?: string;
  weekday: string;
};

/**
 * United States federal holidays by their statutory rules (5 U.S.C. § 6103),
 * computed for any year. Other regions are entered as custom holidays.
 */
export function usFederalHolidays(year: number): Holiday[] {
  const nth = (month: number, weekday: number, n: number) => {
    let day = 1;
    while (weekdayIndex(isoDate({ year, month, day })) !== weekday) day += 1;
    day += (n - 1) * 7;
    return isoDate({ year, month, day });
  };
  const last = (month: number, weekday: number) => {
    let day = daysInMonth(year, month);
    while (weekdayIndex(isoDate({ year, month, day })) !== weekday) day -= 1;
    return isoDate({ year, month, day });
  };
  const list: { date: string; name: string }[] = [
    { date: `${year}-01-01`, name: "New Year's Day" },
    { date: nth(1, 1, 3), name: "Martin Luther King Jr. Day" },
    { date: nth(2, 1, 3), name: "Washington's Birthday" },
    { date: last(5, 1), name: "Memorial Day" },
    { date: `${year}-06-19`, name: "Juneteenth" },
    { date: `${year}-07-04`, name: "Independence Day" },
    { date: nth(9, 1, 1), name: "Labor Day" },
    { date: nth(10, 1, 2), name: "Columbus Day" },
    { date: `${year}-11-11`, name: "Veterans Day" },
    { date: nth(11, 4, 4), name: "Thanksgiving Day" },
    { date: `${year}-12-25`, name: "Christmas Day" },
  ];
  return list.map((holiday) => {
    const weekday = weekdayIndex(holiday.date);
    const observed =
      weekday === 6
        ? addDays(holiday.date, -1)
        : weekday === 0
          ? addDays(holiday.date, 1)
          : holiday.date;
    return { ...holiday, observed, weekday: weekdayName(holiday.date) };
  });
}

export function holidayCalendar(options: {
  year: number;
  today?: string;
  custom?: readonly { date: string; name: string }[];
}): {
  holidays: Holiday[];
  longWeekends: string[];
  nextHoliday: string;
  count: number;
} {
  const { year } = options;
  if (!(year >= 1970 && year <= 2100))
    throw new Error("Enter a year between 1970 and 2100.");
  const custom = (options.custom ?? []).map((entry) => {
    parseIsoDate(entry.date);
    if (parseIsoDate(entry.date).year !== year)
      throw new Error(`Custom holiday “${entry.name}” is outside ${year}.`);
    if (!entry.name.trim()) throw new Error("Custom holidays need a name.");
    return { date: entry.date, name: entry.name.trim() };
  });
  const all = [
    ...usFederalHolidays(year),
    ...custom.map((entry) => ({
      ...entry,
      weekday: weekdayName(entry.date),
    })),
  ].sort((a, b) => compareIso(a.date, b.date));
  const longWeekends: string[] = [];
  for (const holiday of all) {
    const weekday = weekdayIndex(holiday.date);
    if (weekday === 5)
      longWeekends.push(`${holiday.name}: Fri ${holiday.date} + weekend`);
    if (weekday === 1)
      longWeekends.push(`${holiday.name}: weekend + Mon ${holiday.date}`);
  }
  const today = options.today ?? isoDate({ year, month: 1, day: 1 });
  const next = all.find((holiday) => compareIso(holiday.date, today) >= 0);
  return {
    holidays: all,
    longWeekends,
    nextHoliday: next ? `${next.name} on ${next.date}` : "None left this year",
    count: all.length,
  };
}

/* ------------------------------ availability ------------------------------ */

export type BusyBlock = { label?: string; start: string; end: string };

function blockMinutes(block: BusyBlock): { start: number; end: number } {
  const start = parseClock(block.start);
  let end = parseClock(block.end);
  if (end < start) end += 86_400;
  return { start, end };
}

/** Free windows inside working hours after subtracting busy blocks. */
export function freeBlocks(options: {
  workStart: string;
  workEnd: string;
  busy: readonly BusyBlock[];
}): { blocks: string[]; freeMinutes: number; busyMinutes: number } {
  const workStart = parseClock(options.workStart);
  let workEnd = parseClock(options.workEnd);
  if (workEnd <= workStart) workEnd += 86_400;
  const busy = options.busy
    .map((block) => ({ ...block, ...blockMinutes(block) }))
    .sort((a, b) => a.start - b.start);
  const blocks: string[] = [];
  let cursor = workStart;
  let busyMinutes = 0;
  for (const block of busy) {
    const start = Math.max(block.start, workStart);
    const end = Math.min(block.end, workEnd);
    if (end <= start) continue;
    if (start > cursor)
      blocks.push(
        `${formatClock(cursor, { seconds: false })}–${formatClock(start, { seconds: false })}`,
      );
    busyMinutes += end - start;
    cursor = Math.max(cursor, end);
  }
  if (cursor < workEnd)
    blocks.push(
      `${formatClock(cursor, { seconds: false })}–${formatClock(workEnd, { seconds: false })}`,
    );
  const total = workEnd - workStart;
  return {
    blocks,
    freeMinutes: Math.round((total - busyMinutes) / 60),
    busyMinutes: Math.round(busyMinutes / 60),
  };
}

/** Shared free windows for several attendees on one day. */
export function sharedAvailability(
  attendees: readonly { name: string; start: string; end: string }[],
): {
  windows: string[];
  earliest: string;
  latest: string;
  totalMinutes: number;
} {
  if (attendees.length === 0) throw new Error("Add at least one attendee.");
  const ranges = attendees.map((attendee) => {
    if (!attendee.name.trim()) throw new Error("Every attendee needs a name.");
    const start = parseClock(attendee.start);
    const end = parseClock(attendee.end);
    if (end <= start)
      throw new Error(`“${attendee.name}” has an end before its start.`);
    return { start, end };
  });
  const start = Math.max(...ranges.map((range) => range.start));
  const end = Math.min(...ranges.map((range) => range.end));
  return {
    windows:
      end > start
        ? [
            `${formatClock(start, { seconds: false })}–${formatClock(end, { seconds: false })}`,
          ]
        : [],
    earliest: formatClock(start, { seconds: false }),
    latest: formatClock(end, { seconds: false }),
    totalMinutes: Math.max(0, Math.round((end - start) / 60)),
  };
}

/** Candidate meeting start times inside a shared window. */
export function meetingSlots(options: {
  attendees: readonly { name: string; start: string; end: string }[];
  durationMinutes: number;
  incrementMinutes?: number;
}): string[] {
  const duration = Math.round(options.durationMinutes);
  if (!(duration > 0)) throw new Error("Meeting duration must be positive.");
  if (duration > 12 * 60) throw new Error("Keep meetings under 12 hours.");
  const increment = Math.round(options.incrementMinutes ?? 30);
  if (!(increment >= 5))
    throw new Error("Slot step must be at least 5 minutes.");
  const ranges = options.attendees.map((attendee) => ({
    start: parseClock(attendee.start),
    end: parseClock(attendee.end),
  }));
  const start = Math.max(...ranges.map((range) => range.start));
  const end = Math.min(...ranges.map((range) => range.end));
  const slots: string[] = [];
  for (
    let minute = start;
    minute + duration * 60 <= end;
    minute += increment * 60
  )
    slots.push(formatClock(minute, { seconds: false }));
  return slots;
}

/* --------------------------- richer planner data --------------------------- */

/** Busiest week in a month for a set of dated events. */
export function busiestWeek(
  monthIso: string,
  events: readonly string[],
): string {
  const { weeks } = monthGrid(monthIso);
  let best = { index: 0, count: -1 };
  weeks.forEach((week, index) => {
    const count = week.filter(
      (day) => day.inMonth && events.some((event) => event === day.iso),
    ).length;
    if (count > best.count) best = { index, count };
  });
  return `Week ${best.index + 1} with ${best.index >= 0 ? best.count : 0} events`;
}

/** Group items by day of week for a weekly planner. */
export function weeklyLoad(
  entries: readonly { day: string; minutes: number }[],
): {
  totals: number[];
  total: number;
  busiest: string;
  average: number;
  balanced: boolean;
} {
  const totals = Array.from({ length: 7 }, () => 0);
  for (const entry of entries) {
    const index = WEEKDAY_NAMES.findIndex((name) =>
      name.toLowerCase().startsWith(entry.day.trim().toLowerCase().slice(0, 3)),
    );
    if (index < 0) throw new Error(`“${entry.day}” is not a weekday.`);
    if (!(entry.minutes >= 0)) throw new Error("Minutes must not be negative.");
    totals[index]! += entry.minutes;
  }
  const total = totals.reduce((sum, value) => sum + value, 0);
  const max = Math.max(...totals);
  const average = total / 7;
  return {
    totals,
    total,
    busiest: WEEKDAY_NAMES[totals.indexOf(max)] ?? "None",
    average: round(average, 1),
    balanced: max - Math.min(...totals) <= Math.max(60, average * 0.5),
  };
}

/** Time-blocked schedule with clock start/end times. */
export function timeBlockedSchedule(options: {
  startTime: string;
  blocks: readonly { label: string; minutes: number; type?: string }[];
}): {
  lines: string[];
  totalMinutes: number;
  endTime: string;
  byType: Record<string, number>;
} {
  const blocks = options.blocks;
  if (blocks.length === 0) throw new Error("Add at least one block.");
  if (blocks.length > 50) throw new Error("At most 50 blocks are supported.");
  let cursor = parseClock(options.startTime);
  const byType: Record<string, number> = {};
  const lines = blocks.map((block, index) => {
    if (!block.label.trim())
      throw new Error(`Block ${index + 1} needs a label.`);
    if (!(block.minutes > 0))
      throw new Error(`Block “${block.label}” must be positive.`);
    const type = block.type?.trim() || "other";
    byType[type] = (byType[type] ?? 0) + block.minutes;
    const start = cursor;
    cursor += block.minutes * 60;
    return `${formatClock(start, { seconds: false })}–${formatClock(cursor, { seconds: false })}  ${block.label} (${formatMinutes(block.minutes)})`;
  });
  return {
    lines,
    totalMinutes: blocks.reduce((sum, block) => sum + block.minutes, 0),
    endTime: formatClock(cursor, { seconds: false }),
    byType,
  };
}

export function monthName(month: number): string {
  return MONTH_NAMES[month - 1] ?? MONTH_SHORT[0]!;
}
