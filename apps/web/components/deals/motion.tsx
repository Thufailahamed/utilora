"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowRight } from "lucide-react";
import { DesignSky } from "@/components/design/home-motion";
import { PauseButton, useFrames } from "@/components/design/hero-parts";
import { motionOff } from "@/components/home/motion";
import { WeightText } from "@/components/home/weight-text";
import { dealHref } from "@/lib/deals/format";
import type { DealCard } from "@/lib/deals/types";
import { MiniDeal } from "./look";

const HUBS = ".dl-grid, .dl-rail, .dl-sets, .dl-cats, .dl-stores";
const TILES =
  ".dl-card:not(.dl-card-row), .dl-sets a, .dl-cats a, .dl-stores a";

/**
 * Pointer light and tilt for every tile in the section. One listener sits on
 * the section, so it also serves pages and results that arrive later.
 */
export function DealsMotion() {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const root = ref.current!.parentElement!;
    let raf = 0;
    let x = 0;
    let y = 0;
    let over: HTMLElement | null = null;
    let hub: HTMLElement | null = null;
    const relax = () => {
      over?.style.removeProperty("--rx");
      over?.style.removeProperty("--ry");
    };
    const paint = () => {
      raf = 0;
      const glow = root.querySelector<HTMLElement>(".dl-glow");
      const area = glow?.getBoundingClientRect();
      // Read every box first, then write, to lay out once per frame.
      const near = hub
        ? Array.from(hub.querySelectorAll<HTMLElement>(TILES))
            .slice(0, 120)
            .map((tile) => ({ tile, box: tile.getBoundingClientRect() }))
        : [];
      if (area && area.bottom > 0) {
        glow!.style.setProperty("--gx", `${(x - area.left).toFixed(0)}px`);
        glow!.style.setProperty("--gy", `${(y - area.top).toFixed(0)}px`);
        glow!.dataset.near = "true";
      }
      for (const { tile, box } of near) {
        if (box.bottom < 0 || box.top > innerHeight) continue;
        tile.style.setProperty("--mx", `${(x - box.left).toFixed(0)}px`);
        tile.style.setProperty("--my", `${(y - box.top).toFixed(0)}px`);
        if (tile !== over) continue;
        const most = Math.min(6, 1700 / box.width);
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
      const next = target.closest<HTMLElement>(TILES);
      const around = target.closest<HTMLElement>(HUBS);
      if (next !== over) relax();
      if (around !== hub) {
        delete hub?.dataset.lit;
        if (around) around.dataset.lit = "true";
      }
      over = next;
      hub = around;
      if (!raf) raf = requestAnimationFrame(paint);
    };
    const leave = () => {
      cancelAnimationFrame(raf);
      raf = 0;
      relax();
      delete hub?.dataset.lit;
      over = hub = null;
      delete root.querySelector<HTMLElement>(".dl-glow")?.dataset.near;
    };
    root.addEventListener("pointermove", move, { passive: true });
    root.addEventListener("pointerleave", leave);
    return () => {
      leave();
      root.removeEventListener("pointermove", move);
      root.removeEventListener("pointerleave", leave);
    };
  }, []);
  return <span ref={ref} hidden />;
}

export interface StageStat {
  label: string;
  value: string;
}

/** The opening of /deals: a leaning wall of live offers that drifts past. */
export function DealsStage({
  columns,
  stats,
  suffix,
}: {
  columns: DealCard[][];
  stats: StageStat[];
  /** Keeps the chosen country in the links. */
  suffix: string;
}) {
  const ref = useRef<HTMLElement>(null);
  const [playing, setPlaying] = useState(true);
  const lean = useCallback(
    (_: number, p: { x: number; y: number; near: number }) => {
      const el = ref.current;
      if (!el) return;
      const across = (p.x / el.clientWidth - 0.5) * p.near;
      const down = (p.y / el.clientHeight - 0.5) * p.near;
      el.style.setProperty("--px", across.toFixed(4));
      el.style.setProperty("--py", down.toFixed(4));
    },
    [],
  );
  useFrames(ref, playing, lean);
  return (
    <header ref={ref} className="dl-stage" data-paused={!playing || undefined}>
      <DesignSky control={false} />
      {columns.length > 0 && (
        // Every offer here is listed further down, so the wall is decoration.
        <div className="dl-wall" aria-hidden="true">
          <div>
            {columns.map((column, i) => (
              <div key={i} className="dl-wall-column">
                {[...column, ...column].map((d, j) => (
                  <Link
                    key={j}
                    href={dealHref(d)}
                    tabIndex={-1}
                    prefetch={false}
                  >
                    <MiniDeal deal={d} eager={j < column.length} />
                  </Link>
                ))}
              </div>
            ))}
          </div>
        </div>
      )}
      <div className="dl-stage-copy">
        <h1>
          <WeightText>Good offers, with the</WeightText>{" "}
          <span className="dl-marker">
            <WeightText>catch</WeightText>
          </span>{" "}
          <WeightText>written down.</WeightText>
        </h1>
        <p>
          Free tools, games, courses and real discounts. Each offer names its
          source, its conditions and the day it was last checked.
        </p>
        <div className="dl-stage-actions">
          <Link href={`/deals/browse${suffix}`} className="dl-cta">
            Browse all offers
            <ArrowRight size={18} aria-hidden="true" />
          </Link>
          <Link href={`/deals/free${suffix}`} className="dl-cta is-quiet">
            Only the free ones
          </Link>
          <PauseButton
            playing={playing}
            toggle={() => setPlaying((now) => !now)}
          />
        </div>
        {stats.length > 0 && (
          <dl className="dl-stats">
            {stats.map((s) => (
              <div key={s.label}>
                <dt>{s.label}</dt>
                <dd>{s.value}</dd>
              </div>
            ))}
          </dl>
        )}
      </div>
    </header>
  );
}
