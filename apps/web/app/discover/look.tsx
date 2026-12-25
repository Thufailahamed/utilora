"use client";

import Link from "next/link";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import {
  coverFor,
  pathFor,
  previews,
  type Site,
} from "@utilora/tool-registry/discover";
import { DesignSky } from "@/components/design/home-motion";
import { PauseButton, useFrames } from "@/components/design/hero-parts";
import { WeightText } from "@/components/home/weight-text";

export const address = (site: Site) =>
  new URL(site.url).hostname.replace(/^www\./, "");
/** --mat is the calm colour taken from a site's own screenshot. */
export const matFor = (site?: Site) =>
  ({
    "--mat": (site && previews[site.slug]?.mat) ?? "var(--soft)",
  }) as CSSProperties;

/** The top strip of a browser window, with the site's address. */
export function Bar({ site }: { site: Site }) {
  return (
    <span className="dc-bar" aria-hidden="true">
      <i />
      <i />
      <i />
      <span>{address(site)}</span>
    </span>
  );
}

function Window({ site, eager }: { site: Site; eager?: boolean }) {
  return (
    <span className="dc-window" style={matFor(site)}>
      <Bar site={site} />
      <img
        src={coverFor(site)}
        alt=""
        width="960"
        height="720"
        loading={eager ? "eager" : "lazy"}
        decoding="async"
        draggable={false}
      />
    </span>
  );
}

/** Light behind the heading of a page, in the colour of --mat. */
export function Glow({ site }: { site?: Site }) {
  return (
    <span className="dc-glow" style={site && matFor(site)} aria-hidden="true">
      <i />
      <i />
      <b />
    </span>
  );
}

/** Four windows held like cards. The page lists the same sites below. */
export function Fan({ items }: { items: Site[] }) {
  const shown = items.filter((s) => previews[s.slug]).slice(0, 4);
  if (shown.length < 3) return null;
  return (
    <div className="dc-fan" data-count={shown.length} aria-hidden="true">
      {shown.map((site) => (
        <Link
          key={site.slug}
          href={pathFor(site)}
          tabIndex={-1}
          prefetch={false}
        >
          <Window site={site} eager />
        </Link>
      ))}
    </div>
  );
}

const RADIUS = 1150;
/** Past this angle a window has left the picture on every screen. */
const EDGE = 78;

/**
 * The opening of /discover: homepages stand in a ring around the visitor. It
 * turns by itself, leans with the pointer, can be dragged and can be paused.
 */
export function Panorama({
  items,
  open,
  children,
}: {
  items: Site[];
  /** The ring gives way to results while someone searches or filters. */
  open: boolean;
  children: ReactNode;
}) {
  const ref = useRef<HTMLElement>(null);
  const ring = useRef<HTMLDivElement>(null);
  const [playing, setPlaying] = useState(true);
  const spin = useRef({ angle: 0, speed: 0, held: false, moved: 0 });
  const step = 360 / items.length;
  const turn = useCallback(
    (dt: number, p: { x: number; y: number; near: number }) => {
      const stage = ref.current;
      const el = ring.current;
      if (!stage || !el) return;
      const s = spin.current;
      if (!s.held) {
        s.angle += (s.speed - 2.6) * dt;
        s.speed *= Math.exp(-dt * 2.2);
      }
      const across = (p.x / stage.clientWidth - 0.5) * p.near;
      const down = (p.y / stage.clientHeight - 0.5) * p.near;
      el.style.setProperty("--turn", `${(s.angle - across * 9).toFixed(3)}deg`);
      el.style.setProperty("--nod", `${(down * 5).toFixed(3)}deg`);
      Array.from(el.children as HTMLCollectionOf<HTMLElement>).forEach(
        (item, i) => {
          const at = (((i * step + s.angle) % 360) + 540) % 360;
          const away = Math.abs(at - 180) > EDGE ? "hidden" : "visible";
          if (item.style.visibility !== away) item.style.visibility = away;
        },
      );
    },
    [step],
  );
  const still = useFrames(ref, playing, turn);

  // Dragging also works while the ring rests.
  useEffect(() => {
    const el = ring.current?.parentElement;
    if (!el) return;
    const s = spin.current;
    let last = 0;
    let then = 0;
    const down = (event: PointerEvent) => {
      if (event.button) return;
      s.held = true;
      s.speed = s.moved = 0;
      last = event.clientX;
      then = event.timeStamp;
    };
    const move = (event: PointerEvent) => {
      if (!s.held) return;
      const by = (event.clientX - last) * 0.07;
      const dt = Math.max(1, event.timeStamp - then) / 1000;
      s.moved += Math.abs(event.clientX - last);
      s.angle -= by;
      s.speed = Math.max(-120, Math.min(120, -by / dt));
      last = event.clientX;
      then = event.timeStamp;
      el.toggleAttribute("data-held", s.moved > 6);
      still();
    };
    const up = () => {
      s.held = false;
      el.removeAttribute("data-held");
    };
    // The end of a drag is not a click on the window under it.
    const click = (event: MouseEvent) => {
      if (s.moved > 6) event.preventDefault();
      s.moved = 0;
    };
    el.addEventListener("pointerdown", down);
    el.addEventListener("click", click, true);
    addEventListener("pointermove", move, { passive: true });
    addEventListener("pointerup", up);
    addEventListener("pointercancel", up);
    return () => {
      el.removeEventListener("pointerdown", down);
      el.removeEventListener("click", click, true);
      removeEventListener("pointermove", move);
      removeEventListener("pointerup", up);
      removeEventListener("pointercancel", up);
    };
  }, [still, open]);

  return (
    <section
      ref={ref}
      className={"dc-panorama" + (open ? "" : " is-closed")}
      aria-label="Discover"
      data-paused={!playing || undefined}
    >
      <DesignSky control={false} />
      {children}
      {open && (
        <>
          {/* Every site here is also in the gallery, so this is decoration. */}
          <div className="dc-ring" aria-hidden="true">
            <div ref={ring}>
              {items.map((site, i) => (
                <Link
                  key={site.slug}
                  href={pathFor(site)}
                  tabIndex={-1}
                  prefetch={false}
                  draggable={false}
                  style={{
                    transform: `rotateY(${i * step}deg) translateZ(${-RADIUS}px)`,
                  }}
                >
                  <Window
                    site={site}
                    eager={Math.min(i, items.length - i) * step < 60}
                  />
                  <b>{site.name}</b>
                </Link>
              ))}
            </div>
          </div>
          <PauseButton
            playing={playing}
            toggle={() => setPlaying((now) => !now)}
          />
        </>
      )}
    </section>
  );
}

export const HomeTitle = () => (
  <h1>
    <WeightText>Websites worth your time.</WeightText>
  </h1>
);
