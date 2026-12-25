"use client";

import Link from "next/link";
import { useEffect, useRef, type CSSProperties } from "react";
import { effectPoster } from "@utilora/tool-registry/effects";
import { dragWithInertia, motionOff, onScreen } from "@/components/home/motion";

/**
 * A curved wall of posters seen from inside. It drifts, spins when dragged,
 * leans with a mouse and slows down under one so a poster can be picked. Every
 * effect is also in the gallery below, so this is a shortcut for a pointer.
 */
export function EffectRing({
  items,
}: {
  items: { id: string; name: string }[];
}) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const wall = ref.current!;
    const ring = wall.firstElementChild as HTMLElement;
    const home = wall.closest(".dsn-home")!;
    const root = document.documentElement;
    let angle = 0;
    let speed = 0;
    let lean = 0;
    let aim = 0;
    let over = false;
    let held = false;
    let visible = false;
    let paused = !!home.querySelector("[data-paused]");
    let raf = 0;
    let last = 0;

    const place = () => {
      ring.style.setProperty("--spin", `${angle.toFixed(3)}deg`);
      ring.style.setProperty("--lean", `${lean.toFixed(2)}deg`);
    };
    const frame = (now: number) => {
      raf = 0;
      if (!visible || paused || motionOff()) {
        last = 0;
        return;
      }
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
      last = now;
      // Degrees a second.
      const wanted = held ? 0 : over ? 0.8 : 5;
      speed += (wanted - speed) * (1 - Math.exp(-dt * 4));
      lean += (aim - lean) * (1 - Math.exp(-dt * 4));
      angle += speed * dt;
      place();
      raf = requestAnimationFrame(frame);
    };
    const wake = () => {
      if (!raf) raf = requestAnimationFrame(frame);
    };

    // Degrees; negative, so the wall follows the hand.
    const PER_PIXEL = -0.07;
    const undrag = dragWithInertia(wall, {
      touch: true,
      start: () => ({ x: angle / PER_PIXEL, y: 0 }),
      grab: () => (held = true),
      move: (state) => {
        angle = state.x * PER_PIXEL;
        place();
        return { x: state.x, y: state.y };
      },
      settle: () => (held = false),
    });
    const move = (event: PointerEvent) => {
      if (event.pointerType !== "mouse") return;
      const box = wall.getBoundingClientRect();
      over = true;
      aim = ((event.clientY - box.top) / box.height - 0.5) * -7;
    };
    const leave = () => {
      over = false;
      aim = 0;
    };
    const unwatch = onScreen(wall, (now) => {
      visible = now;
      wake();
    });
    // The pause button and the motion setting both live outside this wall.
    const watch = new MutationObserver(() => {
      paused = !!home.querySelector("[data-paused]");
      wake();
    });
    watch.observe(home, {
      subtree: true,
      attributeFilter: ["data-paused"],
    });
    watch.observe(root, { attributeFilter: ["data-reduce-motion"] });
    const calm = matchMedia("(prefers-reduced-motion: reduce)");
    calm.addEventListener("change", wake);
    wall.addEventListener("pointermove", move, { passive: true });
    wall.addEventListener("pointerleave", leave);
    return () => {
      cancelAnimationFrame(raf);
      undrag();
      unwatch();
      watch.disconnect();
      calm.removeEventListener("change", wake);
      wall.removeEventListener("pointermove", move);
      wall.removeEventListener("pointerleave", leave);
    };
  }, []);

  return (
    <div className="fx-wall" ref={ref} aria-hidden="true">
      <div
        className="fx-ring"
        style={{ "--count": items.length } as CSSProperties}
      >
        {items.map((e, i) => (
          <Link
            key={e.id}
            href={`/design/effects/${e.id}`}
            tabIndex={-1}
            prefetch={false}
            draggable={false}
            style={{ "--i": i } as CSSProperties}
          >
            <img
              src={effectPoster(e.id)}
              alt=""
              width={720}
              height={450}
              draggable={false}
            />
            <b>{e.name}</b>
          </Link>
        ))}
      </div>
    </div>
  );
}
