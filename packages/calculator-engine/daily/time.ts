/**
 * Time, clock and timer utilities.
 *
 * The browser's live timer UI calls these helpers with real timestamps; the
 * registry tools call the same helpers with the timestamps supplied as input.
 * Remaining time is always derived from timestamps, never from accumulated
 * interval callbacks, so background-tab throttling cannot skew a result.
 */
import { assertFinite, clamp, round } from "./types.ts";

const SECONDS_PER_DAY = 86_400;

/** Parse `HH:MM` or `HH:MM:SS` into seconds since midnight. */
export function parseClock(text: string): number {
  const match = /^(\d{1,2}):(\d{2})(?::(\d{2}))?$/.exec(text.trim());
  if (!match)
    throw new Error(`“${text}” is not a time (use HH:MM or HH:MM:SS).`);
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  const seconds = match[3] === undefined ? 0 : Number(match[3]);
  if (hours > 23 || minutes > 59 || seconds > 59)
    throw new Error(`“${text}” is outside 00:00–23:59:59.`);
  return hours * 3600 + minutes * 60 + seconds;
}

export function formatClock(
  seconds: number,
  options: { seconds?: boolean; hour12?: boolean } = {},
): string {
  const total =
    ((Math.round(seconds) % SECONDS_PER_DAY) + SECONDS_PER_DAY) %
    SECONDS_PER_DAY;
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  const withSeconds = options.seconds ?? true;
  const pad = (value: number) => String(value).padStart(2, "0");
  if (options.hour12) {
    const meridiem = hours < 12 ? "AM" : "PM";
    const hour12 = hours % 12 === 0 ? 12 : hours % 12;
    return `${hour12}:${pad(minutes)}${withSeconds ? `:${pad(secs)}` : ""} ${meridiem}`;
  }
  return `${pad(hours)}:${pad(minutes)}${withSeconds ? `:${pad(secs)}` : ""}`;
}

/**
 * Parse a duration: `90` minutes, `1h30`, `2h`, `45s`, `1:30:00`, `05:00`.
 * A colon form is hours:minutes:seconds when 3 parts, minutes:seconds when 2.
 */
export function parseDuration(text: string): number {
  const raw = text.trim().toLowerCase();
  if (!raw) throw new Error("A duration is required.");
  if (raw.includes(":")) {
    const parts = raw.split(":").map((part) => Number(part));
    if (parts.some((part) => !Number.isFinite(part) || part < 0))
      throw new Error(`“${text}” is not a duration.`);
    if (parts.length === 2) return parts[0]! * 60 + parts[1]!;
    if (parts.length === 3)
      return parts[0]! * 3600 + parts[1]! * 60 + parts[2]!;
    throw new Error(`“${text}” is not a duration.`);
  }
  const match =
    /^(?:(\d+(?:\.\d+)?)h)?(?:(\d+(?:\.\d+)?)m)?(?:(\d+(?:\.\d+)?)s)?$/.exec(
      raw.replace(/\s+/g, ""),
    );
  if (match && (match[1] || match[2] || match[3])) {
    return Math.round(
      Number(match[1] ?? 0) * 3600 +
        Number(match[2] ?? 0) * 60 +
        Number(match[3] ?? 0),
    );
  }
  const minutes = Number(raw);
  if (!Number.isFinite(minutes) || minutes < 0)
    throw new Error(`“${text}” is not a duration.`);
  return Math.round(minutes * 60);
}

/** Human duration text, e.g. `1h 05m 09s`. */
export function formatDuration(seconds: number): string {
  const total = Math.max(0, Math.round(seconds));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  const pad = (value: number) => String(value).padStart(2, "0");
  if (hours > 0) return `${hours}h ${pad(minutes)}m ${pad(secs)}s`;
  if (minutes > 0) return `${minutes}m ${pad(secs)}s`;
  return `${secs}s`;
}

/**
 * Remaining time for a countdown, derived from the end timestamp.
 * Negative values are reported as overrun, never hidden.
 */
