"use client";

import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type RefObject,
} from "react";
import { preload } from "react-dom";
import Link from "next/link";
import { ArrowDown, Asterisk, Pause, Play, Search } from "lucide-react";
import { openCommandPalette } from "@/components/ui/search-trigger";
import type { Shot, ShotSet } from "./board-data";
import { LoopVideo } from "./loop-video";
import { dragWithInertia, motionOff, onScreen } from "./motion";
import { SECTION_ICONS } from "./section-icons";
import { ScrambleText } from "./scramble-text";
import { Tiles } from "./tiles";
import "./hero-stage.css";

/** Centre x/y, width, height (1440-wide frame), tilt and depth; then the
    phone frame. */
const SLOTS: [number[], number[]?][] = [
  [[66, 246, 198, 290, 5, 0.5]],
  [
    [268, 192, 250, 326, -7, 1],
    [78, 122, 156, 206, -7],
  ],
  [
    [564, 164, 262, 212, 4, 0.7],
    [232, 84, 152, 124, 4],
  ],
  [
    [796, 192, 224, 240, -7, 1.3],
    [364, 146, 134, 154, 6],
  ],
  [[998, 128, 286, 206, -2, 0.5]],
  [
    [1294, 212, 246, 252, -7, 1.1],
    [366, 416, 148, 152, -7],
  ],
  [[1362, 412, 194, 176, 7, 0.6]],
  [
    [206, 574, 184, 224, 4, 0.9],
    [68, 432, 132, 172, 6],
  ],
  [[424, 632, 160, 224, 2, 0.5]],
  [
    [566, 592, 196, 226, -8, 1.2],
    [212, 470, 136, 158, -5],
  ],
  [[908, 616, 164, 206, 7, 0.6]],
  [[1102, 556, 226, 232, -8, 1.1]],
];
const POSTER = 1;
const SWAP_STAGGER = 55;
const ROTATE_EVERY = 5600;

const clamp = (value: number, low: number, high: number) =>
  Math.max(low, Math.min(high, value));
let topCard = 20;

function Card({
  shot,
  slot,
  field,
}: {
  shot: Shot;
  slot: number;
  field: RefObject<HTMLElement | null>;
}) {
  const ref = useRef<HTMLAnchorElement>(null);
  const [shown, setShown] = useState(shot);

  // Squash, change the picture, overshoot: one card after another.
  useEffect(() => {
    const el = ref.current;
    if (!el || shot.key === shown.key) return;
    if (motionOff()) return setShown(shot);
    let cancelled = false;
    let timer = 0;
    const turn = () => {
      timer = window.setTimeout(() => {
        if (cancelled) return;
        const squash = el.animate([{ scale: "1" }, { scale: "0.92" }], {
          duration: 120,
          easing: "cubic-bezier(.4,0,1,1)",
          fill: "forwards",
        });
        squash.onfinish = () => {
          setShown(shot);
          squash.cancel();
          const twist = (Math.random() < 0.5 ? -1 : 1) * (1.5 + Math.random());
          el.animate(
            [
              { scale: "0.92", rotate: "0deg" },
              { scale: "1.045", rotate: `${twist}deg`, offset: 0.42 },
              { scale: "1", rotate: "0deg" },
            ],
            { duration: 520, easing: "cubic-bezier(.34,1.56,.64,1)" },
          );
        };
      }, slot * SWAP_STAGGER);
    };
    const image = new Image();
    image.src = shot.art;
    image.decode().then(turn, turn);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [shot, shown.key, slot]);

  // Pick the card up, throw it, let it coast to a stop on the board.
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let x = 0;
    let y = 0;
    return dragWithInertia(el, {
      start: () => ({ x, y }),
      grab: () => {
        el.style.zIndex = String(++topCard);
      },
      move: (state) => {
        const area = field.current!.getBoundingClientRect();
        const card = el.getBoundingClientRect();
        const homeX = card.left + card.width / 2 - x;
        const homeY = card.top + card.height / 2 - y;
        x = clamp(state.x, area.left - homeX, area.right - homeX);
        y = clamp(state.y, area.top - homeY, area.bottom - 60 - homeY);
        el.style.translate = `${x}px ${y}px`;
        el.style.setProperty("--swing", `${clamp(state.vx * 0.5, -14, 14)}deg`);
        return { x, y };
      },
      settle: () => el.style.setProperty("--swing", "0deg"),
    });
  }, [field]);

  const [desk, phone] = SLOTS[slot]!;
  // The largest picture on a phone. Ask for it before the scripts.
  if (slot === POSTER)
    preload(shown.art, { as: "image", fetchPriority: "high" });
  const [x, y, w, h, r, depth] = desk;
  const [px, py, pw, ph, pr] = phone ?? [];
  return (
    <Link
      ref={ref}
      href={shown.href}
      prefetch={false}
      draggable={false}
      className="hm-card"
      data-phone={phone ? "" : undefined}
      data-poster={slot === POSTER ? "" : undefined}
      data-cur={shown.title}
      style={
        {
          "--x": x,
          "--y": y,
          "--w": w,
          "--h": h,
          "--r": `${r}deg`,
          "--depth": depth,
          "--px": px,
          "--py": py,
          "--pw": pw,
          "--ph": ph,
          "--pr": pr === undefined ? undefined : `${pr}deg`,
          "--i": slot,
        } as CSSProperties
      }
    >
      <span className="hm-card-face">
        <span className="sr-only">{shown.title}</span>
        {shown.clip ? (
          <LoopVideo key={shown.clip} src={shown.clip} poster={shown.art} />
        ) : (
          // Fixed-size local artwork inside a CSS-sized card.
          <img
            src={shown.art}
            alt=""
            draggable={false}
            decoding="async"
            // Hidden on phones, where a lazy picture is never downloaded.
            loading={phone ? undefined : "lazy"}
          />
        )}
        {slot === POSTER && (
          <span className="hm-print" aria-hidden="true">
            <span>{shown.line}</span>
            <span>
              <Asterisk strokeWidth={3.4} /> zappykit
            </span>
          </span>
        )}
      </span>
    </Link>
  );
}

