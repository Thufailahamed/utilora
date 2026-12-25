/**
 * Tasks, boards, habits and goals.
 *
 * These helpers power both the stateless registry tools and the interactive
 * local-first workspaces. Nothing here stores anything: the caller owns data.
 */
import { formatMinutes, percentOf, round } from "./types.ts";
import {
  addDays,
  compareIso,
  daysBetween,
  parseIsoDate,
  recurrenceDates,
  weekdayName,
  type RecurrenceFrequency,
} from "./calendar.ts";

export type TaskItem = {
  title: string;
  priority: number;
  done: boolean;
  category?: string;
};

export function taskSummary(items: readonly TaskItem[]): {
  total: number;
  done: number;
  open: number;
  completionPct: number;
  highPriorityOpen: number;
  remainingWeight: number;
} {
  const total = items.length;
  const done = items.filter((item) => item.done).length;
  const highPriorityOpen = items.filter(
    (item) => !item.done && item.priority >= 3,
  ).length;
  return {
    total,
    done,
    open: total - done,
    completionPct: percentOf(done, total),
    highPriorityOpen,
    remainingWeight: round(
      items
        .filter((item) => !item.done)
        .reduce((sum, item) => sum + item.priority, 0),
      1,
    ),
  };
}

export type EisenhowerTask = {
  title: string;
  urgent: boolean;
  important: boolean;
};

export function eisenhowerMatrix(tasks: readonly EisenhowerTask[]): {
  quadrants: Record<"do" | "schedule" | "delegate" | "drop", string[]>;
  counts: Record<"do" | "schedule" | "delegate" | "drop", number>;
  recommendedOrder: string[];
} {
  const quadrants = {
    do: [] as string[],
    schedule: [] as string[],
    delegate: [] as string[],
    drop: [] as string[],
  };
  for (const task of tasks) {
    const key = task.urgent
      ? task.important
        ? "do"
        : "delegate"
      : task.important
        ? "schedule"
        : "drop";
    quadrants[key].push(task.title);
  }
  return {
    quadrants,
    counts: {
      do: quadrants.do.length,
      schedule: quadrants.schedule.length,
      delegate: quadrants.delegate.length,
      drop: quadrants.drop.length,
    },
    recommendedOrder: [
      ...quadrants.do,
      ...quadrants.schedule,
      ...quadrants.delegate,
      ...quadrants.drop,
    ],
  };
}

export type BoardCard = { title: string; column: string; priority?: number };

export function boardColumns(
  cards: readonly BoardCard[],
  columns: readonly string[],
  wipLimit = 3,
): {
  columns: { name: string; cards: string[]; overLimit: boolean }[];
  completionPct: number;
  blockedColumns: string[];
  totalCards: number;
} {
  if (columns.length === 0) throw new Error("Define at least one column.");
  const known = new Set(columns);
  for (const card of cards)
    if (!known.has(card.column))
      throw new Error(
        `Card “${card.title}” uses unknown column “${card.column}”.`,
      );
  const built = columns.map((name, index) => {
    const items = cards
      .filter((card) => card.column === name)
      .map((card) => card.title);
    return {
      name,
      cards: items,
      overLimit:
        index > 0 && index < columns.length - 1 && items.length > wipLimit,
    };
  });
  const doneColumn = columns[columns.length - 1]!;
  const done = cards.filter((card) => card.column === doneColumn).length;
  return {
    columns: built,
    completionPct: percentOf(done, cards.length),
    blockedColumns: built
      .filter((column) => column.overLimit)
      .map((column) => column.name),
    totalCards: cards.length,
  };
}

