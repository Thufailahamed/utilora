"use client";

import {
  useRef,
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
  type RefObject,
} from "react";
import { clock } from "@/lib/format";

const SHORTEST = 0.1;

type Part = "start" | "end" | "at";

/** Trim handles and a playhead over whatever picture of the clip is inside. */
export function TrimRail({
  total,
  start,
  end,
  at,
  playhead,
  disabled,
  progress,
  cut = false,
  onTrim,
  onSeek,
  children,
}: {
  total: number;
  start: number;
  end: number;
  /** Position when paused; playback moves the playhead through its ref. */
  at: number;
  playhead: RefObject<HTMLSpanElement | null>;
  disabled: boolean;
  progress: number | null;
  /** The selection is what goes, not what stays. */
  cut?: boolean;
  onTrim: (start: number, end: number, moved: "start" | "end") => void;
  onSeek: (seconds: number) => void;
  children: ReactNode;
}) {
  const rail = useRef<HTMLDivElement>(null);

  function move(part: Part, seconds: number) {
    const value = Math.round(seconds * 100) / 100;
    if (part === "start")
      onTrim(Math.min(Math.max(0, value), end - SHORTEST), end, "start");
    else if (part === "end")
      onTrim(start, Math.max(Math.min(total, value), start + SHORTEST), "end");
    else if (cut) onSeek(Math.min(Math.max(0, value), total));
    else onSeek(Math.min(Math.max(start, value), end));
  }

  function drag(part: Part) {
    return (event: PointerEvent<HTMLElement>) => {
      if (disabled || event.button !== 0) return;
      event.preventDefault();
      event.stopPropagation();
      const target = event.currentTarget;
      target.focus({ preventScroll: true });
      target.setPointerCapture(event.pointerId);
      const box = rail.current!.getBoundingClientRect();
      const read = (x: number) => ((x - box.left) / box.width) * total;
      // A handle keeps its distance to the finger that grabbed it.
      const offset =
        part === "at"
          ? 0
          : read(event.clientX) - (part === "start" ? start : end);
      if (part === "at") move(part, read(event.clientX));
      const onMove = (next: globalThis.PointerEvent) =>
        move(part, read(next.clientX) - offset);
      const stop = () => {
        target.removeEventListener("pointermove", onMove);
        target.removeEventListener("pointerup", stop);
        target.removeEventListener("pointercancel", stop);
      };
      target.addEventListener("pointermove", onMove);
      target.addEventListener("pointerup", stop);
      target.addEventListener("pointercancel", stop);
    };
  }

  function keys(part: Part, value: number) {
    return (event: KeyboardEvent) => {
      const step = event.shiftKey ? 1 : 0.1;
      const next =
        event.key === "ArrowLeft" || event.key === "ArrowDown"
          ? value - step
          : event.key === "ArrowRight" || event.key === "ArrowUp"
            ? value + step
            : event.key === "Home"
              ? 0
              : event.key === "End"
                ? total
                : null;
      if (next === null || disabled) return;
      event.preventDefault();
      move(part, next);
    };
  }

  const slider = (part: Part, label: string, value: number) => ({
    role: "slider",
    tabIndex: disabled ? -1 : 0,
    "aria-label": label,
    "aria-valuemin": 0,
    "aria-valuemax": Math.round(total * 100) / 100,
    "aria-valuenow": Math.round(value * 100) / 100,
    "aria-valuetext": clock(value),
    "aria-disabled": disabled || undefined,
    onPointerDown: drag(part),
    onKeyDown: keys(part, value),
  });

  return (
    <div
      className="vd-timeline"
      data-busy={progress !== null || undefined}
      data-cut={cut || undefined}
      style={
        {
          "--start": start / total,
          "--end": end / total,
          "--done": progress ?? 0,
        } as CSSProperties
      }
    >
      <div className="vd-rail" ref={rail}>
        <div className="vd-track" {...slider("at", "Playhead", at)}>
          {children}
          <span className="vd-shade is-left" />
          <span className="vd-shade is-right" />
          <span className="vd-fill" />
          <span className="vd-playhead" ref={playhead} />
        </div>
        <span className="vd-window" aria-hidden="true" />
        <span
          className="vd-handle is-start"
          {...slider("start", "Start", start)}
        >
          <i />
        </span>
        <span className="vd-handle is-end" {...slider("end", "End", end)}>
          <i />
        </span>
      </div>
    </div>
  );
}
