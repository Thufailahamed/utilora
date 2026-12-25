"use client";

import { useState } from "react";
import { Maximize2, Minimize2, Plus, Trash2 } from "lucide-react";
import {
  clockHandAngles,
  digitalClockParts,
  meetingOverlap,
  worldClockTimes,
} from "@utilora/calculator-engine/daily";
import type { DailyClockConfig } from "@/lib/daily-data";
import { readDailySetting, writeDailySetting } from "@/lib/daily-store";
import { cx } from "@/components/ui/primitives";
import { useFullscreen, useNow } from "./daily-hooks";

const DEFAULT_ZONES = [
  "America/New_York",
  "Europe/London",
  "Asia/Colombo",
  "Asia/Tokyo",
];

function useZones() {
  const [zones, setZones] = useState<string[]>(() =>
    readDailySetting("clock.zones", DEFAULT_ZONES),
  );
  const update = (next: string[]) => {
    setZones(next);
    writeDailySetting("clock.zones", next);
  };
  return { zones, update };
}

function localSecondsOfDay(epoch: number): number {
  const date = new Date(epoch);
  return date.getHours() * 3600 + date.getMinutes() * 60 + date.getSeconds();
}

function DigitalClock({ hour12 }: { hour12?: boolean }) {
  const now = useNow(true, 1000);
  const [twelve, setTwelve] = useState(hour12 ?? false);
  const [showSeconds, setShowSeconds] = useState(true);
  const { ref, fullscreen, toggle } = useFullscreen<HTMLDivElement>();
  const parts = digitalClockParts(localSecondsOfDay(now), {
    hour12: twelve,
    showSeconds,
  });
  const dateLabel = new Date(now).toLocaleDateString(undefined, {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  });
  return (
    <div className="daily-timer" ref={ref}>
      <div className="daily-timer-top">
        <span className="eyebrow">Digital clock</span>
        <button
          type="button"
          className="icon-button"
          onClick={() => void toggle()}
          aria-label={fullscreen ? "Exit fullscreen" : "Fullscreen"}
        >
          {fullscreen ? (
            <Minimize2 size={16} aria-hidden="true" />
          ) : (
            <Maximize2 size={16} aria-hidden="true" />
          )}
        </button>
      </div>
      <div className="daily-clock-face" aria-live="off">
        <p
          className="daily-clock-time"
          aria-label={`Current time ${parts.label}`}
        >
          {parts.hour}
          <span className="daily-clock-colon">:</span>
          {parts.minute}
          {showSeconds && (
            <>
              <span className="daily-clock-colon">:</span>
              {parts.second}
            </>
          )}
          {twelve && (
            <span className="daily-clock-meridiem">{parts.meridiem}</span>
          )}
        </p>
        <p className="daily-clock-date">{dateLabel}</p>
      </div>
      <div className="daily-timer-controls">
        <button
          type="button"
          className="button button-small button-secondary"
          onClick={() => setTwelve((value) => !value)}
        >
          {twelve ? "24-hour" : "12-hour"}
        </button>
        <button
          type="button"
          className="button button-small button-secondary"
          onClick={() => setShowSeconds((value) => !value)}
        >
          {showSeconds ? "Hide seconds" : "Show seconds"}
        </button>
      </div>
    </div>
  );
}

function AnalogClock() {
  const now = useNow(true, 1000);
  const seconds = localSecondsOfDay(now);
  const angles = clockHandAngles(seconds);
  const marks = Array.from({ length: 12 }, (_, index) => index * 30);
  return (
    <div className="daily-timer">
      <div className="daily-timer-top">
        <span className="eyebrow">Analog clock</span>
      </div>
      <svg
        className="daily-analog"
        viewBox="0 0 200 200"
        role="img"
        aria-label={`Analog clock showing ${digitalClockParts(seconds).label}`}
      >
        <circle cx="100" cy="100" r="94" className="daily-analog-face" />
        {marks.map((angle) => (
          <line
            key={angle}
            x1="100"
            y1="14"
            x2="100"
            y2="24"
            className="daily-analog-mark"
            transform={`rotate(${angle} 100 100)`}
          />
        ))}
        <line
          x1="100"
          y1="100"
          x2="100"
          y2="56"
          className="daily-analog-hour"
          transform={`rotate(${angles.hour} 100 100)`}
        />
        <line
          x1="100"
          y1="100"
          x2="100"
          y2="34"
          className="daily-analog-minute"
          transform={`rotate(${angles.minute} 100 100)`}
        />
        <line
          x1="100"
          y1="110"
          x2="100"
          y2="28"
          className="daily-analog-second"
          transform={`rotate(${angles.second} 100 100)`}
        />
        <circle cx="100" cy="100" r="4" className="daily-analog-pin" />
      </svg>
      <p className="daily-timer-sub" style={{ textAlign: "center" }}>
        {digitalClockParts(seconds).label}
      </p>
    </div>
  );
}

