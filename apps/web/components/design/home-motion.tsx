"use client";

import { Pause, Play } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { motionOff, onScreen } from "@/components/home/motion";
import { createAurora } from "./aurora";

/**
 * Aurora behind the /design and collections heroes. It bends toward a mouse, ripples on a press,
 * rests off screen and can be paused. Reduced motion gets one still frame, and
 * the CSS wash underneath covers browsers without WebGL and slow ones. Any
 * `data-paused` on the page rests it; a page with its own pause button passes
 * `control={false}`.
 */
export function DesignSky({ control = true }: { control?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    const canvas = ref.current!;
    const home = canvas.closest<HTMLElement>(".dsn-home")!;
    const root = document.documentElement;
    let draw = createAurora(canvas);
    const pieces = Array.from(
      home.querySelectorAll<HTMLElement>("[data-depth]"),
      (el) => ({ el, depth: Number(el.dataset.depth) }),
    );
    const aim = { x: innerWidth / 2, y: 300, near: 0 };
    const at = { ...aim, rush: 0 };
    const ripple: [number, number, number] = [0, 0, 0];
    // Start mid-drift so the first frame is already a full display.
    let time = 40;
    let last = 0;
    let raf = 0;
    let visible = true;
    let resting = !!home.querySelector("[data-paused]");
    let quality = 1;
    let frames = 0;
    let spent = 0;
    // Where the headline and its line of text sit; the light dims there.
    const copy: [number, number] = [440, 215];
    const measure = () => {
      const top = home.querySelector("h1")?.getBoundingClientRect().top;
      const end = home
        .querySelector(".dsn-hero p")
        ?.getBoundingClientRect().bottom;
      if (top === undefined || end === undefined) return;
      copy[0] = (top + end) / 2 + scrollY;
      copy[1] = Math.max(175, (end - top) * 0.98);
    };
    measure();

    // Without a GPU the drawing can stall the page: halve it, then give up.
    const pace = (ms: number) => {
      spent += ms;
      if (++frames < 16) return;
      if (spent / frames > 36) {
        quality /= 2;
        if (quality < 0.5) {
          draw = null;
          delete canvas.dataset.ready;
        }
      }
      frames = spent = 0;
    };
    const paint = () => {
      draw?.(
        { time, ...at, ripple, copy, dark: root.dataset.theme === "dark" },
        quality,
      );
      if (draw) canvas.dataset.ready = "true";
    };
    const frame = (now: number) => {
      raf = 0;
      if (motionOff() || resting || !visible) {
        last = 0;
        paint();
        return;
      }
      // The first second is page load, not drawing.
      if (last && time > 41 && now - last < 400) pace(now - last);
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
      last = now;
      time += dt;
      const ease = 1 - Math.exp(-dt * 5);
      const dx = (aim.x - at.x) * ease;
      const dy = (aim.y - at.y) * ease;
      at.x += dx;
      at.y += dy;
      at.near += (aim.near - at.near) * (1 - Math.exp(-dt * 3));
      const speed = Math.min(1, Math.hypot(dx, dy) / 26);
      at.rush += (speed - at.rush) * (1 - Math.exp(-dt * 4));
      if (ripple[2]) ripple[2] = ripple[2] > 3 ? 0 : ripple[2] + dt;
      paint();
      const px = (at.x / innerWidth - 0.5) * at.near;
      const py = (at.y / innerHeight - 0.5) * at.near;
      for (const { el, depth } of pieces)
        el.style.translate = `${(-px * depth).toFixed(1)}px ${(-py * depth).toFixed(1)}px`;
      raf = requestAnimationFrame(frame);
    };
    const wake = () => {
      if (!raf) raf = requestAnimationFrame(frame);
    };

    // The canvas starts at the top of the document.
    const move = (event: PointerEvent) => {
      if (event.pointerType !== "mouse") return;
      if (!aim.near && at.near < 0.02) {
        at.x = event.clientX;
        at.y = event.clientY + scrollY;
      }
      aim.x = event.clientX;
      aim.y = event.clientY + scrollY;
      aim.near = 1;
    };
    const leave = () => (aim.near = 0);
    const press = (event: PointerEvent) => {
      ripple[0] = event.clientX;
      ripple[1] = event.clientY + scrollY;
      ripple[2] = 0.001;
    };
    const unwatch = onScreen(canvas, (now) => {
      visible = now;
      wake();
    });
    // Theme, motion setting and size changes need a new frame while resting.
    const settings = new MutationObserver(wake);
    settings.observe(root, {
      attributeFilter: ["data-theme", "data-reduce-motion"],
    });
    const pauses = new MutationObserver(() => {
      resting = !!home.querySelector("[data-paused]");
      wake();
    });
    pauses.observe(home, { subtree: true, attributeFilter: ["data-paused"] });
    const calm = matchMedia("(prefers-reduced-motion: reduce)");
    calm.addEventListener("change", wake);
    const resize = () => {
      measure();
      wake();
    };
    addEventListener("resize", resize);
    addEventListener("pointermove", move, { passive: true });
    addEventListener("pointerdown", press, { passive: true });
    root.addEventListener("pointerleave", leave);
    wake();
    return () => {
      cancelAnimationFrame(raf);
      unwatch();
      settings.disconnect();
      pauses.disconnect();
      calm.removeEventListener("change", wake);
      removeEventListener("resize", resize);
      removeEventListener("pointermove", move);
      removeEventListener("pointerdown", press);
      root.removeEventListener("pointerleave", leave);
    };
  }, []);

  return (
    <>
      <div className="dsn-sky" aria-hidden="true">
        <canvas ref={ref} />
      </div>
      {control && (
        <button
          type="button"
          className="dsn-pause"
          aria-label={
            paused ? "Play background motion" : "Pause background motion"
          }
          data-paused={paused || undefined}
          onClick={() => setPaused(!paused)}
        >
          {paused ? <Play size={17} /> : <Pause size={17} />}
        </button>
      )}
    </>
  );
}

