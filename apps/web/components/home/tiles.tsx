"use client";

import { useEffect, useRef } from "react";
import { motionOff } from "./motion";

/** Diamond floor. Tiles near the pointer lift, like keys under a hand. */
export function Tiles({
  cols,
  rows,
  className = "",
}: {
  cols: number;
  rows: number;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const tiles: [number, number][] = [];
  const midRow = (rows - 1) / 2;
  for (let row = 0; row < rows; row++) {
    const reach = 1 - Math.abs(row - midRow) / (midRow + 1);
    const count = Math.max(1, Math.round(cols * reach));
    // Alternate rows sit half a tile across, so counts keep the row's parity.
    const wanted = row % 2 === Math.round(midRow) % 2 ? 1 : 0;
    const n = count % 2 === wanted ? count : count + 1;
    for (let i = 0; i < n; i++) tiles.push([i - (n - 1) / 2, row - midRow]);
  }

  useEffect(() => {
    const el = ref.current;
    if (!el || motionOff()) return;
    const nodes = Array.from(el.children) as HTMLElement[];
    const levels = nodes.map(() => 0);
    let raf = 0;
    let x = 0;
    let y = 0;
    const paint = () => {
      raf = 0;
      const area = el.getBoundingClientRect();
      if (area.bottom < -80 || area.top > innerHeight + 80) return;
      nodes.forEach((node, i) => {
        const dx = area.left + node.offsetLeft - x;
        const dy = (area.top + node.offsetTop - y) * 1.6;
        const level = Math.max(0, 1 - Math.hypot(dx, dy) / 170);
        const rounded = Math.round(level * 20) / 20;
        if (rounded === levels[i]) return;
        levels[i] = rounded;
        node.style.setProperty("--lift", String(rounded));
      });
    };
    const move = (event: PointerEvent) => {
      if (event.pointerType !== "mouse") return;
      x = event.clientX;
      y = event.clientY;
      if (!raf) raf = requestAnimationFrame(paint);
    };
    window.addEventListener("pointermove", move, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("pointermove", move);
    };
  }, []);

  return (
    <div ref={ref} className={`hm-tiles ${className}`} aria-hidden="true">
      {tiles.map(([x, y]) => (
        <span
          key={`${x},${y}`}
          style={{
            left: `calc(50% + ${x} * var(--tile-x))`,
            top: `calc(50% + ${y} * var(--tile-y))`,
          }}
        />
      ))}
    </div>
  );
}
