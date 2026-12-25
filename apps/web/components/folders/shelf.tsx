"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { ArrowDown, Pause, Play, Shuffle } from "lucide-react";
import {
  folderDesigns,
  folderFile,
  FOLDERS,
  folderThumb,
} from "@utilora/tool-registry/folders";
import { motionOff, onScreen } from "@/components/home/motion";
import { WeightText } from "@/components/home/weight-text";

const FIRST = [
  "busy-bee",
  "mix-cassette",
  "night-city",
  "three-eyed-fuzz",
  "treasure-chest",
  "harbour-town",
  "koi-pond",
];

/** Where the eyes sit in the 1024 px art of `WATCHER`: iris, then eyeball. */
const WATCHER = "three-eyed-fuzz";
const EYES = [
  { x: 332, y: 625, r: 33, ballY: 617, ball: 56 },
  { x: 512, y: 598, r: 48, ballY: 588, ball: 79 },
  { x: 692, y: 625, r: 33, ballY: 617, ball: 56 },
];

/** A round piece cut from the art at `x`, `y` and shown at `atX`, `atY`. */
function cut(x: number, y: number, r: number, atX = x, atY = y) {
  const share = (r * 2) / 1024;
  const from = (v: number) => `${((v - r) / 1024 / (1 - share)) * 100}%`;
  return {
    left: `${((atX - r) / 1024) * 100}%`,
    top: `${((atY - r) / 1024) * 100}%`,
    width: `${share * 100}%`,
    backgroundImage: `url(${folderFile(WATCHER)})`,
    backgroundSize: `${100 / share}%`,
    backgroundPosition: `${from(x)} ${from(y)}`,
  };
}

/** Eyes that can move: a white patch, the iris over it and a fur eyelid. */
function Eyes() {
  return EYES.map((eye) => (
    <span key={eye.x} data-eye className="fold-eye" aria-hidden="true">
      <i
        style={{
          left: `${((eye.x - eye.r * 1.16) / 1024) * 100}%`,
          top: `${((eye.y - eye.r * 1.16) / 1024) * 100}%`,
          width: `${((eye.r * 2.32) / 1024) * 100}%`,
        }}
      />
      <b style={cut(eye.x, eye.y, eye.r)} />
      <em style={cut(180, 530, eye.ball, eye.x, eye.ballY)} />
    </span>
  ));
}

/**
 * Hero: seven folders filed in a fan. Each one opens its own page. They bob,
 * rise and turn toward a mouse, and the fuzzy one watches it.
 */