/** Current and best completion streak for a habit's completion dates. */
export function habitStreaks(options: {
  dates: readonly string[];
  today: string;
  targetPerWeek: number;
}): {
  currentStreak: number;
  bestStreak: number;
  last30Pct: number;
  weekCount: number;
  weeklyTargetMet: boolean;
  missingToday: boolean;
} {
  const unique = [...new Set(options.dates)].sort(compareIso);
  for (const date of unique) parseIsoDate(date);
  parseIsoDate(options.today);
  if (!(options.targetPerWeek >= 1 && options.targetPerWeek <= 7))
    throw new Error("Weekly target must be 1–7.");
  let best = 0;
  let run = 0;
  let previous: string | null = null;
  for (const date of unique) {
    run = previous && daysBetween(previous, date) === 1 ? run + 1 : 1;
    best = Math.max(best, run);
    previous = date;
  }
  let current = 0;
  let cursor = options.today;
  const set = new Set(unique);
  if (!set.has(cursor)) cursor = addDays(cursor, -1);
  while (set.has(cursor)) {
    current += 1;
    cursor = addDays(cursor, -1);
  }
  const last30 = Array.from({ length: 30 }, (_, index) =>
    addDays(options.today, -index),
  );
  const completed30 = last30.filter((date) => set.has(date)).length;
  const weekStart = addDays(
    options.today,
    -((new Date(`${options.today}T00:00:00Z`).getUTCDay() + 6) % 7),
  );
  const weekCount = Array.from({ length: 7 }, (_, index) =>
    addDays(weekStart, index),
  ).filter((date) => set.has(date)).length;
  return {
    currentStreak: current,
    bestStreak: best,
    last30Pct: round((completed30 / 30) * 100, 1),
    weekCount,
    weeklyTargetMet: weekCount >= options.targetPerWeek,
    missingToday: !set.has(options.today),
  };
}

export function goalProgress(options: {
  target: number;
  current: number;
  startDate: string;
  deadline: string;
  today: string;
}): {
  percent: number;
  remaining: number;
  daysLeft: number;
  requiredPerWeek: number;
  onTrack: boolean;
  paceLabel: string;
} {
  if (!(options.target > 0)) throw new Error("Goal target must be positive.");
  if (options.current < 0) throw new Error("Progress must not be negative.");
  const totalDays = daysBetween(options.startDate, options.deadline);
  if (totalDays <= 0)
    throw new Error("The deadline must be after the start date.");
  const daysLeft = daysBetween(options.today, options.deadline);
  const percent = round(
    Math.min(100, (options.current / options.target) * 100),
    1,
  );
  const remaining = round(Math.max(0, options.target - options.current), 2);
  const expected =
    (options.target * Math.max(0, totalDays - Math.max(0, daysLeft))) /
    totalDays;
  const onTrack = options.current >= expected - 1e-9;
  return {
    percent,
    remaining,
    daysLeft,
    requiredPerWeek:
      daysLeft > 0 ? round((remaining / daysLeft) * 7, 2) : remaining,
    onTrack,
    paceLabel: onTrack ? "On track" : "Behind the required pace",
  };
}

export function focusStats(
  sessions: readonly { date: string; minutes: number; label?: string }[],
): {
  totalMinutes: number;
  sessions: number;
  averagePerDay: number;
  longestMinutes: number;
  byLabel: { label: string; minutes: number }[];
  bestDay: string;
  streakDays: number;
} {
  if (sessions.length === 0) throw new Error("Add at least one focus session.");
  const byDay = new Map<string, number>();
  const byLabel = new Map<string, number>();
  let longest = 0;
  for (const session of sessions) {
    parseIsoDate(session.date);
    if (!(session.minutes > 0))
      throw new Error("Session minutes must be positive.");
    byDay.set(session.date, (byDay.get(session.date) ?? 0) + session.minutes);
    const label = session.label?.trim() || "Focus";
    byLabel.set(label, (byLabel.get(label) ?? 0) + session.minutes);
    longest = Math.max(longest, session.minutes);
  }
  const total = sessions.reduce((sum, session) => sum + session.minutes, 0);
  const days = [...byDay.keys()].sort(compareIso);
  let streak = 1;
  let bestStreak = 1;
  for (let index = 1; index < days.length; index += 1) {
    streak = daysBetween(days[index - 1]!, days[index]!) === 1 ? streak + 1 : 1;
    bestStreak = Math.max(bestStreak, streak);
  }
  const bestDay = [...byDay.entries()].sort((a, b) => b[1] - a[1])[0]!;
  return {
    totalMinutes: round(total, 1),
    sessions: sessions.length,
    averagePerDay: round(total / byDay.size, 1),
    longestMinutes: longest,
    byLabel: [...byLabel.entries()]
      .map(([label, minutes]) => ({ label, minutes: round(minutes, 1) }))
      .sort((a, b) => b.minutes - a.minutes),
    bestDay: `${bestDay[0]} (${formatMinutes(bestDay[1])})`,
    streakDays: bestStreak,
  };
}

