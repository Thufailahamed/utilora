"use client";

import { useEffect, useRef, type PointerEvent, type RefObject } from "react";

/** What the drawing reads on every frame, without a React render. */
export type WaveLive = {
  /** Playback position, 0 to 1. */
  at: () => number;
  /** Loudness right now, 0 to 1. */
  level: () => number;
};

/**
 * The result as bars. A new set of peaks makes the old bars grow, sink or
 * slide into the new ones; playback lights them up and shakes them a little.
 */
export function SoundWave({
  peaks,
  playing,
  live,
  onSeek,
}: {
  peaks: ArrayLike<number> | null;
  playing: boolean;
  live: RefObject<WaveLive>;
  onSeek: (place: number) => void;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const data = useRef(peaks);
  const wake = useRef<(() => void) | null>(null);
  const running = useRef(playing);
  running.current = playing;

  useEffect(() => {
    data.current = peaks;
    wake.current?.();
  }, [peaks, playing]);

  useEffect(() => {
    const surface = canvas.current!;
    const ctx = surface.getContext("2d")!;
    const calm = matchMedia("(prefers-reduced-motion: reduce)");
    let heights = new Float32Array(0);
    let frame = 0;
    let width = 0;
    let height = 0;

    const draw = () => {
      frame = 0;
      const step = width < 560 ? 6 : 8;
      const count = Math.max(1, Math.floor(width / step));
      if (heights.length !== count) {
        const old = heights;
        heights = Float32Array.from(
          { length: count },
          (_, i) => old[Math.floor((i / count) * old.length)] ?? 0,
        );
      }
      const source = data.current;
      const place = live.current.at();
      const level = running.current && !calm.matches ? live.current.level() : 0;
      let moving = false;
      ctx.clearRect(0, 0, width, height);
      for (let i = 0; i < count; i += 1) {
        let goal = 0;
        if (source?.length) {
          const from = Math.floor((i / count) * source.length);
          const to = Math.max(
            from + 1,
            Math.floor(((i + 1) / count) * source.length),
          );
          for (let k = from; k < to; k += 1) goal = Math.max(goal, source[k]!);
        }
        // Square roots keep quiet sounds visible.
        goal = Math.sqrt(Math.min(1, goal));
        const gap = goal - heights[i]!;
        if (calm.matches || Math.abs(gap) < 0.002) heights[i] = goal;
        else {
          heights[i]! += gap * 0.16;
          moving = true;
        }
        const far = (i + 0.5 - place * count) / 7;
        const swell = 1 + 0.55 * level * Math.exp(-far * far);
        const h = Math.max(3, heights[i]! * swell * height * 0.86);
        ctx.fillStyle = (i + 0.5) / count <= place ? "#d3fa72" : "#f4f4f0";
        ctx.beginPath();
        ctx.roundRect(
          i * step + (width - count * step) / 2 + 1.5,
          (height - h) / 2,
          step - 3,
          h,
          (step - 3) / 2,
        );
        ctx.fill();
      }
      if (moving || running.current) frame = requestAnimationFrame(draw);
    };
    wake.current = () => {
      if (!frame) frame = requestAnimationFrame(draw);
    };
    const watch = new ResizeObserver(([entry]) => {
      const box = entry!.contentRect;
      const scale = Math.min(2, devicePixelRatio);
      width = box.width;
      height = box.height;
      surface.width = Math.round(width * scale);
      surface.height = Math.round(height * scale);
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
      wake.current?.();
    });
    watch.observe(surface);
    return () => {
      watch.disconnect();
      cancelAnimationFrame(frame);
      wake.current = null;
    };
  }, [live]);

  function seek(event: PointerEvent<HTMLCanvasElement>) {
    if (event.button !== 0) return;
    const surface = event.currentTarget;
    const box = surface.getBoundingClientRect();
    const go = (x: number) => {
      onSeek(Math.min(1, Math.max(0, (x - box.left) / box.width)));
      wake.current?.();
    };
    surface.setPointerCapture(event.pointerId);
    go(event.clientX);
    const move = (next: globalThis.PointerEvent) => go(next.clientX);
    const stop = () => {
      surface.removeEventListener("pointermove", move);
      surface.removeEventListener("pointerup", stop);
      surface.removeEventListener("pointercancel", stop);
    };
    surface.addEventListener("pointermove", move);
    surface.addEventListener("pointerup", stop);
    surface.addEventListener("pointercancel", stop);
  }

  // The timeline below holds the keyboard control for the same position.
  return (
    <canvas
      ref={canvas}
      className="au-wave"
      aria-hidden="true"
      onPointerDown={seek}
    />
  );
}