export function FolderShelf({ designs }: { designs: number }) {
  const [ids, setIds] = useState(FIRST);
  const [paused, setPaused] = useState(false);
  const fan = useRef<HTMLUListElement>(null);
  const deal = () => {
    const pool = folderDesigns()
      .map((d) => d.folder.id)
      .filter((id) => !ids.includes(id));
    setIds(
      ids.map(
        () => pool.splice(Math.floor(Math.random() * pool.length), 1)[0]!,
      ),
    );
  };

  useEffect(() => {
    const root = fan.current!;
    const cards = Array.from(root.children as HTMLCollectionOf<HTMLElement>);
    const now = cards.map(() => ({ up: 0, turn: 0, nod: 0 }));
    const eyes = Array.from(
      root.querySelectorAll<HTMLElement>("[data-eye]"),
      (el) => ({
        iris: el.querySelector("b")!,
        lid: el.querySelector("em")!,
        x: 0,
        y: 0,
      }),
    );
    const mouse = { x: 0, y: 0, on: false };
    let raf = 0;
    let last = 0;
    let time = 0;
    let blink = 2.4;
    let visible = false;

    const frame = (t: number) => {
      raf = 0;
      if (!visible || paused || motionOff()) return void (last = 0);
      const dt = last ? Math.min(0.05, (t - last) / 1000) : 0;
      last = t;
      time += dt;
      const ease = 1 - Math.exp(-dt * 8);
      // Read every position first, then write, to lay out once per frame.
      const area = root.getBoundingClientRect();
      const inside = mouse.on && mouse.y > area.top && mouse.y < area.bottom;
      const middles = cards.map(
        (card) => area.left + card.offsetLeft + card.offsetWidth / 2,
      );
      const sockets = eyes.map(({ iris }) =>
        iris.parentElement!.parentElement!.getBoundingClientRect(),
      );
      cards.forEach((card, i) => {
        const at = now[i]!;
        const away = (mouse.x - middles[i]!) / card.offsetWidth;
        const near = inside ? Math.max(0, 1 - Math.abs(away)) ** 1.4 : 0;
        const bob = Math.sin(time * 1.1 + i * 1.3) * 5;
        const turn = mouse.on ? Math.max(-1, Math.min(1, away / 2)) * 14 : 0;
        const nod = mouse.on
          ? Math.max(-1, Math.min(1, (area.top - mouse.y) / 500)) * 8
          : 0;
        at.up += (bob - near * 30 - at.up) * ease;
        at.turn += (turn - at.turn) * ease;
        at.nod += (nod - at.nod) * ease;
        card.style.setProperty("--up", `${at.up.toFixed(1)}px`);
        card.style.setProperty("--turn", `${at.turn.toFixed(2)}deg`);
        card.style.setProperty("--nod", `${at.nod.toFixed(2)}deg`);
      });
      eyes.forEach((eye, i) => {
        const box = sockets[i]!;
        const spot = EYES[i]!;
        // With no mouse to watch, look around the room.
        let x = Math.sin(time * 0.7) * Math.sin(time * 0.23) * 0.9;
        let y = Math.sin(time * 0.5 + 1) * 0.35;
        if (mouse.on) {
          const dx = mouse.x - box.left - (spot.x / 1024) * box.width;
          const dy = mouse.y - box.top - (spot.y / 1024) * box.height;
          const far = Math.hypot(dx, dy) || 1;
          const reach = Math.min(1, far / 160) / far;
          x = dx * reach;
          y = dy * reach;
        }
        eye.x += (x - eye.x) * ease;
        eye.y += (y - eye.y) * ease;
        eye.iris.style.translate = `${(eye.x * 21).toFixed(1)}% ${(eye.y * 19 - 4).toFixed(1)}%`;
      });
      if (eyes.length && time > blink) {
        blink = time + 2.5 + Math.random() * 4;
        for (const { lid } of eyes)
          lid.animate(
            [
              { clipPath: "inset(0 0 100% 0)" },
              { clipPath: "inset(0 0 0 0)", offset: 0.4 },
              { clipPath: "inset(0 0 0 0)", offset: 0.55 },
              { clipPath: "inset(0 0 100% 0)" },
            ],
            { duration: 260, easing: "ease-in-out" },
          );
      }
      raf = requestAnimationFrame(frame);
    };
    const wake = () => {
      if (!raf) raf = requestAnimationFrame(frame);
    };
    const move = (event: PointerEvent) => {
      if (event.pointerType !== "mouse") return;
      mouse.x = event.clientX;
      mouse.y = event.clientY;
      mouse.on = true;
    };
    const leave = () => (mouse.on = false);
    const unwatch = onScreen(root, (on) => {
      visible = on;
      wake();
    });
    const page = document.documentElement;
    const settings = new MutationObserver(wake);
    settings.observe(page, { attributeFilter: ["data-reduce-motion"] });
    addEventListener("pointermove", move, { passive: true });
    page.addEventListener("pointerleave", leave);
    return () => {
      cancelAnimationFrame(raf);
      unwatch();
      settings.disconnect();
      removeEventListener("pointermove", move);
      page.removeEventListener("pointerleave", leave);
    };
  }, [ids, paused]);

  return (
    <section className="fold-hero dsn-hero" aria-labelledby="fold-title">
      <div className="fold-hero-copy">
        <h1 id="fold-title">
          <WeightText>Give every folder a face.</WeightText>
        </h1>
        <p>
          {designs.toLocaleString("en")} original 3D designs for Mac, Windows
          and Linux, many in several finishes. Change the colour, add a symbol,
          download. All free.
        </p>
        <div>
          <a className="fold-cta" href="#folders">
            Browse the drawer
            <ArrowDown size={18} aria-hidden="true" />
          </a>
          <button type="button" onClick={deal}>
            <Shuffle size={17} aria-hidden="true" />
            Shuffle
          </button>
          <button
            type="button"
            className="fold-icon fold-rest"
            aria-label={
              paused ? "Play background motion" : "Pause background motion"
            }
            data-paused={paused || undefined}
            onClick={() => setPaused(!paused)}
          >
            {paused ? (
              <Play size={17} aria-hidden="true" />
            ) : (
              <Pause size={17} aria-hidden="true" />
            )}
          </button>
        </div>
      </div>
      <ul className="fold-fan" key={ids.join()} ref={fan}>
        {ids.map((id, i) => {
          const folder = FOLDERS.find((f) => f.id === id)!;
          return (
            <li key={id} style={{ "--i": i - 3 } as CSSProperties}>
              <Link href={`/folders/${id}`} aria-label={folder.name}>
                <img
                  src={folderThumb(id)}
                  srcSet={`${folderThumb(id)} 400w, ${folderFile(id)} 1024w`}
                  sizes="(max-width: 700px) 45vw, 380px"
                  alt=""
                  width={400}
                  height={400}
                  fetchPriority={i === 3 ? "high" : undefined}
                />
                {id === WATCHER && <Eyes />}
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