/** Next occurrence of a repeating task from a completion date. */
export function nextOccurrence(options: {
  lastDone: string;
  frequency: RecurrenceFrequency;
  interval?: number;
}): { dates: string[]; nextDate: string; weekday: string } {
  const dates = recurrenceDates({
    start: addDays(options.lastDone, 1),
    frequency: options.frequency,
    interval: options.interval ?? 1,
    count: 3,
  });
  return { dates, nextDate: dates[0]!, weekday: weekdayName(dates[0]!) };
}

/** Progress ring percentages for a small productivity dashboard. */
export function productivityDashboard(options: {
  tasksCompleted: number;
  tasksPlanned: number;
  focusMinutes: number;
  focusTargetMinutes: number;
  habitsDone: number;
  habitsTotal: number;
}): {
  taskPct: number;
  focusPct: number;
  habitPct: number;
  overallPct: number;
  score: number;
  insight: string;
} {
  const clampPct = (part: number, whole: number) =>
    whole <= 0 ? 0 : round(Math.min(100, (part / whole) * 100), 1);
  const taskPct = clampPct(options.tasksCompleted, options.tasksPlanned);
  const focusPct = clampPct(options.focusMinutes, options.focusTargetMinutes);
  const habitPct = clampPct(options.habitsDone, options.habitsTotal);
  const overallPct = round((taskPct + focusPct + habitPct) / 3, 1);
  const weakest = [
    { name: "tasks", value: taskPct },
    { name: "focus", value: focusPct },
    { name: "habits", value: habitPct },
  ].sort((a, b) => a.value - b.value)[0]!;
  return {
    taskPct,
    focusPct,
    habitPct,
    overallPct,
    score: round(overallPct / 10, 1),
    insight:
      overallPct >= 80
        ? "Strong day: all three areas are close to target."
        : `Lowest area: ${weakest.name} at ${weakest.value}%.`,
  };
}

/** Weekly planner load by day for the interactive planner. */
export function plannerLoad(
  entries: readonly { day: string; minutes: number }[],
  dailyTargetMinutes = 480,
): {
  perDay: { day: string; minutes: number; over: boolean }[];
  totalMinutes: number;
  overDays: string[];
} {
  const days = [
    "Monday",
    "Tuesday",
    "Wednesday",
    "Thursday",
    "Friday",
    "Saturday",
    "Sunday",
  ];
  const totals = new Map(days.map((day) => [day, 0]));
  for (const entry of entries) {
    const match = days.find((day) =>
      day.toLowerCase().startsWith(entry.day.trim().toLowerCase().slice(0, 3)),
    );
    if (!match) throw new Error(`“${entry.day}” is not a weekday.`);
    if (!(entry.minutes >= 0)) throw new Error("Minutes must not be negative.");
    totals.set(match, totals.get(match)! + entry.minutes);
  }
  const perDay = days.map((day) => ({
    day,
    minutes: totals.get(day)!,
    over: totals.get(day)! > dailyTargetMinutes,
  }));
  return {
    perDay,
    totalMinutes: perDay.reduce((sum, entry) => sum + entry.minutes, 0),
    overDays: perDay.filter((entry) => entry.over).map((entry) => entry.day),
  };
}
