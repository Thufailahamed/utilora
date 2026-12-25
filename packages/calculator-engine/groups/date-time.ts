/**
 * Date, time and calendar calculators.
 *
 * All date math runs on integer epoch days derived from the proleptic
 * Gregorian calendar, so results never depend on the machine time zone,
 * daylight saving time or the current clock.
 */
import {
  assertInteger,
  assertRange,
  defineCalculator,
  inputBoolean,
  inputNumber,
  inputString,
  type CalculatorInput,
  type CalculatorSpec,
} from "../core/spec.ts";

/* --------------------------- shared date helpers --------------------------- */

const MIN_YEAR = 1;
const MAX_YEAR = 9999;
const SECONDS_PER_DAY = 86_400;
const MAX_DAY_OFFSET = 3_650_000;
const MAX_HOLIDAYS = 1_000;

const WEEKDAY_NAMES = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
] as const;

const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
] as const;

function pad2(value: number): string {
  return String(value).padStart(2, "0");
}

function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

function daysInMonth(year: number, month: number): number {
  if (month === 2) return isLeapYear(year) ? 29 : 28;
  if (month === 4 || month === 6 || month === 9 || month === 11) return 30;
  return 31;
}

/** Days since 1970-01-01 for a civil date (Howard Hinnant's algorithm). */
function daysFromCivil(year: number, month: number, day: number): number {
  const y = month <= 2 ? year - 1 : year;
  const era = Math.floor(y / 400);
  const yearOfEra = y - era * 400;
  const monthPrime = (month + 9) % 12;
  const dayOfYear = Math.floor((153 * monthPrime + 2) / 5) + day - 1;
  const dayOfEra =
    yearOfEra * 365 +
    Math.floor(yearOfEra / 4) -
    Math.floor(yearOfEra / 100) +
    dayOfYear;
  return era * 146_097 + dayOfEra - 719_468;
}

type CivilDate = { year: number; month: number; day: number };

function civilFromDays(epochDay: number): CivilDate {
  const z = epochDay + 719_468;
  const era = Math.floor(z / 146_097);
  const dayOfEra = z - era * 146_097;
  const yearOfEra = Math.floor(
    (dayOfEra -
      Math.floor(dayOfEra / 1_460) +
      Math.floor(dayOfEra / 36_524) -
      Math.floor(dayOfEra / 146_096)) /
      365,
  );
  const year = yearOfEra + era * 400;
  const dayOfYear =
    dayOfEra -
    (365 * yearOfEra + Math.floor(yearOfEra / 4) - Math.floor(yearOfEra / 100));
  const monthPrime = Math.floor((5 * dayOfYear + 2) / 153);
  const day = dayOfYear - Math.floor((153 * monthPrime + 2) / 5) + 1;
  const month = monthPrime < 10 ? monthPrime + 3 : monthPrime - 9;
  return { year: month <= 2 ? year + 1 : year, month, day };
}

const MIN_EPOCH_DAY = daysFromCivil(MIN_YEAR, 1, 1);
const MAX_EPOCH_DAY = daysFromCivil(MAX_YEAR, 12, 31);

function assertSupportedEpochDay(epochDay: number, label: string): number {
  if (!Number.isInteger(epochDay))
    throw new Error(`${label} must be a whole number of days.`);
  if (epochDay < MIN_EPOCH_DAY || epochDay > MAX_EPOCH_DAY)
    throw new Error(`${label} falls outside the supported years 1–9999.`);
  return epochDay;
}

type ParsedDate = CivilDate & { epochDay: number };

function parseIsoDate(raw: string, label: string): ParsedDate {
  const text = raw.trim();
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text);
  if (!match)
    throw new Error(
      `${label} must use YYYY-MM-DD format, for example 2026-01-31.`,
    );
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (year < MIN_YEAR || year > MAX_YEAR)
    throw new Error(`${label} must be between years 1 and 9999.`);
  if (month < 1 || month > 12)
    throw new Error(`${label} has month ${match[2]}; use 01–12.`);
  const limit = daysInMonth(year, month);
  if (day < 1 || day > limit)
    throw new Error(
      `${label} ${text} does not exist: ${MONTH_NAMES[month - 1]} ${year} has ${limit} days.`,
    );
  return { year, month, day, epochDay: daysFromCivil(year, month, day) };
}

function formatIsoDate(epochDay: number): string {
  const { year, month, day } = civilFromDays(epochDay);
  return `${String(year).padStart(4, "0")}-${pad2(month)}-${pad2(day)}`;
}

function formatIsoDateOrBoundary(epochDay: number): string {
  if (epochDay < MIN_EPOCH_DAY) return "before year 1";
  if (epochDay > MAX_EPOCH_DAY) return "after year 9999";
  return formatIsoDate(epochDay);
}

function weekdayIndex(epochDay: number): number {
  return (((epochDay + 4) % 7) + 7) % 7;
}

function weekdayName(epochDay: number): string {
  return WEEKDAY_NAMES[weekdayIndex(epochDay)]!;
}

/** ISO weekday: Monday = 1 … Sunday = 7. */
function isoWeekday(epochDay: number): number {
  return ((weekdayIndex(epochDay) + 6) % 7) + 1;
}

/** ISO 8601 week number and week-based year. */
function isoWeek(epochDay: number): { week: number; year: number } {
  const thursday = epochDay + (4 - isoWeekday(epochDay));
  const { year } = civilFromDays(thursday);
  const week = Math.floor((thursday - daysFromCivil(year, 1, 1)) / 7) + 1;
  return { week, year };
}

