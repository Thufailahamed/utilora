"use client";

import { useEffect, useRef } from "react";
import { SAMPLE_WAVES } from "./sample-waves";

/**
 * The sample recording as one long wave behind the cassette. It drifts like
 * tape, swells under the pointer and takes the shape of the demo in focus.
 */
export function HeroWave({ shape, fast }: { shape: string; fast: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const goal = useRef({ shape, fast });
  goal.current = { shape, fast };
  const wake = useRef<(() => void) | null>(null);
  useEffect(() => wake.current?.(), [shape, fast]);

  useEffect(() => {
    const surface = canvas.current!;
    const ctx = surface.getContext("2d")!;
    const calm = matchMedia("(prefers-reduced-motion: reduce)");
    const heights = Float32Array.from(SAMPLE_WAVES.plain!, (h) => h / 99);
    let width = 0;
    let height = 0;
    let color = "";
    let drift = 0;
    let speed = 0;
    let last = 0;
    let frame = 0;
    let seen = false;
    let pointer = -1e4;
    let pull = 0;

    const draw = (now: number) => {
      frame = 0;
      const pace = Math.min(50, now - last) / 16.7;
      last = now;
      const wave = SAMPLE_WAVES[goal.current.shape] ?? SAMPLE_WAVES.plain!;
      let moving = false;
      for (let i = 0; i < heights.length; i += 1) {
        const gap = wave[i]! / 99 - heights[i]!;
        if (Math.abs(gap) > 0.002) moving = true;
        heights[i]! += calm.matches ? gap : gap * Math.min(1, 0.1 * pace);
      }
      speed += ((goal.current.fast ? 9 : 0.35) - speed) * 0.06 * pace;
      if (!calm.matches) drift += speed * pace;
      pull += ((pointer > -1e3 ? 1 : 0) - pull) * 0.1 * pace;
      const step = Math.max(9, width / heights.length);
      const first = Math.floor(drift / step);
      const slide = drift - first * step;
      ctx.clearRect(0, 0, width, height);
      ctx.fillStyle = color;
      for (let i = 0; i * step - slide < width + step; i += 1) {
        const x = i * step - slide;
        const far = (x - pointer) / 90;
        const swell = 1 + 0.6 * pull * Math.exp(-far * far);
        const h = Math.max(
          4,
          Math.min(1, heights[(first + i) % heights.length]! * swell) * height,
        );
        ctx.beginPath();
        ctx.roundRect(x, (height - h) / 2, step * 0.58, h, step * 0.29);
        ctx.fill();
      }
      if (seen && (!calm.matches || moving))
        frame = requestAnimationFrame(draw);
    };
    wake.current = () => {
      if (!frame && seen) frame = requestAnimationFrame(draw);
    };
    const paint = () => {
      color = getComputedStyle(surface).color;
      wake.current?.();
    };
    paint();
    const size = new ResizeObserver(([entry]) => {
      const scale = Math.min(2, devicePixelRatio);
      width = entry!.contentRect.width;
      height = entry!.contentRect.height;
      surface.width = Math.round(width * scale);
      surface.height = Math.round(height * scale);
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
      wake.current?.();
    });
    size.observe(surface);
    const sight = new IntersectionObserver(([entry]) => {
      seen = entry!.isIntersecting;
      wake.current?.();
    });
    sight.observe(surface);
    const theme = new MutationObserver(paint);
    theme.observe(document.documentElement, { attributes: true });
    const scheme = matchMedia("(prefers-color-scheme: dark)");
    scheme.addEventListener("change", paint);
    const stage = surface.parentElement!;
    const move = (event: PointerEvent) => {
      if (event.pointerType === "mouse")
        pointer = event.clientX - surface.getBoundingClientRect().left;
    };
    const leave = () => (pointer = -1e4);
    stage.addEventListener("pointermove", move);
    stage.addEventListener("pointerleave", leave);
    return () => {
      cancelAnimationFrame(frame);
      wake.current = null;
      size.disconnect();
      sight.disconnect();
      theme.disconnect();
      scheme.removeEventListener("change", paint);
      stage.removeEventListener("pointermove", move);
      stage.removeEventListener("pointerleave", leave);
    };
  }, []);

  return <canvas ref={canvas} className="au-hero-wave" aria-hidden="true" />;
}