export function countdownState(
  endEpochMs: number,
  nowEpochMs: number,
): {
  remainingMs: number;
  remainingSeconds: number;
  remainingLabel: string;
  finished: boolean;
  overrunSeconds: number;
} {
  assertFinite(endEpochMs, "End timestamp");
  assertFinite(nowEpochMs, "Current timestamp");
  const remainingMs = endEpochMs - nowEpochMs;
  const finished = remainingMs <= 0;
  const remainingSeconds = Math.max(0, Math.ceil(remainingMs / 1000));
  return {
    remainingMs,
    remainingSeconds,
    remainingLabel: formatDuration(remainingSeconds),
    finished,
    overrunSeconds: finished ? Math.floor(-remainingMs / 1000) : 0,
  };
}

/**
 * Elapsed stopwatch time from a start timestamp, with optional paused spans.
 * Pausing records timestamps, so a throttled tab resumes with the right time.
 */
export function stopwatchElapsedMs(
  startEpochMs: number,
  nowEpochMs: number,
  pausedSpans: readonly { start: number; end: number }[] = [],
): number {
  assertFinite(startEpochMs, "Start timestamp");
  assertFinite(nowEpochMs, "Current timestamp");
  let paused = 0;
  for (const span of pausedSpans) {
    const start = clamp(span.start, startEpochMs, nowEpochMs);
    const end = clamp(span.end, start, nowEpochMs);
    paused += end - start;
  }
  return Math.max(0, nowEpochMs - startEpochMs - paused);
}

export type LapStats = {
  laps: number[];
  fastest: number;
  slowest: number;
  average: number;
  total: number;
  consistencyPct: number;
};

/** Turn cumulative lap timestamps (seconds) into split durations and stats. */
export function lapStats(cumulative: readonly number[]): LapStats {
  if (cumulative.length === 0) throw new Error("Add at least one lap.");
  const sorted = cumulative.map((value, index) => {
    assertFinite(value, `Lap ${index + 1}`);
    if (value < 0) throw new Error("Lap times must not be negative.");
    if (index > 0 && value < cumulative[index - 1]!)
      throw new Error("Lap timestamps must not decrease.");
    return value;
  });
  const laps: number[] = [];
  let previous = 0;
  for (const value of sorted) {
    laps.push(round(value - previous, 3));
    previous = value;
  }
  const total = sorted[sorted.length - 1]!;
  const fastest = Math.min(...laps);
  const slowest = Math.max(...laps);
  const average = total / laps.length;
  const variance =
    laps.reduce((sum, lap) => sum + (lap - average) ** 2, 0) / laps.length;
  const deviation = Math.sqrt(variance);
  const consistencyPct =
    average > 0
      ? round(clamp(100 - (deviation / average) * 100, 0, 100), 1)
      : 100;
  return {
    laps,
    fastest,
    slowest,
    average: round(average, 3),
    total: round(total, 3),
    consistencyPct,
  };
}

/** Pace in seconds per kilometre for each lap, given a lap distance. */
export function lapPaces(
  cumulative: readonly number[],
  distancePerLapKm: number,
): { paces: number[]; bestPace: number; averagePace: number } {
  if (!(distancePerLapKm > 0))
    throw new Error("Lap distance must be positive.");
  const { laps } = lapStats(cumulative);
  const paces = laps.map((lap) => round(lap / distancePerLapKm, 3));
  return {
    paces,
    bestPace: Math.min(...paces),
    averagePace: round(
      paces.reduce((sum, pace) => sum + pace, 0) / paces.length,
      3,
    ),
  };
}

export type ScheduleBlock = {
  label: string;
  type: string;
  startMinute: number;
  durationMinutes: number;
  endMinute: number;
};

function describeBlock(block: ScheduleBlock): string {
  const clock = (minute: number) =>
    formatClock(minute * 60, { seconds: false });
  return `${clock(block.startMinute)}–${clock(block.endMinute)}  ${block.label}`;
}

export function scheduleLines(blocks: readonly ScheduleBlock[]): string[] {
  return blocks.map(describeBlock);
}

