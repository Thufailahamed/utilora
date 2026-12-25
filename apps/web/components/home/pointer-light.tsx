"use client";

import { useEffect, useRef } from "react";
import { motionOff } from "./motion";

/**
 * Pointer light and tilt for the tiles of a whole section. Render it as a
 * direct child of that section. One listener serves every tile, also those
 * that appear later. Tiles get --mx/--my (pointer) and --rx/--ry (tilt), the
 * glow gets --gx/--gy, and the group under the pointer gets `data-lit`.
 */
export function PointerLight({
  tiles,
  groups,
  glow,
}: {
  tiles: string;
  groups: string;
  glow: string;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const root = ref.current!.parentElement!;
    let raf = 0;
    let x = 0;
    let y = 0;
    let over: HTMLElement | null = null;
    let group: HTMLElement | null = null;
    const relax = () => {
      over?.style.removeProperty("--rx");
      over?.style.removeProperty("--ry");
    };
    const paint = () => {
      raf = 0;
      const light = root.querySelector<HTMLElement>(glow);
      const area = light?.getBoundingClientRect();
      // Read every box first, then write, to lay out once per frame.
      const near = new Set(
        group
          ? Array.from(group.querySelectorAll<HTMLElement>(tiles)).slice(0, 120)
          : [],
      );
      if (over) near.add(over);
      const boxes = Array.from(near, (tile) => ({
        tile,
        box: tile.getBoundingClientRect(),
      }));
      if (light && area && area.bottom > 0) {
        light.style.setProperty("--gx", `${(x - area.left).toFixed(0)}px`);
        light.style.setProperty("--gy", `${(y - area.top).toFixed(0)}px`);
        light.dataset.near = "true";
      }
      for (const { tile, box } of boxes) {
        if (box.bottom < 0 || box.top > innerHeight) continue;
        tile.style.setProperty("--mx", `${(x - box.left).toFixed(0)}px`);
        tile.style.setProperty("--my", `${(y - box.top).toFixed(0)}px`);
        if (tile !== over) continue;
        const most = Math.min(6, 1900 / box.width);
        const across = (x - box.left) / box.width - 0.5;
        const down = (y - box.top) / box.height - 0.5;
        tile.style.setProperty("--ry", `${(across * most * 2).toFixed(2)}deg`);
        tile.style.setProperty("--rx", `${(-down * most * 1.6).toFixed(2)}deg`);
      }
    };
    const move = (event: PointerEvent) => {
      if (event.pointerType !== "mouse" || motionOff()) return;
      x = event.clientX;
      y = event.clientY;
      const target = event.target as Element;
      const next = target.closest<HTMLElement>(tiles);
      const around = target.closest<HTMLElement>(groups);
      if (next !== over) relax();
      if (around !== group) {
        delete group?.dataset.lit;
        if (around) around.dataset.lit = "true";
      }
      over = next;
      group = around;
      if (!raf) raf = requestAnimationFrame(paint);
    };
    const leave = () => {
      cancelAnimationFrame(raf);
      raf = 0;
      relax();
      delete group?.dataset.lit;
      over = group = null;
      delete root.querySelector<HTMLElement>(glow)?.dataset.near;
    };
    root.addEventListener("pointermove", move, { passive: true });
    root.addEventListener("pointerleave", leave);
    return () => {
      leave();
      root.removeEventListener("pointermove", move);
      root.removeEventListener("pointerleave", leave);
    };
  }, [tiles, groups, glow]);
  return <span ref={ref} hidden />;
}
