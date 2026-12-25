"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowDown,
  ArrowUp,
  Bell,
  CalendarDays,
  CheckSquare,
  Clock,
  EyeOff,
  Flame,
  GripVertical,
  NotebookPen,
  Plus,
  Settings2,
  ShoppingBasket,
  Star,
  Timer,
  Trash2,
} from "lucide-react";
import {
  DAILY_STORAGE_PREFIX,
  digitalClockParts,
  formatDuration,
  nextAnnualOccurrence,
  safeLocalRead,
  type DailyRecord,
} from "@utilora/calculator-engine/daily";
import { DAILY_COLLECTIONS } from "@/lib/daily-content";
import {
  readDailySetting,
  useDailyCollection,
  writeDailySetting,
} from "@/lib/daily-store";
import { readFavorites, readRecents } from "@/lib/local-store";
import { useNow } from "./daily-hooks";

type WidgetId =
  | "clock"
  | "tasks"
  | "events"
  | "focus"
  | "habits"
  | "notes"
  | "shopping"
  | "subscriptions"
  | "birthdays"
  | "favorites"
  | "recents"
  | "timers";

const WIDGETS: { id: WidgetId; label: string; description: string }[] = [
  {
    id: "clock",
    label: "Current time",
    description: "Live local time and date.",
  },
  {
    id: "tasks",
    label: "Today's tasks",
    description: "A small dashboard-only task list.",
  },
  {
    id: "events",
    label: "Upcoming events",
    description: "From your local calendar.",
  },
  {
    id: "focus",
    label: "Focus minutes",
    description: "From Pomodoro sessions.",
  },
  {
    id: "habits",
    label: "Habit progress",
    description: "Check-ins completed today.",
  },
  {
    id: "notes",
    label: "Quick notes",
    description: "Dashboard scratch notes.",
  },
  {
    id: "shopping",
    label: "Shopping list",
    description: "Open items from your list.",
  },
  {
    id: "subscriptions",
    label: "Renewals",
    description: "Subscriptions due within 30 days.",
  },
  {
    id: "birthdays",
    label: "Upcoming birthdays",
    description: "Next three birthdays.",
  },
  {
    id: "favorites",
    label: "Favorite tools",
    description: "Starred tools on this device.",
  },
  {
    id: "recents",
    label: "Recently used",
    description: "Your latest daily utilities.",
  },
  {
    id: "timers",
    label: "Quick timers",
    description: "Jump straight into a timer.",
  },
];

const DEFAULT_LAYOUT: WidgetId[] = [
  "clock",
  "tasks",
  "events",
  "focus",
  "habits",
  "notes",
  "shopping",
  "subscriptions",
];

function readToolItems(toolId: string): DailyRecord[] {
  if (typeof window === "undefined") return [];
  return safeLocalRead(
    window.localStorage.getItem(`${DAILY_STORAGE_PREFIX}${toolId}`),
  ).items;
}

function useToolItems(toolId: string): DailyRecord[] {
  const [items, setItems] = useState<DailyRecord[]>([]);
  useEffect(() => {
    const load = () => setItems(readToolItems(toolId));
    load();
    window.addEventListener("storage", load);
    return () => window.removeEventListener("storage", load);
  }, [toolId]);
  return items;
}

