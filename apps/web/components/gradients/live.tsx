"use client";

import { useEffect, useRef } from "react";

/**
 * Moving version of a ZappyKit Studio design. It sits over the still preview,
 * stops off screen, and draws nothing when WebGL is missing. `paused` holds the
 * current frame, and `bend` lets a mouse push the artwork around. Reduced
 * motion gets one still frame.
 */
export function LiveGradient({
  id,
  paused = false,
  bend = false,
}: {
  id: string;
  paused?: boolean;
  bend?: boolean;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const held = useRef(paused);
  useEffect(() => {
    held.current = paused;
  }, [paused]);

  useEffect(() => {
    const canvas = ref.current!;
    let stop = () => {};
    let gone = false;
    import("@utilora/tool-registry/gradients/studio").then(
      ({ studioDesign, studioRenderer }) => {
        const design = studioDesign(id);
        if (gone || !design) return;
        const renderer = studioRenderer(canvas);
        if (!renderer) return;
        let frame = 0;
        let time = 0;
        let last = 0;
        // Pointer in the shader's space: centred, short side 1, y up.
        const aim = { x: 0, y: 0, near: 0 };
        const at = { x: 0, y: 0, near: 0, vx: 0, vy: 0 };
        const draw = () => {
          const { clientWidth: w, clientHeight: h } = canvas;
          if (!w || !h) return;
          // Soft art needs no retina buffer; this keeps the GPU cost low.
          const scale = Math.min(1, 1100 / w);
          const width = Math.round(w * scale);
          const height = Math.round(h * scale);
          if (canvas.width !== width || canvas.height !== height) {
            canvas.width = width;
            canvas.height = height;
          }
          renderer.draw(design, time, bend ? at : undefined);
          canvas.dataset.ready = "true";
        };
        const tick = (now: number) => {
          frame = requestAnimationFrame(tick);
          if (now - last < (bend ? 15 : 30)) return;
          const dt = last ? Math.min(0.1, (now - last) / 1000) : 0;
          last = now;
          if (held.current && canvas.dataset.ready) return;
          time += dt;
          const ease = 1 - Math.exp(-dt * 6);
          const dx = (aim.x - at.x) * ease;
          const dy = (aim.y - at.y) * ease;
          at.x += dx;
          at.y += dy;
          at.near += (aim.near - at.near) * (1 - Math.exp(-dt * 3));
          const settle = 1 - Math.exp(-dt * 4);
          const push = (v: number) => Math.max(-0.35, Math.min(0.35, v * 9));
          at.vx += (push(dx) - at.vx) * settle;
          at.vy += (push(dy) - at.vy) * settle;
          draw();
        };
        const pause = () => {
          cancelAnimationFrame(frame);
          frame = 0;
          last = 0;
        };
        const reduce =
          matchMedia("(prefers-reduced-motion: reduce)").matches ||
          document.documentElement.dataset.reduceMotion === "true";
        const seen = new IntersectionObserver(([entry]) => {
          if (!entry!.isIntersecting) pause();
          else if (reduce) draw();
          else if (!frame) frame = requestAnimationFrame(tick);
        });
        seen.observe(canvas);
        const move = (event: PointerEvent) => {
          if (event.pointerType !== "mouse") return;
          const box = canvas.getBoundingClientRect();
          const short = Math.min(box.width, box.height) || 1;
          aim.x = (event.clientX - box.left - box.width / 2) / short;
          aim.y = (box.top + box.height / 2 - event.clientY) / short;
          if (at.near < 0.02) {
            at.x = aim.x;
            at.y = aim.y;
          }
          aim.near =
            event.clientY > box.top && event.clientY < box.bottom ? 1 : 0;
        };
        const leave = () => (aim.near = 0);
        const page = document.documentElement;
        if (bend && !reduce) {
          addEventListener("pointermove", move, { passive: true });
          page.addEventListener("pointerleave", leave);
        }
        stop = () => {
          pause();
          seen.disconnect();
          removeEventListener("pointermove", move);
          page.removeEventListener("pointerleave", leave);
          renderer.dispose();
        };
      },
      () => {},
    );
    return () => {
      gone = true;
      stop();
    };
  }, [id, bend]);

  // A new key gives each design a fresh WebGL context.
  return <canvas key={id} ref={ref} className="grad-live" aria-hidden="true" />;
}