/** Pointer light, tilt and swell for one grid of tiles. */
function lightTiles(hub: HTMLElement, selector: string) {
  let raf = 0;
  let x = 0;
  let y = 0;
  let over: HTMLElement | null = null;

  const relax = (tile: HTMLElement) => {
    tile.style.removeProperty("--rx");
    tile.style.removeProperty("--ry");
    for (const art of tile.querySelectorAll<HTMLElement>(".dsn-vector"))
      art.style.removeProperty("scale");
  };
  const paint = () => {
    raf = 0;
    // Filters change the list, so look it up again; skip what is off screen.
    // Read every box first, then write, to lay out once per frame.
    const tiles = Array.from(hub.querySelectorAll<HTMLElement>(selector));
    const boxes = tiles.map((tile) => tile.getBoundingClientRect());
    const art = over
      ? Array.from(
          over.querySelectorAll<HTMLElement>(
            ".dsn-cover:is(.is-icons, .is-illustrations) .dsn-vector",
          ),
          (el) => ({
            el,
            x: el.offsetLeft + el.offsetWidth / 2,
            y: el.offsetTop + el.offsetHeight / 2,
          }),
        )
      : [];
    tiles.forEach((tile, i) => {
      const box = boxes[i]!;
      if (box.bottom < 0 || box.top > innerHeight) return;
      tile.style.setProperty("--mx", `${(x - box.left).toFixed(0)}px`);
      tile.style.setProperty("--my", `${(y - box.top).toFixed(0)}px`);
      if (tile !== over) return;
      const across = (x - box.left) / box.width - 0.5;
      const down = (y - box.top) / box.height - 0.5;
      const most = Math.min(5, 1900 / box.width);
      tile.style.setProperty("--ry", `${(across * most * 2).toFixed(2)}deg`);
      tile.style.setProperty("--rx", `${(-down * most * 1.6).toFixed(2)}deg`);
      for (const piece of art) {
        const away = Math.hypot(
          piece.x - (x - box.left),
          piece.y - (y - box.top),
        );
        piece.el.style.scale = (
          1 +
          0.6 * Math.max(0, 1 - away / 130) ** 1.4
        ).toFixed(3);
      }
    });
  };
  const move = (event: PointerEvent) => {
    if (event.pointerType !== "mouse" || motionOff()) return;
    x = event.clientX;
    y = event.clientY;
    const next = (event.target as Element).closest<HTMLElement>(selector);
    if (over && over !== next) relax(over);
    over = next;
    hub.dataset.lit = "true";
    if (!raf) raf = requestAnimationFrame(paint);
  };
  const leave = () => {
    cancelAnimationFrame(raf);
    raf = 0;
    if (over) relax(over);
    over = null;
    delete hub.dataset.lit;
  };
  hub.addEventListener("pointermove", move, { passive: true });
  hub.addEventListener("pointerleave", leave);
  return () => {
    leave();
    hub.removeEventListener("pointermove", move);
    hub.removeEventListener("pointerleave", leave);
  };
}

/**
 * Light, tilt and small-art swell on the category tiles, and entrances further
 * down the page. Everything is visible and usable before this runs.
 */
export function DesignTiles() {
  const ref = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const home = ref.current!.closest<HTMLElement>(".dsn-home")!;
    const stops = [
      [".dsn-hub", "li > a"],
      [".fx-grid", ".fx-card"],
      ["#folders", ".fold-card"],
      [".grad-packs", "li > a"],
      [".grad-home .grad-grid", ".grad-card"],
      [".dsn-rich .dsn-sets", "li > a"],
      [".tg-results", ".tg-tile"],
    ].flatMap(([grid, tile]) =>
      Array.from(
        home.parentElement!.querySelectorAll<HTMLElement>(grid!),
        (el) => lightTiles(el, tile!),
      ),
    );

    // Items below the fold rise once, when they first come into view.
    const enter = new IntersectionObserver((entries) => {
      let order = 0;
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        enter.unobserve(entry.target);
        if (motionOff()) continue;
        entry.target.animate(
          [
            { opacity: 0, transform: "translateY(44px) scale(0.97)" },
            { opacity: 1, transform: "none" },
          ],
          {
            duration: 800,
            delay: order++ * 70,
            easing: "cubic-bezier(0.22, 1, 0.36, 1)",
            fill: "backwards",
          },
        );
      }
    });
    for (const el of home.querySelectorAll(
      ".dsn-hub > li, .grad-head, .grad-links > li, .grad-grid > li, .fx-grid > li, .fold-head, .fold-grid > li, .fold-guide > li, .grad-packs > li, .dsn-rich .dsn-style, .dsn-sets > li, .tg-grid > article",
    ))
      if (el.getBoundingClientRect().top > innerHeight) enter.observe(el);

    return () => {
      for (const stop of stops) stop();
      enter.disconnect();
    };
  }, []);

  return <span ref={ref} hidden />;
}
