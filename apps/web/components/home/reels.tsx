"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Pause, Play } from "lucide-react";
import { LoopVideo } from "./loop-video";
import { dragWithInertia, motionOff, onScreen } from "./motion";
import type { Reel } from "./reels-data";
import "./reels.css";

/** Drift in pixels per second. */
const DRIFT = 38;

/** A row of vertical clips that drifts, can be thrown, and wraps around. */
export function Reels({ reels }: { reels: Reel[] }) {
  const [paused, setPaused] = useState(false);
  const row = useRef<HTMLUListElement>(null);
  const still = useRef(false);
  const step = useRef<(by: number) => void>(() => {});
  still.current = paused;

  useEffect(() => {
    const list = row.current!;
    const view = list.parentElement!;
    let x = 0;
    let goal: number | null = null;
    let raf = 0;
    let before = 0;
    let visible = false;
    let over = false;
    let dragging = false;

    // The second copy starts exactly one lap after the first card.
    const lap = () =>
      (list.children[reels.length] as HTMLElement).offsetLeft -
      (list.children[0] as HTMLElement).offsetLeft;
    const card = () =>
      (list.children[1] as HTMLElement).offsetLeft -
      (list.children[0] as HTMLElement).offsetLeft;
    const place = () => {
      const width = lap();
      const wrapped = -(((-x % width) + width) % width);
      if (goal !== null) goal += wrapped - x;
      x = wrapped;
      list.style.transform = `translate3d(${x}px, 0, 0)`;
    };
    const frame = (now: number) => {
      const dt = Math.min(50, now - before) / 1000;
      before = now;
      if (goal !== null) {
        const gap = goal - x;
        x += gap * (1 - Math.exp(-9 * dt));
        if (Math.abs(gap) < 0.4) {
          x = goal;
          goal = null;
        }
        place();
      } else if (!still.current && !over && !dragging && !motionOff()) {
        x -= DRIFT * dt;
        place();
      }
      raf = visible ? requestAnimationFrame(frame) : 0;
    };
    const go = (to: number) => {
      if (motionOff()) {
        x = to;
        goal = null;
        place();
      } else goal = to;
    };
    step.current = (by) => {
      const size = card();
      go(Math.round((goal ?? x) / size) * size - by * size);
    };
    const enter = (event: PointerEvent) => {
      if (event.pointerType === "mouse") over = event.type === "pointerenter";
    };
    // Bring a card that takes keyboard focus into view.
    const focus = (event: FocusEvent) => {
      const link = event.target as HTMLElement;
      if (!link.matches(":focus-visible")) return;
      over = true;
      const box = link.getBoundingClientRect();
      const area = view.getBoundingClientRect();
      if (box.left < area.left || box.right > area.right)
        go(x + area.left + area.width / 2 - (box.left + box.width / 2));
    };
    const blur = () => (over = false);

    const unwatch = onScreen(view, (now) => {
      visible = now;
      if (now && !raf) {
        before = performance.now();
        raf = requestAnimationFrame(frame);
      }
    });
    const undrag = dragWithInertia(view, {
      touch: true,
      start: () => ({ x, y: 0 }),
      grab: () => {
        dragging = true;
        goal = null;
      },
      move: (state) => {
        // Report the wrapped position back as if nothing had wrapped.
        x = state.x;
        place();
        return { x: state.x, y: state.y };
      },
      settle: () => (dragging = false),
    });
    view.addEventListener("pointerenter", enter);
    view.addEventListener("pointerleave", enter);
    list.addEventListener("focusin", focus);
    list.addEventListener("focusout", blur);
    return () => {
      cancelAnimationFrame(raf);
      unwatch();
      undrag();
      view.removeEventListener("pointerenter", enter);
      view.removeEventListener("pointerleave", enter);
      list.removeEventListener("focusin", focus);
      list.removeEventListener("focusout", blur);
    };
  }, [reels.length]);

  return (
    <section className="rl" aria-labelledby="reels-title">
      <div className="rl-head">
        <p>Tools in motion</p>
        <h2 id="reels-title">Big work is made of small jobs.</h2>
      </div>
      <div className="rl-panel">
        <div className="rl-view">
          <ul ref={row} data-paused={paused ? "" : undefined}>
            {[0, 1].map((copy) =>
              reels.map((reel) => (
                <li
                  key={`${reel.id}-${copy}`}
                  aria-hidden={copy ? true : undefined}
                >
                  <Link
                    href={reel.href}
                    prefetch={false}
                    draggable={false}
                    tabIndex={copy ? -1 : undefined}
                    data-cur="Open"
                  >
                    <span className="rl-clip">
                      <LoopVideo src={reel.video} poster={reel.poster} />
                    </span>
                    <strong>{reel.title}</strong>
                    <span className="rl-tool">{reel.tool}</span>
                  </Link>
                </li>
              )),
            )}
          </ul>
        </div>
        <div className="rl-controls">
          <button
            type="button"
            aria-label="Previous clip"
            onClick={() => step.current(-1)}
          >
            <ArrowLeft size={19} aria-hidden="true" />
          </button>
          <button
            type="button"
            aria-label={paused ? "Play the row" : "Pause the row"}
            onClick={() => {
              setPaused(!paused);
              for (const video of row.current!.querySelectorAll("video"))
                if (paused) video.play().catch(() => {});
                else video.pause();
            }}
          >
            {paused ? (
              <Play size={16} fill="currentColor" aria-hidden="true" />
            ) : (
              <Pause size={16} fill="currentColor" aria-hidden="true" />
            )}
          </button>
          <button
            type="button"
            aria-label="Next clip"
            onClick={() => step.current(1)}
          >
            <ArrowRight size={19} aria-hidden="true" />
          </button>
        </div>
      </div>
    </section>
  );
}