function WorldClock() {
  const now = useNow(true, 1000);
  const { zones, update } = useZones();
  const [draft, setDraft] = useState("");
  const { ref, fullscreen, toggle } = useFullscreen<HTMLDivElement>();
  let rows: ReturnType<typeof worldClockTimes> = [];
  let error = "";
  try {
    rows = worldClockTimes(new Date(now).toISOString(), zones);
  } catch (caught) {
    error = caught instanceof Error ? caught.message : "Check the time zones.";
  }
  return (
    <div className="daily-timer" ref={ref}>
      <div className="daily-timer-top">
        <span className="eyebrow">World clock</span>
        <button
          type="button"
          className="icon-button"
          onClick={() => void toggle()}
          aria-label={fullscreen ? "Exit fullscreen" : "Fullscreen"}
        >
          {fullscreen ? (
            <Minimize2 size={16} aria-hidden="true" />
          ) : (
            <Maximize2 size={16} aria-hidden="true" />
          )}
        </button>
      </div>
      {error && <p className="daily-error">{error}</p>}
      <ul className="daily-zones">
        {rows.map((row) => (
          <li key={row.zone}>
            <div>
              <strong>{row.zone}</strong>
              <span className="muted">
                {row.weekday} · {row.date} · {row.offsetLabel}
              </span>
            </div>
            <div className="daily-zone-right">
              <span
                className={cx(
                  "daily-zone-time",
                  row.hour >= 9 && row.hour < 17 && "is-business",
                )}
                title={
                  row.hour >= 9 && row.hour < 17
                    ? "Business hours"
                    : "Outside 9–17"
                }
              >
                {row.time}
              </span>
              <button
                type="button"
                className="icon-button icon-button-danger"
                aria-label={`Remove ${row.zone}`}
                onClick={() =>
                  update(zones.filter((zone) => zone !== row.zone))
                }
              >
                <Trash2 size={14} aria-hidden="true" />
              </button>
            </div>
          </li>
        ))}
      </ul>
      <form
        className="daily-timer-inputs"
        onSubmit={(event) => {
          event.preventDefault();
          const zone = draft.trim();
          if (!zone) return;
          try {
            worldClockTimes(new Date(now).toISOString(), [zone]);
          } catch {
            return;
          }
          if (!zones.includes(zone)) update([...zones, zone]);
          setDraft("");
        }}
      >
        <label className="daily-field">
          <span>Add an IANA zone</span>
          <input
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            placeholder="Australia/Sydney"
          />
        </label>
        <button type="submit" className="button button-small button-primary">
          <Plus size={14} aria-hidden="true" /> Add
        </button>
      </form>
      <p className="daily-limitation">
        Times use the browser's IANA time zone data, so daylight saving is
        included automatically. A highlighted time falls between 09:00 and 17:00
        local.
      </p>
    </div>
  );
}

function MeetingPlanner() {
  const now = useNow(true, 60_000);
  const { zones, update } = useZones();
  const [dateIso, setDateIso] = useState(() =>
    new Date(now).toISOString().slice(0, 10),
  );
  const [draft, setDraft] = useState("");
  let overlap: ReturnType<typeof meetingOverlap> | null = null;
  let error = "";
  try {
    overlap = meetingOverlap({ dateIso, zones });
  } catch (caught) {
    error =
      caught instanceof Error ? caught.message : "Check the date and zones.";
  }
  return (
    <div className="daily-timer">
      <div className="daily-timer-top">
        <span className="eyebrow">Meeting planner</span>
      </div>
      <label className="daily-field">
        <span>Meeting date</span>
        <input
          type="date"
          value={dateIso}
          onChange={(event) => setDateIso(event.target.value)}
        />
      </label>
      {error && <p className="daily-error">{error}</p>}
      {overlap && (
        <>
          <div className="daily-metrics">
            <div className="daily-metric">
              <span>Shared business hours</span>
              <strong>{overlap.sharedHours.length} h</strong>
            </div>
            <div className="daily-metric">
              <span>Best window</span>
              <strong>{overlap.bestWindow}</strong>
            </div>
          </div>
          <table className="daily-table">
            <caption className="sr-only">
              Local hour per time zone for each UTC hour
            </caption>
            <thead>
              <tr>
                <th scope="col">UTC</th>
                {zones.map((zone) => (
                  <th key={zone} scope="col">
                    {zone.split("/").pop()?.replace(/_/g, " ")}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {overlap.perHour.map((row, hour) => (
                <tr
                  key={hour}
                  className={
                    overlap!.sharedHours.includes(hour)
                      ? "is-highlight"
                      : undefined
                  }
                >
                  <th scope="row">{String(hour).padStart(2, "0")}:00</th>
                  {row.map((entry) => (
                    <td
                      key={entry.zone}
                      className={entry.inBusinessHours ? "is-good" : "is-off"}
                    >
                      {entry.localTime}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
      <form
        className="daily-timer-inputs"
        onSubmit={(event) => {
          event.preventDefault();
          const zone = draft.trim();
          if (!zone || zones.includes(zone)) return;
          try {
            worldClockTimes(new Date().toISOString(), [zone]);
            update([...zones, zone]);
            setDraft("");
          } catch {
            /* invalid zone: keep the text for correction */
          }
        }}
      >
        <label className="daily-field">
          <span>Add a participant zone</span>
          <input
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            placeholder="America/Chicago"
          />
        </label>
        <button type="submit" className="button button-small button-primary">
          <Plus size={14} aria-hidden="true" /> Add
        </button>
      </form>
      <p className="muted">Participants: {zones.join(", ")}</p>
      <p className="daily-limitation">
        Highlights show 09:00–17:00 local. Weekends are not excluded, and public
        holidays are not known.
      </p>
    </div>
  );
}

export function ClockPanel({ config }: { config: DailyClockConfig }) {
  switch (config.mode) {
    case "digital":
      return <DigitalClock hour12={config.hour12} />;
    case "analog":
      return <AnalogClock />;
    case "world":
      return <WorldClock />;
    case "meeting":
      return <MeetingPlanner />;
    default:
      return null;
  }
}
