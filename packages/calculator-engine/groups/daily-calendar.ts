import { inputNumber, inputString } from "../core/spec.ts";
import {
  buildIcsEvent,
  daysBetween,
  freeBlocks,
  guestListSummary,
  holidayCalendar,
  meetingSlots,
  monthGrid,
  monthLabel,
  nextAnnualOccurrence,
  parseIsoDate,
  recurrenceDates,
  sharedAvailability,
  weekdayName,
  type RecurrenceFrequency,
} from "../daily/index.ts";
import { eventTimeline } from "../daily/planning.ts";
import {
  booleanOutput,
  dailyCalculator,
  integerOutput,
  listOutput,
  numberField,
  numberOutput,
  selectField,
  textField,
  textOutput,
} from "./daily-shared.ts";

const WEEKDAY_LOOKUP = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function parseWeekdayList(raw: string): number[] {
  return raw
    .split(/[\n,;/]+/)
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => {
      const index = WEEKDAY_LOOKUP.findIndex(
        (day) => day.toLowerCase() === part.toLowerCase().slice(0, 3),
      );
      if (index < 0) throw new Error(`“${part}” is not a weekday.`);
      return index;
    });
}

export const dailyCalendarSpecs = [
  dailyCalculator({
    id: "interactive_calendar",
    name: "Interactive Calendar",
    slug: "interactive-calendar",
    topic: "calendar",
    description:
      "Build a real month grid with weekday headers and place events on their dates. The page renders a clickable calendar.",
    keywords: ["calendar", "month view", "events"],
    formula: {
      id: "daily.calendar_grid",
      expression: "week = floor((lead + day − 1) / 7)",
      assumptions: [
        "The grid always contains whole weeks.",
        "Events must fall inside the chosen month.",
      ],
    },
    fields: [
      textField("month", "Month", "2026-12", { rows: 1, hint: "YYYY-MM" }),
      selectField("weekStart", "Week starts on", "Monday", [
        "Monday",
        "Sunday",
      ]),
      textField(
        "events",
        "Events",
        "2026-12-24|Family dinner\n2026-12-31|New Year prep",
        {
          hint: "One per line: YYYY-MM-DD | event.",
        },
      ),
    ],
    outputs: [
      textOutput("monthLabel", "Month"),
      integerOutput("weekCount", "Weeks"),
      integerOutput("eventCount", "Events"),
      integerOutput("daysWithEvents", "Days with events"),
      listOutput("headers", "Weekday headers"),
      listOutput("eventLines", "Events by date"),
    ],
    example: {},
    compute: (input) => {
      const month = inputString(input, "month");
      const firstDay = inputString(input, "weekStart") === "Sunday" ? 0 : 1;
      const grid = monthGrid(month, firstDay);
      const events = inputString(input, "events")
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean)
        .map((line) => {
          const [date, title] = line.split("|").map((cell) => cell.trim());
          if (!date || !title)
            throw new Error("Each event needs “YYYY-MM-DD | title”.");
          if (!date.startsWith(month))
            throw new Error(`“${title}” is outside ${month}.`);
          return { date, title };
        });
      const daysWithEvents = new Set(events.map((event) => event.date)).size;
      return {
        monthLabel: monthLabel(month),
        weekCount: grid.weeks.length,
        eventCount: events.length,
        daysWithEvents,
        headers: grid.headers,
        eventLines: events
          .sort((a, b) => a.date.localeCompare(b.date))
          .map(
            (event) =>
              `${event.date} (${weekdayName(event.date)}): ${event.title}`,
          ),
      };
    },
  }),

  dailyCalculator({
    id: "birthday_tracker",
    name: "Birthday Tracker",
    slug: "birthday-tracker",
    topic: "calendar",
    description:
      "Find each person's next birthday, the age they turn and how many days away it is, with upcoming reminders.",
    keywords: ["birthday", "reminder", "age"],
    formula: {
      id: "daily.birthdays",
      expression: "next = first birthday on or after today",
      assumptions: [
        "February 29 birthdays are treated as February 28 in common years.",
        "Dates are calendar dates without time zones.",
      ],
    },
    fields: [
      textField("today", "Today", "2026-12-23", {
        rows: 1,
        hint: "YYYY-MM-DD",
      }),
      textField(
        "people",
        "People",
        "Maya|1994-03-02\nSam|1988-12-28\nAli|2001-07-14",
        {
          hint: "One per line: name | YYYY-MM-DD.",
        },
      ),
      numberField("leadDays", "Remind me within (days)", 30, {
        min: 1,
        max: 365,
      }),
    ],
    outputs: [
      integerOutput("peopleCount", "People"),
      textOutput("nextUp", "Next birthday"),
      listOutput("upcoming", "Upcoming within lead time"),
      listOutput("lines", "All birthdays"),
    ],
    example: {},
    compute: (input) => {
      const today = inputString(input, "today");
      parseIsoDate(today);
      const lead = inputNumber(input, "leadDays");
      const rows = inputString(input, "people")
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean)
        .map((line) => {
          const [name, date] = line.split("|").map((cell) => cell.trim());
          if (!name || !date)
            throw new Error("Each person needs “name | birth date”.");
          const next = nextAnnualOccurrence(date, today);
          return { name, ...next };
        })
        .sort((a, b) => a.daysUntil - b.daysUntil);
      return {
        peopleCount: rows.length,
        nextUp: rows[0]
          ? `${rows[0].name} in ${rows[0].daysUntil} days (turns ${rows[0].turning})`
          : "No birthdays",
        upcoming: rows
          .filter((row) => row.daysUntil <= lead)
          .map(
            (row) =>
              `${row.name}: ${row.nextDate} (turns ${row.turning}, ${row.daysUntil} days)`,
          ),
        lines: rows.map(
          (row) =>
            `${row.name}: ${row.nextDate} · turns ${row.turning} · in ${row.daysUntil} days`,
        ),
      };
    },
  }),

  dailyCalculator({
    id: "anniversary_tracker",
    name: "Anniversary Tracker",
    slug: "anniversary-tracker",
    topic: "calendar",
    description:
      "Track anniversaries, the years being marked and days until the next one.",
    keywords: ["anniversary", "years", "reminder"],
    formula: {
      id: "daily.anniversaries",
      expression: "years = nextYear − startYear",
      assumptions: ["Dates are calendar dates without time zones."],
    },
    fields: [
      textField("today", "Today", "2026-12-23", {
        rows: 1,
        hint: "YYYY-MM-DD",
      }),
      textField(
        "entries",
        "Anniversaries",
        "Wedding|2018-12-28\nFirst date|2015-06-12\nMove-in|2022-12-31",
        {
          hint: "One per line: label | YYYY-MM-DD.",
        },
      ),
    ],
    outputs: [
      textOutput("nextUp", "Next anniversary"),
      listOutput("upcoming", "Within 60 days"),
      listOutput("lines", "All anniversaries"),
    ],
    example: {},
    compute: (input) => {
      const today = inputString(input, "today");
      parseIsoDate(today);
      const rows = inputString(input, "entries")
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean)
        .map((line) => {
          const [label, date] = line.split("|").map((cell) => cell.trim());
          if (!label || !date)
            throw new Error("Each anniversary needs “label | date”.");
          const next = nextAnnualOccurrence(date, today);
          return { label, ...next };
        })
        .sort((a, b) => a.daysUntil - b.daysUntil);
      return {
        nextUp: rows[0]
          ? `${rows[0].label} in ${rows[0].daysUntil} days (${rows[0].years} years)`
          : "None",
        upcoming: rows
          .filter((row) => row.daysUntil <= 60)
          .map(
            (row) =>
              `${row.label}: ${row.nextDate} · ${row.years} years · ${row.daysUntil} days`,
          ),
        lines: rows.map(
          (row) =>
            `${row.label}: ${row.nextDate} · ${row.years} years · in ${row.daysUntil} days`,
        ),
      };
    },
  }),

  dailyCalculator({
    id: "event_planner",
    name: "Event Planner",
    slug: "event-planner",
    topic: "calendar",
    description:
      "Plan an event with a countdown, a preparation timeline, checklist progress and a per-guest budget.",
    keywords: ["event", "party planning", "timeline"],
    formula: {
      id: "daily.event_planner",
      expression: "perGuest = budget / guests; progress = done / tasks",
      assumptions: [
        "The timeline uses fixed pre-event offsets.",
        "Budgets are yours; no vendor prices are assumed.",
      ],
    },
    fields: [
      textField("eventName", "Event name", "Birthday party"),
      textField("eventDate", "Event date", "2027-01-16", {
        rows: 1,
        hint: "YYYY-MM-DD",
      }),
      textField("today", "Today", "2026-12-23", {
        rows: 1,
        hint: "YYYY-MM-DD",
      }),
      textField("startTime", "Start time", "18:00", { rows: 1, hint: "HH:MM" }),
      numberField("durationHours", "Duration (hours)", 4, {
        min: 0.5,
        max: 24,
        step: 0.5,
      }),
      numberField("guestCount", "Guests", 20, { min: 1, max: 500 }),
      numberField("budget", "Budget", 400, { min: 0, max: 1e9 }),
      textField(
        "checklist",
        "Checklist",
        "Book venue|yes\nSend invites|yes\nOrder cake|no\nPlaylist|no",
        {
          hint: "One per line: task | done (yes/no).",
        },
      ),
    ],
    outputs: [
      integerOutput("daysUntil", "Days until the event"),
      numberOutput("perGuest", "Budget per guest"),
      integerOutput("tasksDone", "Tasks done"),
      integerOutput("tasksLeft", "Tasks left"),
      listOutput("timeline", "Preparation timeline"),
      listOutput("nextTasks", "Next tasks"),
    ],
    example: {},
    compute: (input) => {
      const date = inputString(input, "eventDate");
      const today = inputString(input, "today");
      const days = daysBetween(today, date);
      const guests = inputNumber(input, "guestCount");
      if (!(guests > 0)) throw new Error("Guests must be at least 1.");
      const tasks = inputString(input, "checklist")
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean)
        .map((line) => {
          const [title, done] = line.split("|").map((cell) => cell.trim());
          if (!title) throw new Error("Each checklist line needs a task.");
          return { title, done: (done ?? "no").toLowerCase().startsWith("y") };
        });
      const start = inputString(input, "startTime");
      const timeline = eventTimeline({
        eventDate: date,
        startTime: start,
        durationMinutes: Math.round(inputNumber(input, "durationHours") * 60),
      });
      return {
        daysUntil: days,
        perGuest:
          Math.round((inputNumber(input, "budget") / guests) * 100) / 100,
        tasksDone: tasks.filter((task) => task.done).length,
        tasksLeft: tasks.filter((task) => !task.done).length,
        timeline: timeline.lines,
        nextTasks: tasks
          .filter((task) => !task.done)
          .slice(0, 5)
          .map((task) => task.title),
      };
    },
  }),

  dailyCalculator({
    id: "holiday_calendar",
    name: "Holiday Calendar",
    slug: "holiday-calendar",
    topic: "calendar",
    description:
      "List United States federal holidays by statutory rule for any year, with observed dates and long weekends, plus your own holidays.",
    keywords: ["holidays", "calendar", "long weekend"],
    formula: {
      id: "daily.holidays",
      expression:
        "nth weekday of month / fixed date, with observed-date shifts",
      assumptions: [
        "US federal holidays follow 5 U.S.C. § 6103 rules and are computed, not fetched.",
        "Other regions are entered as custom holidays; no other country's dataset is invented.",
      ],
    },
    fields: [
      numberField("year", "Year", 2027, { min: 1970, max: 2100, step: 1 }),
      textField("today", "Today", "2026-12-23", {
        rows: 1,
        hint: "YYYY-MM-DD",
      }),
      textField("custom", "Custom holidays", "2027-01-03|Family day", {
        hint: "Optional, one per line: YYYY-MM-DD | name.",
      }),
    ],
    outputs: [
      integerOutput("holidayCount", "Holidays"),
      textOutput("nextHoliday", "Next holiday"),
      listOutput("longWeekends", "Long weekends"),
      listOutput("lines", "Holiday list"),
    ],
    example: {},
    compute: (input) => {
      const custom = inputString(input, "custom")
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean)
        .map((line) => {
          const [date, name] = line.split("|").map((cell) => cell.trim());
          if (!date || !name)
            throw new Error("Custom holidays need “YYYY-MM-DD | name”.");
          return { date, name };
        });
      const result = holidayCalendar({
        year: inputNumber(input, "year"),
        today: inputString(input, "today"),
        custom,
      });
      return {
        holidayCount: result.count,
        nextHoliday: result.nextHoliday,
        longWeekends: result.longWeekends,
        lines: result.holidays.map(
          (holiday) =>
            `${holiday.date} (${holiday.weekday}) ${holiday.name}${holiday.observed && holiday.observed !== holiday.date ? ` · observed ${holiday.observed}` : ""}`,
        ),
      };
    },
  }),

  dailyCalculator({
    id: "recurring_event_planner",
    name: "Recurring Event Planner",
    slug: "recurring-event-planner",
    topic: "calendar",
    description:
      "Expand a repeating event into real dates: daily, weekly (with chosen weekdays), monthly or yearly, with an end count or date.",
    keywords: ["recurring", "repeat", "schedule"],
    formula: {
      id: "daily.recurrence",
      expression: "date(n) = start + n·interval (by frequency)",
      assumptions: [
        "Monthly repeats clamp to the last day of shorter months.",
        "At most 500 occurrences are returned.",
      ],
    },
    fields: [
      textField("startDate", "Starts", "2026-12-21", {
        rows: 1,
        hint: "YYYY-MM-DD",
      }),
      selectField("frequency", "Repeats", "weekly", [
        "daily",
        "weekly",
        "monthly",
        "yearly",
      ]),
      numberField("interval", "Every", 1, { min: 1, max: 99, step: 1 }),
      numberField("count", "Occurrences", 10, { min: 1, max: 500, step: 1 }),
      textField("weekdays", "Weekly on", "Mon, Wed, Fri", {
        rows: 1,
        hint: "Only for weekly repeats; leave blank to repeat on the start weekday.",
      }),
    ],
    outputs: [
      integerOutput("occurrenceCount", "Occurrences"),
      textOutput("firstDate", "First"),
      textOutput("lastDate", "Last"),
      integerOutput("spanDays", "Span in days"),
      listOutput("dates", "Dates"),
    ],
    example: {},
    compute: (input) => {
      const frequency = inputString(input, "frequency") as RecurrenceFrequency;
      const weekdays =
        frequency === "weekly" && inputString(input, "weekdays").trim()
          ? parseWeekdayList(inputString(input, "weekdays"))
          : undefined;
      const dates = recurrenceDates({
        start: inputString(input, "startDate"),
        frequency,
        interval: inputNumber(input, "interval"),
        count: inputNumber(input, "count"),
        ...(weekdays ? { weekdays } : {}),
      });
      return {
        occurrenceCount: dates.length,
        firstDate: dates[0] ?? "None",
        lastDate: dates[dates.length - 1] ?? "None",
        spanDays:
          dates.length > 1
            ? daysBetween(dates[0]!, dates[dates.length - 1]!)
            : 0,
        dates,
      };
    },
  }),

  dailyCalculator({
    id: "meeting_scheduler",
    name: "Meeting Scheduler",
    slug: "meeting-scheduler",
    topic: "calendar",
    description:
      "Enter each attendee's available window and a meeting length to get the shared window and valid start times.",
    keywords: ["meeting", "scheduler", "availability"],
    formula: {
      id: "daily.meeting",
      expression:
        "shared = [max(starts), min(ends)]; slots = shared window / step",
      assumptions: [
        "All times are on the same day and the same local clock.",
        "Everyone is available for their whole window.",
      ],
    },
    fields: [
      textField(
        "attendees",
        "Attendees",
        "Ana|09:00-12:00\nBen|10:00-15:00\nCy|10:30-13:00",
        {
          hint: "One per line: name | start-end.",
        },
      ),
      numberField("durationMinutes", "Meeting length", 45, {
        min: 5,
        max: 720,
        step: 5,
      }),
      numberField("stepMinutes", "Start-time step", 15, {
        min: 5,
        max: 60,
        step: 5,
      }),
    ],
    outputs: [
      textOutput("sharedWindow", "Shared window"),
      integerOutput("sharedMinutes", "Shared minutes", "min"),
      integerOutput("slotCount", "Possible start times"),
      listOutput("slots", "Start times"),
    ],
    example: {},
    compute: (input) => {
      const attendees = inputString(input, "attendees")
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean)
        .map((line) => {
          const [name, range] = line.split("|").map((cell) => cell.trim());
          const [start, end] = (range ?? "")
            .split("-")
            .map((cell) => cell.trim());
          if (!name || !start || !end)
            throw new Error("Each attendee needs “name | start-end”.");
          return { name, start, end };
        });
      const shared = sharedAvailability(attendees);
      const slots = meetingSlots({
        attendees,
        durationMinutes: inputNumber(input, "durationMinutes"),
        incrementMinutes: inputNumber(input, "stepMinutes"),
      });
      return {
        sharedWindow: shared.windows[0] ?? "No common window",
        sharedMinutes: shared.totalMinutes,
        slotCount: slots.length,
        slots,
      };
    },
  }),

  dailyCalculator({
    id: "availability_planner",
    name: "Availability Planner",
    slug: "availability-planner",
    topic: "calendar",
    description:
      "Subtract busy blocks from your working hours to get free windows, free minutes and the longest free block.",
    keywords: ["availability", "free time", "calendar"],
    formula: {
      id: "daily.availability",
      expression: "free = working hours − merged busy blocks",
      assumptions: [
        "Busy blocks that overlap are merged.",
        "The work window is on one day.",
      ],
    },
    fields: [
      textField("date", "Date", "2026-12-23", { rows: 1, hint: "YYYY-MM-DD" }),
      textField("workStart", "Working from", "09:00", {
        rows: 1,
        hint: "HH:MM",
      }),
      textField("workEnd", "Working until", "17:30", {
        rows: 1,
        hint: "HH:MM",
      }),
      textField(
        "busy",
        "Busy blocks",
        "Standup|09:30-10:00\nClient call|11:00-12:30\nFocus|14:00-15:30",
        {
          hint: "One per line: label | start-end.",
        },
      ),
    ],
    outputs: [
      integerOutput("freeMinutes", "Free minutes", "min"),
      integerOutput("busyMinutes", "Busy minutes", "min"),
      textOutput("longestBlock", "Longest free block"),
      integerOutput("freeBlockCount", "Free blocks"),
      listOutput("freeBlocks", "Free windows"),
    ],
    example: {},
    compute: (input) => {
      parseIsoDate(inputString(input, "date"));
      const busy = inputString(input, "busy")
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean)
        .map((line) => {
          const [label, range] = line.split("|").map((cell) => cell.trim());
          const [start, end] = (range ?? "")
            .split("-")
            .map((cell) => cell.trim());
          if (!start || !end)
            throw new Error("Each busy block needs “label | start-end”.");
          return { label, start, end };
        });
      const result = freeBlocks({
        workStart: inputString(input, "workStart"),
        workEnd: inputString(input, "workEnd"),
        busy,
      });
      const longest = [...result.blocks].sort((a, b) => {
        const length = (block: string) => {
          const [start, end] = block.split("–");
          const toMin = (value: string) =>
            Number(value.split(":")[0]) * 60 + Number(value.split(":")[1]);
          return toMin(end!) - toMin(start!);
        };
        return length(b) - length(a);
      })[0];
      return {
        freeMinutes: result.freeMinutes,
        busyMinutes: result.busyMinutes,
        longestBlock: longest ?? "None",
        freeBlockCount: result.blocks.length,
        freeBlocks: result.blocks,
      };
    },
  }),

  dailyCalculator({
    id: "calendar_event_file_builder",
    name: "Calendar Event File Builder",
    slug: "calendar-event-file-builder",
    topic: "calendar",
    description:
      "Build a valid .ics calendar file for one event, with a UID, UTC times resolved from your time zone and folded lines.",
    keywords: ["ics", "calendar file", "export event"],
    formula: {
      id: "daily.ics_event",
      expression: "DTSTART = zonedWallTime → UTC; DTEND = DTSTART + duration",
      assumptions: [
        "Times are converted from the chosen IANA zone to UTC, so daylight saving is handled.",
        "The file imports into any standard calendar app; this tool does not send invitations.",
      ],
    },
    fields: [
      textField("title", "Event title", "Dentist appointment"),
      textField("date", "Date", "2027-01-05", { rows: 1, hint: "YYYY-MM-DD" }),
      textField("startTime", "Start", "09:30", { rows: 1, hint: "HH:MM" }),
      textField("endTime", "End", "10:15", {
        rows: 1,
        hint: "HH:MM (leave blank to use duration)",
      }),
      numberField("durationMinutes", "Duration if no end", 45, {
        min: 1,
        max: 1440,
      }),
      textField("timeZone", "Time zone", "Europe/London", {
        rows: 1,
        hint: "IANA zone, e.g. America/New_York",
      }),
      textField("location", "Location", "Clinic, 12 High Street"),
      textField("description", "Description", "Bring insurance card.", {
        rows: 3,
      }),
    ],
    outputs: [
      textOutput("uid", "Event UID"),
      integerOutput("durationMinutes", "Duration", "min"),
      textOutput("startUtc", "Starts (UTC)"),
      textOutput("endUtc", "Ends (UTC)"),
      textOutput("ics", "ICS file contents"),
    ],
    example: {},
    compute: (input) => {
      const endTime = inputString(input, "endTime").trim();
      const result = buildIcsEvent({
        title: inputString(input, "title"),
        date: inputString(input, "date"),
        startTime: inputString(input, "startTime"),
        ...(endTime
          ? { endTime }
          : { durationMinutes: inputNumber(input, "durationMinutes") }),
        timeZone: inputString(input, "timeZone"),
        location: inputString(input, "location"),
        description: inputString(input, "description"),
      });
      return {
        uid: result.uid,
        durationMinutes: result.durationMinutes,
        startUtc: result.startUtc,
        endUtc: result.endUtc,
        ics: result.ics,
      };
    },
  }),

  dailyCalculator({
    id: "event_guest_list_manager",
    name: "Event Guest List Manager",
    slug: "event-guest-list-manager",
    topic: "calendar",
    description:
      "Manage RSVPs by party size and dietary needs, and see whether the guest list fits the venue.",
    keywords: ["guest list", "rsvp", "event"],
    formula: {
      id: "daily.guest_list",
      expression: "seats = Σ party size of confirmed guests",
      assumptions: [
        "Only confirmed guests count toward seats.",
        "Dietary needs are user-entered, not inferred.",
      ],
    },
    fields: [
      textField(
        "guests",
        "Guests",
        "Maya|confirmed|2|vegetarian\nSam|confirmed|1|\nAli|pending|2|halal\nJo|declined|2|",
        {
          hint: "One per line: name | status | party size | dietary need.",
        },
      ),
      numberField("capacity", "Venue capacity", 30, { min: 0, max: 5000 }),
    ],
    outputs: [
      integerOutput("confirmed", "Confirmed parties"),
      integerOutput("pending", "Pending"),
      integerOutput("declined", "Declined"),
      integerOutput("seatsUsed", "Seats used"),
      integerOutput("seatsLeft", "Seats left"),
      booleanOutput("overCapacity", "Over capacity"),
      listOutput("dietary", "Dietary needs"),
    ],
    example: {},
    compute: (input) => {
      const guests = inputString(input, "guests")
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean)
        .map((line) => {
          const [name, status, party, dietary] = line
            .split("|")
            .map((cell) => cell.trim());
          if (!name) throw new Error("Every guest needs a name.");
          return {
            name,
            status: status ?? "pending",
            partySize: party ? Number(party) : 1,
            dietary: dietary ?? "",
          };
        });
      const result = guestListSummary({
        guests,
        capacity: inputNumber(input, "capacity"),
      });
      return {
        confirmed: result.confirmed,
        pending: result.pending,
        declined: result.declined,
        seatsUsed: result.seatsUsed,
        seatsLeft: result.seatsLeft ?? 0,
        overCapacity: result.overCapacity,
        dietary: result.dietary.map((entry) => `${entry.diet}: ${entry.count}`),
      };
    },
  }),
];