/** A Pomodoro plan: work cycles separated by short and long breaks. */
export function pomodoroPlan(options: {
  workMinutes: number;
  shortBreakMinutes: number;
  longBreakMinutes: number;
  cyclesBeforeLong: number;
  totalWorkCycles: number;
}): {
  blocks: ScheduleBlock[];
  lines: string[];
  focusMinutes: number;
  breakMinutes: number;
  totalMinutes: number;
} {
  const { workMinutes, shortBreakMinutes, longBreakMinutes } = options;
  const cyclesBeforeLong = Math.round(options.cyclesBeforeLong);
  const totalWorkCycles = Math.round(options.totalWorkCycles);
  if (!(workMinutes > 0)) throw new Error("Work length must be positive.");
  if (!(shortBreakMinutes >= 0) || !(longBreakMinutes >= 0))
    throw new Error("Break lengths must not be negative.");
  if (cyclesBeforeLong < 1)
    throw new Error("Cycles before a long break must be at least 1.");
  if (totalWorkCycles < 1 || totalWorkCycles > 50)
    throw new Error("Total work cycles must be between 1 and 50.");

  const blocks: ScheduleBlock[] = [];
  let minute = 0;
  for (let cycle = 1; cycle <= totalWorkCycles; cycle += 1) {
    blocks.push({
      label: `Focus ${cycle}`,
      type: "focus",
      startMinute: minute,
      durationMinutes: workMinutes,
      endMinute: minute + workMinutes,
    });
    minute += workMinutes;
    if (cycle < totalWorkCycles) {
      const long = cycle % cyclesBeforeLong === 0;
      const length = long ? longBreakMinutes : shortBreakMinutes;
      blocks.push({
        label: long
          ? `Long break ${cycle / cyclesBeforeLong}`
          : `Break ${cycle}`,
        type: "break",
        startMinute: minute,
        durationMinutes: length,
        endMinute: minute + length,
      });
      minute += length;
    }
  }
  const focusMinutes = totalWorkCycles * workMinutes;
  return {
    blocks,
    lines: scheduleLines(blocks),
    focusMinutes,
    breakMinutes: minute - focusMinutes,
    totalMinutes: minute,
  };
}

/** An interval plan: warm-up, alternating work/rest rounds, cool-down. */
export function intervalPlan(options: {
  rounds: number;
  workSeconds: number;
  restSeconds: number;
  warmupSeconds: number;
  cooldownSeconds: number;
}): {
  blocks: {
    label: string;
    type: string;
    startSecond: number;
    endSecond: number;
  }[];
  lines: string[];
  workSeconds: number;
  restSeconds: number;
  totalSeconds: number;
} {
  const rounds = Math.round(options.rounds);
  const { workSeconds, restSeconds, warmupSeconds, cooldownSeconds } = options;
  if (rounds < 1 || rounds > 100)
    throw new Error("Rounds must be between 1 and 100.");
  if (!(workSeconds > 0)) throw new Error("Work interval must be positive.");
  if (restSeconds < 0 || warmupSeconds < 0 || cooldownSeconds < 0)
    throw new Error("Rest, warm-up and cool-down must not be negative.");
  const blocks: {
    label: string;
    type: string;
    startSecond: number;
    endSecond: number;
  }[] = [];
  let second = 0;
  const push = (label: string, type: string, length: number) => {
    if (length <= 0) return;
    blocks.push({
      label,
      type,
      startSecond: second,
      endSecond: second + length,
    });
    second += length;
  };
  push("Warm-up", "warmup", warmupSeconds);
  for (let round = 1; round <= rounds; round += 1) {
    push(`Work ${round}`, "work", workSeconds);
    if (round < rounds) push(`Rest ${round}`, "rest", restSeconds);
  }
  push("Cool-down", "cooldown", cooldownSeconds);
  return {
    blocks,
    lines: blocks.map(
      (block) =>
        `${formatDuration(block.startSecond)}–${formatDuration(block.endSecond)}  ${block.label}`,
    ),
    workSeconds: rounds * workSeconds,
    restSeconds: (rounds - 1) * restSeconds,
    totalSeconds: second,
  };
}