function todayIso(): string {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function WidgetShell({
  title,
  icon,
  href,
  children,
}: {
  title: string;
  icon: React.ReactNode;
  href?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="daily-widget">
      <header>
        <h2>
          {icon} {title}
        </h2>
        {href && (
          <Link href={href} className="daily-widget-link">
            Open
          </Link>
        )}
      </header>
      {children}
    </section>
  );
}

function ClockWidget() {
  const now = useNow(true, 1000);
  const date = new Date(now);
  const seconds =
    date.getHours() * 3600 + date.getMinutes() * 60 + date.getSeconds();
  const parts = digitalClockParts(seconds, { hour12: false });
  return (
    <WidgetShell title="Now" icon={<Clock size={15} aria-hidden="true" />}>
      <p className="daily-widget-clock" aria-live="off">
        {parts.hour}:{parts.minute}
        <span className="muted">:{parts.second}</span>
      </p>
      <p className="muted">
        {date.toLocaleDateString(undefined, {
          weekday: "long",
          month: "long",
          day: "numeric",
        })}{" "}
        · {Intl.DateTimeFormat().resolvedOptions().timeZone}
      </p>
    </WidgetShell>
  );
}

function TasksWidget() {
  const store = useDailyCollection("dashboard_tasks");
  const [title, setTitle] = useState("");
  const open = store.items.filter((item) => !item.done);
  return (
    <WidgetShell
      title="Today's tasks"
      icon={<CheckSquare size={15} aria-hidden="true" />}
    >
      <form
        className="daily-widget-add"
        onSubmit={(event) => {
          event.preventDefault();
          if (!title.trim()) return;
          store.add({ title: title.trim(), done: false });
          setTitle("");
        }}
      >
        <input
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          placeholder="Add a task…"
          aria-label="New dashboard task"
        />
        <button type="submit" className="icon-button" aria-label="Add task">
          <Plus size={14} aria-hidden="true" />
        </button>
      </form>
      {open.length === 0 ? (
        <p className="muted">All clear. Add something small for today.</p>
      ) : (
        <ul className="daily-widget-list">
          {open.slice(0, 6).map((item) => (
            <li key={String(item.id)}>
              <input
                type="checkbox"
                checked={false}
                onChange={() => store.toggleDone(String(item.id))}
                aria-label={`Complete ${String(item.title)}`}
              />
              <span>{String(item.title)}</span>
            </li>
          ))}
        </ul>
      )}
      {store.items.length > 0 && (
        <p className="muted">
          {store.items.filter((item) => item.done).length}/{store.items.length}{" "}
          done
        </p>
      )}
    </WidgetShell>
  );
}

function NotesWidget() {
  const store = useDailyCollection("dashboard_notes");
  const [text, setText] = useState("");
  return (
    <WidgetShell
      title="Quick notes"
      icon={<NotebookPen size={15} aria-hidden="true" />}
    >
      <form
        className="daily-widget-add"
        onSubmit={(event) => {
          event.preventDefault();
          if (!text.trim()) return;
          store.add({ text: text.trim() });
          setText("");
        }}
      >
        <input
          value={text}
          onChange={(event) => setText(event.target.value)}
          placeholder="Jot something down…"
          aria-label="New dashboard note"
        />
        <button type="submit" className="icon-button" aria-label="Add note">
          <Plus size={14} aria-hidden="true" />
        </button>
      </form>
      <ul className="daily-widget-list">
        {store.items
          .slice(-4)
          .reverse()
          .map((item) => (
            <li key={String(item.id)}>
              <span>{String(item.text)}</span>
              <button
                type="button"
                className="icon-button icon-button-danger"
                aria-label="Delete note"
                onClick={() => store.remove(String(item.id))}
              >
                <Trash2 size={12} aria-hidden="true" />
              </button>
            </li>
          ))}
      </ul>
    </WidgetShell>
  );
}

function EventsWidget() {
  const items = useToolItems("interactive_calendar");
  const today = todayIso();
  const upcoming = items
    .filter(
      (item) => typeof item.date === "string" && String(item.date) >= today,
    )
    .sort((a, b) => String(a.date).localeCompare(String(b.date)))
    .slice(0, 4);
  return (
    <WidgetShell
      title="Upcoming events"
      icon={<CalendarDays size={15} aria-hidden="true" />}
      href="/daily/interactive-calendar"
    >
      {upcoming.length === 0 ? (
        <p className="muted">No events ahead. Add them in the calendar.</p>
      ) : (
        <ul className="daily-widget-list">
          {upcoming.map((item) => (
            <li key={String(item.id)}>
              <strong>{String(item.date)}</strong> {String(item.title)}
            </li>
          ))}
        </ul>
      )}
    </WidgetShell>
  );
}

function FocusWidget() {
  const history = useToolItems("focus-history");
  const today = todayIso();
  const todayMinutes = history
    .filter((entry) => String(entry.date) === today)
    .reduce((sum, entry) => sum + Number(entry.minutes ?? 0), 0);
  const week = Array.from({ length: 7 }, (_, index) => {
    const date = new Date();
    date.setDate(date.getDate() - (6 - index));
    const iso = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
    const minutes = history
      .filter((entry) => String(entry.date) === iso)
      .reduce((sum, entry) => sum + Number(entry.minutes ?? 0), 0);
    return { iso, minutes };
  });
  const max = Math.max(30, ...week.map((day) => day.minutes));
  return (
    <WidgetShell
      title="Focus minutes"
      icon={<Flame size={15} aria-hidden="true" />}
      href="/daily/pomodoro-timer"
    >
      <p className="daily-widget-big">{todayMinutes} min today</p>
      <div
        className="daily-spark"
        role="img"
        aria-label={`Focus in the last seven days: ${week.map((day) => day.minutes).join(", ")} minutes`}
      >
        {week.map((day) => (
          <span
            key={day.iso}
            style={{ height: `${Math.max(4, (day.minutes / max) * 100)}%` }}
            title={`${day.iso}: ${day.minutes} min`}
          />
        ))}
      </div>
    </WidgetShell>
  );
}

function HabitsWidget() {
  const items = useToolItems("habit_tracker");
  const today = todayIso();
  const habits = new Set(items.map((item) => String(item.habit ?? "")));
  const doneToday = items.filter(
    (item) => String(item.date) === today && item.done,
  ).length;
  const pct = habits.size > 0 ? Math.round((doneToday / habits.size) * 100) : 0;
  return (
    <WidgetShell
      title="Habit progress"
      icon={<Flame size={15} aria-hidden="true" />}
      href="/daily/habit-tracker"
    >
      <p className="daily-widget-big">
        {doneToday}/{habits.size || 0} today
      </p>
      <div
        className="daily-progress"
        role="progressbar"
        aria-valuenow={pct}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label="Habit completion today"
      >
        <span style={{ width: `${Math.min(100, pct)}%` }} />
      </div>
      {habits.size === 0 && (
        <p className="muted">Add habits in the habit tracker.</p>
      )}
    </WidgetShell>
  );
}

function ShoppingWidget() {
  const items = useToolItems("shopping_list");
  const open = items.filter((item) => !item.done);
  return (
    <WidgetShell
      title="Shopping list"
      icon={<ShoppingBasket size={15} aria-hidden="true" />}
      href="/daily/shopping-list"
    >
      <p className="daily-widget-big">{open.length} to buy</p>
      <ul className="daily-widget-list">
        {open.slice(0, 5).map((item) => (
          <li key={String(item.id)}>
            <span>{String(item.item)}</span>
            <span className="muted">×{String(item.quantity ?? 1)}</span>
          </li>
        ))}
      </ul>
      {open.length === 0 && <p className="muted">Nothing on the list.</p>}
    </WidgetShell>
  );
}

function SubscriptionsWidget() {
  const items = useToolItems("subscription_tracker");
  const today = todayIso();
  const horizon = new Date();
  horizon.setDate(horizon.getDate() + 30);
  const limit = `${horizon.getFullYear()}-${String(horizon.getMonth() + 1).padStart(2, "0")}-${String(horizon.getDate()).padStart(2, "0")}`;
  const due = items
    .filter(
      (item) =>
        typeof item.nextDate === "string" &&
        String(item.nextDate) >= today &&
        String(item.nextDate) <= limit,
    )
    .sort((a, b) => String(a.nextDate).localeCompare(String(b.nextDate)));
  return (
    <WidgetShell
      title="Renewals"
      icon={<Bell size={15} aria-hidden="true" />}
      href="/daily/subscription-tracker"
    >
      {due.length === 0 ? (
        <p className="muted">No renewals in the next 30 days.</p>
      ) : (
        <ul className="daily-widget-list">
          {due.map((item) => (
            <li key={String(item.id)}>
              <span>{String(item.name)}</span>
              <span className="muted">
                {String(item.nextDate)} · {String(item.cost)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </WidgetShell>
  );
}

function BirthdaysWidget() {
  const items = useToolItems("birthday_tracker");
  const today = todayIso();
  const next = items
    .filter(
      (item) =>
        typeof item.date === "string" && String(item.date).slice(5) !== "",
    )
    .map((item) => {
      try {
        const occurrence = nextAnnualOccurrence(String(item.date), today);
        return { name: String(item.name), ...occurrence };
      } catch {
        return null;
      }
    })
    .filter((entry): entry is NonNullable<typeof entry> => entry !== null)
    .sort((a, b) => a.daysUntil - b.daysUntil)
    .slice(0, 3);
  return (
    <WidgetShell
      title="Birthdays"
      icon={<CalendarDays size={15} aria-hidden="true" />}
      href="/daily/birthday-tracker"
    >
      {next.length === 0 ? (
        <p className="muted">Add birthdays to see them here.</p>
      ) : (
        <ul className="daily-widget-list">
          {next.map((entry) => (
            <li key={entry.name}>
              <span>{entry.name}</span>
              <span className="muted">
                {entry.daysUntil === 0 ? "today" : `in ${entry.daysUntil} days`}
              </span>
            </li>
          ))}
        </ul>
      )}
    </WidgetShell>
  );
}

type DailyLink = { id: string; label: string; href: string };

function FavoritesWidget({ links }: { links: DailyLink[] }) {
  const [ids, setIds] = useState<string[]>([]);
  useEffect(() => setIds(readFavorites()), []);
  const known = new Map(links.map((entry) => [entry.id, entry]));
  const favorites = ids
    .map((id) => known.get(id))
    .filter((entry): entry is DailyLink => Boolean(entry));
  return (
    <WidgetShell
      title="Favorite tools"
      icon={<Star size={15} aria-hidden="true" />}
    >
      {favorites.length === 0 ? (
        <p className="muted">Star a tool to pin it here.</p>
      ) : (
        <ul className="daily-widget-links">
          {favorites.slice(0, 6).map((entry) => (
            <li key={entry.id}>
              <Link href={entry.href}>{entry.label}</Link>
            </li>
          ))}
        </ul>
      )}
    </WidgetShell>
  );
}

function RecentsWidget({ links }: { links: DailyLink[] }) {
  const [ids, setIds] = useState<string[]>([]);
  useEffect(() => setIds(readRecents()), []);
  const known = new Map(links.map((entry) => [entry.id, entry]));
  const recents = ids
    .map((id) => known.get(id))
    .filter((entry): entry is DailyLink => Boolean(entry));
  return (
    <WidgetShell
      title="Recently used"
      icon={<Clock size={15} aria-hidden="true" />}
    >
      {recents.length === 0 ? (
        <p className="muted">Your recent daily utilities will appear here.</p>
      ) : (
        <ul className="daily-widget-links">
          {recents.slice(0, 6).map((entry) => (
            <li key={entry.id}>
              <Link href={entry.href}>{entry.label}</Link>
            </li>
          ))}
        </ul>
      )}
    </WidgetShell>
  );
}

function TimersWidget() {
  return (
    <WidgetShell
      title="Quick timers"
      icon={<Timer size={15} aria-hidden="true" />}
    >
      <div className="daily-widget-timers">
        <Link className="chip" href="/daily/online-stopwatch">
          Stopwatch
        </Link>
        <Link className="chip" href="/daily/countdown-timer">
          Countdown
        </Link>
        <Link className="chip" href="/daily/pomodoro-timer">
          Pomodoro
        </Link>
        <Link className="chip" href="/daily/interval-timer">
          Intervals
        </Link>
        <Link className="chip" href="/daily/kitchen-timer">
          Kitchen
        </Link>
        <Link className="chip" href="/daily/multiple-timers">
          Multiple
        </Link>
      </div>
    </WidgetShell>
  );
}

function renderWidget(id: WidgetId, links: DailyLink[]): React.ReactElement {
  switch (id) {
    case "clock":
      return <ClockWidget />;
    case "tasks":
      return <TasksWidget />;
    case "events":
      return <EventsWidget />;
    case "focus":
      return <FocusWidget />;
    case "habits":
      return <HabitsWidget />;
    case "notes":
      return <NotesWidget />;
    case "shopping":
      return <ShoppingWidget />;
    case "subscriptions":
      return <SubscriptionsWidget />;
    case "birthdays":
      return <BirthdaysWidget />;
    case "favorites":
      return <FavoritesWidget links={links} />;
    case "recents":
      return <RecentsWidget links={links} />;
    case "timers":
      return <TimersWidget />;
  }
}

export function DailyDashboard({ links }: { links: DailyLink[] }) {
  const [layout, setLayout] = useState<WidgetId[]>(DEFAULT_LAYOUT);
  const [editing, setEditing] = useState(false);

  useEffect(() => {
    const stored = readDailySetting<WidgetId[]>(
      "dashboard.layout",
      DEFAULT_LAYOUT,
    );
    setLayout(
      stored.filter((id) => WIDGETS.some((widget) => widget.id === id)),
    );
  }, []);

  const update = (next: WidgetId[]) => {
    setLayout(next);
    writeDailySetting("dashboard.layout", next);
  };

  return (
    <div className="daily-dashboard">
      <div className="daily-dashboard-toolbar">
        <p className="muted">
          {layout.length} widgets · saved on this device · no account needed
        </p>
        <button
          type="button"
          className="button button-small button-secondary"
          onClick={() => setEditing((value) => !value)}
        >
          {editing ? (
            <EyeOff size={14} aria-hidden="true" />
          ) : (
            <Settings2 size={14} aria-hidden="true" />
          )}
          {editing ? "Done editing" : "Customize"}
        </button>
      </div>

      {editing && (
        <div className="daily-widget-editor">
          <h2>Widgets</h2>
          <p className="muted">
            Add, remove and reorder. Changes save immediately.
          </p>
          <ul>
            {WIDGETS.map((widget) => {
              const position = layout.indexOf(widget.id);
              return (
                <li key={widget.id}>
                  <label className="daily-check">
                    <input
                      type="checkbox"
                      checked={position >= 0}
                      onChange={(event) =>
                        update(
                          event.target.checked
                            ? [...layout, widget.id]
                            : layout.filter((id) => id !== widget.id),
                        )
                      }
                    />
                    <span>
                      <strong>{widget.label}</strong>{" "}
                      <span className="muted">· {widget.description}</span>
                    </span>
                  </label>
                  {position >= 0 && (
                    <div className="daily-item-actions">
                      <button
                        type="button"
                        className="icon-button"
                        aria-label={`Move ${widget.label} up`}
                        disabled={position === 0}
                        onClick={() => {
                          const next = [...layout];
                          [next[position - 1], next[position]] = [
                            next[position]!,
                            next[position - 1]!,
                          ];
                          update(next);
                        }}
                      >
                        <ArrowUp size={14} aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        className="icon-button"
                        aria-label={`Move ${widget.label} down`}
                        disabled={position === layout.length - 1}
                        onClick={() => {
                          const next = [...layout];
                          [next[position + 1], next[position]] = [
                            next[position]!,
                            next[position + 1]!,
                          ];
                          update(next);
                        }}
                      >
                        <ArrowDown size={14} aria-hidden="true" />
                      </button>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
          <div className="daily-export-row">
            <button
              type="button"
              className="button button-small button-secondary"
              onClick={() => update(DEFAULT_LAYOUT)}
            >
              Reset layout
            </button>
            <button
              type="button"
              className="button button-small button-outline-danger"
              onClick={() => {
                if (
                  !window.confirm(
                    "Delete the dashboard task list and notes from this device? Other tools' data is untouched.",
                  )
                )
                  return;
                for (const key of ["dashboard_tasks", "dashboard_notes"])
                  window.localStorage.removeItem(
                    `${DAILY_STORAGE_PREFIX}${key}`,
                  );
                window.location.reload();
              }}
            >
              <Trash2 size={14} aria-hidden="true" /> Clear dashboard data
            </button>
          </div>
        </div>
      )}

      <div className="daily-widget-grid">
        {layout.map((id, index) => (
          <div key={id} className="daily-widget-slot">
            {editing && (
              <div className="daily-widget-handle" aria-hidden="true">
                <GripVertical size={14} /> {index + 1}
              </div>
            )}
            {renderWidget(id, links)}
          </div>
        ))}
        {layout.length === 0 && (
          <p className="daily-empty">
            No widgets yet. Open Customize and add some.
          </p>
        )}
      </div>

      <section className="daily-collections">
        <h2>Collections</h2>
        <div className="daily-collection-grid">
          {DAILY_COLLECTIONS.map((collection) => (
            <article key={collection.id} className="daily-collection-card">
              <h3>{collection.label}</h3>
              <p className="muted">{collection.description}</p>
              <ul>
                {collection.toolIds.map((toolId) => {
                  const capability = links.find((entry) => entry.id === toolId);
                  return capability ? (
                    <li key={toolId}>
                      <Link href={capability.href}>{capability.label}</Link>
                    </li>
                  ) : null;
                })}
              </ul>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}

export function formatFocusMinutes(minutes: number): string {
  return formatDuration(Math.round(minutes) * 60);
}
