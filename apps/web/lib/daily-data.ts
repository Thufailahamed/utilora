/**
 * Per-tool configuration for the Daily interactive workspace.
 *
 * This module is imported by client components only. The `compute`-style
 * callbacks are pure functions from `@utilora/calculator-engine/daily`, so the
 * interactive panels and the published registry tools share one engine.
 */
import {
  expiryStatus,
  fuelCost,
  groupSettlement,
  lapStats,
  mealCost,
  multiTimerPlan,
  parkingCost,
  pickActivities,
  priorityRanking,
  productComparison,
  purchaseTco,
  secretSanta,
  subscriptionSummary,
  unitPriceComparison,
  weightedMatrix,
  type DailyRecord,
} from "@utilora/calculator-engine/daily";

export type DailyFieldType =
  "text" | "number" | "date" | "time" | "select" | "checkbox";

export type DailyItemField = {
  key: string;
  label: string;
  type: DailyFieldType;
  options?: string[];
  min?: number;
  max?: number;
  step?: number;
  placeholder?: string;
  /** For date fields: show “in N days”. */
  countdown?: boolean;
};

export type DailyDerived = {
  key: string;
  label: string;
  unit?: string;
  compute: (item: DailyRecord) => number | string;
};

export type DailyMetric = {
  id: string;
  label: string;
  kind: "count" | "done" | "sum" | "average";
  field?: string;
  unit?: string;
};

export type DailyPreset = {
  id: string;
  label: string;
  items: Record<string, string | number | boolean>[];
};

export type DailyCollectionConfig = {
  itemName: string;
  primaryField: string;
  fields: DailyItemField[];
  doneField?: string;
  categoryField?: string;
  groupBy?: string;
  sortOptions?: { key: string; label: string }[];
  derived?: DailyDerived[];
  metrics?: DailyMetric[];
  presets?: DailyPreset[];
  emptyHint: string;
  rank?: (items: DailyRecord[]) => { label: string; detail?: string }[];
  rankTitle?: string;
  action?: {
    label: string;
    run: (items: DailyRecord[]) => string[];
    minItems?: number;
  };
  exportIcs?: {
    titleField: string;
    dateField: string;
    startField: string;
    endField?: string;
  };
};

export type DailyTimerConfig = {
  mode:
    | "stopwatch"
    | "countdown"
    | "alarm"
    | "pomodoro"
    | "interval"
    | "multi"
    | "lap"
    | "presentation"
    | "kitchen";
  presets?: number[];
  work?: number;
  shortBreak?: number;
  longBreak?: number;
  cycles?: number;
  rounds?: number;
  rest?: number;
};

export type DailyClockConfig = {
  mode: "digital" | "analog" | "world" | "meeting";
  hour12?: boolean;
};

export type DailyCalendarConfig = {
  title: string;
  categories: string[];
};

export type DailyMatrixConfig = {
  mode: "weighted" | "priority" | "pairwise";
  criteriaLabel: string;
};

export type DailyWorkspaceConfig = {
  kind: "timer" | "clock" | "collection" | "calendar" | "matrix" | "none";
  timer?: DailyTimerConfig;
  clock?: DailyClockConfig;
  collection?: DailyCollectionConfig;
  calendar?: DailyCalendarConfig;
  matrix?: DailyMatrixConfig;
};

/* ---------------------------------- helpers --------------------------------- */

const f = (
  key: string,
  label: string,
  type: DailyFieldType,
  extra: Partial<DailyItemField> = {},
): DailyItemField => ({ key, label, type, ...extra });
const text = (
  key: string,
  label: string,
  extra: Partial<DailyItemField> = {},
) => f(key, label, "text", extra);
const num = (key: string, label: string, extra: Partial<DailyItemField> = {}) =>
  f(key, label, "number", extra);
const date = (key: string, label: string, countdown = false) =>
  f(key, label, "date", countdown ? { countdown } : {});
const time = (key: string, label: string) => f(key, label, "time");
const sel = (
  key: string,
  label: string,
  options: string[],
  extra: Partial<DailyItemField> = {},
) => f(key, label, "select", { options, ...extra });
const check = (key: string, label: string) => f(key, label, "checkbox");

function col(
  itemName: string,
  primaryField: string,
  fields: DailyItemField[],
  extra: Partial<DailyCollectionConfig> = {},
): DailyWorkspaceConfig {
  return {
    kind: "collection",
    collection: {
      itemName,
      primaryField,
      fields,
      emptyHint: `Nothing saved yet. Add your first ${itemName} — it stays on this device.`,
      ...extra,
    },
  };
}

const timer = (config: DailyTimerConfig): DailyWorkspaceConfig => ({
  kind: "timer",
  timer: config,
});
const clock = (config: DailyClockConfig): DailyWorkspaceConfig => ({
  kind: "clock",
  clock: config,
});
const none: DailyWorkspaceConfig = { kind: "none" };

function minutesBetween(start: unknown, end: unknown): number {
  if (typeof start !== "string" || typeof end !== "string" || !start || !end)
    return 0;
  const toMinutes = (value: string) => {
    const [hours, minutes] = value.split(":").map(Number);
    return (hours ?? 0) * 60 + (minutes ?? 0);
  };
  let diff = toMinutes(end) - toMinutes(start);
  if (diff < 0) diff += 24 * 60;
  return diff;
}

const WEEKDAYS = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
];

/* ------------------------------ configurations ------------------------------ */

