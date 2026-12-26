"use client";

import { useMemo, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Download,
  Pencil,
  Plus,
  Printer,
  Trash2,
  X,
} from "lucide-react";
import {
  buildIcsEvent,
  monthGrid,
  monthLabel,
  toIcsCalendar,
  toPrintableHtml,
} from "@utilora/calculator-engine/daily";
import type { DailyCalendarConfig } from "@/lib/daily-data";
import { downloadText, printHtml, useDailyCollection } from "@/lib/daily-store";
import { cx } from "@/components/ui/primitives";

const CATEGORY_TONES: Record<string, string> = {
  Personal: "#425bff",
  Work: "#8656f5",
  Family: "#da4b7d",
  Travel: "#0eac81",
  Health: "#ff6937",
};

function isoToday(): string {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

export function CalendarPanel({
  toolId,
  name,
  config,
}: {
  toolId: string;
  name: string;
  config: DailyCalendarConfig;
}) {
  const store = useDailyCollection(toolId);
  const today = isoToday();
  const [month, setMonth] = useState(today.slice(0, 7));
  const [selected, setSelected] = useState(today);
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState(config.categories[0] ?? "Personal");
  const [start, setStart] = useState("09:00");
  const [end, setEnd] = useState("10:00");
  const [filter, setFilter] = useState("all");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [message, setMessage] = useState("");

  const grid = useMemo(() => monthGrid(month, 1), [month]);
  const events = store.items.filter((item) => typeof item.date === "string");
  const byDay = useMemo(() => {
    const map = new Map<string, typeof events>();
    for (const event of events) {
      if (filter !== "all" && event.category !== filter) continue;
      map.set(String(event.date), [
        ...(map.get(String(event.date)) ?? []),
        event,
      ]);
    }
    return map;
  }, [events, filter]);
  const monthEvents = events.filter((event) =>
    String(event.date).startsWith(month),
  );
  const selectedEvents = byDay.get(selected) ?? [];

  const notify = (text: string) => {
    setMessage(text);
    window.setTimeout(() => setMessage(""), 4000);
  };

  const saveEvent = () => {
    if (!title.trim()) {
      notify("Give the event a title.");
      return;
    }
    if (!selected) {
      notify("Pick a day first.");
      return;
    }
    if (editingId) {
      store.update(editingId, {
        title: title.trim(),
        category,
        start,
        end,
        date: selected,
      });
      setEditingId(null);
    } else {
      store.add({ title: title.trim(), date: selected, category, start, end });
    }
    setTitle("");
  };

  const exportIcs = () => {
    const calendarEvents: {
      uid: string;
      startUtc: string;
      endUtc: string;
      title: string;
    }[] = [];
    for (const event of monthEvents) {
      try {
        const built = buildIcsEvent({
          title: String(event.title ?? "Event"),
          date: String(event.date),
          startTime: String(event.start ?? "09:00"),
          endTime: String(event.end ?? "10:00"),
          timeZone: "UTC",
        });
        calendarEvents.push({
          uid: built.uid,
          startUtc: built.startUtc,
          endUtc: built.endUtc,
          title: String(event.title ?? "Event"),
        });
      } catch {
        /* skip invalid rows */
      }
    }
    if (calendarEvents.length === 0) {
      notify("No valid events in this month to export.");
      return;
    }
    downloadText(
      `${toolId}-${month}.ics`,
      toIcsCalendar(calendarEvents),
      "text/calendar",
    );
    notify(`Exported ${calendarEvents.length} event(s) as ICS.`);
  };

  const print = () => {
    printHtml(
      toPrintableHtml({
        title: `${name} · ${monthLabel(month)}`,
        subtitle:
          "Printed from ZappyKit Daily. Events are stored on your device.",
        sections: [
          {
            heading: "Events this month",
            table: {
              headers: ["Date", "Time", "Title", "Category"],
              rows: monthEvents.map((event) => [
                String(event.date),
                `${String(event.start ?? "")}–${String(event.end ?? "")}`,
                String(event.title ?? ""),
                String(event.category ?? ""),
              ]),
            },
          },
        ],
      }),
      name,
    );
  };

  return (
    <section className="daily-panel" aria-labelledby={`calendar-${toolId}`}>
      <header className="daily-panel-head">
        <div>
          <p className="eyebrow">Workspace</p>
          <h2 id={`calendar-${toolId}`}>{name}</h2>
          <p className="muted">Saved in this browser only.</p>
        </div>
        <div className="daily-head-actions">
          <button
            type="button"
            className="button button-small button-secondary"
            onClick={exportIcs}
            disabled={monthEvents.length === 0}
          >
            <Download size={15} aria-hidden="true" /> ICS
          </button>
          <button
            type="button"
            className="button button-small button-secondary"
            onClick={print}
            disabled={monthEvents.length === 0}
          >
            <Printer size={15} aria-hidden="true" /> Print
          </button>
        </div>
      </header>

      <div className="daily-calendar-toolbar">
        <button
          type="button"
          className="icon-button"
          aria-label="Previous month"
          onClick={() => setMonth((value) => shiftMonth(value, -1))}
        >
          <ChevronLeft size={18} aria-hidden="true" />
        </button>
        <h3>{monthLabel(month)}</h3>
        <button
          type="button"
          className="icon-button"
          aria-label="Next month"
          onClick={() => setMonth((value) => shiftMonth(value, 1))}
        >
          <ChevronRight size={18} aria-hidden="true" />
        </button>
        <button
          type="button"
          className="button button-small button-secondary"
          onClick={() => {
            setMonth(today.slice(0, 7));
            setSelected(today);
          }}
        >
          Today
        </button>
        <select
          aria-label="Filter events by category"
          value={filter}
          onChange={(event) => setFilter(event.target.value)}
        >
          <option value="all">All categories</option>
          {config.categories.map((entry) => (
            <option key={entry} value={entry}>
              {entry}
            </option>
          ))}
        </select>
      </div>

      <div
        className="daily-calendar"
        role="grid"
        aria-label={`${monthLabel(month)} calendar`}
      >
        <div className="daily-calendar-weekdays" role="row">
          {grid.headers.map((header) => (
            <span
              key={header}
              role="columnheader"
              className="daily-calendar-weekday"
            >
              {header}
            </span>
          ))}
        </div>
        {grid.weeks.map((week, weekIndex) => (
          <div key={weekIndex} className="daily-calendar-week" role="row">
            {week.map((day) => {
              const dayEvents = byDay.get(day.iso) ?? [];
              return (
                <button
                  key={day.iso}
                  type="button"
                  role="gridcell"
                  aria-selected={selected === day.iso}
                  aria-label={`${day.iso}${dayEvents.length ? `, ${dayEvents.length} event(s)` : ""}`}
                  className={cx(
                    "daily-calendar-day",
                    !day.inMonth && "is-outside",
                    day.weekend && "is-weekend",
                    day.iso === today && "is-today",
                    selected === day.iso && "is-selected",
                  )}
                  onClick={() => setSelected(day.iso)}
                  onDoubleClick={() => {
                    setSelected(day.iso);
                    setTitle("");
                  }}
                >
                  <span className="daily-calendar-number">{day.day}</span>
                  <span className="daily-calendar-events">
                    {dayEvents.slice(0, 3).map((event) => (
                      <span
                        key={String(event.id)}
                        className="daily-calendar-event"
                        style={{
                          borderColor:
                            CATEGORY_TONES[String(event.category)] ?? "#0eac81",
                        }}
                      >
                        {String(event.title)}
                      </span>
                    ))}
                    {dayEvents.length > 3 && (
                      <span className="daily-calendar-more">
                        +{dayEvents.length - 3}
                      </span>
                    )}
                  </span>
                </button>
              );
            })}
          </div>
        ))}
      </div>

      <div className="daily-calendar-side">
        <h3>
          {selected} · {selectedEvents.length} event
          {selectedEvents.length === 1 ? "" : "s"}
        </h3>
        <form
          className="daily-add-form daily-calendar-form"
          onSubmit={(event) => {
            event.preventDefault();
            saveEvent();
          }}
        >
          <label className="daily-field">
            <span>Title</span>
            <input
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="Dentist"
            />
          </label>
          <label className="daily-field">
            <span>Category</span>
            <select
              value={category}
              onChange={(event) => setCategory(event.target.value)}
            >
              {config.categories.map((entry) => (
                <option key={entry} value={entry}>
                  {entry}
                </option>
              ))}
            </select>
          </label>
          <label className="daily-field">
            <span>From</span>
            <input
              type="time"
              value={start}
              onChange={(event) => setStart(event.target.value)}
            />
          </label>
          <label className="daily-field">
            <span>To</span>
            <input
              type="time"
              value={end}
              onChange={(event) => setEnd(event.target.value)}
            />
          </label>
          <button type="submit" className="button button-primary">
            <Plus size={16} aria-hidden="true" />{" "}
            {editingId ? "Save event" : "Add event"}
          </button>
          {editingId && (
            <button
              type="button"
              className="button button-secondary"
              onClick={() => {
                setEditingId(null);
                setTitle("");
              }}
            >
              <X size={16} aria-hidden="true" /> Cancel
            </button>
          )}
        </form>
        {selectedEvents.length > 0 && (
          <ul className="daily-items">
            {selectedEvents.map((event) => (
              <li key={String(event.id)} className="daily-item">
                <div className="daily-item-main">
                  <strong className="daily-item-title">
                    {String(event.title)}
                  </strong>
                  <span className="daily-item-meta">
                    <span
                      className="chip chip-small"
                      style={{
                        borderColor:
                          CATEGORY_TONES[String(event.category)] ?? "#0eac81",
                      }}
                    >
                      {String(event.category)}
                    </span>
                    <span className="muted">
                      {String(event.start)}–{String(event.end)}
                    </span>
                  </span>
                </div>
                <div className="daily-item-actions">
                  <button
                    type="button"
                    className="icon-button"
                    aria-label={`Edit ${String(event.title)}`}
                    onClick={() => {
                      setEditingId(String(event.id));
                      setTitle(String(event.title));
                      setCategory(
                        String(event.category ?? config.categories[0]),
                      );
                      setStart(String(event.start ?? "09:00"));
                      setEnd(String(event.end ?? "10:00"));
                    }}
                  >
                    <Pencil size={14} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    className="icon-button icon-button-danger"
                    aria-label={`Delete ${String(event.title)}`}
                    onClick={() => store.remove(String(event.id))}
                  >
                    <Trash2 size={14} aria-hidden="true" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      <p className="daily-privacy-note">
        Events are stored in this browser only and are never uploaded.
        Invitations are not sent; the ICS export imports into your own calendar
        app.
      </p>
      <p className="daily-message" role="status" aria-live="polite">
        {message}
      </p>
    </section>
  );
}

function shiftMonth(month: string, delta: number): string {
  const [year, value] = month.split("-").map(Number);
  const index = value! - 1 + delta;
  const nextYear = year! + Math.floor(index / 12);
  const nextMonth = ((index % 12) + 12) % 12;
  return `${nextYear}-${String(nextMonth + 1).padStart(2, "0")}`;
}