function dayOfYear(epochDay: number): number {
  const { year } = civilFromDays(epochDay);
  return epochDay - daysFromCivil(year, 1, 1) + 1;
}

function addDays(epochDay: number, offset: number): number {
  return assertSupportedEpochDay(epochDay + offset, "The resulting date");
}

function addMonthsClamped(epochDay: number, months: number): number {
  const { year, month, day } = civilFromDays(epochDay);
  const total = year * 12 + (month - 1) + months;
  const targetYear = Math.floor(total / 12);
  const targetMonth = (((total % 12) + 12) % 12) + 1;
  if (targetYear < MIN_YEAR || targetYear > MAX_YEAR)
    throw new Error(
      "The resulting date falls outside the supported years 1–9999.",
    );
  return daysFromCivil(
    targetYear,
    targetMonth,
    Math.min(day, daysInMonth(targetYear, targetMonth)),
  );
}

function calendarParts(fromEpochDay: number, toEpochDay: number) {
  const from = civilFromDays(fromEpochDay);
  const to = civilFromDays(toEpochDay);
  let months = (to.year - from.year) * 12 + (to.month - from.month);
  if (to.day < from.day) months -= 1;
  const anchor = addMonthsClamped(fromEpochDay, months);
  return {
    years: Math.floor(months / 12),
    months: months % 12,
    days: toEpochDay - anchor,
  };
}

function plural(count: number, unit: string): string {
  return `${count} ${unit}${Math.abs(count) === 1 ? "" : "s"}`;
}

function calendarDifferenceText(
  fromEpochDay: number,
  toEpochDay: number,
): string {
  if (fromEpochDay === toEpochDay) return "0 days";
  const negative = toEpochDay < fromEpochDay;
  const start = negative ? toEpochDay : fromEpochDay;
  const end = negative ? fromEpochDay : toEpochDay;
  const { years, months, days } = calendarParts(start, end);
  const parts: string[] = [];
  if (years > 0) parts.push(plural(years, "year"));
  if (months > 0) parts.push(plural(months, "month"));
  if (days > 0 || parts.length === 0) parts.push(plural(days, "day"));
  return `${negative ? "-" : ""}${parts.join(" ")}`;
}

function weeksAndDaysText(days: number): string {
  const value = Math.abs(days);
  return `${plural(Math.floor(value / 7), "week")} ${plural(value % 7, "day")}`;
}

function countWeekendDays(startEpochDay: number, span: number): number {
  const fullWeeks = Math.floor(span / 7);
  let weekend = fullWeeks * 2;
  const remainder = span % 7;
  const first = weekdayIndex(startEpochDay);
  for (let index = 0; index < remainder; index++) {
    const weekday = (first + index) % 7;
    if (weekday === 0 || weekday === 6) weekend += 1;
  }
  return weekend;
}

function holidaySet(raw: string): Set<number> {
  const lines = raw
    .split(/\n+/)
    .map((line) => line.trim())
    .filter(Boolean);
  if (lines.length > MAX_HOLIDAYS)
    throw new Error(`Enter at most ${MAX_HOLIDAYS} holidays.`);
  return new Set(
    lines.map(
      (line, index) => parseIsoDate(line, `Holiday ${index + 1}`).epochDay,
    ),
  );
}

function weekdayCounts(
  startEpochDay: number,
  endEpochDay: number,
  inclusive: boolean,
  holidays: ReadonlySet<number>,
) {
  const start = Math.min(startEpochDay, endEpochDay);
  const end = Math.max(startEpochDay, endEpochDay);
  const span = end - start + (inclusive ? 1 : 0);
  const weekendDays = countWeekendDays(start, span);
  let holidayWeekdays = 0;
  for (const holiday of holidays) {
    if (holiday < start || holiday >= start + span) continue;
    const weekday = weekdayIndex(holiday);
    if (weekday !== 0 && weekday !== 6) holidayWeekdays += 1;
  }
  return {
    days: span,
    weekendDays,
    businessDays: span - weekendDays - holidayWeekdays,
  };
}

/* --------------------------- shared time helpers --------------------------- */

/** Seconds since midnight for HH:MM or HH:MM:SS. */
function parseClockTime(raw: string, label: string): number {
  const match = /^(\d{1,2}):(\d{2})(?::(\d{2}))?$/.exec(raw.trim());
  if (!match)
    throw new Error(`${label} must use HH:MM or HH:MM:SS on a 24-hour clock.`);
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  const seconds = match[3] ? Number(match[3]) : 0;
  if (hours > 23) throw new Error(`${label} hours must be between 0 and 23.`);
  if (minutes > 59)
    throw new Error(`${label} minutes must be between 0 and 59.`);
  if (seconds > 59)
    throw new Error(`${label} seconds must be between 0 and 59.`);
  return hours * 3600 + minutes * 60 + seconds;
}

/** Seconds for a duration in HH:MM:SS (hours may exceed 23). */
function parseDuration(raw: string, label: string): number {
  const match = /^(\d{1,6}):(\d{2})(?::(\d{2}))?$/.exec(raw.trim());
  if (!match) throw new Error(`${label} must use HH:MM:SS format.`);
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  const seconds = match[3] ? Number(match[3]) : 0;
  if (minutes > 59)
    throw new Error(`${label} minutes must be between 0 and 59.`);
  if (seconds > 59)
    throw new Error(`${label} seconds must be between 0 and 59.`);
  return hours * 3600 + minutes * 60 + seconds;
}