export const DAILY_WORKSPACE: Record<string, DailyWorkspaceConfig> = {
  /* A. Time and clocks */
  online_stopwatch: timer({ mode: "stopwatch" }),
  countdown_timer: timer({
    mode: "countdown",
    presets: [60, 300, 600, 1500, 2700],
  }),
  alarm_clock: timer({ mode: "alarm" }),
  pomodoro_timer: timer({
    mode: "pomodoro",
    work: 25,
    shortBreak: 5,
    longBreak: 15,
    cycles: 4,
  }),
  interval_timer: timer({ mode: "interval", work: 30, rest: 15, rounds: 8 }),
  multiple_timers: timer({ mode: "multi" }),
  world_clock: clock({ mode: "world" }),
  fullscreen_digital_clock: clock({ mode: "digital", hour12: false }),
  analog_clock: clock({ mode: "analog" }),
  event_countdown: col("event", "name", [
    text("name", "Event"),
    date("date", "Date", true),
    text("note", "Note"),
  ]),
  timezone_meeting_planner: clock({ mode: "meeting" }),
  working_hours_tracker: col(
    "shift",
    "label",
    [
      text("label", "Day or label"),
      date("date", "Date"),
      time("start", "Start"),
      time("end", "End"),
      num("breakMinutes", "Break (minutes)", { min: 0 }),
    ],
    {
      derived: [
        {
          key: "hours",
          label: "Hours",
          unit: "h",
          compute: (item) => {
            const worked =
              minutesBetween(item.start, item.end) -
              Number(item.breakMinutes ?? 0);
            return Math.max(0, Math.round((worked / 60) * 100) / 100);
          },
        },
      ],
      metrics: [
        { id: "hours", label: "Hours", kind: "sum", field: "hours", unit: "h" },
        { id: "shifts", label: "Shifts", kind: "count" },
      ],
    },
  ),
  timesheet_calculator: col(
    "entry",
    "label",
    [
      text("label", "Label"),
      date("date", "Date"),
      num("hours", "Hours", { min: 0, step: 0.25 }),
      text("note", "Note"),
    ],
    {
      metrics: [
        { id: "hours", label: "Hours", kind: "sum", field: "hours", unit: "h" },
        { id: "entries", label: "Entries", kind: "count" },
      ],
    },
  ),
  lap_timer: timer({ mode: "lap" }),
  presentation_timer: timer({ mode: "presentation" }),

  /* B. Productivity */
  daily_planner: col(
    "task",
    "title",
    [
      text("title", "Task"),
      num("minutes", "Minutes", { min: 0 }),
      sel("priority", "Priority", ["High", "Medium", "Low"]),
      check("done", "Done"),
    ],
    {
      doneField: "done",
      sortOptions: [
        { key: "priority", label: "Priority" },
        { key: "minutes", label: "Length" },
      ],
      metrics: [
        { id: "tasks", label: "Tasks", kind: "count" },
        { id: "done", label: "Done", kind: "done" },
        {
          id: "minutes",
          label: "Planned",
          kind: "sum",
          field: "minutes",
          unit: "min",
        },
      ],
    },
  ),
  weekly_planner: col(
    "task",
    "title",
    [
      text("title", "Task"),
      sel("day", "Day", WEEKDAYS),
      num("minutes", "Minutes", { min: 0 }),
      check("done", "Done"),
    ],
    {
      doneField: "done",
      groupBy: "day",
      metrics: [
        { id: "tasks", label: "Tasks", kind: "count" },
        {
          id: "minutes",
          label: "Minutes",
          kind: "sum",
          field: "minutes",
          unit: "min",
        },
      ],
    },
  ),
  monthly_planner: col(
    "entry",
    "title",
    [
      text("title", "Title"),
      date("date", "Date"),
      sel("type", "Type", ["Event", "Goal", "Reminder", "Bill"]),
      text("notes", "Notes"),
    ],
    {
      groupBy: "type",
      presets: [
        {
          id: "monthly-reset",
          label: "Monthly reset",
          items: [
            { title: "Review last month", type: "Goal", date: "", notes: "" },
            { title: "Pay bills", type: "Bill", date: "", notes: "" },
            { title: "Plan top 3 goals", type: "Goal", date: "", notes: "" },
          ],
        },
      ],
    },
  ),
  todo_list: col(
    "task",
    "title",
    [
      text("title", "Task"),
      sel("priority", "Priority", ["High", "Medium", "Low"]),
      check("done", "Done"),
    ],
    {
      doneField: "done",
      metrics: [
        { id: "tasks", label: "Tasks", kind: "count" },
        { id: "done", label: "Done", kind: "done" },
      ],
    },
  ),
  task_board: col(
    "task",
    "title",
    [
      text("title", "Task"),
      sel("column", "Column", ["To do", "In progress", "Done"]),
      sel("priority", "Priority", ["High", "Medium", "Low"]),
    ],
    {
      groupBy: "column",
    },
  ),
  eisenhower_matrix: col(
    "task",
    "title",
    [
      text("title", "Task"),
      check("urgent", "Urgent"),
      check("important", "Important"),
    ],
    {
      derived: [
        {
          key: "quadrant",
          label: "Quadrant",
          compute: (item) =>
            item.urgent
              ? item.important
                ? "Do now"
                : "Delegate"
              : item.important
                ? "Schedule"
                : "Drop",
        },
      ],
      groupBy: "quadrant",
    },
  ),
  habit_tracker: col(
    "check-in",
    "habit",
    [
      text("habit", "Habit"),
      date("date", "Date"),
      check("done", "Done"),
      text("note", "Note"),
    ],
    {
      doneField: "done",
      groupBy: "habit",
      metrics: [
        { id: "checkins", label: "Check-ins", kind: "count" },
        { id: "done", label: "Completed", kind: "done" },
      ],
    },
  ),
  goal_tracker: col(
    "goal",
    "title",
    [
      text("title", "Goal"),
      num("target", "Target", { min: 0 }),
      num("current", "Current", { min: 0 }),
      date("deadline", "Deadline", true),
    ],
    {
      derived: [
        {
          key: "percent",
          label: "Progress",
          unit: "%",
          compute: (item) => {
            const target = Number(item.target ?? 0);
            const current = Number(item.current ?? 0);
            return target > 0
              ? Math.round(Math.min(100, (current / target) * 100))
              : 0;
          },
        },
      ],
      metrics: [
        {
          id: "progress",
          label: "Avg progress",
          kind: "average",
          field: "percent",
          unit: "%",
        },
      ],
    },
  ),
  focus_session_tracker: col(
    "session",
    "label",
    [
      text("label", "Label"),
      date("date", "Date"),
      num("minutes", "Minutes", { min: 0 }),
      text("note", "Note"),
    ],
    {
      metrics: [
        {
          id: "minutes",
          label: "Focus",
          kind: "sum",
          field: "minutes",
          unit: "min",
        },
        { id: "sessions", label: "Sessions", kind: "count" },
      ],
    },
  ),
  time_blocking_planner: col(
    "block",
    "title",
    [
      text("title", "Block"),
      time("start", "Start"),
      num("minutes", "Minutes", { min: 0 }),
      sel("type", "Type", ["Focus", "Meeting", "Admin", "Break", "Personal"]),
    ],
    {
      derived: [
        {
          key: "end",
          label: "Ends",
          compute: (item) => {
            if (typeof item.start !== "string" || !item.start) return "";
            const start = minutesBetween("00:00", item.start);
            const end = start + Number(item.minutes ?? 0);
            return `${String(Math.floor(end / 60) % 24).padStart(2, "0")}:${String(end % 60).padStart(2, "0")}`;
          },
        },
      ],
      groupBy: "type",
      metrics: [
        {
          id: "minutes",
          label: "Blocked",
          kind: "sum",
          field: "minutes",
          unit: "min",
        },
      ],
    },
  ),
  personal_kanban_board: col(
    "card",
    "title",
    [
      text("title", "Card"),
      sel("column", "Column", [
        "Backlog",
        "Next",
        "In progress",
        "Review",
        "Done",
      ]),
      text("notes", "Notes"),
    ],
    { groupBy: "column" },
  ),
  quick_notes: col(
    "note",
    "title",
    [text("title", "Title"), text("body", "Note"), text("tags", "Tags")],
    {
      presets: [
        {
          id: "meeting-notes",
          label: "Meeting notes",
          items: [
            { title: "Meeting", body: "Decisions:\nActions:", tags: "work" },
          ],
        },
      ],
    },
  ),
  daily_journal: col(
    "entry",
    "date",
    [
      date("date", "Date"),
      sel("mood", "Mood", ["great", "good", "ok", "low", "bad"]),
      text("entry", "Entry"),
      text("gratitude", "Grateful for"),
    ],
    {
      metrics: [{ id: "entries", label: "Entries", kind: "count" }],
    },
  ),
  project_checklist: col(
    "item",
    "title",
    [
      text("title", "Item"),
      text("project", "Project"),
      text("owner", "Owner"),
      check("done", "Done"),
    ],
    {
      doneField: "done",
      groupBy: "project",
      metrics: [
        { id: "items", label: "Items", kind: "count" },
        { id: "done", label: "Done", kind: "done" },
      ],
    },
  ),
  productivity_dashboard: col(
    "area",
    "area",
    [
      sel("area", "Area", ["Tasks", "Focus", "Habits", "Wellbeing"]),
      num("done", "Done", { min: 0 }),
      num("target", "Target", { min: 0 }),
    ],
    {
      derived: [
        {
          key: "pct",
          label: "Progress",
          unit: "%",
          compute: (item) => {
            const target = Number(item.target ?? 0);
            return target > 0
              ? Math.round(
                  Math.min(100, (Number(item.done ?? 0) / target) * 100),
                )
              : 0;
          },
        },
      ],
      metrics: [
        {
          id: "score",
          label: "Average progress",
          kind: "average",
          field: "pct",
          unit: "%",
        },
      ],
    },
  ),

  /* C. Calendar */
  interactive_calendar: {
    kind: "calendar",
    calendar: {
      title: "Your calendar",
      categories: ["Personal", "Work", "Family", "Travel", "Health"],
    },
  },
  birthday_tracker: col("birthday", "name", [
    text("name", "Name"),
    date("date", "Birthday", true),
    text("notes", "Gift ideas"),
  ]),
  anniversary_tracker: col("anniversary", "name", [
    text("name", "Name"),
    date("date", "Date", true),
    sel("type", "Type", ["Wedding", "First date", "Move-in", "Other"]),
  ]),
  event_planner: col(
    "task",
    "title",
    [
      text("title", "Task"),
      date("due", "Due", true),
      text("owner", "Owner"),
      check("done", "Done"),
    ],
    {
      doneField: "done",
      presets: [
        {
          id: "birthday",
          label: "Birthday party",
          items: [
            { title: "Pick a date and venue", owner: "", done: false },
            { title: "Send invitations", owner: "", done: false },
            { title: "Order cake", owner: "", done: false },
            { title: "Plan music", owner: "", done: false },
          ],
        },
      ],
    },
  ),
  holiday_calendar: col("holiday", "name", [
    text("name", "Holiday"),
    date("date", "Date", true),
    text("region", "Region"),
  ]),
  recurring_event_planner: col("event", "event", [
    text("event", "Event"),
    date("start", "Start"),
    sel("frequency", "Repeats", ["daily", "weekly", "monthly", "yearly"]),
    date("next", "Next", true),
  ]),
  meeting_scheduler: col(
    "meeting",
    "title",
    [
      text("title", "Meeting"),
      date("date", "Date"),
      time("start", "Start"),
      time("end", "End"),
      text("attendees", "Attendees"),
    ],
    {
      derived: [
        {
          key: "minutes",
          label: "Length",
          unit: "min",
          compute: (item) => minutesBetween(item.start, item.end),
        },
      ],
      metrics: [
        {
          id: "minutes",
          label: "Meeting time",
          kind: "sum",
          field: "minutes",
          unit: "min",
        },
      ],
    },
  ),
  availability_planner: col("block", "person", [
    text("person", "Person"),
    date("date", "Date"),
    time("start", "Available from"),
    time("end", "Available until"),
  ]),
  calendar_event_file_builder: col(
    "event",
    "title",
    [
      text("title", "Title"),
      date("date", "Date"),
      time("start", "Start"),
      time("end", "End"),
      text("location", "Location"),
    ],
    {
      exportIcs: {
        titleField: "title",
        dateField: "date",
        startField: "start",
        endField: "end",
      },
    },
  ),
  event_guest_list_manager: col(
    "guest",
    "name",
    [
      text("name", "Name"),
      sel("status", "RSVP", ["confirmed", "pending", "declined"]),
      num("party", "Party size", { min: 1 }),
      text("dietary", "Dietary need"),
    ],
    {
      groupBy: "status",
      metrics: [
        { id: "guests", label: "Guests", kind: "count" },
        { id: "seats", label: "Seats", kind: "sum", field: "party" },
      ],
    },
  ),

  /* D. Travel */
  road_trip_planner: col(
    "stop",
    "place",
    [
      text("place", "Place"),
      num("distanceKm", "Distance", { min: 0 }),
      num("driveHours", "Drive hours", { min: 0, step: 0.25 }),
      num("stayHours", "Stay hours", { min: 0, step: 0.5 }),
    ],
    {
      metrics: [
        {
          id: "km",
          label: "Distance",
          kind: "sum",
          field: "distanceKm",
          unit: "km",
        },
        {
          id: "drive",
          label: "Driving",
          kind: "sum",
          field: "driveHours",
          unit: "h",
        },
      ],
    },
  ),
  travel_packing_checklist: col(
    "item",
    "item",
    [
      text("item", "Item"),
      sel("category", "Category", [
        "Clothing",
        "Toiletries",
        "Tech",
        "Documents",
        "Health",
        "Kids",
        "Other",
      ]),
      num("quantity", "Quantity", { min: 1 }),
      check("packed", "Packed"),
    ],
    {
      doneField: "packed",
      groupBy: "category",
      presets: [
        {
          id: "weekend",
          label: "Weekend trip",
          items: [
            {
              item: "T-shirts",
              category: "Clothing",
              quantity: 2,
              packed: false,
            },
            {
              item: "Toothbrush",
              category: "Toiletries",
              quantity: 1,
              packed: false,
            },
            {
              item: "Phone charger",
              category: "Tech",
              quantity: 1,
              packed: false,
            },
            { item: "ID", category: "Documents", quantity: 1, packed: false },
          ],
        },
        {
          id: "beach",
          label: "Beach week",
          items: [
            {
              item: "Swimwear",
              category: "Clothing",
              quantity: 2,
              packed: false,
            },
            {
              item: "Sunscreen",
              category: "Toiletries",
              quantity: 1,
              packed: false,
            },
            {
              item: "Sun hat",
              category: "Clothing",
              quantity: 1,
              packed: false,
            },
            {
              item: "Beach towel",
              category: "Other",
              quantity: 1,
              packed: false,
            },
          ],
        },
      ],
    },
  ),
  travel_budget_planner: col(
    "cost",
    "category",
    [text("category", "Category"), num("amount", "Amount", { min: 0 })],
    {
      metrics: [{ id: "total", label: "Total", kind: "sum", field: "amount" }],
    },
  ),
  trip_itinerary_builder: col(
    "activity",
    "activity",
    [
      num("day", "Day", { min: 1 }),
      time("time", "Time"),
      text("activity", "Activity"),
      text("location", "Location"),
    ],
    {
      groupBy: "day",
      sortOptions: [{ key: "time", label: "Time" }],
    },
  ),
  travel_expense_tracker: col(
    "expense",
    "category",
    [
      date("date", "Date"),
      text("category", "Category"),
      num("amount", "Amount", { min: 0 }),
    ],
    {
      metrics: [{ id: "total", label: "Spent", kind: "sum", field: "amount" }],
    },
  ),
  vehicle_mileage_tracker: col(
    "fill-up",
    "date",
    [
      date("date", "Date"),
      num("odometer", "Odometer", { min: 0 }),
      num("litres", "Litres", { min: 0 }),
      num("cost", "Cost", { min: 0 }),
    ],
    {
      metrics: [
        {
          id: "litres",
          label: "Fuel",
          kind: "sum",
          field: "litres",
          unit: "L",
        },
        { id: "cost", label: "Cost", kind: "sum", field: "cost" },
      ],
    },
  ),
  parking_cost_calculator: col(
    "parking session",
    "date",
    [
      date("date", "Date"),
      time("arrival", "Arrival"),
      time("departure", "Departure"),
      num("cost", "Cost", { min: 0 }),
    ],
    {
      derived: [
        {
          key: "minutes",
          label: "Parked",
          unit: "min",
          compute: (item) => minutesBetween(item.arrival, item.departure),
        },
      ],
      metrics: [
        { id: "cost", label: "Cost", kind: "sum", field: "cost" },
        {
          id: "parked",
          label: "Parked",
          kind: "sum",
          field: "minutes",
          unit: "min",
        },
      ],
    },
  ),
  commute_cost_calculator: col(
    "commute",
    "mode",
    [
      sel("mode", "Mode", ["Car", "Transit", "Bike", "Walk"]),
      num("dailyCost", "Daily cost", { min: 0 }),
      num("daysPerMonth", "Days per month", { min: 0 }),
    ],
    {
      derived: [
        {
          key: "monthly",
          label: "Monthly",
          compute: (item) =>
            Math.round(
              Number(item.dailyCost ?? 0) *
                Number(item.daysPerMonth ?? 0) *
                100,
            ) / 100,
        },
      ],
      metrics: [
        {
          id: "monthly",
          label: "Monthly total",
          kind: "sum",
          field: "monthly",
        },
      ],
    },
  ),
  luggage_weight_planner: col(
    "item",
    "item",
    [
      text("item", "Item"),
      num("kg", "Weight", { min: 0, step: 0.1 }),
      num("quantity", "Quantity", { min: 1 }),
    ],
    {
      derived: [
        {
          key: "total",
          label: "Total",
          unit: "kg",
          compute: (item) =>
            Math.round(
              Number(item.kg ?? 0) * Number(item.quantity ?? 1) * 100,
            ) / 100,
        },
      ],
      metrics: [
        {
          id: "kg",
          label: "Bag weight",
          kind: "sum",
          field: "total",
          unit: "kg",
        },
      ],
    },
  ),

  /* E. Shopping */
  shopping_list: col(
    "item",
    "item",
    [
      text("item", "Item"),
      num("quantity", "Quantity", { min: 0 }),
      num("price", "Unit price", { min: 0, step: 0.01 }),
      text("category", "Category"),
      check("done", "Bought"),
    ],
    {
      doneField: "done",
      categoryField: "category",
      derived: [
        {
          key: "lineTotal",
          label: "Line total",
          compute: (item) =>
            Math.round(
              Number(item.quantity ?? 0) * Number(item.price ?? 0) * 100,
            ) / 100,
        },
      ],
      metrics: [
        { id: "total", label: "Total", kind: "sum", field: "lineTotal" },
      ],
    },
  ),
  grocery_list: col(
    "grocery",
    "item",
    [
      text("item", "Item"),
      num("quantity", "Quantity", { min: 0 }),
      text("unit", "Unit"),
      num("price", "Price", { min: 0, step: 0.01 }),
    ],
    {
      derived: [
        {
          key: "lineTotal",
          label: "Line total",
          compute: (item) =>
            Math.round(
              Number(item.quantity ?? 0) * Number(item.price ?? 0) * 100,
            ) / 100,
        },
      ],
      metrics: [
        { id: "total", label: "Estimated", kind: "sum", field: "lineTotal" },
      ],
    },
  ),
  product_price_comparison: col(
    "product",
    "name",
    [
      text("name", "Product"),
      num("price", "Price", { min: 0, step: 0.01 }),
      num("quantity", "Quantity", { min: 0 }),
      num("shipping", "Shipping", { min: 0, step: 0.01 }),
      num("quality", "Quality (1–10)", { min: 1, max: 10 }),
    ],
    {
      rank: (items) => {
        const products = items.map((item) => ({
          name: String(item.name ?? "Product"),
          price: Number(item.price ?? 0),
          quantity: Number(item.quantity ?? 1) || 1,
          shipping: Number(item.shipping ?? 0),
          quality: Number(item.quality ?? 5),
        }));
        if (products.length < 2) return [];
        const result = productComparison({ products });
        return [...result.rows]
          .sort((a, b) => a.unitPrice - b.unitPrice)
          .map((row) => ({
            label: row.name,
            detail: `${row.unitPrice} per unit · total ${row.total} · value score ${row.score}`,
          }));
      },
      rankTitle: "Unit price ranking",
    },
  ),
  unit_price_comparison: col(
    "product",
    "name",
    [
      text("name", "Product"),
      num("price", "Price", { min: 0, step: 0.01 }),
      num("quantity", "Quantity", { min: 0 }),
      num("shipping", "Shipping", { min: 0, step: 0.01 }),
      text("unit", "Unit"),
    ],
    {
      rank: (items) => {
        const unit = String(items[0]?.unit ?? "unit") || "unit";
        const products = items.map((item) => ({
          name: String(item.name ?? "Product"),
          price: Number(item.price ?? 0),
          quantity: Number(item.quantity ?? 1) || 1,
          unit,
          shipping: Number(item.shipping ?? 0),
        }));
        if (products.length < 2) return [];
        const result = unitPriceComparison({ products, neededQuantity: 1 });
        return result.rows.map((row) => ({
          label: row.name,
          detail: `${row.unitPrice} per ${unit}`,
        }));
      },
      rankTitle: "Cheapest per unit first",
    },
  ),
  shopping_budget_tracker: col(
    "purchase",
    "item",
    [
      text("item", "Item"),
      num("price", "Price", { min: 0, step: 0.01 }),
      text("category", "Category"),
    ],
    {
      categoryField: "category",
      metrics: [{ id: "spent", label: "Spent", kind: "sum", field: "price" }],
    },
  ),
  discount_comparison: col(
    "deal",
    "label",
    [
      text("label", "Deal"),
      num("price", "Price", { min: 0, step: 0.01 }),
      num("percentOff", "Percent off", { min: 0, max: 100 }),
      num("flatOff", "Flat off", { min: 0, step: 0.01 }),
    ],
    {
      derived: [
        {
          key: "final",
          label: "Final",
          compute: (item) => {
            const price = Number(item.price ?? 0);
            const after =
              price *
              (1 -
                Math.min(100, Math.max(0, Number(item.percentOff ?? 0))) / 100);
            return (
              Math.round(Math.max(0, after - Number(item.flatOff ?? 0)) * 100) /
              100
            );
          },
        },
      ],
      rank: (items) =>
        [...items]
          .map((item) => {
            const price = Number(item.price ?? 0);
            const after =
              price *
              (1 -
                Math.min(100, Math.max(0, Number(item.percentOff ?? 0))) / 100);
            return {
              label: String(item.label ?? "Deal"),
              final:
                Math.round(
                  Math.max(0, after - Number(item.flatOff ?? 0)) * 100,
                ) / 100,
            };
          })
          .sort((a, b) => a.final - b.final)
          .map((entry) => ({
            label: entry.label,
            detail: `final ${entry.final}`,
          })),
      rankTitle: "Cheapest first",
    },
  ),
  bulk_purchase_savings: none,
  coupon_savings: none,
  subscription_tracker: col(
    "subscription",
    "name",
    [
      text("name", "Name"),
      num("cost", "Cost", { min: 0, step: 0.01 }),
      sel("cycle", "Cycle", ["weekly", "monthly", "quarterly", "yearly"]),
      date("nextDate", "Next renewal", true),
    ],
    {
      categoryField: "cycle",
      rank: (items) => {
        const cycles = ["weekly", "monthly", "quarterly", "yearly"] as const;
        type Cycle = (typeof cycles)[number];
        const subscriptions = items.map((item) => {
          const raw = String(item.cycle ?? "monthly");
          const cycle: Cycle = (cycles as readonly string[]).includes(raw)
            ? (raw as Cycle)
            : "monthly";
          return {
            name: String(item.name ?? "Subscription"),
            cost: Number(item.cost ?? 0),
            cycle,
          };
        });
        if (subscriptions.length === 0) return [];
        const result = subscriptionSummary(subscriptions);
        return result.lines
          .sort((a, b) => b.monthly - a.monthly)
          .map((line) => ({
            label: line.name,
            detail: `${line.monthly}/month · ${line.yearly}/year`,
          }));
      },
      rankTitle: "Most expensive per month",
      metrics: [{ id: "listed", label: "Subscriptions", kind: "count" }],
    },
  ),
  purchase_decision_comparison: col(
    "option",
    "option",
    [
      text("option", "Option"),
      num("price", "Price", { min: 0, step: 0.01 }),
      num("years", "Years kept", { min: 1 }),
      num("annualCost", "Annual cost", { min: 0, step: 0.01 }),
      num("resaleValue", "Resale value", { min: 0, step: 0.01 }),
    ],
    {
      rank: (items) => {
        const options = items.map((item) => ({
          name: String(item.option ?? "Option"),
          ...purchaseTco({
            price: Number(item.price ?? 0),
            years: Math.max(1, Number(item.years ?? 1)),
            annualCost: Number(item.annualCost ?? 0),
            resaleValue: Number(item.resaleValue ?? 0),
          }),
        }));
        return options
          .sort((a, b) => a.perYear - b.perYear)
          .map((option) => ({
            label: option.name,
            detail: `${option.perYear}/year · ${option.totalCost} total · ${option.netAfterResale} after resale`,
          }));
      },
      rankTitle: "Lowest cost per year",
    },
  ),

  /* F. Household */
  household_inventory_tracker: col(
    "item",
    "item",
    [
      text("item", "Item"),
      text("room", "Room"),
      num("quantity", "Quantity", { min: 0 }),
      num("value", "Value", { min: 0, step: 0.01 }),
    ],
    {
      groupBy: "room",
      derived: [
        {
          key: "total",
          label: "Total value",
          compute: (item) =>
            Math.round(
              Number(item.quantity ?? 0) * Number(item.value ?? 0) * 100,
            ) / 100,
        },
      ],
      metrics: [
        { id: "value", label: "Contents value", kind: "sum", field: "total" },
      ],
    },
  ),
  home_maintenance_planner: col(
    "task",
    "task",
    [
      text("task", "Task"),
      date("lastDone", "Last done"),
      num("frequencyMonths", "Every (months)", { min: 1 }),
      date("nextDue", "Next due", true),
    ],
    {
      presets: [
        {
          id: "seasonal",
          label: "Seasonal basics",
          items: [
            {
              task: "Test smoke alarms",
              frequencyMonths: 1,
              lastDone: "",
              nextDue: "",
            },
            {
              task: "Clean gutters",
              frequencyMonths: 6,
              lastDone: "",
              nextDue: "",
            },
            {
              task: "Replace HVAC filter",
              frequencyMonths: 3,
              lastDone: "",
              nextDue: "",
            },
            {
              task: "Descale kettle",
              frequencyMonths: 3,
              lastDone: "",
              nextDue: "",
            },
          ],
        },
      ],
    },
  ),
  cleaning_schedule_planner: col(
    "task",
    "task",
    [
      text("task", "Task"),
      text("room", "Room"),
      num("minutes", "Minutes", { min: 0 }),
      sel("frequency", "Frequency", ["Daily", "Weekly", "Monthly", "Seasonal"]),
      check("done", "Done"),
    ],
    {
      doneField: "done",
      groupBy: "frequency",
      presets: [
        {
          id: "weekly-reset",
          label: "Weekly reset",
          items: [
            {
              task: "Vacuum floors",
              room: "All",
              minutes: 20,
              frequency: "Weekly",
              done: false,
            },
            {
              task: "Clean bathroom",
              room: "Bathroom",
              minutes: 15,
              frequency: "Weekly",
              done: false,
            },
            {
              task: "Change bedding",
              room: "Bedroom",
              minutes: 10,
              frequency: "Weekly",
              done: false,
            },
            {
              task: "Wipe kitchen",
              room: "Kitchen",
              minutes: 10,
              frequency: "Weekly",
              done: false,
            },
          ],
        },
      ],
      metrics: [
        {
          id: "minutes",
          label: "Scheduled",
          kind: "sum",
          field: "minutes",
          unit: "min",
        },
      ],
    },
  ),
  moving_house_checklist: col(
    "task",
    "title",
    [
      text("title", "Task"),
      sel("phase", "Phase", [
        "8 weeks before",
        "6 weeks before",
        "4 weeks before",
        "2 weeks before",
        "Final week",
        "Move day",
        "After",
      ]),
      date("due", "Due", true),
      check("done", "Done"),
    ],
    {
      doneField: "done",
      groupBy: "phase",
      presets: [
        {
          id: "two-bedroom",
          label: "Two-bedroom move",
          items: [
            {
              title: "Book movers or van",
              phase: "6 weeks before",
              due: "",
              done: false,
            },
            {
              title: "Order boxes",
              phase: "4 weeks before",
              due: "",
              done: false,
            },
            {
              title: "Pack essentials box",
              phase: "Final week",
              due: "",
              done: false,
            },
            {
              title: "Take meter readings",
              phase: "Move day",
              due: "",
              done: false,
            },
          ],
        },
      ],
    },
  ),
  electricity_consumption_calculator: none,
  electricity_cost_calculator: none,
  water_consumption_calculator: none,
  appliance_running_cost_calculator: col(
    "appliance",
    "appliance",
    [
      text("appliance", "Appliance"),
      num("watts", "Watts", { min: 0 }),
      num("hoursPerDay", "Hours per day", { min: 0, max: 24 }),
    ],
    {
      derived: [
        {
          key: "dailyKwh",
          label: "kWh per day",
          unit: "kWh",
          compute: (item) =>
            Math.round(
              (Number(item.watts ?? 0) / 1000) *
                Number(item.hoursPerDay ?? 0) *
                1000,
            ) / 1000,
        },
      ],
      metrics: [
        {
          id: "kwh",
          label: "Daily kWh",
          kind: "sum",
          field: "dailyKwh",
          unit: "kWh",
        },
      ],
    },
  ),
  household_chore_planner: col(
    "chore",
    "chore",
    [
      text("chore", "Chore"),
      text("person", "Person"),
      num("minutes", "Minutes", { min: 0 }),
      sel("frequency", "Frequency", ["Daily", "Weekly", "Monthly"]),
      check("done", "Done"),
    ],
    {
      doneField: "done",
      groupBy: "person",
      metrics: [
        {
          id: "minutes",
          label: "Minutes",
          kind: "sum",
          field: "minutes",
          unit: "min",
        },
      ],
    },
  ),
  room_organization_planner: col(
    "zone",
    "zone",
    [
      text("zone", "Zone"),
      num("items", "Items", { min: 0 }),
      num("minutesEach", "Minutes per item", { min: 0 }),
      sel("priority", "Priority", ["High", "Medium", "Low"]),
    ],
    {
      derived: [
        {
          key: "zoneMinutes",
          label: "Minutes",
          unit: "min",
          compute: (item) =>
            Number(item.items ?? 0) * Number(item.minutesEach ?? 0),
        },
      ],
      metrics: [
        {
          id: "minutes",
          label: "Total minutes",
          kind: "sum",
          field: "zoneMinutes",
          unit: "min",
        },
      ],
    },
  ),

  /* G. Cooking */
  weekly_meal_planner: col(
    "meal",
    "items",
    [
      sel("day", "Day", WEEKDAYS),
      sel("meal", "Meal", ["Breakfast", "Lunch", "Dinner", "Snack"]),
      text("items", "What"),
      num("servings", "Servings", { min: 1 }),
    ],
    {
      groupBy: "day",
      presets: [
        {
          id: "veggie-week",
          label: "Vegetarian week",
          items: [
            {
              day: "Monday",
              meal: "Dinner",
              items: "Lentil soup",
              servings: 2,
            },
            { day: "Tuesday", meal: "Dinner", items: "Tacos", servings: 2 },
            {
              day: "Wednesday",
              meal: "Dinner",
              items: "Vegetable pasta",
              servings: 2,
            },
            {
              day: "Thursday",
              meal: "Dinner",
              items: "Rice bowls",
              servings: 2,
            },
          ],
        },
      ],
      metrics: [
        { id: "servings", label: "Servings", kind: "sum", field: "servings" },
      ],
    },
  ),
  recipe_organizer: col(
    "recipe",
    "name",
    [
      text("name", "Recipe"),
      num("servings", "Servings", { min: 1 }),
      num("minutes", "Minutes", { min: 0 }),
      sel("category", "Category", [
        "Breakfast",
        "Lunch",
        "Dinner",
        "Dessert",
        "Snack",
        "Drink",
      ]),
      text("tags", "Tags"),
    ],
    {
      groupBy: "category",
    },
  ),
  recipe_serving_adjuster: none,
  ingredient_substitution_reference: none,
  kitchen_timer: timer({
    mode: "kitchen",
    presets: [180, 360, 600, 900, 1800],
  }),
  cooking_schedule_planner: col(
    "dish",
    "dish",
    [
      text("dish", "Dish"),
      num("prep", "Prep", { min: 0 }),
      num("cook", "Cook", { min: 0 }),
      num("rest", "Rest", { min: 0 }),
    ],
    {
      derived: [
        {
          key: "total",
          label: "Total",
          unit: "min",
          compute: (item) =>
            Number(item.prep ?? 0) +
            Number(item.cook ?? 0) +
            Number(item.rest ?? 0),
        },
      ],
      metrics: [
        {
          id: "total",
          label: "Kitchen minutes",
          kind: "sum",
          field: "total",
          unit: "min",
        },
      ],
    },
  ),
  grocery_quantity_planner: col("demand", "ingredient", [
    text("meal", "Meal"),
    text("ingredient", "Ingredient"),
    num("perServing", "Per serving", { min: 0 }),
    text("unit", "Unit"),
  ]),
  meal_cost_calculator: col(
    "ingredient",
    "name",
    [
      text("name", "Ingredient"),
      num("packagePrice", "Package price", { min: 0, step: 0.01 }),
      num("packageSize", "Package size", { min: 0 }),
      num("used", "Amount used", { min: 0 }),
    ],
    {
      derived: [
        {
          key: "cost",
          label: "Cost used",
          compute: (item) => {
            const size = Number(item.packageSize ?? 0);
            return size > 0
              ? Math.round(
                  ((Number(item.packagePrice ?? 0) * Number(item.used ?? 0)) /
                    size) *
                    100,
                ) / 100
              : 0;
          },
        },
      ],
      metrics: [{ id: "cost", label: "Meal cost", kind: "sum", field: "cost" }],
    },
  ),
  pantry_inventory_tracker: col(
    "item",
    "item",
    [
      text("item", "Item"),
      num("quantity", "Quantity", { min: 0 }),
      text("unit", "Unit"),
      date("expires", "Expires", true),
    ],
    {
      groupBy: "unit",
    },
  ),
  food_expiry_tracker: col(
    "food",
    "item",
    [
      text("item", "Item"),
      date("expires", "Expires", true),
      sel("category", "Category", [
        "Produce",
        "Dairy",
        "Protein",
        "Grains",
        "Pantry",
        "Frozen",
        "Leftovers",
      ]),
    ],
    {
      groupBy: "category",
      rank: (items) => {
        const today = new Date().toISOString().slice(0, 10);
        const known = items
          .filter((item) => typeof item.expires === "string" && item.expires)
          .map((item) => ({
            item: String(item.item ?? "Item"),
            expires: String(item.expires),
          }));
        if (known.length === 0) return [];
        const result = expiryStatus({
          today,
          items: known.map((entry) => ({
            item: entry.item,
            expires: entry.expires,
          })),
        });
        return result.sorted.map((entry) => ({
          label: entry.item,
          detail: `${entry.daysLeft < 0 ? `${-entry.daysLeft} days overdue` : entry.daysLeft === 0 ? "today" : `in ${entry.daysLeft} days`} · ${entry.status}`,
        }));
        // Note: the current local date is used only for this display ranking,
        // never inside the published calculator.
      },
      rankTitle: "Use first",
    },
  ),

  /* H. Family and social */
  family_schedule_planner: col(
    "event",
    "activity",
    [
      text("member", "Member"),
      date("date", "Date"),
      time("start", "Start"),
      time("end", "End"),
      text("activity", "Activity"),
    ],
    {
      groupBy: "member",
      derived: [
        {
          key: "minutes",
          label: "Length",
          unit: "min",
          compute: (item) => minutesBetween(item.start, item.end),
        },
      ],
    },
  ),
  family_chore_assignment_tool: col(
    "chore",
    "chore",
    [
      text("member", "Member"),
      num("age", "Age", { min: 0 }),
      text("chore", "Chore"),
      num("minutes", "Minutes", { min: 0 }),
      check("done", "Done"),
    ],
    {
      doneField: "done",
      groupBy: "member",
      metrics: [
        {
          id: "minutes",
          label: "Minutes",
          kind: "sum",
          field: "minutes",
          unit: "min",
        },
      ],
    },
  ),
  gift_idea_organizer: col(
    "idea",
    "idea",
    [
      text("person", "Person"),
      text("idea", "Idea"),
      num("price", "Price", { min: 0, step: 0.01 }),
      sel("status", "Status", [
        "idea",
        "shortlist",
        "bought",
        "wrapped",
        "given",
      ]),
    ],
    {
      groupBy: "person",
      metrics: [{ id: "ideas", label: "Ideas", kind: "count" }],
    },
  ),
  gift_budget_planner: col(
    "person",
    "person",
    [
      text("person", "Person"),
      num("budget", "Budget", { min: 0, step: 0.01 }),
      num("spent", "Spent", { min: 0, step: 0.01 }),
    ],
    {
      derived: [
        {
          key: "left",
          label: "Left",
          compute: (item) =>
            Math.round(
              (Number(item.budget ?? 0) - Number(item.spent ?? 0)) * 100,
            ) / 100,
        },
      ],
      metrics: [
        { id: "budget", label: "Budget", kind: "sum", field: "budget" },
        { id: "spent", label: "Spent", kind: "sum", field: "spent" },
      ],
    },
  ),
  party_planner: col(
    "task",
    "task",
    [
      text("task", "Task"),
      sel("phase", "Phase", ["Plan", "Buy", "Prepare", "Day of"]),
      date("due", "Due", true),
      check("done", "Done"),
    ],
    {
      doneField: "done",
      groupBy: "phase",
      presets: [
        {
          id: "birthday",
          label: "Birthday party",
          items: [
            {
              task: "Book venue or tidy home",
              phase: "Plan",
              due: "",
              done: false,
            },
            { task: "Send invites", phase: "Plan", due: "", done: false },
            { task: "Order cake", phase: "Buy", due: "", done: false },
            {
              task: "Prepare playlist",
              phase: "Prepare",
              due: "",
              done: false,
            },
          ],
        },
      ],
    },
  ),
  wedding_planning_checklist: col(
    "task",
    "task",
    [
      text("task", "Task"),
      sel("phase", "Phase", [
        "12+ months",
        "9 months",
        "6 months",
        "3 months",
        "1 month",
        "Final week",
      ]),
      date("due", "Due", true),
      check("done", "Done"),
    ],
    {
      doneField: "done",
      groupBy: "phase",
      presets: [
        {
          id: "first-steps",
          label: "First steps",
          items: [
            {
              task: "Set guest count and budget",
              phase: "12+ months",
              due: "",
              done: false,
            },
            { task: "Book venue", phase: "12+ months", due: "", done: false },
            {
              task: "Book photographer",
              phase: "9 months",
              due: "",
              done: false,
            },
          ],
        },
      ],
    },
  ),
  wedding_budget_planner: col(
    "category",
    "category",
    [
      text("category", "Category"),
      num("budget", "Budget", { min: 0, step: 0.01 }),
      num("actual", "Actual", { min: 0, step: 0.01 }),
    ],
    {
      derived: [
        {
          key: "variance",
          label: "Variance",
          compute: (item) =>
            Math.round(
              (Number(item.budget ?? 0) - Number(item.actual ?? 0)) * 100,
            ) / 100,
        },
      ],
      metrics: [
        { id: "budget", label: "Budget", kind: "sum", field: "budget" },
        { id: "actual", label: "Actual", kind: "sum", field: "actual" },
      ],
    },
  ),
  group_expense_organizer: col(
    "expense",
    "description",
    [
      text("description", "Description"),
      text("payer", "Paid by"),
      num("amount", "Amount", { min: 0, step: 0.01 }),
      text("sharedBy", "Shared by"),
    ],
    {
      rank: (items) => {
        const people = new Set<string>();
        const expenses = items.map((item) => {
          const payer = String(item.payer ?? "").trim();
          const sharedBy = String(item.sharedBy ?? "")
            .split(/[,+]/)
            .map((name) => name.trim())
            .filter(Boolean);
          if (payer) people.add(payer);
          for (const name of sharedBy) people.add(name);
          return { payer, amount: Number(item.amount ?? 0), sharedBy };
        });
        if (people.size < 2) return [];
        try {
          const result = groupSettlement({
            participants: [...people],
            expenses,
          });
          return [
            ...result.balances.map((entry) => ({
              label: entry.name,
              detail: `paid ${entry.paid} · share ${entry.share} · balance ${entry.balance}`,
            })),
            ...result.transfers.map((transfer) => ({
              label: `${transfer.from} → ${transfer.to}`,
              detail: `${transfer.amount}`,
            })),
          ];
        } catch {
          return [];
        }
      },
      rankTitle: "Balances and settle-up",
    },
  ),
  group_availability_planner: col("member", "member", [
    text("member", "Member"),
    text("busyDates", "Busy dates"),
  ]),
  secret_santa_assignment_tool: col(
    "participant",
    "name",
    [text("name", "Name"), text("exclusions", "Cannot draw")],
    {
      action: {
        label: "Draw names",
        minItems: 3,
        run: (items) => {
          const seed = Math.floor(Math.random() * 1_000_000);
          const result = secretSanta({
            participants: items.map((item) => ({
              name: String(item.name ?? "Participant"),
              exclude: String(item.exclusions ?? "")
                .split(/[,+]/)
                .map((name) => name.trim())
                .filter(Boolean),
            })),
            seed,
          });
          return [
            `Draw seed: ${seed} (share it to reproduce this draw)`,
            ...result.pairs.map((pair) => `${pair.giver} → ${pair.receiver}`),
          ];
        },
      },
    },
  ),

  /* I. Decisions */
  weighted_decision_matrix: {
    kind: "matrix",
    matrix: { mode: "weighted", criteriaLabel: "Criteria" },
  },
  pros_cons_analyzer: col(
    "argument",
    "argument",
    [
      sel("side", "Side", ["Pro", "Con"]),
      text("argument", "Argument"),
      num("weight", "Weight", { min: 0 }),
    ],
    {
      groupBy: "side",
      rank: (items) => {
        const pros = items
          .filter((item) => item.side === "Pro")
          .reduce((sum, item) => sum + Number(item.weight ?? 0), 0);
        const cons = items
          .filter((item) => item.side === "Con")
          .reduce((sum, item) => sum + Number(item.weight ?? 0), 0);
        return [
          { label: "Pros", detail: String(Math.round(pros * 100) / 100) },
          { label: "Cons", detail: String(Math.round(cons * 100) / 100) },
          {
            label: "Net",
            detail: `${Math.round((pros - cons) * 100) / 100} (${pros - cons > 0 ? "leans for" : pros - cons < 0 ? "leans against" : "balanced"})`,
          },
        ];
      },
      rankTitle: "Balance",
    },
  ),
  random_activity_picker: col(
    "activity",
    "activity",
    [text("activity", "Activity"), num("weight", "Weight", { min: 0 })],
    {
      action: {
        label: "Pick activities",
        minItems: 1,
        run: (items) => {
          const seed = Math.floor(Math.random() * 1_000_000);
          const result = pickActivities({
            activities: items.map((item) => ({
              activity: String(item.activity ?? "Activity"),
              weight: Math.max(0.01, Number(item.weight ?? 1)),
            })),
            count: Math.min(3, items.length),
            seed,
          });
          return [`Seed ${seed}`, ...result.picked];
        },
      },
    },
  ),
  priority_ranking_tool: {
    kind: "matrix",
    matrix: { mode: "priority", criteriaLabel: "Items" },
  },
  choice_comparison_tool: {
    kind: "matrix",
    matrix: { mode: "pairwise", criteriaLabel: "Choices" },
  },

  /* J. Digital */
  bookmark_organizer: col(
    "bookmark",
    "title",
    [
      text("title", "Title"),
      text("url", "URL"),
      text("category", "Category"),
      text("tags", "Tags"),
    ],
    { groupBy: "category" },
  ),
  reading_list_tracker: col(
    "book",
    "title",
    [
      text("title", "Title"),
      text("author", "Author"),
      num("pages", "Pages", { min: 1 }),
      num("read", "Pages read", { min: 0 }),
      sel("status", "Status", ["queued", "reading", "finished", "paused"]),
    ],
    {
      derived: [
        {
          key: "pct",
          label: "Progress",
          unit: "%",
          compute: (item) => {
            const pages = Number(item.pages ?? 0);
            return pages > 0
              ? Math.round(
                  Math.min(100, (Number(item.read ?? 0) / pages) * 100),
                )
              : 0;
          },
        },
      ],
      metrics: [
        {
          id: "progress",
          label: "Average progress",
          kind: "average",
          field: "pct",
          unit: "%",
        },
      ],
    },
  ),
  movie_tv_watchlist: col(
    "title",
    "title",
    [
      text("title", "Title"),
      sel("type", "Type", ["movie", "tv"]),
      sel("status", "Status", ["queued", "watching", "finished", "dropped"]),
      num("rating", "Rating (0–10)", { min: 0, max: 10 }),
      num("episodes", "Episodes", { min: 0 }),
      num("watched", "Watched", { min: 0 }),
    ],
    {
      groupBy: "status",
    },
  ),
  personal_collection_tracker: col(
    "item",
    "name",
    [
      text("name", "Name"),
      text("category", "Category"),
      num("quantity", "Quantity", { min: 1 }),
      num("value", "Value", { min: 0, step: 0.01 }),
      sel("condition", "Condition", [
        "mint",
        "near mint",
        "very good",
        "good",
        "fair",
      ]),
    ],
    {
      groupBy: "category",
      metrics: [{ id: "items", label: "Items", kind: "count" }],
    },
  ),
  digital_file_organization_planner: col(
    "file",
    "name",
    [
      text("name", "File"),
      num("sizeMb", "Size (MB)", { min: 0 }),
      text("type", "Type"),
      num("ageDays", "Age (days)", { min: 0 }),
    ],
    {
      groupBy: "type",
      metrics: [
        {
          id: "size",
          label: "Total size",
          kind: "sum",
          field: "sizeMb",
          unit: "MB",
        },
      ],
    },
  ),
};

