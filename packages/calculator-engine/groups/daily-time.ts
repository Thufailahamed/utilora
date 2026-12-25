import { inputBoolean, inputNumber, inputString } from "../core/spec.ts";
import {
  clockHandAngles,
  digitalClockParts,
  formatClock,
  formatDuration,
  intervalPlan,
  lapPaces,
  lapStats,
  meetingOverlap,
  multiTimerPlan,
  nextAlarm,
  parseClock,
  parseDuration,
  pomodoroPlan,
  presentationTiming,
  timesheetPay,
  workingHoursTracker,
  worldClockTimes,
} from "../daily/index.ts";
import { CURRENCIES } from "../finance/types.ts";
import { parseRows } from "../daily/types.ts";
import { daysBetween, weekdaysBetween } from "../daily/calendar.ts";
import {
  TIMER_DISCLAIMER,
  booleanField,
  booleanOutput,
  dailyCalculator,
  integerOutput,
  listOutput,
  moneyOutput,
  numberField,
  numberOutput,
  percentOutput,
  selectField,
  textField,
  textOutput,
} from "./daily-shared.ts";

function parseLapList(raw: string): number[] {
  return raw
    .split(/[\n,;]+/)
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => parseDuration(part));
}

function parseZones(raw: string): string[] {
  return raw
    .split(/[\n,;]+/)
    .map((zone) => zone.trim())
    .filter(Boolean);
}