function formatDuration(totalSeconds: number): string {
  const sign = totalSeconds < 0 ? "-" : "";
  const value = Math.abs(totalSeconds);
  const hours = Math.floor(value / 3600);
  const minutes = Math.floor((value % 3600) / 60);
  const seconds = value % 60;
  return `${sign}${String(hours).padStart(2, "0")}:${pad2(minutes)}:${pad2(seconds)}`;
}

function leapYearExplanation(year: number): string {
  if (year % 400 === 0)
    return `${year} is divisible by 400, so it is a leap year. The 400-year rule overrides the 100-year exception.`;
  if (year % 100 === 0)
    return `${year} is divisible by 100 but not by 400, so it is not a leap year.`;
  if (year % 4 === 0)
    return `${year} is divisible by 4 and not by 100, so it is a leap year.`;
  return `${year} is not divisible by 4, so it is not a leap year.`;
}

/* -------------------------------- accessors -------------------------------- */

const n = (input: CalculatorInput, key: string) => inputNumber(input, key);
const s = (input: CalculatorInput, key: string) => inputString(input, key);
const b = (input: CalculatorInput, key: string) => inputBoolean(input, key);

const DATE_HINT = "Use YYYY-MM-DD, for example 2026-01-31.";
const DATE_ASSUMPTION =
  "Dates use YYYY-MM-DD and are interpreted in UTC, so results do not depend on the machine time zone or daylight saving time.";
const CALENDAR_SOURCE = "Proleptic Gregorian calendar (ISO 8601)";