/** Plan several labelled timers and their running order. */
export function multiTimerPlan(
  timers: readonly { label: string; seconds: number }[],
): {
  totalSeconds: number;
  longestSeconds: number;
  shortestSeconds: number;
  order: string[];
  lines: string[];
} {
  if (timers.length === 0) throw new Error("Add at least one timer.");
  if (timers.length > 20) throw new Error("At most 20 timers are supported.");
  const clean = timers.map((timer, index) => {
    if (!timer.label.trim())
      throw new Error(`Timer ${index + 1} needs a label.`);
    assertFinite(timer.seconds, `Timer “${timer.label}”`);
    if (!(timer.seconds > 0))
      throw new Error(`Timer “${timer.label}” must be positive.`);
    return timer;
  });
  const totalSeconds = clean.reduce((sum, timer) => sum + timer.seconds, 0);
  const sorted = [...clean].sort((a, b) => a.seconds - b.seconds);
  return {
    totalSeconds,
    longestSeconds: sorted[sorted.length - 1]!.seconds,
    shortestSeconds: sorted[0]!.seconds,
    order: sorted.map((timer) => timer.label),
    lines: clean.map(
      (timer) => `${timer.label}: ${formatDuration(timer.seconds)}`,
    ),
  };
}

/* ------------------------------- time zones ------------------------------- */

type ZoneParts = {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
};

function zoneParts(epochMs: number, timeZone: string): ZoneParts {
  let formatter: Intl.DateTimeFormat;
  try {
    formatter = new Intl.DateTimeFormat("en-US", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hourCycle: "h23",
    });
  } catch {
    throw new Error(`“${timeZone}” is not a known IANA time zone.`);
  }
  const parts = formatter.formatToParts(new Date(epochMs));
  const read = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((part) => part.type === type)?.value ?? 0);
  return {
    year: read("year"),
    month: read("month"),
    day: read("day"),
    hour: read("hour"),
    minute: read("minute"),
    second: read("second"),
  };
}

/** Offset from UTC in minutes for a zone at an instant (DST aware). */
export function zoneOffsetMinutes(timeZone: string, epochMs: number): number {
  const parts = zoneParts(epochMs, timeZone);
  const asUtc = Date.UTC(
    parts.year,
    parts.month - 1,
    parts.day,
    parts.hour,
    parts.minute,
    parts.second,
  );
  return Math.round((asUtc - Math.floor(epochMs / 1000) * 1000) / 60_000);
}

export function formatZoneOffset(minutes: number): string {
  const sign = minutes < 0 ? "−" : "+";
  const abs = Math.abs(minutes);
  const hours = Math.floor(abs / 60);
  const rest = abs % 60;
  return `UTC${sign}${String(hours).padStart(2, "0")}:${String(rest).padStart(2, "0")}`;
}

export type ZoneTime = {
  zone: string;
  time: string;
  date: string;
  offsetLabel: string;
  hour: number;
  weekday: string;
};

/** Local time in several IANA zones for one instant. */
export function worldClockTimes(
  instantIso: string,
  zones: readonly string[],
): ZoneTime[] {
  const epoch = Date.parse(instantIso);
  if (Number.isNaN(epoch))
    throw new Error("Enter an ISO date-time such as 2026-06-01T09:00Z.");
  if (zones.length === 0) throw new Error("Add at least one time zone.");
  if (zones.length > 24)
    throw new Error("At most 24 time zones are supported.");
  return zones.map((zone) => {
    const parts = zoneParts(epoch, zone);
    const offset = zoneOffsetMinutes(zone, epoch);
    const weekday = new Date(
      Date.UTC(parts.year, parts.month - 1, parts.day),
    ).toLocaleDateString("en-US", { weekday: "short", timeZone: "UTC" });
    return {
      zone,
      time: `${String(parts.hour).padStart(2, "0")}:${String(parts.minute).padStart(2, "0")}`,
      date: `${parts.year}-${String(parts.month).padStart(2, "0")}-${String(parts.day).padStart(2, "0")}`,
      offsetLabel: formatZoneOffset(offset),
      hour: parts.hour,
      weekday,
    };
  });
}

/**
 * Convert a wall-clock date and time in a zone to a UTC instant.
 * The offset is resolved twice so DST boundaries settle on the right side.
 */
