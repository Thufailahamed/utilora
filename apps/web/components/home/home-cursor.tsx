"use client";

import { useEffect, useRef } from "react";
import {
  Grab,
  Hand,
  MousePointer2,
  Pencil,
  Pointer,
  type LucideIcon,
} from "lucide-react";
import { motionOff } from "./motion";
import { createScrambler } from "./scramble";

type Mode = "pointer" | "hover" | "palm" | "grab" | "text";

// icon, hotspot in 24ths of the icon box
const LAYERS: [Mode, LucideIcon, number, number][] = [
  ["pointer", MousePointer2, 4, 4],
  ["hover", Pointer, 10, 2],
  ["palm", Hand, 12, 12],
  ["grab", Grab, 12, 12],
  ["text", Pencil, 2, 22],
];

/**
 * Homepage cursor: a tilting hand/arrow with a name chip that changes with
 * what it is over. Only for a fine pointer with motion allowed.
 * `data-cur` sets the chip label, `data-grab` marks draggable surfaces.
 */
export function HomeCursor() {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const chip = el.querySelector<HTMLElement>(".hm-cursor-chip")!;
    const root = document.documentElement;
    const fine = window.matchMedia("(hover: hover) and (pointer: fine)");
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)");
    let stop: (() => void) | null = null;

    const start = () => {
      const scrambler = createScrambler();
      const at = { x: 0, y: 0 };
      const seen = { x: 0, y: 0 };
      let pressed = false;
      let target: Element | null = null;
      let raf = 0;
      let tilt = 0;
      let tiltV = 0;
      let lift = 0;
      let liftV = 0;
      let still = 0;

      const hide = () => {
        el.hidden = true;
        delete root.dataset.hmCursor;
        scrambler.move(-1e4, -1e4);
      };
      const paint = () => {
        if (!target) return;
        const overText = scrambler.move(at.x, at.y);
        const draggable = target.closest("[data-grab]");
        const mode: Mode = target.closest(
          "input:not([type=range]):not([type=checkbox]), textarea",
        )
          ? "text"
          : draggable && pressed
            ? "grab"
            : target.closest("a, button, label, summary, select, [role=button]")
              ? "hover"
              : draggable || overText
                ? "palm"
                : "pointer";
        el.dataset.mode = mode;
        el.dataset.pressed = String(pressed);
        const named = target.closest<HTMLElement>("[data-cur]");
        const label = target.closest(
          ".site-header, [role=dialog], .site-footer",
        )
          ? ""
          : (named?.dataset.cur ?? "You");
        if (chip.textContent !== label) chip.textContent = label;
        chip.hidden = !label;
      };
      const swing = () => {
        const vx = at.x - seen.x;
        const speed = Math.hypot(vx, at.y - seen.y);
        seen.x = at.x;
        seen.y = at.y;
        const aim = Math.sign(vx) * Math.min(1, Math.abs(vx) / 28) ** 1.3 * 13;
        const rise = Math.min(1, speed / 28) ** 1.4 * 2.5;
        tiltV = (tiltV + (aim - tilt) * 0.16) * 0.8;
        tilt += tiltV;
        liftV = (liftV + (rise - lift) * 0.16) * 0.8;
        lift += liftV;
        el.style.setProperty("--tilt", `${tilt.toFixed(2)}deg`);
        el.style.setProperty("--lift", `${(-lift).toFixed(2)}px`);
        still = Math.abs(tilt) + Math.abs(tiltV) + speed < 0.06 ? still + 1 : 0;
        raf = still < 4 ? requestAnimationFrame(swing) : 0;
      };
      const move = (event: PointerEvent) => {
        if (event.pointerType !== "mouse") return hide();
        at.x = event.clientX;
        at.y = event.clientY;
        target = event.target instanceof Element ? event.target : null;
        el.style.transform = `translate3d(${at.x}px, ${at.y}px, 0)`;
        el.classList.toggle("is-flipped", at.x > innerWidth - 190);
        if (el.hidden) {
          el.hidden = false;
          root.dataset.hmCursor = "on";
          Object.assign(seen, at);
        }
        paint();
        if (!raf) raf = requestAnimationFrame(swing);
      };
      const press = (event: PointerEvent) => {
        pressed = event.type === "pointerdown";
        paint();
      };
      const out = (event: MouseEvent) => {
        if (!event.relatedTarget) hide();
      };
      const scroll = () => {
        if (el.hidden) return;
        target = document.elementFromPoint(at.x, at.y);
        paint();
      };

      // Slides and cards change under a resting pointer: look again.
      const recheck = window.setInterval(scroll, 300);
      window.addEventListener("pointermove", move, { passive: true });
      window.addEventListener("pointerdown", press);
      window.addEventListener("pointerup", press);
      window.addEventListener("pointercancel", press);
      window.addEventListener("scroll", scroll, { passive: true });
      window.addEventListener("blur", hide);
      document.addEventListener("mouseout", out);
      return () => {
        cancelAnimationFrame(raf);
        window.clearInterval(recheck);
        hide();
        scrambler.dispose();
        window.removeEventListener("pointermove", move);
        window.removeEventListener("pointerdown", press);
        window.removeEventListener("pointerup", press);
        window.removeEventListener("pointercancel", press);
        window.removeEventListener("scroll", scroll);
        window.removeEventListener("blur", hide);
        document.removeEventListener("mouseout", out);
      };
    };

    const sync = () => {
      stop?.();
      stop = fine.matches && !motionOff() ? start() : null;
    };
    sync();
    fine.addEventListener("change", sync);
    calm.addEventListener("change", sync);
    return () => {
      stop?.();
      fine.removeEventListener("change", sync);
      calm.removeEventListener("change", sync);
    };
  }, []);

  return (
    <div
      ref={ref}
      className="hm-cursor"
      data-mode="pointer"
      hidden
      aria-hidden="true"
    >
      <div className="hm-cursor-swing">
        {LAYERS.map(([mode, Icon, x, y]) => (
          <span
            key={mode}
            className="hm-cursor-layer"
            data-layer={mode}
            style={{ left: -x * 1.42, top: -y * 1.42 }}
          >
            <Icon className="hm-cursor-halo" size={34} strokeWidth={6} />
            <Icon size={34} strokeWidth={1.7} />
          </span>
        ))}
      </div>
      <span className="hm-cursor-chip">You</span>
    </div>
  );
}
