"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Asterisk,
  ChevronLeft,
  ChevronRight,
  Pause,
  Play,
} from "lucide-react";
import type { HomeCategory } from "./home-data";
import { LoopVideo } from "./loop-video";
import { motionOff, onScreen } from "./motion";
import { WeightText } from "./weight-text";

const mod = (value: number, size: number) => ((value % size) + size) % size;
/** Signed distance of card `i` from the notch, in cards. */
const offset = (i: number, turn: number, size: number) =>
  mod(i - turn + size / 2, size) - size / 2;
const cardStyle = (away: number, size: number) =>
  ({
    "--d": `${((away * 360) / size).toFixed(3)}deg`,
    "--near": Math.max(0, 1 - Math.abs(away)).toFixed(3),
  }) as CSSProperties;

/**
 * A wheel with one card per category. It turns on its own, by drag, by
 * the arrow buttons, or to whichever card receives keyboard focus.
 */
export function ToolWheel({
  categories,
  toolCount,
}: {
  categories: HomeCategory[];
  toolCount: number;
}) {
  const size = categories.length;
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);
  const wheel = useRef<HTMLDivElement>(null);
  const hold = useRef(false);
  const turnTo = useRef<(change: (target: number) => number) => void>(() => {});

  useEffect(() => {
    const el = wheel.current!;
    const cards = Array.from(el.querySelectorAll<HTMLElement>(".wl-card"));
    let turn = 0;
    let target = 0;
    let speed = 0;
    let raf = 0;
    let shown = 0;
    let drag: { id: number; angle: number; x: number; y: number } | null = null;
    let moved = false;

    const paint = () => {
      cards.forEach((card, i) => {
        const style = cardStyle(offset(i, turn, size), size) as Record<
          string,
          string
        >;
        for (const name in style) card.style.setProperty(name, style[name]!);
      });
      el.style.setProperty("--turn", `${(-turn * 360) / size}deg`);
      const now = mod(Math.round(turn), size);
      if (now !== shown) setActive((shown = now));
    };
    const frame = () => {
      if (drag && moved) speed *= 0.8;
      else {
        speed = (speed + (target - turn) * 0.028) * 0.84;
        turn += speed;
        if (Math.abs(target - turn) + Math.abs(speed) < 0.0006) {
          turn = target;
          speed = 0;
        }
      }
      paint();
      raf =
        (drag && moved) || turn !== target ? requestAnimationFrame(frame) : 0;
    };
    const wake = () => {
      if (!raf) raf = requestAnimationFrame(frame);
    };
    turnTo.current = (change) => {
      target = change(Math.round(target));
      if (motionOff()) {
        turn = target;
        paint();
      } else wake();
    };

    const angleAt = (event: PointerEvent) => {
      const hub = el.querySelector(".wl-hub")!.getBoundingClientRect();
      return (
        (Math.atan2(
          event.clientY - hub.top - hub.height / 2,
          event.clientX - hub.left - hub.width / 2,
        ) *
          size) /
        (2 * Math.PI)
      );
    };
    const down = (event: PointerEvent) => {
      if (event.button !== 0 || drag) return;
      moved = false;
      drag = {
        id: event.pointerId,
        angle: angleAt(event),
        x: event.clientX,
        y: event.clientY,
      };
    };
    const move = (event: PointerEvent) => {
      if (!drag || event.pointerId !== drag.id) return;
      if (!moved) {
        if (Math.hypot(event.clientX - drag.x, event.clientY - drag.y) < 6)
          return;
        moved = true;
        el.setPointerCapture(event.pointerId);
        el.dataset.drag = "true";
        wake();
      }
      const angle = angleAt(event);
      const step = mod(angle - drag.angle + size / 2, size) - size / 2;
      drag.angle = angle;
      turn -= step;
      target = turn;
      speed = speed * 0.5 - step * 0.5;
    };
    const up = (event: PointerEvent) => {
      if (!drag || event.pointerId !== drag.id) return;
      drag = null;
      delete el.dataset.drag;
      if (!moved) return;
      target = Math.round(turn + speed * 9);
      if (motionOff()) {
        turn = target;
        paint();
      } else wake();
      // The click after a drag arrives at once; a later one is a real click.
      setTimeout(() => (moved = false), 0);
    };
    const click = (event: MouseEvent) => {
      if (!moved) return;
      event.preventDefault();
      event.stopPropagation();
    };
    const noNativeDrag = (event: Event) => event.preventDefault();
    el.addEventListener("pointerdown", down);
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
    el.addEventListener("click", click, true);
    el.addEventListener("dragstart", noNativeDrag);

    let visible = false;
    let arrived = motionOff();
    const unwatch = onScreen(el, (now) => {
      visible = now;
      if (!now || arrived) return;
      // Arrive spinning.
      arrived = true;
      turn = target - size * 0.75;
      wake();
    });
    const clock = window.setInterval(() => {
      if (visible && !hold.current && !drag && !document.hidden && !motionOff())
        turnTo.current((value) => value + 1);
    }, 3400);
    return () => {
      cancelAnimationFrame(raf);
      window.clearInterval(clock);
      unwatch();
      el.removeEventListener("pointerdown", down);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
      el.removeEventListener("click", click, true);
      el.removeEventListener("dragstart", noNativeDrag);
    };
  }, [size]);

  useEffect(() => {
    if (motionOff()) setPaused(true);
  }, []);
  // Hovering or focusing the wheel holds it; the button holds it for good.
  const rest = (value: boolean) => (hold.current = value || paused);
  useEffect(() => {
    hold.current = paused;
  }, [paused]);
  const show = (i: number) =>
    turnTo.current((target) => target + offset(i, target, size));
  const now = categories[active]!;

  return (
    <section className="wl" aria-labelledby="wheel-title">
      <div className="wl-copy">
        <h2 id="wheel-title">
          <WeightText>Can’t choose?</WeightText>{" "}
          <WeightText>Give it a spin.</WeightText>
        </h2>
        <p className="wl-lead">
          {size} categories on one wheel. Drag it, or let it turn and stop where
          you like.
        </p>
        <div className="wl-now">
          <p className="wl-place" aria-hidden="true">
            {String(active + 1).padStart(2, "0")}
            <span> / {size}</span>
          </p>
          <div key={now.id} className="wl-name">
            <strong>{now.name}</strong>
            <span>{now.line}</span>
          </div>
        </div>
        <div className="wl-actions">
          <Link className="ut-btn is-solid" href={now.href}>
            Open {now.name}
            <ArrowRight size={18} aria-hidden="true" />
          </Link>
          <Link className="ut-btn" href="/tools">
            All {toolCount} tools
          </Link>
        </div>
      </div>
      <div
        ref={wheel}
        className="wl-stage"
        role="group"
        aria-label="Tool wheel"
        data-cur="Spin"
        onPointerEnter={() => rest(true)}
        onPointerLeave={() => rest(false)}
        onFocus={() => rest(true)}
        onBlur={() => rest(false)}
      >
        <div className="wl-dial" aria-hidden="true" />
        <div className="wl-hub" aria-hidden="true">
          <Asterisk strokeWidth={3.2} />
        </div>
        {categories.map((category, i) => (
          <div
            key={category.id}
            className="wl-card"
            style={cardStyle(offset(i, 0, size), size)}
          >
            <Link
              href={category.href}
              draggable={false}
              data-cur="Open"
              aria-label={`${category.name}, ${category.count} tools`}
              onFocus={(event) => {
                if (event.currentTarget.matches(":focus-visible")) show(i);
              }}
            >
              <img
                src={`/home/${category.art[0]}.webp`}
                alt=""
                draggable={false}
                loading="lazy"
              />
              {i === active && category.clip && (
                <LoopVideo
                  src={`/home/${category.clip}.mp4`}
                  poster={`/home/${category.art[0]}.webp`}
                />
              )}
            </Link>
          </div>
        ))}
        <span className="wl-notch" aria-hidden="true" />
      </div>
      <div className="wl-controls">
        <button
          type="button"
          aria-label="Previous category"
          onClick={() => turnTo.current((value) => value - 1)}
        >
          <ChevronLeft aria-hidden="true" />
        </button>
        <button
          type="button"
          aria-label={paused ? "Start the wheel" : "Stop the wheel"}
          onClick={() => setPaused((value) => !value)}
        >
          {paused ? <Play aria-hidden="true" /> : <Pause aria-hidden="true" />}
        </button>
        <button
          type="button"
          aria-label="Next category"
          onClick={() => turnTo.current((value) => value + 1)}
        >
          <ChevronRight aria-hidden="true" />
        </button>
      </div>
    </section>
  );
}