export function zonedTimeToUtc(
  dateIso: string,
  clock: string,
  timeZone: string,
): number {
  const dateMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateIso.trim());
  if (!dateMatch) throw new Error(`“${dateIso}” is not a YYYY-MM-DD date.`);
  const seconds = parseClock(clock);
  const naive = Date.UTC(
    Number(dateMatch[1]),
    Number(dateMatch[2]) - 1,
    Number(dateMatch[3]),
    Math.floor(seconds / 3600),
    Math.floor((seconds % 3600) / 60),
    seconds % 60,
  );
  let guess = naive;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const offset = zoneOffsetMinutes(timeZone, guess);
    const next = naive - offset * 60_000;
    if (next === guess) break;
    guess = next;
  }
  return guess;
}

export type BusinessHourResult = {
  zone: string;
  hour: number;
  inBusinessHours: boolean;
  localTime: string;
};

/**
 * For each UTC hour of a date, check every zone against business hours.
 * Returns the shared windows and the best window (most zones inside hours).
 */
export function meetingOverlap(options: {
  dateIso: string;
  zones: readonly string[];
  businessStart?: number;
  businessEnd?: number;
}): {
  sharedHours: number[];
  windows: string[];
  bestWindow: string;
  bestScore: number;
  perHour: BusinessHourResult[][];
} {
  const { dateIso, zones } = options;
  const start = options.businessStart ?? 9;
  const end = options.businessEnd ?? 17;
  if (zones.length === 0) throw new Error("Add at least one time zone.");
  if (zones.length > 12)
    throw new Error("At most 12 time zones are supported.");
  const dayStart = zonedTimeToUtc(dateIso, "00:00", "UTC");
  const perHour: BusinessHourResult[][] = [];
  const sharedHours: number[] = [];
  const scores: number[] = [];
  for (let utcHour = 0; utcHour < 24; utcHour += 1) {
    const epoch = dayStart + utcHour * 3_600_000;
    const row = zones.map((zone) => {
      const parts = zoneParts(epoch, zone);
      const inBusinessHours = parts.hour >= start && parts.hour < end;
      return {
        zone,
        hour: parts.hour,
        inBusinessHours,
        localTime: `${String(parts.hour).padStart(2, "0")}:${String(parts.minute).padStart(2, "0")}`,
      };
    });
    perHour.push(row);
    const score = row.filter((entry) => entry.inBusinessHours).length;
    scores.push(score);
    if (score === zones.length) sharedHours.push(utcHour);
  }
  const windows: string[] = [];
  let windowStart: number | null = null;
  for (let hour = 0; hour <= 24; hour += 1) {
    const inside = hour < 24 && sharedHours.includes(hour);
    if (inside && windowStart === null) windowStart = hour;
    if (!inside && windowStart !== null) {
      windows.push(
        `${String(windowStart).padStart(2, "0")}:00–${String(hour).padStart(2, "0")}:00 UTC`,
      );
      windowStart = null;
    }
  }
  const bestScore = Math.max(...scores);
  const bestHour = scores.indexOf(bestScore);
  return {
    sharedHours,
    windows,
    bestWindow:
      bestScore === 0
        ? "No hour fits all business-hour windows"
        : `${String(bestHour).padStart(2, "0")}:00 UTC (${bestScore}/${zones.length} inside business hours)`,
    bestScore,
    perHour,
  };
}

/* ------------------------------ work time ------------------------------ */

export type WorkEntry = {
  label: string;
  start: string;
  end: string;
  breakMinutes: number;
};

export function parseWorkEntries(rows: readonly string[][]): WorkEntry[] {
  return rows.map((cells, index) => {
    const [label = "", start = "", end = "", breaks = "0"] = cells;
    if (!start || !end)
      throw new Error(`Entry ${index + 1} needs a start and end time.`);
    return {
      label: label || `Day ${index + 1}`,
      start,
      end,
      breakMinutes: breaks.trim() ? Number(breaks) : 0,
    };
  });
}