const ARROWS = {
  hook: [
    "M9 7c8 9 6 28 11 44 7 23 20 38 42 41",
    "M49 79c6 4 11 8 15 13-6 2-12 4-17 8",
  ],
  slide: ["M6 8c16 20 36 52 88 62", "M81 56c6 5 10 9 14 14-7 3-13 6-18 11"],
};

function Arrow({ shape, at }: { shape: keyof typeof ARROWS; at: number }) {
  return (
    <svg className={`hm-arrow is-${at}`} viewBox="0 0 100 104">
      {["is-halo", "is-ink"].map((layer) => (
        <g key={layer} className={layer}>
          {ARROWS[shape].map((path) => (
            <path key={path} d={path} pathLength={1} />
          ))}
        </g>
      ))}
    </svg>
  );
}

export function HeroStage({
  toolCount,
  sets,
  gameCount,
  sections,
}: {
  toolCount: number;
  sets: ShotSet[];
  gameCount: number;
  sections: { id: string; name: string; href: string }[];
}) {
  const [index, setIndex] = useState(0);
  const [held, setHeld] = useState(false);
  const [paused, setPaused] = useState(false);
  const field = useRef<HTMLElement>(null);
  const set = sets[index]!;

  // Move on to the next colour while the board is on screen and at rest.
  useEffect(() => {
    const el = field.current;
    if (!el || held || paused || motionOff()) return;
    let timer = 0;
    const unwatch = onScreen(el, (visible) => {
      window.clearInterval(timer);
      if (visible)
        timer = window.setInterval(
          () => setIndex((i) => (i + 1) % sets.length),
          ROTATE_EVERY,
        );
    });
    return () => {
      window.clearInterval(timer);
      unwatch();
    };
  }, [held, paused, sets.length, index]);

  // Have the other pictures ready, so a change runs through without gaps.
  useEffect(() => {
    if (motionOff()) return;
    const wide = window.matchMedia("(min-width: 768px)").matches;
    const timer = window.setTimeout(() => {
      for (const { shots } of sets.slice(1))
        shots.forEach(({ art }, slot) => {
          // Phones leave out the cards without a second position.
          if (wide || SLOTS[slot]?.[1]) new Image().src = art;
        });
    }, 2500);
    return () => window.clearTimeout(timer);
  }, [sets]);

  // Near cards lean further with the pointer than far ones.
  useEffect(() => {
    const el = field.current;
    if (!el) return;
    const aim = { x: 0, y: 0 };
    const at = { x: 0, y: 0 };
    let raf = 0;
    const frame = () => {
      at.x += (aim.x - at.x) * 0.08;
      at.y += (aim.y - at.y) * 0.08;
      el.style.setProperty("--mx", at.x.toFixed(3));
      el.style.setProperty("--my", at.y.toFixed(3));
      raf =
        Math.hypot(aim.x - at.x, aim.y - at.y) > 0.004
          ? requestAnimationFrame(frame)
          : 0;
    };
    const move = (event: PointerEvent) => {
      if (event.pointerType !== "mouse" || motionOff()) return;
      const box = el.getBoundingClientRect();
      if (box.top > innerHeight || box.bottom < 0) return;
      aim.x = (event.clientX / innerWidth) * 2 - 1;
      aim.y = (event.clientY / innerHeight) * 2 - 1;
      if (!raf) raf = requestAnimationFrame(frame);
    };
    window.addEventListener("pointermove", move, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("pointermove", move);
    };
  }, []);

  return (
    <div className="hm-top">
      <section className="hm-hero" aria-labelledby="home-title">
        <h1 id="home-title">
          <ScrambleText>Tools and more.</ScrambleText>
          <br />
          <ScrambleText>All in one place.</ScrambleText>
        </h1>
        <p>
          {toolCount} tools and {gameCount} games, plus design resources, home
          ideas, templates, tech comparisons and deals. No account needed.
        </p>
        <div className="hm-hero-actions">
          <a className="hm-btn is-solid" href="#everything">
            See what’s here <ArrowDown size={18} aria-hidden="true" />
          </a>
          <button
            type="button"
            className="hm-btn is-outline"
            onClick={openCommandPalette}
          >
            <span aria-hidden="true">
              <Search size={17} />
            </span>
            Search ZappyKit
          </button>
        </div>
        <nav className="hm-strip" aria-label="Sections">
          <ul>
            {[0, 1].map((copy) =>
              sections.map((entry) => {
                const Icon = SECTION_ICONS[entry.id] ?? Asterisk;
                return (
                  <li
                    key={`${entry.id}-${copy}`}
                    aria-hidden={copy ? true : undefined}
                  >
                    <Link
                      href={entry.href}
                      prefetch={false}
                      tabIndex={copy ? -1 : undefined}
                    >
                      <Icon size={23} strokeWidth={2.5} aria-hidden="true" />
                      {entry.name}
                    </Link>
                  </li>
                );
              }),
            )}
          </ul>
        </nav>
      </section>

      <section
        ref={field}
        className="hm-board"
        aria-label="Pictures from every section"
        onPointerEnter={() => setHeld(true)}
        onPointerLeave={() => setHeld(false)}
        onFocusCapture={() => setHeld(true)}
        onBlurCapture={() => setHeld(false)}
      >
        <div className="hm-board-frame">
          <Tiles cols={13} rows={11} />
          {set.shots.map((shot, slot) => (
            <Card key={slot} shot={shot} slot={slot} field={field} />
          ))}
          <div className="hm-board-notes" aria-hidden="true">
            <Arrow shape="hook" at={1} />
            <Arrow shape="slide" at={2} />
            <Arrow shape="slide" at={3} />
            <Arrow shape="slide" at={4} />
            <span className="hm-note is-yellow">
              <span key={set.id}>{set.notes[0]}</span>
            </span>
            <span className="hm-note is-sky">
              <span key={set.id}>{set.notes[1]}</span>
            </span>
          </div>
          <div className="hm-board-cta">
            <span className="hm-stripes">
              <svg aria-hidden="true">
                <rect className="is-base" />
                <rect className="is-dash" />
              </svg>
              <a href="#everything">Open everything</a>
            </span>
          </div>
          <div
            className="hm-swatches"
            role="group"
            aria-label="Pictures on the board"
          >
            {sets.map((entry, i) => (
              <button
                key={entry.id}
                type="button"
                aria-label={entry.id}
                aria-pressed={index === i}
                data-cur={entry.id}
                style={{ "--swatch": entry.swatch } as CSSProperties}
                onClick={() => setIndex(i)}
              />
            ))}
            <button
              type="button"
              className="hm-swatch-pause"
              aria-label={paused ? "Play pictures" : "Pause pictures"}
              data-cur={paused ? "Play" : "Pause"}
              onClick={() => setPaused(!paused)}
            >
              {paused ? (
                <Play size={15} fill="currentColor" aria-hidden="true" />
              ) : (
                <Pause size={15} fill="currentColor" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>
        <div className="hm-sides" aria-hidden="true">
          <i />
          <i />
        </div>
      </section>
      <div className="hm-melt" aria-hidden="true">
        <i />
        <i />
        <i />
      </div>
    </div>
  );
}
