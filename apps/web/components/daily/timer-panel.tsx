"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Bell,
  BellOff,
  ChevronLeft,
  ChevronRight,
  Flag,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Trash2,
  Volume2,
  VolumeX,
} from "lucide-react";
import {
  countdownState,
  formatDuration,
  intervalPlan,
  lapStats,
  nextAlarm,
  pomodoroPlan,
} from "@utilora/calculator-engine/daily";
import type { DailyTimerConfig } from "@/lib/daily-data";
import { readDailySetting, writeDailySetting } from "@/lib/daily-store";
import { cx } from "@/components/ui/primitives";
import {
  useFullscreen,
  useKeys,
  useNotifications,
  useNow,
  useSound,
} from "./daily-hooks";

/* --------------------------------- shared ---------------------------------- */

function formatStopwatch(ms: number): { main: string; tenths: string } {
  const totalSeconds = Math.floor(ms / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const tenths = Math.floor((ms % 1000) / 100);
  const main =
    hours > 0
      ? `${hours}:${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`
      : `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
  return { main, tenths: `.${tenths}` };
}

function TimerDisplay({
  label,
  value,
  sub,
  tone,
}: {
  label: string;
  value: string;
  sub?: string;
  tone?: "focus" | "break" | "done";
}) {
  return (
    <div
      className={cx("daily-timer-display", tone && `is-${tone}`)}
      aria-live="off"
    >
      <p className="daily-timer-label">{label}</p>
      <p className="daily-timer-value" aria-live="polite">
        {value}
      </p>
      {sub && <p className="daily-timer-sub">{sub}</p>}
    </div>
  );
}

function ShortcutHint({ keys }: { keys: string }) {
  return (
    <p className="daily-shortcuts">
      Keyboard (when the panel is focused): {keys}
    </p>
  );
}

/* -------------------------------- stopwatch -------------------------------- */

function StopwatchTimer({ lapsMode }: { lapsMode: boolean }) {
  const [running, setRunning] = useState(false);
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [elapsed, setElapsed] = useState(0);
  const [laps, setLaps] = useState<number[]>([]);
  const now = useNow(running);
  const { soundOn, toggleSound } = useSound();
  const { ref, fullscreen, toggle } = useFullscreen<HTMLDivElement>();

  const current =
    running && startedAt !== null ? elapsed + (now - startedAt) : elapsed;
  const display = formatStopwatch(current);
  const lapStatsResult = laps.length > 0 ? lapStats(laps) : null;

  const startPause = () => {
    if (running && startedAt !== null) {
      setElapsed(elapsed + (Date.now() - startedAt));
      setStartedAt(null);
      setRunning(false);
    } else {
      setStartedAt(Date.now());
      setRunning(true);
    }
  };
  const reset = () => {
    setRunning(false);
    setStartedAt(null);
    setElapsed(0);
    setLaps([]);
  };
  const lap = () => {
    if (!running || startedAt === null) return;
    setLaps((current) => [
      ...current,
      Math.round((elapsed + (Date.now() - startedAt)) / 1000),
    ]);
  };
  const onKeyDown = useKeys(
    { space: startPause, r: reset, l: lap, f: () => void toggle() },
    [running, startedAt, elapsed, laps],
  );

  return (
    <div className="daily-timer" ref={ref} tabIndex={0} onKeyDown={onKeyDown}>
      <div className="daily-timer-top">
        <span className="eyebrow">{lapsMode ? "Lap timer" : "Stopwatch"}</span>
        <div className="daily-timer-actions">
          <button
            type="button"
            className="icon-button"
            onClick={toggleSound}
            aria-label={soundOn ? "Mute alarm" : "Unmute alarm"}
          >
            {soundOn ? (
              <Volume2 size={16} aria-hidden="true" />
            ) : (
              <VolumeX size={16} aria-hidden="true" />
            )}
          </button>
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
      </div>
      <TimerDisplay
        label={running ? "Running" : current > 0 ? "Paused" : "Ready"}
        value={`${display.main}${display.tenths}`}
        sub={
          laps.length > 0
            ? `${laps.length} laps · consistency ${lapStatsResult?.consistencyPct ?? 100}%`
            : "Press start, then lap to record splits."
        }
      />
      <div className="daily-timer-controls">
        <button
          type="button"
          className="button button-primary"
          onClick={startPause}
        >
          {running ? (
            <Pause size={16} aria-hidden="true" />
          ) : (
            <Play size={16} aria-hidden="true" />
          )}
          {running ? "Pause" : current > 0 ? "Resume" : "Start"}
        </button>
        <button
          type="button"
          className="button button-secondary"
          onClick={lap}
          disabled={!running}
        >
          <Flag size={16} aria-hidden="true" /> Lap
        </button>
        <button
          type="button"
          className="button button-secondary"
          onClick={reset}
          disabled={current === 0 && laps.length === 0}
        >
          <RotateCcw size={16} aria-hidden="true" /> Reset
        </button>
      </div>
      {laps.length > 0 && lapStatsResult && (
        <ol className="daily-laps">
          {lapStatsResult.laps.map((split, index) => (
            <li
              key={index}
              className={cx(
                split === lapStatsResult.fastest && "is-best",
                split === lapStatsResult.slowest && "is-worst",
              )}
            >
              <span>Lap {index + 1}</span>
              <strong>{formatDuration(split)}</strong>
              <span className="muted">
                {((split / lapStatsResult.average) * 100 - 100).toFixed(1)}% vs
                avg
              </span>
            </li>
          ))}
        </ol>
      )}
      <ShortcutHint keys="Space start/pause · L lap · R reset · F fullscreen" />
    </div>
  );
}

/* -------------------------------- countdown -------------------------------- */

function CountdownTimer({ presets }: { presets?: number[] }) {
  const [duration, setDuration] = useState(() =>
    readDailySetting("countdown.seconds", 1500),
  );
  const [endAt, setEndAt] = useState<number | null>(null);
  const [remainingMs, setRemainingMs] = useState<number | null>(null);
  const [finished, setFinished] = useState(false);
  const running = endAt !== null;
  const now = useNow(running);
  const { soundOn, beep, toggleSound } = useSound();
  const { permission, request, notify } = useNotifications();
  const { ref, fullscreen, toggle } = useFullscreen<HTMLDivElement>();

  const state = endAt !== null ? countdownState(endAt, now) : null;
  const remaining = state
    ? state.remainingSeconds * 1000
    : (remainingMs ?? duration * 1000);

  useEffect(() => {
    if (state?.finished && running) {
      setEndAt(null);
      setRemainingMs(0);
      setFinished(true);
      beep(3);
      notify("Countdown finished");
    }
  }, [state?.finished, running, beep, notify]);

  const start = () => {
    setFinished(false);
    const base =
      remainingMs !== null && remainingMs > 0 ? remainingMs : duration * 1000;
    setEndAt(Date.now() + base);
  };
  const pause = () => {
    if (endAt === null) return;
    setRemainingMs(Math.max(0, endAt - Date.now()));
    setEndAt(null);
  };
  const reset = () => {
    setEndAt(null);
    setRemainingMs(null);
    setFinished(false);
  };
  const onKeyDown = useKeys(
    { space: running ? pause : start, r: reset, f: () => void toggle() },
    [running, endAt, remainingMs, duration],
  );
  const total = duration * 1000;
  const pct =
    total > 0 ? Math.min(100, ((total - remaining) / total) * 100) : 0;

  return (
    <div className="daily-timer" ref={ref} tabIndex={0} onKeyDown={onKeyDown}>
      <div className="daily-timer-top">
        <span className="eyebrow">Countdown</span>
        <div className="daily-timer-actions">
          <button
            type="button"
            className="icon-button"
            onClick={toggleSound}
            aria-label={soundOn ? "Mute alarm" : "Unmute alarm"}
          >
            {soundOn ? (
              <Volume2 size={16} aria-hidden="true" />
            ) : (
              <VolumeX size={16} aria-hidden="true" />
            )}
          </button>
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
      </div>
      <TimerDisplay
        label={
          finished ? "Time is up" : running ? "Counting down" : "Set your timer"
        }
        value={formatDuration(Math.ceil(remaining / 1000))}
        sub={
          finished
            ? "The alarm may be silent if the tab was closed or the device slept."
            : undefined
        }
        tone={finished ? "done" : running ? "focus" : undefined}
      />
      <div
        className="daily-progress"
        role="progressbar"
        aria-valuenow={Math.round(pct)}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label="Countdown progress"
      >
        <span style={{ width: `${pct}%` }} />
      </div>
      <div
        className="daily-timer-presets"
        role="group"
        aria-label="Quick presets"
      >
        {(presets ?? [60, 300, 600, 1500]).map((seconds) => (
          <button
            key={seconds}
            type="button"
            className={cx("chip", duration === seconds && "chip-active")}
            onClick={() => {
              setDuration(seconds);
              writeDailySetting("countdown.seconds", seconds);
              reset();
            }}
          >
            {formatDuration(seconds)}
          </button>
        ))}
      </div>
      <div className="daily-timer-inputs">
        <label className="daily-field">
          <span>Minutes</span>
          <input
            type="number"
            min={0}
            max={999}
            value={Math.floor(duration / 60)}
            onChange={(event) => {
              const minutes = Math.max(0, Number(event.target.value));
              const next = minutes * 60 + (duration % 60);
              setDuration(next);
              writeDailySetting("countdown.seconds", next);
              reset();
            }}
          />
        </label>
        <label className="daily-field">
          <span>Seconds</span>
          <input
            type="number"
            min={0}
            max={59}
            value={duration % 60}
            onChange={(event) => {
              const next =
                Math.floor(duration / 60) * 60 +
                Math.max(0, Math.min(59, Number(event.target.value)));
              setDuration(next);
              writeDailySetting("countdown.seconds", next);
              reset();
            }}
          />
        </label>
      </div>
      <div className="daily-timer-controls">
        <button
          type="button"
          className="button button-primary"
          onClick={running ? pause : start}
        >
          {running ? (
            <Pause size={16} aria-hidden="true" />
          ) : (
            <Play size={16} aria-hidden="true" />
          )}
          {running
            ? "Pause"
            : remainingMs !== null && remainingMs > 0
              ? "Resume"
              : "Start"}
        </button>
        <button
          type="button"
          className="button button-secondary"
          onClick={reset}
        >
          <RotateCcw size={16} aria-hidden="true" /> Reset
        </button>
      </div>
      <p className="daily-limitation">
        Browsers can delay alarms in background tabs, and cannot ring when the
        tab is closed or the device is asleep. Timers here stay accurate because
        they read the clock, not a tick count.
      </p>
      {permission !== "granted" && permission !== "unsupported" && (
        <button
          type="button"
          className="button button-small button-secondary"
          onClick={() => void request()}
        >
          <Bell size={14} aria-hidden="true" /> Enable browser notifications
        </button>
      )}
      {permission === "granted" && (
        <p className="muted">Notifications are enabled for this browser.</p>
      )}
      {permission === "denied" && (
        <p className="muted">
          <BellOff size={14} aria-hidden="true" /> Notifications are blocked in
          browser settings.
        </p>
      )}
      <ShortcutHint keys="Space start/pause · R reset · F fullscreen" />
    </div>
  );
}

/* ---------------------------------- alarm ---------------------------------- */

function AlarmClock() {
  const [alarmTime, setAlarmTime] = useState(() =>
    readDailySetting("alarm.time", "07:00"),
  );
  const [repeat, setRepeat] = useState<
    "once" | "daily" | "weekdays" | "weekends"
  >("daily");
  const [target, setTarget] = useState<number | null>(null);
  const [ringing, setRinging] = useState(false);
  const now = new Date();
  const nowDate = now.toISOString().slice(0, 10);
  const nowTime = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
  const seconds = useNow(target !== null);
  const { soundOn, beep, toggleSound } = useSound();
  const { permission, request, notify } = useNotifications();

  let next: ReturnType<typeof nextAlarm> | null = null;
  let nextError = "";
  try {
    next = nextAlarm({ alarmTime, nowDate, nowTime, repeat });
  } catch (error) {
    nextError =
      error instanceof Error ? error.message : "Check the alarm time.";
  }

  useEffect(() => {
    if (target === null) return;
    if (seconds >= target) {
      setRinging(true);
      beep(4);
      notify(`Alarm: ${alarmTime}`);
      setTarget(null);
    }
  }, [seconds, target, repeat, alarmTime, beep, notify]);

  const countdown =
    target !== null ? Math.max(0, Math.ceil((target - seconds) / 1000)) : null;

  return (
    <div className="daily-timer">
      <div className="daily-timer-top">
        <span className="eyebrow">Alarm clock</span>
        <button
          type="button"
          className="icon-button"
          onClick={toggleSound}
          aria-label={soundOn ? "Mute alarm" : "Unmute alarm"}
        >
          {soundOn ? (
            <Volume2 size={16} aria-hidden="true" />
          ) : (
            <VolumeX size={16} aria-hidden="true" />
          )}
        </button>
      </div>
      <TimerDisplay
        label={
          ringing
            ? "Alarm ringing"
            : target !== null
              ? "Alarm set"
              : "Choose a time"
        }
        value={alarmTime}
        sub={
          countdown !== null
            ? `Rings in ${formatDuration(countdown)}`
            : next
              ? `Next: ${next.nextLabel} (${next.minutesUntil} minutes)`
              : nextError
        }
        tone={ringing ? "done" : target !== null ? "focus" : undefined}
      />
      <div className="daily-timer-inputs">
        <label className="daily-field">
          <span>Time</span>
          <input
            type="time"
            value={alarmTime}
            onChange={(event) => {
              setAlarmTime(event.target.value);
              writeDailySetting("alarm.time", event.target.value);
            }}
          />
        </label>
        <label className="daily-field">
          <span>Repeat</span>
          <select
            value={repeat}
            onChange={(event) => setRepeat(event.target.value as typeof repeat)}
          >
            <option value="once">Once</option>
            <option value="daily">Every day</option>
            <option value="weekdays">Weekdays</option>
            <option value="weekends">Weekends</option>
          </select>
        </label>
      </div>
      <div className="daily-timer-controls">
        <button
          type="button"
          className="button button-primary"
          onClick={() => {
            setRinging(false);
            const [hours, minutes] = alarmTime.split(":").map(Number);
            const candidate = new Date();
            candidate.setHours(hours ?? 0, minutes ?? 0, 0, 0);
            if (candidate.getTime() <= Date.now())
              candidate.setDate(candidate.getDate() + 1);
            setTarget(candidate.getTime());
          }}
        >
          <Bell size={16} aria-hidden="true" /> Set alarm
        </button>
        <button
          type="button"
          className="button button-secondary"
          onClick={() => {
            setTarget(null);
            setRinging(false);
          }}
        >
          <BellOff size={16} aria-hidden="true" /> Cancel
        </button>
      </div>
      <p className="daily-limitation">
        An alarm can only ring while this page is open. Browsers cannot wake a
        closed tab, and operating-system sleep pauses everything. Keep the tab
        visible for important alarms.
      </p>
      {permission !== "granted" && permission !== "unsupported" && (
        <button
          type="button"
          className="button button-small button-secondary"
          onClick={() => void request()}
        >
          <Bell size={14} aria-hidden="true" /> Enable browser notifications
        </button>
      )}
    </div>
  );
}

/* -------------------------------- pomodoro -------------------------------- */

type Phase = {
  label: string;
  type: "focus" | "short" | "long";
  seconds: number;
};

function PomodoroTimer({
  work = 25,
  shortBreak = 5,
  longBreak = 15,
  cycles = 4,
}: {
  work?: number;
  shortBreak?: number;
  longBreak?: number;
  cycles?: number;
}) {
  const [workMinutes, setWorkMinutes] = useState(() =>
    readDailySetting("pomodoro.work", work),
  );
  const [shortMinutes, setShortMinutes] = useState(() =>
    readDailySetting("pomodoro.short", shortBreak),
  );
  const [longMinutes, setLongMinutes] = useState(() =>
    readDailySetting("pomodoro.long", longBreak),
  );
  const [cycleCount, setCycleCount] = useState(() =>
    readDailySetting("pomodoro.cycles", cycles),
  );
  const [autoStart, setAutoStart] = useState(() =>
    readDailySetting("pomodoro.auto", true),
  );
  const [phaseIndex, setPhaseIndex] = useState(0);
  const [endAt, setEndAt] = useState<number | null>(null);
  const [pausedRemaining, setPausedRemaining] = useState<number | null>(null);
  const [completed, setCompleted] = useState<
    { date: string; minutes: number }[]
  >([]);
  const now = useNow(endAt !== null);
  const { soundOn, beep, toggleSound } = useSound();
  const { permission, request, notify } = useNotifications();
  const { ref, fullscreen, toggle } = useFullscreen<HTMLDivElement>();

  const phases: Phase[] = useMemo(() => {
    const plan = pomodoroPlan({
      workMinutes,
      shortBreakMinutes: shortMinutes,
      longBreakMinutes: longMinutes,
      cyclesBeforeLong: 4,
      totalWorkCycles: Math.max(1, Math.round(cycleCount)),
    });
    return plan.blocks.map((block) => ({
      label: block.label,
      type:
        block.type === "focus"
          ? "focus"
          : block.label.startsWith("Long")
            ? "long"
            : "short",
      seconds: block.durationMinutes * 60,
    }));
  }, [workMinutes, shortMinutes, longMinutes, cycleCount]);

  const phase = phases[Math.min(phaseIndex, phases.length - 1)]!;
  const remaining =
    endAt !== null
      ? countdownState(endAt, now).remainingSeconds * 1000
      : (pausedRemaining ?? phase.seconds * 1000);

  useEffect(() => {
    if (endAt === null) return;
    if (now < endAt) return;
    beep(2);
    if (phase.type === "focus") {
      const entry = {
        date: new Date().toISOString().slice(0, 10),
        minutes: Math.round(phase.seconds / 60),
      };
      setCompleted((current) => [...current, entry]);
      const history = readDailySetting<
        { date: string; minutes: number; label?: string }[]
      >("focus-history", []);
      writeDailySetting("focus-history", [
        ...history.slice(-499),
        { ...entry, label: "Pomodoro" },
      ]);
      notify("Focus session complete");
    } else {
      notify("Break is over");
    }
    const nextIndex = (phaseIndex + 1) % phases.length;
    setPhaseIndex(nextIndex);
    setPausedRemaining(null);
    if (autoStart) setEndAt(Date.now() + phases[nextIndex]!.seconds * 1000);
    else setEndAt(null);
  }, [now, endAt, phase, phaseIndex, phases, autoStart, beep, notify]);

  const start = () =>
    setEndAt(Date.now() + (pausedRemaining ?? phase.seconds * 1000));
  const pause = () => {
    if (endAt === null) return;
    setPausedRemaining(Math.max(0, endAt - Date.now()));
    setEndAt(null);
  };
  const reset = () => {
    setEndAt(null);
    setPausedRemaining(null);
    setPhaseIndex(0);
  };
  const skip = () => {
    setPhaseIndex((index) => (index + 1) % phases.length);
    setEndAt(null);
    setPausedRemaining(null);
  };
  const onKeyDown = useKeys(
    {
      space: endAt === null ? start : pause,
      r: reset,
      n: skip,
      f: () => void toggle(),
    },
    [endAt, phase, pausedRemaining],
  );
  const focusToday = completed.filter(
    (entry) => entry.date === new Date().toISOString().slice(0, 10),
  );
  const focusMinutes = focusToday.reduce(
    (sum, entry) => sum + entry.minutes,
    0,
  );

  return (
    <div className="daily-timer" ref={ref} tabIndex={0} onKeyDown={onKeyDown}>
      <div className="daily-timer-top">
        <span className="eyebrow">Pomodoro</span>
        <div className="daily-timer-actions">
          <button
            type="button"
            className="icon-button"
            onClick={toggleSound}
            aria-label={soundOn ? "Mute alarm" : "Unmute alarm"}
          >
            {soundOn ? (
              <Volume2 size={16} aria-hidden="true" />
            ) : (
              <VolumeX size={16} aria-hidden="true" />
            )}
          </button>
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
      </div>
      <TimerDisplay
        label={`${phase.label} · ${phaseIndex + 1}/${phases.length}`}
        value={formatDuration(Math.ceil(remaining / 1000))}
        sub={`${focusMinutes} focus minutes completed today`}
        tone={phase.type === "focus" ? "focus" : "break"}
      />
      <div className="daily-timer-presets">
        {phases.map((entry, index) => (
          <button
            key={`${entry.label}-${index}`}
            type="button"
            className={cx(
              "chip",
              index === phaseIndex && "chip-active",
              entry.type !== "focus" && "chip-muted",
            )}
            onClick={() => {
              setPhaseIndex(index);
              setEndAt(null);
              setPausedRemaining(null);
            }}
            aria-label={`Jump to ${entry.label}`}
          >
            {entry.type === "focus" ? "Focus" : "Break"}
          </button>
        ))}
      </div>
      <div className="daily-timer-controls">
        <button
          type="button"
          className="button button-primary"
          onClick={endAt === null ? start : pause}
        >
          {endAt === null ? (
            <Play size={16} aria-hidden="true" />
          ) : (
            <Pause size={16} aria-hidden="true" />
          )}
          {endAt === null ? (pausedRemaining ? "Resume" : "Start") : "Pause"}
        </button>
        <button
          type="button"
          className="button button-secondary"
          onClick={skip}
        >
          <ChevronRight size={16} aria-hidden="true" /> Skip
        </button>
        <button
          type="button"
          className="button button-secondary"
          onClick={reset}
        >
          <RotateCcw size={16} aria-hidden="true" /> Reset
        </button>
      </div>
      <div className="daily-timer-inputs">
        <label className="daily-field">
          <span>Focus</span>
          <input
            type="number"
            min={1}
            max={180}
            value={workMinutes}
            onChange={(event) => {
              const value = Math.max(1, Number(event.target.value));
              setWorkMinutes(value);
              writeDailySetting("pomodoro.work", value);
              reset();
            }}
          />
        </label>
        <label className="daily-field">
          <span>Short break</span>
          <input
            type="number"
            min={0}
            max={60}
            value={shortMinutes}
            onChange={(event) => {
              const value = Math.max(0, Number(event.target.value));
              setShortMinutes(value);
              writeDailySetting("pomodoro.short", value);
            }}
          />
        </label>
        <label className="daily-field">
          <span>Long break</span>
          <input
            type="number"
            min={0}
            max={90}
            value={longMinutes}
            onChange={(event) => {
              const value = Math.max(0, Number(event.target.value));
              setLongMinutes(value);
              writeDailySetting("pomodoro.long", value);
            }}
          />
        </label>
        <label className="daily-field">
          <span>Cycles</span>
          <input
            type="number"
            min={1}
            max={50}
            value={cycleCount}
            onChange={(event) => {
              const value = Math.max(
                1,
                Math.min(50, Number(event.target.value)),
              );
              setCycleCount(value);
              writeDailySetting("pomodoro.cycles", value);
              reset();
            }}
          />
        </label>
        <label className="daily-check">
          <input
            type="checkbox"
            checked={autoStart}
            onChange={(event) => {
              setAutoStart(event.target.checked);
              writeDailySetting("pomodoro.auto", event.target.checked);
            }}
          />
          <span>Auto-start next phase</span>
        </label>
      </div>
      {completed.length > 0 && (
        <ol className="daily-laps">
          {completed
            .slice(-5)
            .reverse()
            .map((entry, index) => (
              <li key={`${entry.date}-${index}`}>
                <span>{entry.date}</span>
                <strong>{entry.minutes} min focus</strong>
              </li>
            ))}
        </ol>
      )}
      {permission !== "granted" && permission !== "unsupported" && (
        <button
          type="button"
          className="button button-small button-secondary"
          onClick={() => void request()}
        >
          <Bell size={14} aria-hidden="true" /> Enable browser notifications
        </button>
      )}
      <ShortcutHint keys="Space start/pause · N skip · R reset · F fullscreen" />
    </div>
  );
}

/* --------------------------------- interval -------------------------------- */

function IntervalTimer({
  rounds = 8,
  work = 30,
  rest = 15,
}: {
  rounds?: number;
  work?: number;
  rest?: number;
}) {
  const [roundCount, setRoundCount] = useState(rounds);
  const [workSeconds, setWorkSeconds] = useState(work);
  const [restSeconds, setRestSeconds] = useState(rest);
  const [roundIndex, setRoundIndex] = useState(1);
  const [onBreak, setOnBreak] = useState(false);
  const [endAt, setEndAt] = useState<number | null>(null);
  const [pausedRemaining, setPausedRemaining] = useState<number | null>(null);
  const now = useNow(endAt !== null);
  const { beep } = useSound();
  const { ref, fullscreen, toggle } = useFullscreen<HTMLDivElement>();

  const plan = useMemo(
    () =>
      intervalPlan({
        rounds: roundCount,
        workSeconds,
        restSeconds,
        warmupSeconds: 0,
        cooldownSeconds: 0,
      }),
    [roundCount, workSeconds, restSeconds],
  );
  const currentSeconds = onBreak ? restSeconds : workSeconds;
  const remaining =
    endAt !== null
      ? countdownState(endAt, now).remainingSeconds * 1000
      : (pausedRemaining ?? currentSeconds * 1000);

  useEffect(() => {
    if (endAt === null || now < endAt) return;
    beep(2);
    if (!onBreak) {
      if (roundIndex >= roundCount) {
        setEndAt(null);
        setRoundIndex(1);
        setOnBreak(false);
        setPausedRemaining(null);
      } else {
        setOnBreak(true);
        setEndAt(Date.now() + restSeconds * 1000);
      }
    } else {
      setOnBreak(false);
      setRoundIndex((index) => index + 1);
      setEndAt(Date.now() + workSeconds * 1000);
    }
  }, [
    now,
    endAt,
    onBreak,
    roundIndex,
    roundCount,
    restSeconds,
    workSeconds,
    beep,
  ]);

  const start = () =>
    setEndAt(Date.now() + (pausedRemaining ?? currentSeconds * 1000));
  const pause = () => {
    if (endAt === null) return;
    setPausedRemaining(Math.max(0, endAt - Date.now()));
    setEndAt(null);
  };
  const reset = () => {
    setEndAt(null);
    setPausedRemaining(null);
    setRoundIndex(1);
    setOnBreak(false);
  };

  return (
    <div className="daily-timer" ref={ref}>
      <div className="daily-timer-top">
        <span className="eyebrow">Interval timer</span>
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
      <TimerDisplay
        label={`${onBreak ? "Rest" : "Work"} · round ${roundIndex}/${roundCount}`}
        value={formatDuration(Math.ceil(remaining / 1000))}
        sub={`${formatDuration(plan.totalSeconds)} total plan`}
        tone={onBreak ? "break" : "focus"}
      />
      <div className="daily-timer-controls">
        <button
          type="button"
          className="button button-primary"
          onClick={endAt === null ? start : pause}
        >
          {endAt === null ? (
            <Play size={16} aria-hidden="true" />
          ) : (
            <Pause size={16} aria-hidden="true" />
          )}
          {endAt === null ? (pausedRemaining ? "Resume" : "Start") : "Pause"}
        </button>
        <button
          type="button"
          className="button button-secondary"
          onClick={reset}
        >
          <RotateCcw size={16} aria-hidden="true" /> Reset
        </button>
      </div>
      <div className="daily-timer-inputs">
        <label className="daily-field">
          <span>Rounds</span>
          <input
            type="number"
            min={1}
            max={100}
            value={roundCount}
            onChange={(event) =>
              setRoundCount(
                Math.max(1, Math.min(100, Number(event.target.value))),
              )
            }
          />
        </label>
        <label className="daily-field">
          <span>Work (s)</span>
          <input
            type="number"
            min={1}
            max={600}
            value={workSeconds}
            onChange={(event) =>
              setWorkSeconds(Math.max(1, Number(event.target.value)))
            }
          />
        </label>
        <label className="daily-field">
          <span>Rest (s)</span>
          <input
            type="number"
            min={0}
            max={600}
            value={restSeconds}
            onChange={(event) =>
              setRestSeconds(Math.max(0, Number(event.target.value)))
            }
          />
        </label>
      </div>
    </div>
  );
}

/* ------------------------------- multi timer ------------------------------- */

type MultiEntry = {
  id: string;
  label: string;
  seconds: number;
  endAt: number | null;
  remaining: number;
  done: boolean;
};

function MultiTimer({ presets }: { presets?: number[] }) {
  const [entries, setEntries] = useState<MultiEntry[]>([]);
  const [label, setLabel] = useState("");
  const [minutes, setMinutes] = useState(10);
  const now = useNow(entries.some((entry) => entry.endAt !== null));
  const { beep } = useSound();

  useEffect(() => {
    for (const entry of entries) {
      if (entry.endAt !== null && now >= entry.endAt && !entry.done) {
        beep(3);
        setEntries((current) =>
          current.map((item) =>
            item.id === entry.id
              ? { ...item, remaining: 0, done: true, endAt: null }
              : item,
          ),
        );
      }
    }
  }, [now, entries, beep]);

  const add = (labelText: string, seconds: number) => {
    if (!labelText.trim() || !(seconds > 0)) return;
    setEntries((current) => [
      ...current,
      {
        id: `${Date.now()}-${current.length}`,
        label: labelText.trim(),
        seconds,
        endAt: null,
        remaining: seconds,
        done: false,
      },
    ]);
  };

  return (
    <div className="daily-timer">
      <div className="daily-timer-top">
        <span className="eyebrow">Multiple timers</span>
      </div>
      <div className="daily-timer-inputs">
        <label className="daily-field">
          <span>Label</span>
          <input
            value={label}
            onChange={(event) => setLabel(event.target.value)}
            placeholder="Pasta"
          />
        </label>
        <label className="daily-field">
          <span>Minutes</span>
          <input
            type="number"
            min={0.1}
            step={0.5}
            value={minutes}
            onChange={(event) => setMinutes(Number(event.target.value))}
          />
        </label>
        <button
          type="button"
          className="button button-small button-primary"
          onClick={() => add(label, Math.round(minutes * 60))}
        >
          <Plus size={14} aria-hidden="true" /> Add
        </button>
      </div>
      <div className="daily-timer-presets">
        {(presets ?? [180, 360, 600, 900]).map((seconds) => (
          <button
            key={seconds}
            type="button"
            className="chip"
            onClick={() => add(`Timer ${formatDuration(seconds)}`, seconds)}
          >
            + {formatDuration(seconds)}
          </button>
        ))}
      </div>
      {entries.length === 0 ? (
        <p className="daily-empty">
          Add a label and minutes to run several timers side by side.
        </p>
      ) : (
        <ul className="daily-multi">
          {entries.map((entry) => {
            const remaining =
              entry.endAt !== null
                ? Math.max(0, Math.ceil((entry.endAt - now) / 1000))
                : entry.remaining;
            return (
              <li key={entry.id} className={entry.done ? "is-done" : undefined}>
                <div>
                  <strong>{entry.label}</strong>
                  <span className="muted">
                    {entry.done ? "Finished" : formatDuration(remaining)}
                  </span>
                </div>
                <div className="daily-item-actions">
                  <button
                    type="button"
                    className="icon-button"
                    aria-label={
                      entry.endAt !== null
                        ? `Pause ${entry.label}`
                        : `Start ${entry.label}`
                    }
                    onClick={() =>
                      setEntries((current) =>
                        current.map((item) =>
                          item.id === entry.id
                            ? item.endAt !== null
                              ? {
                                  ...item,
                                  remaining: Math.max(
                                    0,
                                    Math.ceil((item.endAt - Date.now()) / 1000),
                                  ),
                                  endAt: null,
                                }
                              : {
                                  ...item,
                                  endAt: Date.now() + item.remaining * 1000,
                                  done: false,
                                }
                            : item,
                        ),
                      )
                    }
                    disabled={entry.done || remaining <= 0}
                  >
                    {entry.endAt !== null ? (
                      <Pause size={14} aria-hidden="true" />
                    ) : (
                      <Play size={14} aria-hidden="true" />
                    )}
                  </button>
                  <button
                    type="button"
                    className="icon-button icon-button-danger"
                    aria-label={`Remove ${entry.label}`}
                    onClick={() =>
                      setEntries((current) =>
                        current.filter((item) => item.id !== entry.id),
                      )
                    }
                  >
                    <Trash2 size={14} aria-hidden="true" />
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      <p className="daily-limitation">
        Each timer stores its end timestamp, so pausing or switching tabs cannot
        make it drift.
      </p>
    </div>
  );
}

/* ------------------------------- presentation ------------------------------ */

function PresentationTimer() {
  const [agenda, setAgenda] = useState<{ topic: string; minutes: number }[]>(
    () =>
      readDailySetting("presentation.agenda", [
        { topic: "Intro", minutes: 2 },
        { topic: "Demo", minutes: 8 },
        { topic: "Questions", minutes: 5 },
      ]),
  );
  const [index, setIndex] = useState(0);
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [running, setRunning] = useState(false);
  const [warned, setWarned] = useState(false);
  const now = useNow(running);
  const { beep } = useSound();

  const elapsed =
    startedAt !== null ? (running ? now - startedAt : startedAt) : 0;
  const totalPlanned = agenda.reduce((sum, item) => sum + item.minutes, 0) * 60;
  const budget =
    agenda.reduce(
      (sum, item, position) => sum + (position <= index ? item.minutes : 0),
      0,
    ) * 60;
  const over = elapsed > budget;
  const slideRemaining = Math.max(0, budget - elapsed);
  const current = agenda[index];

  useEffect(() => {
    if (!warned && budget > 0 && elapsed >= budget) {
      setWarned(true);
      beep(2);
    }
  }, [elapsed, budget, beep, warned]);

  return (
    <div className="daily-timer">
      <div className="daily-timer-top">
        <span className="eyebrow">Presentation timer</span>
      </div>
      <TimerDisplay
        label={current ? `${index + 1}. ${current.topic}` : "Agenda"}
        value={formatDuration(Math.floor(elapsed))}
        sub={`${over ? "Over" : "Remaining"} for this slide: ${formatDuration(over ? elapsed - budget : slideRemaining)} · plan ${formatDuration(totalPlanned)}`}
        tone={over ? "done" : "focus"}
      />
      <div className="daily-timer-controls">
        <button
          type="button"
          className="button button-primary"
          onClick={() => {
            if (running) {
              setStartedAt(elapsed);
              setRunning(false);
            } else {
              setStartedAt(
                startedAt === null ? Date.now() : Date.now() - elapsed,
              );
              setRunning(true);
            }
          }}
        >
          {running ? (
            <Pause size={16} aria-hidden="true" />
          ) : (
            <Play size={16} aria-hidden="true" />
          )}
          {running ? "Pause" : startedAt === null ? "Start talk" : "Resume"}
        </button>
        <button
          type="button"
          className="button button-secondary"
          onClick={() => {
            setIndex((value) => Math.max(0, value - 1));
            setWarned(false);
          }}
          disabled={index === 0}
        >
          <ChevronLeft size={16} aria-hidden="true" /> Previous
        </button>
        <button
          type="button"
          className="button button-secondary"
          onClick={() => {
            setIndex((value) => Math.min(agenda.length - 1, value + 1));
            setWarned(false);
          }}
          disabled={index >= agenda.length - 1}
        >
          Next <ChevronRight size={16} aria-hidden="true" />
        </button>
        <button
          type="button"
          className="button button-secondary"
          onClick={() => {
            setRunning(false);
            setStartedAt(null);
            setIndex(0);
            setWarned(false);
          }}
        >
          <RotateCcw size={16} aria-hidden="true" /> Reset
        </button>
      </div>
      <div className="daily-timer-inputs">
        {agenda.map((entry, position) => (
          <div key={position} className="daily-agenda-row">
            <input
              aria-label={`Agenda item ${position + 1}`}
              value={entry.topic}
              onChange={(event) =>
                setAgenda((items) =>
                  items.map((item, at) =>
                    at === position
                      ? { ...item, topic: event.target.value }
                      : item,
                  ),
                )
              }
            />
            <input
              aria-label={`Minutes for ${entry.topic || `item ${position + 1}`}`}
              type="number"
              min={1}
              max={240}
              value={entry.minutes}
              onChange={(event) =>
                setAgenda((items) =>
                  items.map((item, at) =>
                    at === position
                      ? {
                          ...item,
                          minutes: Math.max(1, Number(event.target.value)),
                        }
                      : item,
                  ),
                )
              }
            />
            <button
              type="button"
              className="icon-button icon-button-danger"
              aria-label={`Remove ${entry.topic}`}
              onClick={() => {
                const next = agenda.filter((_, at) => at !== position);
                setAgenda(next);
                writeDailySetting("presentation.agenda", next);
              }}
            >
              <Trash2 size={14} aria-hidden="true" />
            </button>
          </div>
        ))}
        <button
          type="button"
          className="button button-small button-secondary"
          onClick={() => {
            const next = [...agenda, { topic: "New slide", minutes: 2 }];
            setAgenda(next);
            writeDailySetting("presentation.agenda", next);
          }}
        >
          <Plus size={14} aria-hidden="true" /> Add agenda item
        </button>
      </div>
    </div>
  );
}

/* ---------------------------------- panel ---------------------------------- */

export function TimerPanel({ config }: { config: DailyTimerConfig }) {
  switch (config.mode) {
    case "stopwatch":
      return <StopwatchTimer lapsMode={false} />;
    case "lap":
      return <StopwatchTimer lapsMode />;
    case "countdown":
      return <CountdownTimer presets={config.presets} />;
    case "alarm":
      return <AlarmClock />;
    case "pomodoro":
      return (
        <PomodoroTimer
          work={config.work}
          shortBreak={config.shortBreak}
          longBreak={config.longBreak}
          cycles={config.cycles}
        />
      );
    case "interval":
      return (
        <IntervalTimer
          rounds={config.rounds}
          work={config.work}
          rest={config.rest}
        />
      );
    case "multi":
    case "kitchen":
      return <MultiTimer presets={config.presets} />;
    case "presentation":
      return <PresentationTimer />;
    default:
      return null;
  }
}