/** Hours per entry and in total, with overtime beyond a weekly threshold. */
export function workingHoursTracker(
  entries: readonly WorkEntry[],
  overtimeThreshold = 40,
): {
  hours: number[];
  totalHours: number;
  regularHours: number;
  overtimeHours: number;
  averageHours: number;
  days: number;
} {
  if (entries.length === 0) throw new Error("Add at least one work entry.");
  if (entries.length > 31) throw new Error("At most 31 entries are supported.");
  if (!(overtimeThreshold >= 0))
    throw new Error("Overtime threshold must not be negative.");
  const hours = entries.map((entry, index) => {
    const start = parseClock(entry.start);
    let end = parseClock(entry.end);
    if (end < start) end += SECONDS_PER_DAY; // overnight shift
    const worked = (end - start) / 3600 - entry.breakMinutes / 60;
    if (!(worked >= 0))
      throw new Error(`Entry ${index + 1} has more break time than work time.`);
    if (!(entry.breakMinutes >= 0))
      throw new Error(`Entry ${index + 1} has a negative break.`);
    return round(worked, 2);
  });
  const totalHours = round(
    hours.reduce((sum, value) => sum + value, 0),
    2,
  );
  return {
    hours,
    totalHours,
    regularHours: round(Math.min(totalHours, overtimeThreshold), 2),
    overtimeHours: round(Math.max(0, totalHours - overtimeThreshold), 2),
    averageHours: round(totalHours / hours.length, 2),
    days: hours.length,
  };
}

/** Timesheet pay with an overtime multiplier. */
export function timesheetPay(options: {
  entries: readonly { label: string; hours: number }[];
  hourlyRate: number;
  overtimeThreshold: number;
  overtimeMultiplier: number;
}): {
  regularHours: number;
  overtimeHours: number;
  regularPay: number;
  overtimePay: number;
  totalPay: number;
  perEntry: { label: string; hours: number; pay: number }[];
} {
  const { entries, hourlyRate, overtimeThreshold, overtimeMultiplier } =
    options;
  if (entries.length === 0)
    throw new Error("Add at least one timesheet entry.");
  if (!(hourlyRate >= 0)) throw new Error("Hourly rate must not be negative.");
  if (!(overtimeThreshold >= 0))
    throw new Error("Overtime threshold must not be negative.");
  if (!(overtimeMultiplier >= 1))
    throw new Error("Overtime multiplier must be at least 1.");
  let seen = 0;
  let regularHours = 0;
  let overtimeHours = 0;
  const perEntry = entries.map((entry, index) => {
    if (!(entry.hours >= 0))
      throw new Error(`Entry ${index + 1} has negative hours.`);
    const remainingRegular = Math.max(0, overtimeThreshold - seen);
    const regular = Math.min(entry.hours, remainingRegular);
    const overtime = entry.hours - regular;
    seen += entry.hours;
    regularHours += regular;
    overtimeHours += overtime;
    return {
      label: entry.label || `Entry ${index + 1}`,
      hours: round(entry.hours, 2),
      pay: round(
        regular * hourlyRate + overtime * hourlyRate * overtimeMultiplier,
        2,
      ),
    };
  });
  const regularPay = round(regularHours * hourlyRate, 2);
  const overtimePay = round(overtimeHours * hourlyRate * overtimeMultiplier, 2);
  return {
    regularHours: round(regularHours, 2),
    overtimeHours: round(overtimeHours, 2),
    regularPay,
    overtimePay,
    totalPay: round(regularPay + overtimePay, 2),
    perEntry,
  };
}

/* ------------------------------ other clocks ------------------------------ */

/** Next alarm occurrence for a wall-clock time and repeat rule. */
export function nextAlarm(options: {
  alarmTime: string;
  nowDate: string;
  nowTime: string;
  repeat: "once" | "daily" | "weekdays" | "weekends";
}): {
  nextDate: string;
  nextLabel: string;
  minutesUntil: number;
  daysUntil: number;
  weekday: string;
  sleepMinutes: number;
} {
  const alarmSeconds = parseClock(options.alarmTime);
  const nowSeconds = parseClock(options.nowTime);
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(options.nowDate.trim());
  if (!match) throw new Error("Enter the current date as YYYY-MM-DD.");
  const base = new Date(
    Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])),
  );
  const isAllowed = (date: Date) => {
    const day = date.getUTCDay(); // 0 Sunday
    if (options.repeat === "weekdays") return day >= 1 && day <= 5;
    if (options.repeat === "weekends") return day === 0 || day === 6;
    return true;
  };
  let offsetDays = 0;
  for (let attempt = 0; attempt < 14; attempt += 1) {
    const candidate = new Date(base.getTime() + offsetDays * 86_400_000);
    if (!isAllowed(candidate)) {
      offsetDays += 1;
      continue;
    }
    const minutes = offsetDays * 1440 + (alarmSeconds - nowSeconds) / 60;
    if (minutes > 0) {
      const nextDate = candidate.toISOString().slice(0, 10);
      const weekday = candidate.toLocaleDateString("en-US", {
        weekday: "long",
        timeZone: "UTC",
      });
      return {
        nextDate,
        nextLabel: `${weekday}, ${nextDate} at ${formatClock(alarmSeconds, { seconds: false })}`,
        minutesUntil: round(minutes, 0),
        daysUntil: offsetDays,
        weekday,
        sleepMinutes: round(minutes, 0),
      };
    }
    offsetDays += 1;
  }
  throw new Error("Could not find the next alarm within two weeks.");
}

