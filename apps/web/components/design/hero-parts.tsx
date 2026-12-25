"use client";

import {
  useCallback,
  useEffect,
  useRef,
  type ReactNode,
  type RefObject,
} from "react";
import { ArrowDown, Pause, Play } from "lucide-react";
import { motionOff, onScreen } from "@/components/home/motion";
import { WeightText } from "@/components/home/weight-text";

export type Copy = {
  title: string;
  description: string;
  browse: string;
  note?: string;
};
/** Eased mouse position inside the hero, in CSS pixels. */
type Pointer = { x: number; y: number; near: number };
export type Draw = (seconds: number, pointer: Pointer) => void;

/**
 * Calls `draw` every frame while the hero is on screen and playing. Returns a
 * function that draws once with no time passed, for reduced motion and pause.
 */
export function useFrames(
  ref: RefObject<HTMLElement | null>,
  playing: boolean,
  draw: Draw,
) {
  const at = useRef<Pointer>({ x: 0, y: 0, near: 0 });
  useEffect(() => {
    const stage = ref.current!;
    const aim = { x: 0, y: 0, near: 0 };
    let raf = 0;
    let last = 0;
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      const dt = last ? Math.min(0.1, (now - last) / 1000) : 0;
      last = now;
      const ease = 1 - Math.exp(-dt * 7);
      const p = at.current;
      p.x += (aim.x - p.x) * ease;
      p.y += (aim.y - p.y) * ease;
      p.near += (aim.near - p.near) * (1 - Math.exp(-dt * 3));
      draw(dt, p);
    };
    const rest = () => {
      cancelAnimationFrame(raf);
      raf = last = 0;
    };
    const still = () => draw(0, at.current);
    still();
    if (!playing || motionOff()) {
      // A resting hero still has to fit a new window size.
      addEventListener("resize", still);
      return () => removeEventListener("resize", still);
    }
    const unwatch = onScreen(stage, (visible) => {
      if (!visible) rest();
      else if (!raf) raf = requestAnimationFrame(tick);
    });
    const move = (event: PointerEvent) => {
      if (event.pointerType !== "mouse") return;
      const box = stage.getBoundingClientRect();
      aim.x = event.clientX - box.left;
      aim.y = event.clientY - box.top;
      if (at.current.near < 0.02)
        Object.assign(at.current, aim, { near: 0.02 });
      aim.near = 1;
    };
    const leave = () => (aim.near = 0);
    stage.addEventListener("pointermove", move, { passive: true });
    stage.addEventListener("pointerleave", leave);
    return () => {
      rest();
      unwatch();
      stage.removeEventListener("pointermove", move);
      stage.removeEventListener("pointerleave", leave);
    };
  }, [ref, playing, draw]);
  return useCallback(() => draw(0, at.current), [draw]);
}

export function HeroCopy({
  title,
  description,
  browse,
  note,
  heading,
  children,
}: Copy & {
  /** Replaces the plain title. It must hold the same words. */
  heading?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <div className="grad-stage-copy">
      <h1 id="hero-title">{heading ?? <WeightText>{title}</WeightText>}</h1>
      <p>{description}</p>
      <div className="hero-actions">
        <a className="grad-cta" href="#library">
          {browse}
          <ArrowDown size={18} aria-hidden="true" />
        </a>
        {children}
      </div>
      {note && <p className="hero-note">{note}</p>}
    </div>
  );
}

export function PauseButton({
  playing,
  toggle,
}: {
  playing: boolean;
  toggle: () => void;
}) {
  const Icon = playing ? Pause : Play;
  return (
    <button
      className="grad-round"
      aria-label={playing ? "Pause motion" : "Play motion"}
      onClick={toggle}
    >
      <Icon size={16} aria-hidden="true" />
    </button>
  );
}
