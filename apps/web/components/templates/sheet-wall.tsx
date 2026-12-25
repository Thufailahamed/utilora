"use client";

import { useEffect, useRef } from "react";
import {
  communityPreview,
  communityTemplates,
} from "@utilora/tool-registry/community-templates";
import { motionOff, onScreen } from "@/components/home/motion";

/** Columns of the wall, top to bottom. Tall and wide sheets alternate. */
const COLUMNS = [
  [
    "tu-metronic",
    "tu-innovative-skoltech-slides",
    "tu-twilight-book",
    "h5-ethereal",
    "tu-vivid-cv",
  ],
  [
    "h5-paradigm-shift",
    "tu-ledger-rail",
    "tu-craken-slides",
    "tu-vibrant-color",
    "sb-new-age",
  ],
  [
    "tu-calligraphics",
    "tu-silky-slides-insa",
    "tu-shiyin-reader",
    "sb-stylish-portfolio",
    "tu-orange-book",
  ],
  [
    "sb-one-page-wonder",
    "tu-inelegant-note",
    "tu-touying-unistra-pristine",
    "tu-toy-cv",
    "h5-aerial",
  ],
].map((ids) =>
  ids.flatMap((id) => communityTemplates.find((t) => t.id === id) ?? []),
);

/**
 * A tilted wall of real templates. Neighbouring columns slide opposite ways,
 * the wall leans with a mouse and slows under one so a sheet can be picked.
 * Every template is also in the gallery, so this is a shortcut for a pointer.
 */
export function SheetWall({
  paused,
  onOpen,
}: {
  paused: boolean;
  onOpen: (id: string) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const at = useRef({ slide: 0, speed: 0, x: 0, y: 0 });

  useEffect(() => {
    const wall = ref.current!;
    const plane = wall.firstElementChild as HTMLElement;
    const columns = Array.from(plane.children as HTMLCollectionOf<HTMLElement>);
    const now = at.current;
    const aim = { x: 0, y: 0 };
    let over = false;
    let visible = false;
    let raf = 0;
    let last = 0;

    const place = () => {
      // Each column holds its sheets three times, so a third is one loop.
      const loops = columns.map((column) => column.offsetHeight / 3);
      columns.forEach((column, i) => {
        const loop = loops[i]!;
        if (!loop) return;
        const gone = (now.slide * (1 + (i % 3) * 0.18) + i * 130) % loop;
        const y = i % 2 ? gone - loop : -gone;
        column.style.transform = `translateY(${y.toFixed(2)}px)`;
      });
      plane.style.setProperty("--lx", `${now.x.toFixed(2)}deg`);
      plane.style.setProperty("--ly", `${now.y.toFixed(2)}deg`);
    };
    const frame = (time: number) => {
      raf = 0;
      if (!visible || paused || motionOff()) {
        last = 0;
        place();
        return;
      }
      const dt = last ? Math.min(0.05, (time - last) / 1000) : 0;
      last = time;
      const ease = 1 - Math.exp(-dt * 4);
      // Pixels a second.
      now.speed += ((over ? 5 : 26) - now.speed) * ease;
      now.x += (aim.x - now.x) * ease;
      now.y += (aim.y - now.y) * ease;
      now.slide += now.speed * dt;
      place();
      raf = requestAnimationFrame(frame);
    };
    const wake = () => {
      if (!raf) raf = requestAnimationFrame(frame);
    };
    const move = (event: PointerEvent) => {
      if (event.pointerType !== "mouse") return;
      aim.x = (event.clientY / innerHeight - 0.5) * -9;
      aim.y = (event.clientX / innerWidth - 0.5) * 11;
      over = wall.contains(event.target as Node);
    };
    const leave = () => {
      aim.x = aim.y = 0;
      over = false;
    };
    const unwatch = onScreen(wall, (on) => {
      visible = on;
      wake();
    });
    const root = document.documentElement;
    const settings = new MutationObserver(wake);
    settings.observe(root, { attributeFilter: ["data-reduce-motion"] });
    addEventListener("pointermove", move, { passive: true });
    root.addEventListener("pointerleave", leave);
    return () => {
      cancelAnimationFrame(raf);
      unwatch();
      settings.disconnect();
      removeEventListener("pointermove", move);
      root.removeEventListener("pointerleave", leave);
    };
  }, [paused]);

  return (
    <div className="tg-wall" ref={ref} aria-hidden="true">
      <div>
        {COLUMNS.map((sheets, i) => (
          <div key={i}>
            {[...sheets, ...sheets, ...sheets].map((sheet, j) => (
              <button
                key={j}
                type="button"
                tabIndex={-1}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => onOpen(sheet.id)}
              >
                <img
                  src={communityPreview(sheet.id)}
                  width={sheet.width}
                  height={sheet.height}
                  alt=""
                  draggable={false}
                />
              </button>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
