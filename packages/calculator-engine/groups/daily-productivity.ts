import { inputNumber, inputString } from "../core/spec.ts";
import {
  boardColumns,
  busiestWeek,
  eisenhowerMatrix,
  focusStats,
  goalProgress,
  habitStreaks,
  monthGrid,
  monthLabel,
  monthlyBudgetSplit,
  parseYesNo,
  plannerLoad,
  productivityDashboard,
  round,
  taskSummary,
  timeBlockedSchedule,
} from "../daily/index.ts";
import {
  PLANNING_DISCLAIMER,
  booleanOutput,
  dailyCalculator,
  integerOutput,
  listOutput,
  numberField,
  numberOutput,
  percentOutput,
  selectField,
  textField,
  textOutput,
} from "./daily-shared.ts";

function wordCount(text: string): number {
  return text.trim() ? text.trim().split(/\s+/).length : 0;
}

export const dailyProductivitySpecs = [
  dailyCalculator({
    id: "daily_planner",
    name: "Daily Planner",
    slug: "daily-planner",
    topic: "productivity",
    description:
      "Lay out a day as time blocks from your priority list, with a start time and an end time. The page saves your plan locally.",
    keywords: ["daily planner", "schedule", "time blocking"],
    formula: {
      id: "daily.daily_planner",
      expression: "block(n+1).start = block(n).end",
      assumptions: [
        "Blocks run in the order you list them.",
        PLANNING_DISCLAIMER,
      ],
    },
    fields: [
      textField("date", "Date", "2026-12-23", { rows: 1, hint: "YYYY-MM-DD" }),
      textField("startTime", "Start time", "08:30", { rows: 1, hint: "HH:MM" }),
      textField(
        "items",
        "Priorities",
        "Deep work|90\nEmail and admin|30\nWalk|40\nLunch|45",
        {
          hint: "One per line: task | minutes.",
        },
      ),
      numberField("bufferMinutes", "Buffer between blocks", 5, {
        min: 0,
        max: 60,
      }),
    ],
    outputs: [
      integerOutput("taskCount", "Planned items"),
      integerOutput("plannedMinutes", "Planned minutes", "min"),
      textOutput("endTime", "Day ends at"),
      textOutput("longestBlock", "Longest block"),
      listOutput("schedule", "Schedule"),
    ],
    example: {},
    compute: (input) => {
      const rows = inputString(input, "items")
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean)
        .map((line) => {
          const [label, minutes] = line.split("|").map((cell) => cell.trim());
          if (!label || !minutes)
            throw new Error("Each priority needs “task | minutes”.");
          return { label, minutes: Number(minutes) };
        });
      const buffer = inputNumber(input, "bufferMinutes");
      const withBuffers = rows.flatMap((row, index) =>
        index === rows.length - 1
          ? [{ label: row.label, minutes: row.minutes, type: "task" }]
          : [
              { label: row.label, minutes: row.minutes, type: "task" },
              { label: "Buffer", minutes: buffer, type: "buffer" },
            ],
      );
      const plan = timeBlockedSchedule({
        startTime: inputString(input, "startTime"),
        blocks: withBuffers,
      });
      const longest = [...rows].sort((a, b) => b.minutes - a.minutes)[0]!;
      return {
        taskCount: rows.length,
        plannedMinutes: rows.reduce((sum, row) => sum + row.minutes, 0),
        endTime: plan.endTime,
        longestBlock: `${longest.label} (${longest.minutes} min)`,
        schedule: plan.lines,
      };
    },
  }),

  dailyCalculator({
    id: "weekly_planner",
    name: "Weekly Planner",
    slug: "weekly-planner",
    topic: "productivity",
    description:
      "Distribute tasks across the week and see which days are overloaded against a daily target.",
    keywords: ["weekly planner", "week", "balance"],
    formula: {
      id: "daily.weekly_planner",
      expression: "dayLoad = Σ minutes for each weekday",
      assumptions: [
        "Balance compares days against your daily target.",
        PLANNING_DISCLAIMER,
      ],
    },
    fields: [
      textField("weekStart", "Week starts", "2026-12-21", {
        rows: 1,
        hint: "YYYY-MM-DD (any day)",
      }),
      textField(
        "entries",
        "Tasks",
        "Mon|Planning|60\nTue|Deep work|180\nWed|Deep work|150\nThu|Meetings|120\nFri|Review|90",
        {
          hint: "One per line: weekday | task | minutes.",
        },
      ),
      numberField("dailyTargetMinutes", "Daily target", 480, {
        min: 30,
        max: 1440,
      }),
    ],
    outputs: [
      integerOutput("totalMinutes", "Total planned", "min"),
      numberOutput("averageMinutes", "Average per day", "min"),
      textOutput("busiestDay", "Busiest day"),
      listOutput("overDays", "Days over target"),
      listOutput("perDay", "Load by day"),
    ],
    example: {},
    compute: (input) => {
      const rows = inputString(input, "entries")
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean)
        .map((line) => {
          const [day, task, minutes] = line
            .split("|")
            .map((cell) => cell.trim());
          if (!day || !task || !minutes)
            throw new Error("Each task needs “weekday | task | minutes”.");
          return { day, task, minutes: Number(minutes) };
        });
      const load = plannerLoad(rows, inputNumber(input, "dailyTargetMinutes"));
      return {
        totalMinutes: load.totalMinutes,
        averageMinutes: round(load.totalMinutes / 7, 1),
        busiestDay: [...load.perDay].sort((a, b) => b.minutes - a.minutes)[0]!
          .day,
        overDays: load.overDays,
        perDay: load.perDay.map(
          (day) => `${day.day}: ${day.minutes} min${day.over ? " (over)" : ""}`,
        ),
      };
    },
  }),

  dailyCalculator({
    id: "monthly_planner",
    name: "Monthly Planner",
    slug: "monthly-planner",
    topic: "productivity",
    description:
      "Plan a month: events on a real calendar grid, weekly distribution, goal hours and a weekly budget split.",
    keywords: ["monthly planner", "calendar", "goals"],
    formula: {
      id: "daily.monthly_planner",
      expression: "week of a date = floor((lead + day − 1) / 7)",
      assumptions: ["Weeks start on Monday.", PLANNING_DISCLAIMER],
    },
    fields: [
      textField("month", "Month", "2026-12", { rows: 1, hint: "YYYY-MM" }),
      textField(
        "events",
        "Events",
        "2026-12-24|Family dinner\n2026-12-31|New Year prep\n2026-12-05|Market",
        {
          hint: "One per line: YYYY-MM-DD | event.",
        },
      ),
      numberField("goalHours", "Monthly goal hours", 40, { min: 0, max: 1000 }),
      numberField("monthBudget", "Monthly flexible budget", 800, {
        min: 0,
        max: 1e9,
      }),
      numberField("fixedSharePct", "Fixed costs share", 50, {
        min: 0,
        max: 90,
      }),
    ],
    outputs: [
      textOutput("monthLabel", "Month"),
      integerOutput("daysInGrid", "Days in the grid"),
      integerOutput("eventCount", "Events"),
      textOutput("busiestWeekLabel", "Busiest week"),
      numberOutput("goalPerWeek", "Goal hours per week", "h"),
      listOutput("weeklyBudget", "Weekly flexible budget"),
      listOutput("eventLines", "Events"),
    ],
    example: {},
    compute: (input) => {
      const month = inputString(input, "month");
      const { days } = monthGrid(month);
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
          return `${date} ${title}`;
        });
      const split = monthlyBudgetSplit({
        monthBudget: inputNumber(input, "monthBudget"),
        weeks: 5,
        fixedShare: inputNumber(input, "fixedSharePct"),
      });
      return {
        monthLabel: monthLabel(month),
        daysInGrid: days.length,
        eventCount: events.length,
        busiestWeekLabel: busiestWeek(
          month,
          events.map((event) => event.slice(0, 10)),
        ),
        goalPerWeek: round(inputNumber(input, "goalHours") / 4.345, 2),
        weeklyBudget: split.lines,
        eventLines: events,
      };
    },
  }),

  dailyCalculator({
    id: "todo_list",
    name: "To-Do List",
    slug: "to-do-list",
    topic: "productivity",
    description:
      "Score a to-do list by completion, priority and remaining effort, and get the next tasks to do.",
    keywords: ["todo", "task list", "checklist"],
    formula: {
      id: "daily.todo",
      expression: "completion = done / total",
      assumptions: ["Priority is 1 (low) to 3 (high).", PLANNING_DISCLAIMER],
    },
    fields: [
      textField(
        "items",
        "Tasks",
        "Fix tap|3|no\nSend invoice|2|yes\nBook dentist|2|no\nWater plants|1|no",
        {
          hint: "One per line: task | priority 1–3 | done (yes/no).",
        },
      ),
    ],
    outputs: [
      integerOutput("total", "Tasks"),
      integerOutput("done", "Done"),
      integerOutput("open", "Open"),
      percentOutput("completionPct", "Completion"),
      integerOutput("highPriorityOpen", "High-priority open"),
      listOutput("nextUp", "Next up"),
    ],
    example: {},
    compute: (input) => {
      const items = inputString(input, "items")
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean)
        .map((line) => {
          const [title, priority, done] = line
            .split("|")
            .map((cell) => cell.trim());
          if (!title || !priority)
            throw new Error("Each task needs “task | priority | done”.");
          const value = Number(priority);
          if (!(value >= 1 && value <= 3))
            throw new Error("Priority must be 1–3.");
          return { title, priority: value, done: parseYesNo(done ?? "no") };
        });
      const summary = taskSummary(items);
      const nextUp = items
        .filter((item) => !item.done)
        .sort((a, b) => b.priority - a.priority)
        .map((item) => `${item.title} (P${item.priority})`);
      return {
        total: summary.total,
        done: summary.done,
        open: summary.open,
        completionPct: summary.completionPct,
        highPriorityOpen: summary.highPriorityOpen,
        nextUp,
      };
    },
  }),

  dailyCalculator({
    id: "task_board",
    name: "Task Board",
    slug: "task-board",
    topic: "productivity",
    description:
      "Group tasks into To do, In progress and Done, flag columns over your WIP limit and measure completion.",
    keywords: ["task board", "kanban", "wip"],
    formula: {
      id: "daily.task_board",
      expression: "completion = cards in Done / total cards",
      assumptions: [
        "Columns are To do, In progress and Done.",
        "The WIP limit applies to In progress.",
      ],
    },
    fields: [
      textField(
        "tasks",
        "Tasks",
        "Draft report|In progress|2\nCall supplier|To do|1\nReview PR|In progress|3\nShip release|Done|2",
        {
          hint: "One per line: task | column | priority.",
        },
      ),
      numberField("wipLimit", "WIP limit for In progress", 2, {
        min: 1,
        max: 20,
      }),
    ],
    outputs: [
      integerOutput("total", "Cards"),
      percentOutput("completionPct", "Completion"),
      integerOutput("todo", "To do"),
      integerOutput("inProgress", "In progress"),
      integerOutput("doneCount", "Done"),
      listOutput("overLimit", "Columns over WIP"),
      listOutput("columns", "Board"),
    ],
    example: {},
    compute: (input) => {
      const columns = ["To do", "In progress", "Done"];
      const cards = inputString(input, "tasks")
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean)
        .map((line) => {
          const [title, column] = line.split("|").map((cell) => cell.trim());
          if (!title || !column)
            throw new Error("Each card needs “task | column”.");
          return { title, column };
        });
      const board = boardColumns(
        cards,
        columns,
        inputNumber(input, "wipLimit"),
      );
      return {
        total: board.totalCards,
        completionPct: board.completionPct,
        todo: board.columns[0]!.cards.length,
        inProgress: board.columns[1]!.cards.length,
        doneCount: board.columns[2]!.cards.length,
        overLimit: board.blockedColumns,
        columns: board.columns.map(
          (column) => `${column.name}: ${column.cards.join(", ") || "empty"}`,
        ),
      };
    },
  }),

  dailyCalculator({
    id: "eisenhower_matrix",
    name: "Eisenhower Matrix",
    slug: "eisenhower-matrix",
    topic: "productivity",
    description:
      "Sort tasks into Do, Schedule, Delegate and Drop by urgency and importance, then get a recommended order.",
    keywords: ["eisenhower", "urgent important", "prioritize"],
    formula: {
      id: "daily.eisenhower",
      expression: "quadrant = f(urgent, important)",
      assumptions: [
        "Urgency and importance are your own judgements.",
        "Do now: urgent + important.",
      ],
    },
    fields: [
      textField(
        "tasks",
        "Tasks",
        "Fix outage|yes|yes\nPlan Q1|no|yes\nReply vendor|yes|no\nScroll feed|no|no",
        {
          hint: "One per line: task | urgent (yes/no) | important (yes/no).",
        },
      ),
    ],
    outputs: [
      integerOutput("doCount", "Do now"),
      integerOutput("scheduleCount", "Schedule"),
      integerOutput("delegateCount", "Delegate"),
      integerOutput("dropCount", "Drop"),
      listOutput("doNow", "Do now list"),
      listOutput("recommendedOrder", "Recommended order"),
    ],
    example: {},
    compute: (input) => {
      const tasks = inputString(input, "tasks")
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean)
        .map((line) => {
          const [title, urgent, important] = line
            .split("|")
            .map((cell) => cell.trim());
          if (!title) throw new Error("Each task needs a name.");
          return {
            title,
            urgent: parseYesNo(urgent ?? "no"),
            important: parseYesNo(important ?? "no"),
          };
        });
      const matrix = eisenhowerMatrix(tasks);
      return {
        doCount: matrix.counts.do,
        scheduleCount: matrix.counts.schedule,
        delegateCount: matrix.counts.delegate,
        dropCount: matrix.counts.drop,
        doNow: matrix.quadrants.do,
        recommendedOrder: matrix.recommendedOrder,
      };
    },
  }),

  dailyCalculator({
    id: "habit_tracker",
    name: "Habit Tracker",
    slug: "habit-tracker",
    topic: "productivity",
    description:
      "Measure a habit's current streak, best streak, last-30-day rate and this week's progress against a target.",
    keywords: ["habit", "streak", "tracker"],
    formula: {
      id: "daily.habit",
      expression:
        "streak = consecutive completed days ending today or yesterday",
      assumptions: [
        "A streak survives today being incomplete until the day ends.",
        "Dates are YYYY-MM-DD and local to you.",
      ],
    },
    fields: [
      textField("habit", "Habit", "Morning walk"),
      textField(
        "dates",
        "Completion dates",
        "2026-12-20, 2026-12-21, 2026-12-22",
        {
          hint: "Comma or line separated YYYY-MM-DD dates.",
        },
      ),
      textField("today", "Today", "2026-12-23", {
        rows: 1,
        hint: "YYYY-MM-DD",
      }),
      numberField("targetPerWeek", "Target per week", 5, {
        min: 1,
        max: 7,
        step: 1,
      }),
    ],
    outputs: [
      integerOutput("currentStreak", "Current streak", "days"),
      integerOutput("bestStreak", "Best streak", "days"),
      percentOutput("last30Pct", "Last 30 days"),
      integerOutput("weekCount", "This week"),
      booleanOutput("weeklyTargetMet", "Weekly target met"),
      booleanOutput("missingToday", "Not done today"),
    ],
    example: {},
    compute: (input) => {
      const dates = inputString(input, "dates")
        .split(/[\n,;]+/)
        .map((date) => date.trim())
        .filter(Boolean);
      const result = habitStreaks({
        dates,
        today: inputString(input, "today"),
        targetPerWeek: inputNumber(input, "targetPerWeek"),
      });
      return {
        currentStreak: result.currentStreak,
        bestStreak: result.bestStreak,
        last30Pct: result.last30Pct,
        weekCount: result.weekCount,
        weeklyTargetMet: result.weeklyTargetMet,
        missingToday: result.missingToday,
      };
    },
  }),

  dailyCalculator({
    id: "goal_tracker",
    name: "Goal Tracker",
    slug: "goal-tracker",
    topic: "productivity",
    description:
      "Track progress toward a goal, the required weekly pace and whether you are ahead of schedule.",
    keywords: ["goal", "progress", "deadline"],
    formula: {
      id: "daily.goal",
      expression: "requiredPerWeek = (target − current) / daysLeft · 7",
      assumptions: [
        "Progress is linear and the pace is a simple projection.",
        PLANNING_DISCLAIMER,
      ],
    },
    fields: [
      textField("goal", "Goal", "Read 24 books"),
      numberField("target", "Target", 24, { min: 0.01, max: 1e9 }),
      numberField("current", "Current progress", 9, { min: 0, max: 1e9 }),
      textField("startDate", "Start date", "2026-01-01", {
        rows: 1,
        hint: "YYYY-MM-DD",
      }),
      textField("deadline", "Deadline", "2026-12-31", {
        rows: 1,
        hint: "YYYY-MM-DD",
      }),
      textField("today", "Today", "2026-12-23", {
        rows: 1,
        hint: "YYYY-MM-DD",
      }),
    ],
    outputs: [
      percentOutput("percent", "Complete"),
      numberOutput("remaining", "Remaining"),
      integerOutput("daysLeft", "Days left"),
      numberOutput("requiredPerWeek", "Required per week"),
      booleanOutput("onTrack", "On track"),
      textOutput("paceLabel", "Pace"),
    ],
    example: {},
    compute: (input) => {
      const result = goalProgress({
        target: inputNumber(input, "target"),
        current: inputNumber(input, "current"),
        startDate: inputString(input, "startDate"),
        deadline: inputString(input, "deadline"),
        today: inputString(input, "today"),
      });
      return {
        percent: result.percent,
        remaining: result.remaining,
        daysLeft: result.daysLeft,
        requiredPerWeek: result.requiredPerWeek,
        onTrack: result.onTrack,
        paceLabel: result.paceLabel,
      };
    },
  }),

  dailyCalculator({
    id: "focus_session_tracker",
    name: "Focus Session Tracker",
    slug: "focus-session-tracker",
    topic: "productivity",
    description:
      "Summarize focus sessions: total time, best day, time per label and day-to-day streaks.",
    keywords: ["focus", "deep work", "sessions"],
    formula: {
      id: "daily.focus",
      expression: "average = total minutes / distinct days",
      assumptions: [
        "Sessions are entered as date | minutes | label.",
        "A streak is consecutive days with at least one session.",
      ],
    },
    fields: [
      textField(
        "sessions",
        "Sessions",
        "2026-12-21|50|Writing\n2026-12-21|25|Admin\n2026-12-22|90|Writing\n2026-12-23|45|Study",
        {
          hint: "One per line: YYYY-MM-DD | minutes | label.",
        },
      ),
    ],
    outputs: [
      integerOutput("sessions", "Sessions"),
      numberOutput("totalMinutes", "Total minutes", "min"),
      numberOutput("averagePerDay", "Average per active day", "min"),
      numberOutput("longestMinutes", "Longest session", "min"),
      textOutput("bestDay", "Best day"),
      integerOutput("streakDays", "Longest day streak", "days"),
      listOutput("byLabel", "By label"),
    ],
    example: {},
    compute: (input) => {
      const sessions = inputString(input, "sessions")
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean)
        .map((line) => {
          const [date, minutes, label] = line
            .split("|")
            .map((cell) => cell.trim());
          if (!date || !minutes)
            throw new Error("Each session needs “date | minutes”.");
          return { date, minutes: Number(minutes), label };
        });
      const result = focusStats(sessions);
      return {
        sessions: result.sessions,
        totalMinutes: result.totalMinutes,
        averagePerDay: result.averagePerDay,
        longestMinutes: result.longestMinutes,
        bestDay: result.bestDay,
        streakDays: result.streakDays,
        byLabel: result.byLabel.map(
          (entry) => `${entry.label}: ${entry.minutes} min`,
        ),
      };
    },
  }),

  dailyCalculator({
    id: "time_blocking_planner",
    name: "Time Blocking Planner",
    slug: "time-blocking-planner",
    topic: "productivity",
    description:
      "Turn a list of blocks into a clock timeline and a breakdown of minutes by block type.",
    keywords: ["time blocking", "schedule", "calendar"],
    formula: {
      id: "daily.time_blocks",
      expression: "start(n+1) = start(n) + minutes(n)",
      assumptions: ["Blocks are sequential with no gaps.", PLANNING_DISCLAIMER],
    },
    fields: [
      textField("startTime", "Start time", "09:00", { rows: 1, hint: "HH:MM" }),
      textField(
        "blocks",
        "Blocks",
        "Deep work|90|focus\nBreak|15|rest\nMeetings|45|meeting\nAdmin|30|admin",
        {
          hint: "One per line: label | minutes | type.",
        },
      ),
    ],
    outputs: [
      integerOutput("blockCount", "Blocks"),
      integerOutput("totalMinutes", "Total minutes", "min"),
      textOutput("endTime", "Ends at"),
      listOutput("byType", "Minutes by type"),
      listOutput("timeline", "Timeline"),
    ],
    example: {},
    compute: (input) => {
      const blocks = inputString(input, "blocks")
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean)
        .map((line) => {
          const [label, minutes, type] = line
            .split("|")
            .map((cell) => cell.trim());
          if (!label || !minutes)
            throw new Error("Each block needs “label | minutes”.");
          return { label, minutes: Number(minutes), type };
        });
      const plan = timeBlockedSchedule({
        startTime: inputString(input, "startTime"),
        blocks,
      });
      return {
        blockCount: blocks.length,
        totalMinutes: plan.totalMinutes,
        endTime: plan.endTime,
        byType: Object.entries(plan.byType).map(
          ([type, minutes]) => `${type}: ${minutes} min`,
        ),
        timeline: plan.lines,
      };
    },
  }),

  dailyCalculator({
    id: "personal_kanban_board",
    name: "Personal Kanban Board",
    slug: "personal-kanban-board",
    topic: "productivity",
    description:
      "Flow metrics for a personal kanban: cards per column, WIP breaches and completion.",
    keywords: ["kanban", "board", "flow"],
    formula: {
      id: "daily.personal_kanban",
      expression: "completion = done / total",
      assumptions: [
        "Columns are Backlog, Next, In progress, Review and Done.",
        "WIP limits apply to In progress and Review.",
      ],
    },
    fields: [
      textField(
        "cards",
        "Cards",
        "Taxes|Backlog\nGarden plan|Next\nWebsite draft|In progress\nInvoice|In progress\nBook edit|Review\nPassport|Done",
        {
          hint: "One per line: card | column.",
        },
      ),
      numberField("wipLimit", "WIP limit", 2, { min: 1, max: 20 }),
    ],
    outputs: [
      integerOutput("total", "Cards"),
      percentOutput("completionPct", "Completion"),
      listOutput("overLimit", "Columns over WIP"),
      listOutput("columns", "Columns"),
    ],
    example: {},
    compute: (input) => {
      const columns = ["Backlog", "Next", "In progress", "Review", "Done"];
      const cards = inputString(input, "cards")
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean)
        .map((line) => {
          const [title, column] = line.split("|").map((cell) => cell.trim());
          if (!title || !column)
            throw new Error("Each card needs “card | column”.");
          return { title, column };
        });
      const board = boardColumns(
        cards,
        columns,
        inputNumber(input, "wipLimit"),
      );
      return {
        total: board.totalCards,
        completionPct: board.completionPct,
        overLimit: board.blockedColumns,
        columns: board.columns.map(
          (column) => `${column.name}: ${column.cards.length}`,
        ),
      };
    },
  }),

  dailyCalculator({
    id: "quick_notes",
    name: "Quick Notes",
    slug: "quick-notes",
    topic: "productivity",
    description:
      "Take a quick note and get its word count, reading time, tags and a summary line. The page saves notes locally.",
    keywords: ["notes", "notepad", "scratchpad"],
    formula: {
      id: "daily.quick_notes",
      expression: "readingMinutes = wordCount / 200",
      assumptions: ["Reading speed is assumed at 200 words per minute."],
    },
    fields: [
      textField("title", "Title", "Grocery ideas"),
      textField(
        "notes",
        "Note",
        "Try the lentil soup again. Buy oats, lemons and olive oil.\nAsk Sam for the recipe.",
        { rows: 6 },
      ),
      textField("tags", "Tags", "food, errands", { rows: 1 }),
    ],
    outputs: [
      integerOutput("words", "Words"),
      integerOutput("characters", "Characters"),
      numberOutput("readingMinutes", "Reading time", "min"),
      textOutput("summary", "Summary"),
      listOutput("tags", "Tags"),
      booleanOutput("longNote", "Longer than 5 minutes"),
    ],
    example: {},
    compute: (input) => {
      const notes = inputString(input, "notes");
      const words = wordCount(notes);
      const tags = inputString(input, "tags")
        .split(/[\n,;]+/)
        .map((tag) => tag.trim().replace(/^#/, ""))
        .filter(Boolean)
        .slice(0, 20);
      if (notes.length > 20_000)
        throw new Error("Keep notes under 20,000 characters.");
      const readingMinutes = round(words / 200, 2);
      return {
        words,
        characters: notes.length,
        readingMinutes,
        summary: notes.trim().split(/\r?\n/)[0]?.slice(0, 120) || "Empty note",
        tags,
        longNote: readingMinutes > 5,
      };
    },
  }),

  dailyCalculator({
    id: "daily_journal",
    name: "Daily Journal",
    slug: "daily-journal",
    topic: "productivity",
    description:
      "Write a dated journal entry with a mood and gratitude list, and get length and reflection prompts. Entries stay local.",
    keywords: ["journal", "diary", "reflection"],
    formula: {
      id: "daily.journal",
      expression: "moodScore = 1..5 by mood",
      assumptions: ["Mood is a self-report, not a clinical measure."],
    },
    fields: [
      textField("date", "Date", "2026-12-23", { rows: 1, hint: "YYYY-MM-DD" }),
      selectField("mood", "Mood", "good", [
        "great",
        "good",
        "ok",
        "low",
        "bad",
      ]),
      textField(
        "entry",
        "Entry",
        "Finished the planner page and took a long walk after lunch.",
        { rows: 6 },
      ),
      textField("gratitude", "Grateful for", "Quiet mornings, good coffee", {
        rows: 2,
      }),
    ],
    outputs: [
      integerOutput("words", "Words"),
      numberOutput("readingMinutes", "Reading time", "min"),
      integerOutput("moodScore", "Mood score", "/5"),
      integerOutput("gratitudeCount", "Gratitude items"),
      textOutput("prompt", "Reflection prompt"),
      textOutput("lengthLabel", "Entry length"),
    ],
    example: {},
    compute: (input) => {
      const entry = inputString(input, "entry");
      const scores: Record<string, number> = {
        great: 5,
        good: 4,
        ok: 3,
        low: 2,
        bad: 1,
      };
      const mood = inputString(input, "mood");
      if (!(mood in scores)) throw new Error("Choose a mood.");
      const words = wordCount(entry);
      const prompts = [
        "What went better than expected today, and why?",
        "What would you do differently tomorrow?",
        "Which small win deserves credit?",
        "What drained energy, and what restored it?",
      ];
      const gratitude = inputString(input, "gratitude")
        .split(/[\n,;]+/)
        .map((item) => item.trim())
        .filter(Boolean);
      return {
        words,
        readingMinutes: round(words / 200, 2),
        moodScore: scores[mood]!,
        gratitudeCount: gratitude.length,
        prompt: prompts[words % prompts.length]!,
        lengthLabel:
          words < 30
            ? "Short entry"
            : words < 120
              ? "Solid entry"
              : "Deep entry",
      };
    },
  }),

  dailyCalculator({
    id: "project_checklist",
    name: "Project Checklist",
    slug: "project-checklist",
    topic: "productivity",
    description:
      "Track a project's checklist by owner and completion, and surface items with no owner.",
    keywords: ["project", "checklist", "owner"],
    formula: {
      id: "daily.project_checklist",
      expression: "progress = done / items",
      assumptions: ["An item without an owner is flagged as a blocker."],
    },
    fields: [
      textField("project", "Project", "Launch newsletter"),
      textField(
        "items",
        "Checklist",
        "Write intro|Sam|yes\nDesign header|Ana|yes\nSchedule send||no\nProofread|Sam|no",
        {
          hint: "One per line: item | owner | done (yes/no).",
        },
      ),
    ],
    outputs: [
      percentOutput("progressPct", "Progress"),
      integerOutput("done", "Done"),
      integerOutput("remaining", "Remaining"),
      listOutput("owners", "Items per owner"),
      listOutput("blockers", "No owner"),
      listOutput("nextItems", "Next items"),
    ],
    example: {},
    compute: (input) => {
      const items = inputString(input, "items")
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean)
        .map((line) => {
          const [title, owner, done] = line
            .split("|")
            .map((cell) => cell.trim());
          if (!title) throw new Error("Each checklist line needs an item.");
          return { title, owner: owner ?? "", done: parseYesNo(done ?? "no") };
        });
      if (items.length === 0)
        throw new Error("Add at least one checklist item.");
      const done = items.filter((item) => item.done).length;
      const owners = new Map<string, number>();
      for (const item of items)
        if (item.owner)
          owners.set(item.owner, (owners.get(item.owner) ?? 0) + 1);
      return {
        progressPct: round((done / items.length) * 100, 1),
        done,
        remaining: items.length - done,
        owners: [...owners.entries()].map(
          ([owner, count]) => `${owner}: ${count}`,
        ),
        blockers: items
          .filter((item) => !item.done && !item.owner)
          .map((item) => item.title),
        nextItems: items
          .filter((item) => !item.done)
          .slice(0, 5)
          .map((item) => item.title),
      };
    },
  }),

  dailyCalculator({
    id: "productivity_dashboard",
    name: "Productivity Dashboard",
    slug: "productivity-dashboard",
    topic: "productivity",
    description:
      "Score a day across tasks, focus and habits with three progress rings and one overall score.",
    keywords: ["dashboard", "productivity score", "summary"],
    formula: {
      id: "daily.productivity_dashboard",
      expression: "overall = (task% + focus% + habit%) / 3",
      assumptions: [
        "Each area is capped at 100%.",
        "The score is a reflection aid, not a performance review.",
      ],
    },
    fields: [
      numberField("tasksCompleted", "Tasks completed", 6, { min: 0, max: 100 }),
      numberField("tasksPlanned", "Tasks planned", 8, { min: 0, max: 100 }),
      numberField("focusMinutes", "Focus minutes", 95, { min: 0, max: 1440 }),
      numberField("focusTargetMinutes", "Focus target", 120, {
        min: 1,
        max: 1440,
      }),
      numberField("habitsDone", "Habits done", 3, { min: 0, max: 20 }),
      numberField("habitsTotal", "Habits planned", 4, { min: 0, max: 20 }),
    ],
    outputs: [
      percentOutput("taskPct", "Tasks"),
      percentOutput("focusPct", "Focus"),
      percentOutput("habitPct", "Habits"),
      percentOutput("overallPct", "Overall"),
      numberOutput("score", "Score", "/10"),
      textOutput("insight", "Insight"),
    ],
    example: {},
    compute: (input) => {
      const result = productivityDashboard({
        tasksCompleted: inputNumber(input, "tasksCompleted"),
        tasksPlanned: inputNumber(input, "tasksPlanned"),
        focusMinutes: inputNumber(input, "focusMinutes"),
        focusTargetMinutes: inputNumber(input, "focusTargetMinutes"),
        habitsDone: inputNumber(input, "habitsDone"),
        habitsTotal: inputNumber(input, "habitsTotal"),
      });
      return {
        taskPct: result.taskPct,
        focusPct: result.focusPct,
        habitPct: result.habitPct,
        overallPct: result.overallPct,
        score: result.score,
        insight: result.insight,
      };
    },
  }),
];