export function dailyWorkspaceConfig(toolId: string): DailyWorkspaceConfig {
  return DAILY_WORKSPACE[toolId] ?? none;
}

/** Helpers reused by the workspace panels. */
export const dailyUiHelpers = {
  minutesBetween,
  lapTotal: (laps: number[]) => (laps.length > 0 ? lapStats(laps).total : 0),
  multiTimerTotal: (timers: { label: string; seconds: number }[]) =>
    timers.length > 0 ? multiTimerPlan(timers).totalSeconds : 0,
  parkingEstimate: (
    arrival: string,
    departure: string,
    hourlyRate: number,
    dailyMax: number,
  ) => parkingCost({ arrival, departure, hourlyRate, dailyMax }),
  mealCostEstimate: (
    servings: number,
    ingredients: {
      name: string;
      packagePrice: number;
      packageQty: number;
      usedQty: number;
    }[],
  ) => (ingredients.length > 0 ? mealCost({ servings, ingredients }) : null),
  fuelEstimate: (
    distanceKm: number,
    efficiency: number,
    fuelPricePerLiter: number,
  ) =>
    fuelCost({
      distanceKm,
      efficiency,
      efficiencyUnit: "km-per-liter",
      fuelPricePerLiter,
      roundTrip: false,
    }),
  weightedRows: (
    criteria: { name: string; weight: number }[],
    options: { name: string; scores: number[] }[],
  ) =>
    criteria.length > 0 && options.length > 0
      ? weightedMatrix({ criteria, options })
      : null,
  priorityRows: (
    items: {
      item: string;
      urgency: number;
      importance: number;
      effort: number;
    }[],
  ) => (items.length > 0 ? priorityRanking(items) : null),
};