/** Hand angles for an analog clock face, in degrees clockwise from 12. */
export function clockHandAngles(secondsOfDay: number): {
  hour: number;
  minute: number;
  second: number;
} {
  const total =
    ((secondsOfDay % SECONDS_PER_DAY) + SECONDS_PER_DAY) % SECONDS_PER_DAY;
  const hours = Math.floor(total / 3600) % 12;
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;
  return {
    hour: round(hours * 30 + minutes * 0.5 + seconds * (0.5 / 60), 3),
    minute: round(minutes * 6 + seconds * 0.1, 3),
    second: round(seconds * 6, 3),
  };
}

/** Split a clock time into display parts for a digital clock. */
export function digitalClockParts(
  secondsOfDay: number,
  options: { hour12?: boolean; showSeconds?: boolean } = {},
): {
  hour: string;
  minute: string;
  second: string;
  meridiem: string;
  label: string;
} {
  const total =
    ((Math.round(secondsOfDay) % SECONDS_PER_DAY) + SECONDS_PER_DAY) %
    SECONDS_PER_DAY;
  const hours24 = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;
  const hour12 = hours24 % 12 === 0 ? 12 : hours24 % 12;
  const pad = (value: number) => String(value).padStart(2, "0");
  const meridiem = hours24 < 12 ? "AM" : "PM";
  return {
    hour: String(options.hour12 ? hour12 : hours24).padStart(2, "0"),
    minute: pad(minutes),
    second: pad(seconds),
    meridiem,
    label: formatClock(total, {
      hour12: options.hour12,
      seconds: options.showSeconds ?? true,
    }),
  };
}

/** Per-slide budget and running order for a presentation. */
export function presentationTiming(options: {
  totalMinutes: number;
  slides: readonly { topic: string; minutes: number }[];
}): {
  allocatedMinutes: number;
  differenceMinutes: number;
  perSlideSeconds: number;
  lines: string[];
  overtime: boolean;
} {
  const { totalMinutes, slides } = options;
  if (!(totalMinutes > 0)) throw new Error("Total time must be positive.");
  if (slides.length === 0) throw new Error("Add at least one agenda item.");
  if (slides.length > 100)
    throw new Error("At most 100 agenda items are supported.");
  const allocated = slides.reduce((sum, slide, index) => {
    if (!slide.topic.trim())
      throw new Error(`Agenda item ${index + 1} needs a topic.`);
    if (!(slide.minutes > 0))
      throw new Error(`Agenda item “${slide.topic}” must be positive.`);
    return sum + slide.minutes;
  }, 0);
  let elapsed = 0;
  const lines = slides.map((slide, index) => {
    const start = elapsed;
    elapsed += slide.minutes;
    return `${index + 1}. ${slide.topic} (${slide.minutes}m) · starts ${formatMinutesClock(start)} · ends ${formatMinutesClock(elapsed)}`;
  });
  return {
    allocatedMinutes: allocated,
    differenceMinutes: round(totalMinutes - allocated, 2),
    perSlideSeconds: Math.floor((totalMinutes * 60) / slides.length),
    lines,
    overtime: allocated > totalMinutes,
  };
}

function formatMinutesClock(minutes: number): string {
  const total = Math.round(minutes);
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
}