export const dateTimeSpecs: CalculatorSpec[] = [
  defineCalculator({
    id: "age_calculator",
    name: "Age Calculator",
    slug: "age",
    topic: "everyday",
    description:
      "Find the exact age in years, months and days between a birth date and a reference date.",
    keywords: ["age", "birthday", "how old am i", "date of birth"],
    formula: {
      id: "date_time.age",
      expression:
        "age = calendar difference between birth date and reference date",
      variables: "birthDate, referenceDate (YYYY-MM-DD)",
      assumptions: [
        DATE_ASSUMPTION,
        "Months are counted on the calendar, so a month is not a fixed number of days.",
      ],
      source: CALENDAR_SOURCE,
    },
    fields: [
      {
        key: "birthDate",
        label: "Birth date",
        kind: "text",
        default: "1990-05-15",
        hint: DATE_HINT,
      },
      {
        key: "referenceDate",
        label: "Reference date",
        kind: "text",
        default: "2025-06-20",
        hint: DATE_HINT,
      },
    ],
    outputs: [
      { key: "years", label: "Years", kind: "integer" },
      { key: "months", label: "Months", kind: "integer" },
      { key: "days", label: "Days", kind: "integer" },
      { key: "totalMonths", label: "Total months", kind: "integer" },
      { key: "totalDays", label: "Total days", kind: "integer" },
    ],
    example: { birthDate: "1990-05-15", referenceDate: "2025-06-20" },
    compute: (input) => {
      const birth = parseIsoDate(s(input, "birthDate"), "Birth date");
      const reference = parseIsoDate(
        s(input, "referenceDate"),
        "Reference date",
      );
      if (reference.epochDay < birth.epochDay)
        throw new Error(
          "The reference date must be on or after the birth date.",
        );
      const parts = calendarParts(birth.epochDay, reference.epochDay);
      return {
        years: parts.years,
        months: parts.months,
        days: parts.days,
        totalMonths: parts.years * 12 + parts.months,
        totalDays: reference.epochDay - birth.epochDay,
      };
    },
  }),

  defineCalculator({
    id: "date_difference_calculator",
    name: "Date Difference Calculator",
    slug: "date-difference",
    topic: "everyday",
    description:
      "Break the gap between two dates into calendar years, months, days, weeks and a total day count.",
    keywords: ["date difference", "time between dates", "date span"],
    formula: {
      id: "date_time.date_difference",
      expression:
        "difference = end date − start date, shown in days and calendar units",
      variables: "startDate, endDate (YYYY-MM-DD)",
      assumptions: [DATE_ASSUMPTION],
      source: CALENDAR_SOURCE,
    },
    fields: [
      {
        key: "startDate",
        label: "Start date",
        kind: "text",
        default: "2024-01-01",
        hint: DATE_HINT,
      },
      {
        key: "endDate",
        label: "End date",
        kind: "text",
        default: "2025-03-15",
        hint: DATE_HINT,
      },
    ],
    outputs: [
      { key: "totalDays", label: "Total days", kind: "integer" },
      { key: "weeks", label: "Weeks", kind: "integer" },
      { key: "daysRemainder", label: "Days after weeks", kind: "integer" },
      { key: "calendarDifference", label: "Calendar difference", kind: "text" },
    ],
    example: { startDate: "2024-01-01", endDate: "2025-03-15" },
    compute: (input) => {
      const start = parseIsoDate(s(input, "startDate"), "Start date");
      const end = parseIsoDate(s(input, "endDate"), "End date");
      const totalDays = Math.abs(end.epochDay - start.epochDay);
      return {
        totalDays,
        weeks: Math.floor(totalDays / 7),
        daysRemainder: totalDays % 7,
        calendarDifference: calendarDifferenceText(
          start.epochDay,
          end.epochDay,
        ),
      };
    },
  }),

  defineCalculator({
    id: "days_between_dates_calculator",
    name: "Days Between Dates Calculator",
    slug: "days-between-dates",
    topic: "everyday",
    description:
      "Count calendar days between two dates with optional inclusive counting and business-day totals.",
    keywords: ["days between dates", "business days", "weekdays between dates"],
    formula: {
      id: "date_time.days_between",
      expression: "days = |end date − start date| (+ 1 when inclusive)",
      variables: "startDate, endDate, inclusive, holidays",
      assumptions: [
        DATE_ASSUMPTION,
        "Business days are Monday–Friday and exclude weekends and any listed holidays.",
        "By default the end date is not counted; enable inclusive counting to count both endpoints.",
      ],
      source: CALENDAR_SOURCE,
    },
    fields: [
      {
        key: "startDate",
        label: "Start date",
        kind: "text",
        default: "2024-01-01",
        hint: DATE_HINT,
      },
      {
        key: "endDate",
        label: "End date",
        kind: "text",
        default: "2025-01-01",
        hint: DATE_HINT,
      },
      {
        key: "inclusive",
        label: "Count both start and end date",
        kind: "boolean",
        default: false,
      },
      {
        key: "holidays",
        label: "Holidays (optional)",
        kind: "text",
        default: "",
        rows: 4,
        hint: "One YYYY-MM-DD holiday per line; excluded from business days.",
      },
    ],
    outputs: [
      { key: "days", label: "Days", kind: "integer" },
      { key: "weeks", label: "Weeks", kind: "integer" },
      { key: "daysRemainder", label: "Days after weeks", kind: "integer" },
      { key: "businessDays", label: "Business days", kind: "integer" },
      { key: "weekendDays", label: "Weekend days", kind: "integer" },
    ],
    example: {
      startDate: "2024-01-01",
      endDate: "2025-01-01",
      inclusive: false,
      holidays: "",
    },
    compute: (input) => {
      const start = parseIsoDate(s(input, "startDate"), "Start date");
      const end = parseIsoDate(s(input, "endDate"), "End date");
      const counts = weekdayCounts(
        start.epochDay,
        end.epochDay,
        b(input, "inclusive"),
        holidaySet(s(input, "holidays")),
      );
      return {
        days: counts.days,
        weeks: Math.floor(counts.days / 7),
        daysRemainder: counts.days % 7,
        businessDays: counts.businessDays,
        weekendDays: counts.weekendDays,
      };
    },
  }),

  defineCalculator({
    id: "add_days_to_date_calculator",
    name: "Add Days to Date Calculator",
    slug: "add-days-to-date",
    topic: "everyday",
    description:
      "Add a number of days to a date and get the resulting date, weekday and day of the year.",
    keywords: ["add days to date", "date plus days", "due date"],
    formula: {
      id: "date_time.add_days",
      expression: "result = date + days",
      variables: "date (YYYY-MM-DD), days (integer, may be negative)",
      assumptions: [
        DATE_ASSUMPTION,
        "The resulting date must stay within years 1–9999.",
      ],
      source: CALENDAR_SOURCE,
    },
    fields: [
      {
        key: "date",
        label: "Date",
        kind: "text",
        default: "2026-01-01",
        hint: DATE_HINT,
      },
      {
        key: "days",
        label: "Days to add",
        kind: "number",
        default: 30,
        step: 1,
        min: -MAX_DAY_OFFSET,
        max: MAX_DAY_OFFSET,
        hint: "A negative value moves the date backwards.",
      },
    ],
    outputs: [
      { key: "resultDate", label: "Result date", kind: "text" },
      { key: "weekday", label: "Weekday", kind: "text" },
      { key: "dayOfYear", label: "Day of year", kind: "integer" },
    ],
    example: { date: "2026-01-01", days: 30 },
    compute: (input) => {
      const date = parseIsoDate(s(input, "date"), "Date");
      const offset = assertRange(
        assertInteger(n(input, "days"), "Days to add"),
        -MAX_DAY_OFFSET,
        MAX_DAY_OFFSET,
        "Days to add",
      );
      const result = addDays(date.epochDay, offset);
      return {
        resultDate: formatIsoDate(result),
        weekday: weekdayName(result),
        dayOfYear: dayOfYear(result),
      };
    },
  }),

  defineCalculator({
    id: "subtract_days_from_date_calculator",
    name: "Subtract Days from Date Calculator",
    slug: "subtract-days-from-date",
    topic: "everyday",
    description:
      "Subtract a number of days from a date and get the resulting date, weekday and day of the year.",
    keywords: ["subtract days from date", "date minus days", "days ago"],
    formula: {
      id: "date_time.subtract_days",
      expression: "result = date − days",
      variables: "date (YYYY-MM-DD), days (integer, may be negative)",
      assumptions: [
        DATE_ASSUMPTION,
        "The resulting date must stay within years 1–9999.",
      ],
      source: CALENDAR_SOURCE,
    },
    fields: [
      {
        key: "date",
        label: "Date",
        kind: "text",
        default: "2026-12-25",
        hint: DATE_HINT,
      },
      {
        key: "days",
        label: "Days to subtract",
        kind: "number",
        default: 30,
        step: 1,
        min: -MAX_DAY_OFFSET,
        max: MAX_DAY_OFFSET,
        hint: "A negative value moves the date forwards.",
      },
    ],
    outputs: [
      { key: "resultDate", label: "Result date", kind: "text" },
      { key: "weekday", label: "Weekday", kind: "text" },
      { key: "dayOfYear", label: "Day of year", kind: "integer" },
    ],
    example: { date: "2026-12-25", days: 30 },
    compute: (input) => {
      const date = parseIsoDate(s(input, "date"), "Date");
      const offset = assertRange(
        assertInteger(n(input, "days"), "Days to subtract"),
        -MAX_DAY_OFFSET,
        MAX_DAY_OFFSET,
        "Days to subtract",
      );
      const result = addDays(date.epochDay, -offset);
      return {
        resultDate: formatIsoDate(result),
        weekday: weekdayName(result),
        dayOfYear: dayOfYear(result),
      };
    },
  }),

  defineCalculator({
    id: "business_days_calculator",
    name: "Business Days Calculator",
    slug: "business-days",
    topic: "everyday",
    description:
      "Add a number of business days to a date, skipping weekends and optional holidays.",
    keywords: ["business days", "working days", "add weekdays"],
    formula: {
      id: "date_time.business_days",
      expression: "result = next business day after start, repeated N times",
      variables: "startDate, businessDays, holidays",
      assumptions: [
        DATE_ASSUMPTION,
        "Business days are Monday–Friday and exclude weekends and listed holidays.",
        "The start date itself is not counted; N = 0 returns the start date.",
      ],
      source: CALENDAR_SOURCE,
    },
    fields: [
      {
        key: "startDate",
        label: "Start date",
        kind: "text",
        default: "2026-12-21",
        hint: DATE_HINT,
      },
      {
        key: "businessDays",
        label: "Business days to add",
        kind: "number",
        default: 10,
        step: 1,
        min: 0,
        max: 100000,
      },
      {
        key: "holidays",
        label: "Holidays (optional)",
        kind: "text",
        default: "2026-12-25\n2027-01-01",
        rows: 4,
        hint: "One YYYY-MM-DD holiday per line. Weekends are always skipped.",
      },
    ],
    outputs: [
      { key: "resultDate", label: "Result date", kind: "text" },
      { key: "weekday", label: "Weekday", kind: "text" },
      {
        key: "weekendsSkipped",
        label: "Weekend days skipped",
        kind: "integer",
      },
      { key: "holidaysSkipped", label: "Holidays skipped", kind: "integer" },
    ],
    example: {
      startDate: "2026-12-21",
      businessDays: 10,
      holidays: "2026-12-25\n2027-01-01",
    },
    compute: (input) => {
      const start = parseIsoDate(s(input, "startDate"), "Start date");
      const count = assertRange(
        assertInteger(n(input, "businessDays"), "Business days"),
        0,
        100_000,
        "Business days",
      );
      const holidays = holidaySet(s(input, "holidays"));
      let current = start.epochDay;
      let remaining = count;
      let weekendsSkipped = 0;
      let holidaysSkipped = 0;
      while (remaining > 0) {
        current = assertSupportedEpochDay(current + 1, "The resulting date");
        const weekday = weekdayIndex(current);
        if (weekday === 0 || weekday === 6) {
          weekendsSkipped += 1;
          continue;
        }
        if (holidays.has(current)) {
          holidaysSkipped += 1;
          continue;
        }
        remaining -= 1;
      }
      return {
        resultDate: formatIsoDate(current),
        weekday: weekdayName(current),
        weekendsSkipped,
        holidaysSkipped,
      };
    },
  }),

  defineCalculator({
    id: "week_number_calculator",
    name: "Week Number Calculator",
    slug: "week-number",
    topic: "everyday",
    description:
      "Find the ISO 8601 week number and week-based year for a date, with the week's Monday and Sunday.",
    keywords: ["week number", "ISO week", "what week is it"],
    formula: {
      id: "date_time.week_number",
      expression:
        "ISO week = floor((Thursday of that week − January 1 of its year) / 7) + 1",
      variables: "date (YYYY-MM-DD)",
      assumptions: [
        DATE_ASSUMPTION,
        "ISO weeks start on Monday and week 1 is the week containing January 4.",
      ],
      source: "ISO 8601 week date standard",
    },
    fields: [
      {
        key: "date",
        label: "Date",
        kind: "text",
        default: "2026-01-01",
        hint: DATE_HINT,
      },
    ],
    outputs: [
      { key: "isoWeek", label: "ISO week number", kind: "integer" },
      { key: "isoYear", label: "ISO week-year", kind: "integer" },
      { key: "weekStart", label: "Week starts (Monday)", kind: "text" },
      { key: "weekEnd", label: "Week ends (Sunday)", kind: "text" },
      { key: "dayOfYear", label: "Day of year", kind: "integer" },
    ],
    example: { date: "2026-01-01" },
    compute: (input) => {
      const date = parseIsoDate(s(input, "date"), "Date");
      const { week, year } = isoWeek(date.epochDay);
      const monday = date.epochDay - (isoWeekday(date.epochDay) - 1);
      return {
        isoWeek: week,
        isoYear: year,
        weekStart: formatIsoDateOrBoundary(monday),
        weekEnd: formatIsoDateOrBoundary(monday + 6),
        dayOfYear: dayOfYear(date.epochDay),
      };
    },
  }),

  defineCalculator({
    id: "day_of_the_week_calculator",
    name: "Day of the Week Calculator",
    slug: "day-of-the-week",
    topic: "everyday",
    description:
      "Find the weekday name and ISO day number for any date and see whether it falls on a weekend.",
    keywords: ["day of the week", "what day was it", "weekday"],
    formula: {
      id: "date_time.day_of_week",
      expression:
        "weekday = (epoch day + 4) mod 7, with 1970-01-01 as Thursday",
      variables: "date (YYYY-MM-DD)",
      assumptions: [DATE_ASSUMPTION],
      source: CALENDAR_SOURCE,
    },
    fields: [
      {
        key: "date",
        label: "Date",
        kind: "text",
        default: "2026-01-01",
        hint: DATE_HINT,
      },
    ],
    outputs: [
      { key: "weekday", label: "Weekday", kind: "text" },
      {
        key: "weekdayNumber",
        label: "ISO day number (Monday = 1)",
        kind: "integer",
      },
      { key: "isWeekend", label: "Weekend?", kind: "boolean" },
      { key: "dayOfYear", label: "Day of year", kind: "integer" },
    ],
    example: { date: "2026-01-01" },
    compute: (input) => {
      const date = parseIsoDate(s(input, "date"), "Date");
      const weekday = weekdayIndex(date.epochDay);
      return {
        weekday: weekdayName(date.epochDay),
        weekdayNumber: isoWeekday(date.epochDay),
        isWeekend: weekday === 0 || weekday === 6,
        dayOfYear: dayOfYear(date.epochDay),
      };
    },
  }),

  defineCalculator({
    id: "leap_year_checker",
    name: "Leap Year Checker",
    slug: "leap-year",
    topic: "everyday",
    description:
      "Check whether a year is a leap year and see the days in the year and in February.",
    keywords: ["leap year", "is 2024 a leap year", "february 29"],
    formula: {
      id: "date_time.leap_year",
      expression:
        "leap ⇔ (year mod 4 = 0 and year mod 100 ≠ 0) or year mod 400 = 0",
      variables: "year",
      assumptions: ["Years are Gregorian and limited to 1–9999."],
      source: "Gregorian leap-year rule",
    },
    fields: [
      {
        key: "year",
        label: "Year",
        kind: "number",
        default: 2024,
        step: 1,
        min: MIN_YEAR,
        max: MAX_YEAR,
      },
    ],
    outputs: [
      { key: "isLeapYear", label: "Leap year?", kind: "boolean" },
      { key: "daysInYear", label: "Days in year", kind: "integer" },
      { key: "februaryDays", label: "Days in February", kind: "integer" },
      { key: "explanation", label: "Explanation", kind: "text" },
    ],
    example: { year: 2024 },
    compute: (input) => {
      const year = assertRange(
        assertInteger(n(input, "year"), "Year"),
        MIN_YEAR,
        MAX_YEAR,
        "Year",
      );
      const leap = isLeapYear(year);
      return {
        isLeapYear: leap,
        daysInYear: leap ? 366 : 365,
        februaryDays: leap ? 29 : 28,
        explanation: leapYearExplanation(year),
      };
    },
  }),

  defineCalculator({
    id: "time_duration_calculator",
    name: "Time Duration Calculator",
    slug: "time-duration",
    topic: "everyday",
    description:
      "Measure the time between two clock times, including overnight spans, in hours, minutes and seconds.",
    keywords: ["time duration", "hours between times", "elapsed time"],
    formula: {
      id: "date_time.time_duration",
      expression:
        "duration = end time − start time (+ 24 h if it ends the next day)",
      variables: "startTime, endTime (HH:MM or HH:MM:SS), nextDay",
      assumptions: [
        "Times use a 24-hour clock and are interpreted without a time zone.",
        "Enable “ends on the next day” when the end time is earlier than the start time.",
      ],
      source: "24-hour clock arithmetic",
    },
    fields: [
      {
        key: "startTime",
        label: "Start time",
        kind: "text",
        default: "09:00",
        hint: "HH:MM or HH:MM:SS, for example 09:30.",
      },
      {
        key: "endTime",
        label: "End time",
        kind: "text",
        default: "17:30",
        hint: "HH:MM or HH:MM:SS, for example 17:15.",
      },
      {
        key: "nextDay",
        label: "Ends on the next day",
        kind: "boolean",
        default: false,
      },
    ],
    outputs: [
      { key: "hours", label: "Hours", kind: "integer" },
      { key: "minutes", label: "Minutes", kind: "integer" },
      { key: "seconds", label: "Seconds", kind: "integer" },
      { key: "decimalHours", label: "Decimal hours", kind: "number" },
      { key: "duration", label: "Duration", kind: "text" },
    ],
    example: { startTime: "09:00", endTime: "17:30", nextDay: false },
    compute: (input) => {
      const start = parseClockTime(s(input, "startTime"), "Start time");
      const end = parseClockTime(s(input, "endTime"), "End time");
      const total = end - start + (b(input, "nextDay") ? SECONDS_PER_DAY : 0);
      if (total < 0)
        throw new Error(
          "The end time is earlier than the start time; enable “ends on the next day” for an overnight duration.",
        );
      return {
        hours: Math.floor(total / 3600),
        minutes: Math.floor((total % 3600) / 60),
        seconds: total % 60,
        decimalHours: total / 3600,
        duration: formatDuration(total),
      };
    },
  }),

  defineCalculator({
    id: "hours_and_minutes_calculator",
    name: "Hours and Minutes Calculator",
    slug: "hours-and-minutes",
    topic: "everyday",
    description:
      "Convert between decimal hours and hours with minutes in either direction.",
    keywords: ["hours to minutes", "decimal hours", "7.75 hours"],
    formula: {
      id: "date_time.hours_minutes",
      expression:
        "decimal hours = hours + minutes / 60; minutes = round(fraction × 60)",
      variables: "mode, value",
      assumptions: [
        "Converting decimal hours to a clock time rounds to the nearest minute.",
        "Hours are limited to 100,000.",
      ],
      source: "Sexagesimal time arithmetic",
    },
    fields: [
      {
        key: "mode",
        label: "Mode",
        kind: "select",
        default: "decimal-to-clock",
        options: ["decimal-to-clock", "clock-to-decimal"],
      },
      {
        key: "value",
        label: "Value",
        kind: "text",
        default: "7.75",
        hint: "Decimal hours (7.75) in decimal-to-clock mode, or H:MM (7:45) in clock-to-decimal mode.",
      },
    ],
    outputs: [
      { key: "hours", label: "Hours", kind: "integer" },
      { key: "minutes", label: "Minutes", kind: "integer" },
      { key: "clock", label: "H:MM", kind: "text" },
      { key: "decimalHours", label: "Decimal hours", kind: "number" },
      { key: "totalMinutes", label: "Total minutes", kind: "integer" },
    ],
    example: { mode: "decimal-to-clock", value: "7.75" },
    compute: (input) => {
      const mode = s(input, "mode");
      const raw = s(input, "value").trim();
      let hours: number;
      let minutes: number;
      if (mode === "decimal-to-clock") {
        const value = Number(raw);
        if (!Number.isFinite(value))
          throw new Error("Enter a decimal number of hours, for example 7.75.");
        if (value < 0) throw new Error("Hours must not be negative.");
        if (value > 100_000) throw new Error("Hours are limited to 100,000.");
        const totalMinutes = Math.round(value * 60);
        hours = Math.floor(totalMinutes / 60);
        minutes = totalMinutes % 60;
      } else {
        const match = /^(\d{1,6}):([0-5]\d)$/.exec(raw);
        if (!match)
          throw new Error("Enter hours and minutes as H:MM, for example 7:45.");
        hours = Number(match[1]);
        minutes = Number(match[2]);
        if (hours > 100_000) throw new Error("Hours are limited to 100,000.");
      }
      const totalMinutes = hours * 60 + minutes;
      return {
        hours,
        minutes,
        clock: `${hours}:${pad2(minutes)}`,
        decimalHours: totalMinutes / 60,
        totalMinutes,
      };
    },
  }),

  defineCalculator({
    id: "time_addition_calculator",
    name: "Time Addition Calculator",
    slug: "time-addition",
    topic: "everyday",
    description:
      "Add two durations and return the normalized result in hours, minutes and seconds.",
    keywords: ["add time", "duration sum", "hours calculator"],
    formula: {
      id: "date_time.time_addition",
      expression:
        "result = first duration + second duration, normalized to HH:MM:SS",
      variables: "firstDuration, secondDuration (HH:MM:SS)",
      assumptions: [
        "Each duration is limited to 999,999 hours and 59 minutes 59 seconds.",
      ],
      source: "Sexagesimal time arithmetic",
    },
    fields: [
      {
        key: "firstDuration",
        label: "First duration",
        kind: "text",
        default: "02:30:00",
        hint: "HH:MM:SS, for example 02:30:00.",
      },
      {
        key: "secondDuration",
        label: "Second duration",
        kind: "text",
        default: "01:45:30",
        hint: "HH:MM:SS, for example 01:45:30.",
      },
    ],
    outputs: [
      { key: "result", label: "Result", kind: "text" },
      { key: "totalSeconds", label: "Total seconds", kind: "integer" },
      { key: "totalHours", label: "Decimal hours", kind: "number" },
    ],
    example: { firstDuration: "02:30:00", secondDuration: "01:45:30" },
    compute: (input) => {
      const total =
        parseDuration(s(input, "firstDuration"), "First duration") +
        parseDuration(s(input, "secondDuration"), "Second duration");
      if (!Number.isSafeInteger(total))
        throw new Error("The total is too large to represent exactly.");
      return {
        result: formatDuration(total),
        totalSeconds: total,
        totalHours: total / 3600,
      };
    },
  }),

  defineCalculator({
    id: "time_subtraction_calculator",
    name: "Time Subtraction Calculator",
    slug: "time-subtraction",
    topic: "everyday",
    description:
      "Subtract one duration from another, showing the signed result and its absolute value.",
    keywords: ["subtract time", "duration difference", "time difference"],
    formula: {
      id: "date_time.time_subtraction",
      expression: "result = first duration − second duration (signed HH:MM:SS)",
      variables: "firstDuration, secondDuration (HH:MM:SS)",
      assumptions: [
        "A negative result is shown with a leading minus sign.",
        "Each duration is limited to 999,999 hours and 59 minutes 59 seconds.",
      ],
      source: "Sexagesimal time arithmetic",
    },
    fields: [
      {
        key: "firstDuration",
        label: "First duration",
        kind: "text",
        default: "05:00:00",
        hint: "HH:MM:SS, for example 05:00:00.",
      },
      {
        key: "secondDuration",
        label: "Second duration",
        kind: "text",
        default: "02:30:00",
        hint: "HH:MM:SS, for example 02:30:00.",
      },
    ],
    outputs: [
      { key: "result", label: "Signed result", kind: "text" },
      { key: "totalSeconds", label: "Total seconds", kind: "integer" },
      { key: "totalHours", label: "Decimal hours", kind: "number" },
      { key: "absolute", label: "Absolute duration", kind: "text" },
    ],
    example: { firstDuration: "05:00:00", secondDuration: "02:30:00" },
    compute: (input) => {
      const total =
        parseDuration(s(input, "firstDuration"), "First duration") -
        parseDuration(s(input, "secondDuration"), "Second duration");
      return {
        result: formatDuration(total),
        totalSeconds: total,
        totalHours: total / 3600,
        absolute: formatDuration(Math.abs(total)),
      };
    },
  }),

  defineCalculator({
    id: "countdown_calculator",
    name: "Countdown Calculator",
    slug: "countdown",
    topic: "everyday",
    description:
      "Count the days, weeks, months and hours from a start date to a target date.",
    keywords: ["countdown", "days until", "time until a date"],
    formula: {
      id: "date_time.countdown",
      expression:
        "total days = target date − start date; weeks = floor(days / 7)",
      variables: "startDate, targetDate (YYYY-MM-DD)",
      assumptions: [
        DATE_ASSUMPTION,
        "Both dates are at 00:00, so the hour count is exactly 24 hours per day.",
        "A target before the start date produces negative totals.",
      ],
      source: CALENDAR_SOURCE,
    },
    fields: [
      {
        key: "startDate",
        label: "Start date",
        kind: "text",
        default: "2026-01-01",
        hint: DATE_HINT,
      },
      {
        key: "targetDate",
        label: "Target date",
        kind: "text",
        default: "2026-07-04",
        hint: DATE_HINT,
      },
    ],
    outputs: [
      { key: "totalDays", label: "Total days", kind: "integer" },
      { key: "totalHours", label: "Total hours", kind: "integer" },
      { key: "weeks", label: "Weeks and days", kind: "text" },
      { key: "months", label: "Months and days", kind: "text" },
      { key: "direction", label: "Direction", kind: "text" },
    ],
    example: { startDate: "2026-01-01", targetDate: "2026-07-04" },
    compute: (input) => {
      const start = parseIsoDate(s(input, "startDate"), "Start date");
      const target = parseIsoDate(s(input, "targetDate"), "Target date");
      const totalDays = target.epochDay - start.epochDay;
      return {
        totalDays,
        totalHours: totalDays * 24,
        weeks: weeksAndDaysText(totalDays),
        months: calendarDifferenceText(start.epochDay, target.epochDay),
        direction:
          totalDays > 0
            ? "Target is after the start date"
            : totalDays < 0
              ? "Target is before the start date"
              : "Target is the same day",
      };
    },
  }),

  defineCalculator({
    id: "working_hours_calculator",
    name: "Working Hours Calculator",
    slug: "working-hours",
    topic: "everyday",
    description:
      "Calculate paid working time from a shift start, end and unpaid break, including overnight shifts.",
    keywords: ["working hours", "shift hours", "timesheet"],
    formula: {
      id: "date_time.working_hours",
      expression:
        "worked = (end time − start time + overnight 24 h) − break minutes",
      variables: "startTime, endTime, breakMinutes, overnight",
      assumptions: [
        "Times use a 24-hour clock and are interpreted without a time zone.",
        "The unpaid break is deducted in full and must not exceed the shift length.",
      ],
      source: "Standard working-time arithmetic",
    },
    fields: [
      {
        key: "startTime",
        label: "Shift start",
        kind: "text",
        default: "09:00",
        hint: "HH:MM or HH:MM:SS, for example 09:00.",
      },
      {
        key: "endTime",
        label: "Shift end",
        kind: "text",
        default: "17:00",
        hint: "HH:MM or HH:MM:SS, for example 17:00.",
      },
      {
        key: "breakMinutes",
        label: "Unpaid break (minutes)",
        kind: "number",
        default: 60,
        step: 1,
        min: 0,
        max: 1440,
      },
      {
        key: "overnight",
        label: "Shift crosses midnight",
        kind: "boolean",
        default: false,
      },
    ],
    outputs: [
      { key: "hours", label: "Hours", kind: "integer" },
      { key: "minutes", label: "Minutes", kind: "integer" },
      { key: "seconds", label: "Seconds", kind: "integer" },
      { key: "decimalHours", label: "Decimal hours", kind: "number" },
      { key: "duration", label: "Worked time", kind: "text" },
    ],
    example: {
      startTime: "09:00",
      endTime: "17:00",
      breakMinutes: 60,
      overnight: false,
    },
    compute: (input) => {
      const start = parseClockTime(s(input, "startTime"), "Shift start");
      const end = parseClockTime(s(input, "endTime"), "Shift end");
      const breakMinutes = assertRange(
        assertInteger(n(input, "breakMinutes"), "Unpaid break"),
        0,
        1440,
        "Unpaid break",
      );
      const overnight = b(input, "overnight");
      let shift = end - start;
      if (overnight) shift += SECONDS_PER_DAY;
      else if (shift < 0)
        throw new Error(
          "The end time is earlier than the start time; enable the overnight option for a shift that crosses midnight.",
        );
      const breakSeconds = breakMinutes * 60;
      if (breakSeconds > shift)
        throw new Error("The unpaid break is longer than the shift.");
      const worked = shift - breakSeconds;
      return {
        hours: Math.floor(worked / 3600),
        minutes: Math.floor((worked % 3600) / 60),
        seconds: worked % 60,
        decimalHours: worked / 3600,
        duration: formatDuration(worked),
      };
    },
  }),
];