export const dailyTimeSpecs = [
  dailyCalculator({
    id: "online_stopwatch",
    name: "Online Stopwatch",
    slug: "online-stopwatch",
    topic: "time",
    description:
      "Turn recorded lap timestamps into split times, fastest and slowest laps and a consistency score. The page adds a live stopwatch with laps.",
    keywords: ["stopwatch", "lap", "timer"],
    formula: {
      id: "daily.stopwatch",
      expression: "split(n) = timestamp(n) − timestamp(n−1)",
      assumptions: [
        "Lap entries are cumulative timestamps, not split durations.",
        TIMER_DISCLAIMER,
      ],
    },
    fields: [
      textField("laps", "Lap timestamps", "01:30, 03:05, 04:50, 06:30", {
        hint: "Cumulative lap times, one per line or comma separated (mm:ss, h:mm:ss or seconds).",
      }),
    ],
    outputs: [
      integerOutput("lapCount", "Laps"),
      numberOutput("totalSeconds", "Total time", "s"),
      textOutput("totalLabel", "Total time (readable)"),
      numberOutput("fastestLap", "Fastest lap", "s"),
      numberOutput("slowestLap", "Slowest lap", "s"),
      numberOutput("averageLap", "Average lap", "s"),
      percentOutput("consistencyPct", "Consistency"),
      listOutput("splits", "Split times"),
    ],
    example: {},
    compute: (input) => {
      const stats = lapStats(parseLapList(inputString(input, "laps")));
      return {
        lapCount: stats.laps.length,
        totalSeconds: stats.total,
        totalLabel: formatDuration(stats.total),
        fastestLap: stats.fastest,
        slowestLap: stats.slowest,
        averageLap: stats.average,
        consistencyPct: stats.consistencyPct,
        splits: stats.laps.map((lap) => formatDuration(lap)),
      };
    },
  }),

  dailyCalculator({
    id: "countdown_timer",
    name: "Countdown Timer",
    slug: "countdown-timer",
    topic: "time",
    description:
      "Set a countdown and see the total, the end time and the milestone alerts. The page adds a live countdown with sound.",
    keywords: ["countdown", "timer", "egg timer"],
    formula: {
      id: "daily.countdown",
      expression: "end = start + h·3600 + m·60 + s",
      assumptions: [
        "Milestones fire at 75%, 50%, 25% and 10% of the time remaining.",
        TIMER_DISCLAIMER,
      ],
    },
    fields: [
      numberField("hours", "Hours", 0, { min: 0, max: 99, step: 1 }),
      numberField("minutes", "Minutes", 25, { min: 0, max: 59, step: 1 }),
      numberField("seconds", "Seconds", 0, { min: 0, max: 59, step: 1 }),
      textField("startTime", "Start time", "09:00", { rows: 1, hint: "HH:MM" }),
    ],
    outputs: [
      integerOutput("totalSeconds", "Countdown length", "s"),
      textOutput("formatted", "Countdown length (readable)"),
      textOutput("endTime", "Ends at"),
      booleanOutput("crossesMidnight", "Crosses midnight"),
      listOutput("milestones", "Milestone alerts"),
    ],
    example: {},
    compute: (input) => {
      const hours = inputNumber(input, "hours");
      const minutes = inputNumber(input, "minutes");
      const seconds = inputNumber(input, "seconds");
      if (
        !Number.isInteger(hours) ||
        !Number.isInteger(minutes) ||
        !Number.isInteger(seconds)
      )
        throw new Error("Use whole hours, minutes and seconds.");
      const total = hours * 3600 + minutes * 60 + seconds;
      if (total <= 0) throw new Error("Set a countdown longer than zero.");
      const start = parseClock(inputString(input, "startTime"));
      const end = start + total;
      return {
        totalSeconds: total,
        formatted: formatDuration(total),
        endTime: formatClock(end, { seconds: false }),
        crossesMidnight: end >= 86_400,
        milestones: [75, 50, 25, 10].map(
          (pct) =>
            `${pct}% left (${formatDuration(Math.round((total * pct) / 100))} remaining)`,
        ),
      };
    },
  }),

  dailyCalculator({
    id: "alarm_clock",
    name: "Online Alarm Clock",
    slug: "alarm-clock",
    topic: "time",
    description:
      "Find the next alarm time, how long until it rings and how much sleep you would get. The page adds a live alarm clock.",
    keywords: ["alarm", "wake up", "clock"],
    formula: {
      id: "daily.alarm",
      expression: "next = first allowed day where alarm > now",
      assumptions: [
        "Uses the date and time you enter, not your device clock.",
        TIMER_DISCLAIMER,
      ],
    },
    fields: [
      textField("alarmTime", "Alarm time", "07:00", { rows: 1, hint: "HH:MM" }),
      textField("nowDate", "Current date", "2026-12-23", {
        rows: 1,
        hint: "YYYY-MM-DD",
      }),
      textField("nowTime", "Current time", "22:30", { rows: 1, hint: "HH:MM" }),
      selectField("repeat", "Repeat", "weekdays", [
        "once",
        "daily",
        "weekdays",
        "weekends",
      ]),
    ],
    outputs: [
      textOutput("nextLabel", "Next alarm"),
      integerOutput("minutesUntil", "Minutes until it rings", "min"),
      integerOutput("daysUntil", "Days until it rings"),
      textOutput("weekday", "Day"),
      integerOutput("sleepMinutes", "Possible sleep", "min"),
    ],
    example: {},
    compute: (input) => {
      const result = nextAlarm({
        alarmTime: inputString(input, "alarmTime"),
        nowDate: inputString(input, "nowDate"),
        nowTime: inputString(input, "nowTime"),
        repeat: inputString(input, "repeat") as
          "once" | "daily" | "weekdays" | "weekends",
      });
      return {
        nextLabel: result.nextLabel,
        minutesUntil: result.minutesUntil,
        daysUntil: result.daysUntil,
        weekday: result.weekday,
        sleepMinutes: result.sleepMinutes,
      };
    },
  }),

  dailyCalculator({
    id: "pomodoro_timer",
    name: "Pomodoro Timer",
    slug: "pomodoro-timer",
    topic: "time",
    description:
      "Plan a full Pomodoro session with short and long breaks, then see the exact schedule and finish time. The page runs the timer.",
    keywords: ["pomodoro", "focus", "timer"],
    formula: {
      id: "daily.pomodoro",
      expression: "total = cycles·work + shortBreaks·short + longBreaks·long",
      assumptions: [
        "A long break replaces the short break after each set of cycles.",
        TIMER_DISCLAIMER,
      ],
    },
    fields: [
      numberField("workMinutes", "Focus length (min)", 25, {
        min: 1,
        max: 180,
        step: 1,
      }),
      numberField("shortBreakMinutes", "Short break (min)", 5, {
        min: 0,
        max: 60,
        step: 1,
      }),
      numberField("longBreakMinutes", "Long break (min)", 15, {
        min: 0,
        max: 90,
        step: 1,
      }),
      numberField("cyclesBeforeLong", "Cycles before a long break", 4, {
        min: 1,
        max: 12,
        step: 1,
      }),
      numberField("totalWorkCycles", "Total focus cycles", 4, {
        min: 1,
        max: 50,
        step: 1,
      }),
      textField("startTime", "Start time", "09:00", { rows: 1, hint: "HH:MM" }),
    ],
    outputs: [
      integerOutput("focusMinutes", "Total focus", "min"),
      integerOutput("breakMinutes", "Total breaks", "min"),
      integerOutput("totalMinutes", "Session length", "min"),
      textOutput("endsAt", "Ends at"),
      listOutput("schedule", "Schedule"),
    ],
    example: {},
    compute: (input) => {
      const plan = pomodoroPlan({
        workMinutes: inputNumber(input, "workMinutes"),
        shortBreakMinutes: inputNumber(input, "shortBreakMinutes"),
        longBreakMinutes: inputNumber(input, "longBreakMinutes"),
        cyclesBeforeLong: inputNumber(input, "cyclesBeforeLong"),
        totalWorkCycles: inputNumber(input, "totalWorkCycles"),
      });
      const start = parseClock(inputString(input, "startTime"));
      return {
        focusMinutes: plan.focusMinutes,
        breakMinutes: plan.breakMinutes,
        totalMinutes: plan.totalMinutes,
        endsAt: formatClock(start + plan.totalMinutes * 60, { seconds: false }),
        schedule: plan.lines,
      };
    },
  }),

  dailyCalculator({
    id: "interval_timer",
    name: "Interval Timer",
    slug: "interval-timer",
    topic: "time",
    description:
      "Build a warm-up, work/rest rounds and cool-down plan with exact timings. The page runs it with sounds.",
    keywords: ["interval", "hiit", "circuit"],
    formula: {
      id: "daily.interval",
      expression: "total = warmup + rounds·work + (rounds−1)·rest + cooldown",
      assumptions: [
        "Rest follows every round except the last.",
        TIMER_DISCLAIMER,
      ],
    },
    fields: [
      numberField("rounds", "Rounds", 8, { min: 1, max: 100, step: 1 }),
      numberField("workSeconds", "Work (s)", 30, { min: 1, max: 600, step: 1 }),
      numberField("restSeconds", "Rest (s)", 15, { min: 0, max: 600, step: 1 }),
      numberField("warmupSeconds", "Warm-up (s)", 60, {
        min: 0,
        max: 900,
        step: 1,
      }),
      numberField("cooldownSeconds", "Cool-down (s)", 60, {
        min: 0,
        max: 900,
        step: 1,
      }),
    ],
    outputs: [
      integerOutput("totalSeconds", "Total time", "s"),
      textOutput("totalLabel", "Total time (readable)"),
      integerOutput("workSecondsTotal", "Total work", "s"),
      integerOutput("restSecondsTotal", "Total rest", "s"),
      listOutput("schedule", "Schedule"),
    ],
    example: {},
    compute: (input) => {
      const plan = intervalPlan({
        rounds: inputNumber(input, "rounds"),
        workSeconds: inputNumber(input, "workSeconds"),
        restSeconds: inputNumber(input, "restSeconds"),
        warmupSeconds: inputNumber(input, "warmupSeconds"),
        cooldownSeconds: inputNumber(input, "cooldownSeconds"),
      });
      return {
        totalSeconds: plan.totalSeconds,
        totalLabel: formatDuration(plan.totalSeconds),
        workSecondsTotal: plan.workSeconds,
        restSecondsTotal: plan.restSeconds,
        schedule: plan.lines,
      };
    },
  }),

  dailyCalculator({
    id: "multiple_timers",
    name: "Multiple Timers",
    slug: "multiple-timers",
    topic: "time",
    description:
      "Plan several named timers at once: total time, longest timer and the order they finish. The page runs them together.",
    keywords: ["multiple timers", "kitchen timers", "parallel"],
    formula: {
      id: "daily.multiple_timers",
      expression: "total = Σ timer(n)",
      assumptions: [
        "Timers run independently, so total is their sum while order is by duration.",
        TIMER_DISCLAIMER,
      ],
    },
    fields: [
      textField("timers", "Timers", "Pasta|10\nSauce|25\nBread|40", {
        hint: "One per line: label | minutes (or 5m, 1h30).",
      }),
    ],
    outputs: [
      integerOutput("timerCount", "Timers"),
      integerOutput("totalSeconds", "Combined time", "s"),
      textOutput("longestLabel", "Longest timer"),
      textOutput("shortestLabel", "Shortest timer"),
      listOutput("order", "Finish order"),
      listOutput("lines", "Timers"),
    ],
    example: {},
    compute: (input) => {
      const rows = parseRows(inputString(input, "timers"), {
        min: 2,
        max: 2,
        label: "Timers",
      });
      const plan = multiTimerPlan(
        rows.map(([label, duration]) => ({
          label: label!,
          seconds: parseDuration(duration!),
        })),
      );
      return {
        timerCount: rows.length,
        totalSeconds: plan.totalSeconds,
        longestLabel: formatDuration(plan.longestSeconds),
        shortestLabel: formatDuration(plan.shortestSeconds),
        order: plan.order.map((label, index) => `${index + 1}. ${label}`),
        lines: plan.lines,
      };
    },
  }),

  dailyCalculator({
    id: "world_clock",
    name: "World Clock",
    slug: "world-clock",
    topic: "time",
    description:
      "Check the local time in several IANA time zones at one instant, with DST-aware offsets. The page shows a live world clock.",
    keywords: ["world clock", "time zones", "dst"],
    formula: {
      id: "daily.world_clock",
      expression: "local = instant + zoneOffset(zone, instant)",
      assumptions: [
        "Offsets come from the browser's IANA time zone database and include daylight saving.",
      ],
    },
    fields: [
      textField("instant", "Date and time (UTC or ISO)", "2026-06-01T09:00Z", {
        rows: 1,
        hint: "ISO date-time, e.g. 2026-06-01T09:00Z.",
      }),
      textField(
        "zones",
        "Time zones",
        "America/New_York, Europe/London, Asia/Colombo",
        {
          hint: "IANA names separated by commas or lines.",
        },
      ),
    ],
    outputs: [
      integerOutput("zoneCount", "Time zones"),
      listOutput("lines", "Local times"),
      listOutput("offsets", "UTC offsets"),
      listOutput("businessHours", "Inside 9–17 local"),
    ],
    example: {},
    compute: (input) => {
      const zones = parseZones(inputString(input, "zones"));
      const times = worldClockTimes(inputString(input, "instant"), zones);
      return {
        zoneCount: times.length,
        lines: times.map(
          (entry) =>
            `${entry.zone}: ${entry.weekday} ${entry.time} (${entry.date})`,
        ),
        offsets: times.map((entry) => `${entry.zone}: ${entry.offsetLabel}`),
        businessHours: times
          .filter((entry) => entry.hour >= 9 && entry.hour < 17)
          .map((entry) => entry.zone),
      };
    },
  }),

  dailyCalculator({
    id: "fullscreen_digital_clock",
    name: "Fullscreen Digital Clock",
    slug: "fullscreen-digital-clock",
    topic: "time",
    description:
      "Format a digital clock for fullscreen display: 12/24-hour, seconds and AM/PM parts. The page adds a fullscreen clock.",
    keywords: ["digital clock", "fullscreen", "clock"],
    formula: {
      id: "daily.digital_clock",
      expression: "h:m:s from time of day; 12-hour uses ((h+11) mod 12)+1",
      assumptions: [
        "The clock is a display helper; your device clock supplies the live time.",
      ],
    },
    fields: [
      textField("time", "Time", "14:05:30", {
        rows: 1,
        hint: "HH:MM or HH:MM:SS",
      }),
      selectField("format", "Clock format", "24-hour", ["24-hour", "12-hour"]),
      booleanField("showSeconds", "Show seconds", true),
    ],
    outputs: [
      textOutput("label", "Clock display"),
      textOutput("hour", "Hour"),
      textOutput("minute", "Minute"),
      textOutput("second", "Second"),
      textOutput("meridiem", "AM / PM"),
    ],
    example: {},
    compute: (input) => {
      const parts = digitalClockParts(parseClock(inputString(input, "time")), {
        hour12: inputString(input, "format") === "12-hour",
        showSeconds: inputBoolean(input, "showSeconds"),
      });
      return parts;
    },
  }),

  dailyCalculator({
    id: "analog_clock",
    name: "Analog Clock",
    slug: "analog-clock",
    topic: "time",
    description:
      "See the exact hour, minute and second hand angles for any time. The page draws a live analog clock from them.",
    keywords: ["analog clock", "clock hands", "angles"],
    formula: {
      id: "daily.analog_clock",
      expression: "hour = (h mod 12)·30 + m·0.5; minute = m·6; second = s·6",
      assumptions: ["Angles are degrees clockwise from 12 o'clock."],
    },
    fields: [
      textField("time", "Time", "10:09:30", {
        rows: 1,
        hint: "HH:MM or HH:MM:SS",
      }),
    ],
    outputs: [
      numberOutput("hourAngle", "Hour hand", "°"),
      numberOutput("minuteAngle", "Minute hand", "°"),
      numberOutput("secondAngle", "Second hand", "°"),
      textOutput("label", "Time"),
    ],
    example: {},
    compute: (input) => {
      const seconds = parseClock(inputString(input, "time"));
      const angles = clockHandAngles(seconds);
      return {
        hourAngle: angles.hour,
        minuteAngle: angles.minute,
        secondAngle: angles.second,
        label: formatClock(seconds, { seconds: true, hour12: true }),
      };
    },
  }),

  dailyCalculator({
    id: "event_countdown",
    name: "Event Countdown",
    slug: "event-countdown",
    topic: "time",
    description:
      "Count the days, weeks and working days left until an event. The page shows live countdowns for several events.",
    keywords: ["countdown", "event", "days until"],
    formula: {
      id: "daily.event_countdown",
      expression: "days = to − from (calendar days)",
      assumptions: [
        "Working days are Monday–Friday and do not know your public holidays.",
        "Dates are calendar dates without time zones.",
      ],
    },
    fields: [
      textField("eventName", "Event name", "Holiday trip"),
      textField("eventDate", "Event date", "2027-06-01", {
        rows: 1,
        hint: "YYYY-MM-DD",
      }),
      textField("referenceDate", "Count from", "2026-12-23", {
        rows: 1,
        hint: "YYYY-MM-DD",
      }),
    ],
    outputs: [
      textOutput("label", "Countdown"),
      integerOutput("days", "Days"),
      integerOutput("weeks", "Full weeks"),
      integerOutput("weekdays", "Working days"),
      integerOutput("remainingDays", "Days after full weeks"),
      booleanOutput("passed", "Already passed"),
    ],
    example: {},
    compute: (input) => {
      const from = inputString(input, "referenceDate");
      const to = inputString(input, "eventDate");
      const days = daysBetween(from, to);
      const weeks = Math.trunc(days / 7);
      const weekdays = weekdaysBetween(from, to);
      return {
        label: `${inputString(input, "eventName")}: ${days} days`,
        days,
        weeks,
        weekdays,
        remainingDays: days - weeks * 7,
        passed: days < 0,
      };
    },
  }),

  dailyCalculator({
    id: "timezone_meeting_planner",
    name: "Time Zone Meeting Planner",
    slug: "timezone-meeting-planner",
    topic: "time",
    description:
      "Show a meeting in every participant's local time and find the hours when everyone is inside business hours.",
    keywords: ["time zone", "meeting planner", "overlap"],
    formula: {
      id: "daily.timezone_meeting",
      expression: "for each UTC hour: count zones where 9 ≤ local hour < 17",
      assumptions: [
        "Business hours default to 09:00–17:00 local on a Monday–Friday-independent basis.",
        "Zones come from the IANA database.",
      ],
    },
    fields: [
      textField("date", "Meeting date", "2026-06-01", {
        rows: 1,
        hint: "YYYY-MM-DD",
      }),
      textField("meetingTime", "Meeting time (UTC)", "14:00", {
        rows: 1,
        hint: "HH:MM",
      }),
      textField(
        "zones",
        "Participants",
        "New York|America/New_York\nLondon|Europe/London\nColombo|Asia/Colombo",
        {
          hint: "One per line: name | IANA zone.",
        },
      ),
    ],
    outputs: [
      listOutput("lines", "Local meeting times"),
      listOutput("outsideHours", "Outside 9–17 local"),
      listOutput("sharedWindows", "Shared business-hour windows"),
      textOutput("bestWindow", "Best overlap"),
    ],
    example: {},
    compute: (input) => {
      const rows = parseRows(inputString(input, "zones"), {
        min: 2,
        max: 2,
        label: "Participants",
        limit: 12,
      });
      const date = inputString(input, "date");
      const time = inputString(input, "meetingTime");
      const instant = new Date(
        Date.UTC(
          Number(date.slice(0, 4)),
          Number(date.slice(5, 7)) - 1,
          Number(date.slice(8, 10)),
          Math.floor(parseClock(time) / 3600),
          Math.floor((parseClock(time) % 3600) / 60),
        ),
      ).toISOString();
      const times = worldClockTimes(
        instant,
        rows.map((row) => row[1]!),
      );
      const overlap = meetingOverlap({
        dateIso: date,
        zones: rows.map((row) => row[1]!),
      });
      return {
        lines: times.map(
          (entry, index) =>
            `${rows[index]![0]}: ${entry.time} (${entry.date}) ${entry.offsetLabel}`,
        ),
        outsideHours: times
          .filter((entry) => entry.hour < 9 || entry.hour >= 17)
          .map((entry) => `${entry.zone} at ${entry.time}`),
        sharedWindows:
          overlap.windows.length > 0
            ? overlap.windows
            : ["No hour fits all zones"],
        bestWindow: overlap.bestWindow,
      };
    },
  }),

  dailyCalculator({
    id: "working_hours_tracker",
    name: "Working Hours Tracker",
    slug: "working-hours-tracker",
    topic: "time",
    description:
      "Track a week of shifts with breaks and see regular vs overtime hours. The page keeps a running local timesheet.",
    keywords: ["working hours", "overtime", "tracker"],
    formula: {
      id: "daily.working_hours",
      expression: "hours = (end − start − break) / 60",
      assumptions: [
        "An end time before the start time means an overnight shift.",
        "Overtime applies beyond the weekly threshold you set.",
      ],
    },
    fields: [
      textField(
        "entries",
        "Shifts",
        "Mon|09:00|17:30|30\nTue|09:00|18:00|45\nWed|08:30|16:30|30",
        {
          hint: "One per line: day | start | end | break minutes.",
        },
      ),
      numberField("overtimeThreshold", "Overtime after (hours/week)", 40, {
        min: 0,
        max: 168,
      }),
    ],
    outputs: [
      numberOutput("totalHours", "Total hours", "h"),
      numberOutput("regularHours", "Regular hours", "h"),
      numberOutput("overtimeHours", "Overtime hours", "h"),
      numberOutput("averageHours", "Average per shift", "h"),
      integerOutput("days", "Shifts"),
      listOutput("perDay", "Per shift"),
    ],
    example: {},
    compute: (input) => {
      const rows = parseRows(inputString(input, "entries"), {
        min: 3,
        max: 4,
        label: "Shifts",
        limit: 31,
      });
      const entries = rows.map((row, index) => ({
        label: row[0] || `Day ${index + 1}`,
        start: row[1]!,
        end: row[2]!,
        breakMinutes: row[3] ? Number(row[3]) : 0,
      }));
      const result = workingHoursTracker(
        entries,
        inputNumber(input, "overtimeThreshold"),
      );
      return {
        totalHours: result.totalHours,
        regularHours: result.regularHours,
        overtimeHours: result.overtimeHours,
        averageHours: result.averageHours,
        days: result.days,
        perDay: entries.map(
          (entry, index) => `${entry.label}: ${result.hours[index]} h`,
        ),
      };
    },
  }),

  dailyCalculator({
    id: "timesheet_calculator",
    name: "Timesheet Calculator",
    slug: "timesheet-calculator",
    topic: "time",
    description:
      "Turn hourly entries into regular pay, overtime pay and a total, with a currency label.",
    keywords: ["timesheet", "payroll", "overtime pay"],
    formula: {
      id: "daily.timesheet",
      expression: "pay = regular·rate + overtime·rate·multiplier",
      assumptions: [
        "Overtime is allocated in entry order after the threshold.",
        "Rates are entered by you; no employer rules are assumed.",
      ],
    },
    fields: [
      textField("entries", "Entries", "Mon|8\nTue|8.5\nWed|7\nThu|9", {
        hint: "One per line: label | hours.",
      }),
      numberField("hourlyRate", "Hourly rate", 25, {
        min: 0,
        max: 100000,
        step: 0.01,
      }),
      selectField("currency", "Currency", "USD", CURRENCIES),
      numberField("overtimeThreshold", "Overtime after (hours)", 40, {
        min: 0,
        max: 168,
      }),
      numberField("overtimeMultiplier", "Overtime multiplier", 1.5, {
        min: 1,
        max: 3,
        step: 0.25,
      }),
    ],
    outputs: [
      numberOutput("regularHours", "Regular hours", "h"),
      numberOutput("overtimeHours", "Overtime hours", "h"),
      moneyOutput("regularPay", "Regular pay"),
      moneyOutput("overtimePay", "Overtime pay"),
      moneyOutput("totalPay", "Total pay"),
      listOutput("perEntry", "Per entry"),
    ],
    example: {},
    compute: (input) => {
      const rows = parseRows(inputString(input, "entries"), {
        min: 2,
        max: 2,
        label: "Entries",
        limit: 100,
      });
      const result = timesheetPay({
        entries: rows.map(([label, hours]) => ({
          label: label!,
          hours: Number(hours),
        })),
        hourlyRate: inputNumber(input, "hourlyRate"),
        overtimeThreshold: inputNumber(input, "overtimeThreshold"),
        overtimeMultiplier: inputNumber(input, "overtimeMultiplier"),
      });
      return {
        regularHours: result.regularHours,
        overtimeHours: result.overtimeHours,
        regularPay: result.regularPay,
        overtimePay: result.overtimePay,
        totalPay: result.totalPay,
        perEntry: result.perEntry.map(
          (entry) => `${entry.label}: ${entry.hours} h → ${entry.pay}`,
        ),
      };
    },
  }),

  dailyCalculator({
    id: "lap_timer",
    name: "Lap Timer",
    slug: "lap-timer",
    topic: "time",
    description:
      "Turn cumulative lap times into splits, paces per kilometre and consistency. The page adds a live lap timer.",
    keywords: ["lap", "running", "pace"],
    formula: {
      id: "daily.lap_timer",
      expression: "pace = lapSeconds / lapDistance",
      assumptions: ["Every lap covers the same distance.", TIMER_DISCLAIMER],
    },
    fields: [
      textField("laps", "Lap timestamps", "05:00, 10:10, 15:05, 20:30", {
        hint: "Cumulative times (mm:ss or h:mm:ss), one per line or comma separated.",
      }),
      numberField("lapDistance", "Distance per lap", 1, {
        min: 0.01,
        max: 100,
        step: 0.01,
      }),
      selectField("distanceUnit", "Distance unit", "km", ["km", "mi"]),
    ],
    outputs: [
      integerOutput("lapCount", "Laps"),
      numberOutput("totalSeconds", "Total time", "s"),
      textOutput("totalLabel", "Total (readable)"),
      numberOutput("bestPace", "Best pace", "s per lap"),
      numberOutput("averagePace", "Average pace", "s per lap"),
      percentOutput("consistencyPct", "Consistency"),
      listOutput("paces", "Pace per lap"),
    ],
    example: {},
    compute: (input) => {
      const laps = parseLapList(inputString(input, "laps"));
      const distance = inputNumber(input, "lapDistance");
      const stats = lapStats(laps);
      const pace = lapPaces(laps, distance);
      const unit = inputString(input, "distanceUnit");
      return {
        lapCount: stats.laps.length,
        totalSeconds: stats.total,
        totalLabel: formatDuration(stats.total),
        bestPace: pace.bestPace,
        averagePace: pace.averagePace,
        consistencyPct: stats.consistencyPct,
        paces: pace.paces.map(
          (seconds, index) =>
            `Lap ${index + 1}: ${formatDuration(seconds)} / ${distance} ${unit}`,
        ),
      };
    },
  }),

  dailyCalculator({
    id: "presentation_timer",
    name: "Presentation Timer",
    slug: "presentation-timer",
    topic: "time",
    description:
      "Split a talk across agenda items, see whether the plan fits and get a running order with start and end times.",
    keywords: ["presentation", "speaking", "agenda"],
    formula: {
      id: "daily.presentation",
      expression: "remaining = total − Σ agenda minutes",
      assumptions: [
        "Each item gets the minutes you assign; the per-slide budget is an even split.",
        TIMER_DISCLAIMER,
      ],
    },
    fields: [
      numberField("totalMinutes", "Total time available", 20, {
        min: 1,
        max: 480,
      }),
      textField("agenda", "Agenda", "Intro|2\nDemo|8\nQuestions|5", {
        hint: "One per line: topic | minutes.",
      }),
    ],
    outputs: [
      integerOutput("allocatedMinutes", "Allocated", "min"),
      numberOutput("differenceMinutes", "Time left", "min"),
      booleanOutput("overtime", "Over the limit"),
      integerOutput("perSlideSeconds", "Average per item", "s"),
      listOutput("slides", "Running order"),
    ],
    example: {},
    compute: (input) => {
      const rows = parseRows(inputString(input, "agenda"), {
        min: 2,
        max: 2,
        label: "Agenda",
        limit: 100,
      });
      const result = presentationTiming({
        totalMinutes: inputNumber(input, "totalMinutes"),
        slides: rows.map(([topic, minutes]) => ({
          topic: topic!,
          minutes: Number(minutes),
        })),
      });
      return {
        allocatedMinutes: result.allocatedMinutes,
        differenceMinutes: result.differenceMinutes,
        overtime: result.overtime,
        perSlideSeconds: result.perSlideSeconds,
        slides: result.lines,
      };
    },
  }),
];
