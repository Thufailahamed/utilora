"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import Link from "next/link";
import { ArrowRight, Lamp, LampDesk } from "lucide-react";
import { WeightText } from "./weight-text";

type Surface = { id: string; name: string; size: number };
const WALLS: Surface[] = [
  {
    id: "blue-plaster-wall-blue-plaster-wall",
    name: "Blue plaster",
    size: 420,
  },
  { id: "brick-wall-001-brick-wall-001", name: "Brick", size: 330 },
  { id: "marble-001-marble001", name: "Marble", size: 460 },
  { id: "bamboo-wall-02-bamboo-wall-02", name: "Bamboo", size: 300 },
  { id: "hinoki-planks-hinoki-planks", name: "Hinoki planks", size: 340 },
];
const FLOORS: Surface[] = [
  {
    id: "herringbone-parquet-herringbone-parquet",
    name: "Herringbone",
    size: 420,
  },
  { id: "terrazzo-001-terrazzo001", name: "Terrazzo", size: 380 },
  { id: "interior-tiles-interior-tiles", name: "Stone tiles", size: 420 },
  { id: "carpet-012-carpet012", name: "Navy carpet", size: 380 },
  { id: "diagonal-parquet-diagonal-parquet", name: "Oak parquet", size: 440 },
];
const SOFAS = [
  { name: "Orange", color: "#ff6937" },
  { name: "Lime", color: "#c5ee5e" },
  { name: "Cream", color: "#efe6d4" },
  { name: "Violet", color: "#8656f5" },
];
const file = (id: string) => `/design/textures/${id}.webp`;

function Pick({
  label,
  items,
  value,
  onPick,
}: {
  label: string;
  items: { name: string; fill: string }[];
  value: number;
  onPick: (index: number) => void;
}) {
  return (
    <div className="rm-pick" role="group" aria-label={label}>
      <p>
        {label} <b>{items[value]!.name}</b>
      </p>
      <div>
        {items.map((item, i) => (
          <button
            key={item.name}
            type="button"
            aria-pressed={i === value}
            aria-label={item.name}
            data-cur={item.name}
            style={{ background: item.fill }}
            onClick={() => onPick(i)}
          />
        ))}
      </div>
    </div>
  );
}

/** A room built from surfaces in the Home library. The furniture is drawn. */
export function HomeRoom({ total }: { total: number }) {
  const [wall, setWall] = useState(0);
  const [floor, setFloor] = useState(0);
  const [sofa, setSofa] = useState(0);
  const [night, setNight] = useState(false);
  const root = useRef<HTMLElement>(null);
  const [near, setNear] = useState(false);
  // The surfaces are large pictures: fetch them when the room comes close.
  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => entry?.isIntersecting && setNear(true),
      { rootMargin: "800px" },
    );
    observer.observe(root.current!);
    return () => observer.disconnect();
  }, []);
  const surface = (items: Surface[]) =>
    items.map(({ id, name }) => ({
      name,
      fill: `url("${file(id)}") center / 110px`,
    }));

  return (
    <section
      ref={root}
      className="wd rm"
      data-far={near ? undefined : ""}
      aria-labelledby="room-title"
    >
      <header className="ut-head">
        <h2 id="room-title">
          <WeightText>Redo the room.</WeightText>
        </h2>
        <p>
          Try a wall, a floor and a sofa, then switch the lamp on. Home has{" "}
          {total.toLocaleString("en")} ideas and a planner for your real one.
        </p>
      </header>
      <div className="rm-body">
        <div
          className="rm-scene"
          data-night={night || undefined}
          style={{ "--sofa": SOFAS[sofa]!.color } as CSSProperties}
        >
          <div
            key={`w${wall}`}
            className="rm-wall"
            style={{
              backgroundImage: `url("${file(WALLS[wall]!.id)}")`,
              backgroundSize: `calc(${WALLS[wall]!.size} * var(--u))`,
            }}
          />
          <div className="rm-ground">
            <div
              key={`f${floor}`}
              className="rm-floor"
              style={{
                backgroundImage: `url("${file(FLOORS[floor]!.id)}")`,
                backgroundSize: `calc(${FLOORS[floor]!.size} * var(--u))`,
              }}
            />
          </div>
          <i className="rm-skirting" />
          <svg
            className="rm-things"
            viewBox="0 0 1000 640"
            preserveAspectRatio="xMidYMax slice"
            aria-hidden="true"
          >
            {/* Window */}
            <rect
              x="98"
              y="66"
              width="216"
              height="250"
              rx="12"
              fill="#fbfaf6"
            />
            <rect
              className="rm-sky"
              x="112"
              y="80"
              width="188"
              height="222"
              rx="5"
            />
            <circle className="rm-sun" cx="250" cy="134" r="25" />
            <path
              className="rm-hill"
              d="M112 252c40-34 74-30 104-8 28 20 54 12 84-10v63a5 5 0 0 1-5 5H117a5 5 0 0 1-5-5z"
            />
            <path
              d="M206 80v222M112 186h188"
              stroke="#fbfaf6"
              strokeWidth="9"
            />
            <rect
              x="84"
              y="312"
              width="244"
              height="15"
              rx="5"
              fill="#fbfaf6"
            />
            {/* Picture */}
            <g className="rm-frame">
              <rect
                x="482"
                y="82"
                width="156"
                height="190"
                rx="5"
                fill="#1d1d1c"
              />
              <rect x="494" y="94" width="132" height="166" fill="#f4efe4" />
              <circle cx="560" cy="160" r="37" fill="var(--sofa)" />
              <path d="M494 214c44-30 88 22 132-14v60H494z" fill="#1d1d1c" />
            </g>
            {/* Rug and shadows */}
            <ellipse cx="546" cy="566" rx="346" ry="50" fill="#f1eadb" />
            <ellipse
              cx="546"
              cy="566"
              rx="318"
              ry="41"
              fill="none"
              stroke="var(--sofa)"
              strokeWidth="6"
            />
            <ellipse cx="552" cy="536" rx="272" ry="19" fill="#0004" />
            {/* Sofa */}
            <g className="rm-sofa">
              <path
                d="M342 520v24M762 520v24"
                stroke="#2b2118"
                strokeWidth="13"
                strokeLinecap="round"
              />
              <rect x="326" y="330" width="452" height="150" rx="38" />
              <rect
                className="is-shade"
                x="326"
                y="414"
                width="452"
                height="66"
              />
              <rect x="348" y="410" width="206" height="78" rx="20" />
              <rect x="550" y="410" width="206" height="78" rx="20" />
              <rect
                className="is-dark"
                x="318"
                y="478"
                width="468"
                height="46"
                rx="16"
              />
              <rect x="288" y="386" width="72" height="138" rx="32" />
              <rect x="744" y="386" width="72" height="138" rx="32" />
              <path className="is-line" d="M552 344v64M552 424v56" />
              <rect
                className="is-pillow"
                x="372"
                y="350"
                width="82"
                height="78"
                rx="16"
                transform="rotate(-10 413 389)"
              />
            </g>
            {/* Plant */}
            <g>
              <ellipse cx="180" cy="566" rx="62" ry="11" fill="#0004" />
              <path
                d="M180 492c-6-70-44-104-84-112 2 50 28 92 84 112zM180 492c0-84 30-134 74-154 10 60-14 122-74 154zM180 492c-16-66-12-126 8-164 26 46 24 108-8 164z"
                fill="#2c7a4f"
              />
              <path
                d="M180 492c-6-70-44-104-84-112M180 492c0-84 30-134 74-154M180 492c-16-66-12-126 8-164"
                fill="none"
                stroke="#1c5a38"
                strokeWidth="3"
              />
              <path
                d="M132 482h96l-13 78a10 10 0 0 1-10 8h-50a10 10 0 0 1-10-8z"
                fill="#f4efe4"
              />
            </g>
            {/* Lamp */}
            <ellipse cx="892" cy="560" rx="52" ry="9" fill="#0004" />
            <path d="M892 262v292" stroke="#1d1d1c" strokeWidth="8" />
            <rect
              x="852"
              y="546"
              width="80"
              height="13"
              rx="6"
              fill="#1d1d1c"
            />
            <path className="rm-shade" d="M856 182h72l30 88H826z" />
          </svg>
          <div className="rm-dark" aria-hidden="true" />
          <div className="rm-glow" aria-hidden="true" />
          <button
            type="button"
            className="rm-switch"
            aria-pressed={night}
            data-cur={night ? "Morning" : "Evening"}
            onClick={() => setNight(!night)}
          >
            {night ? (
              <LampDesk size={18} aria-hidden="true" />
            ) : (
              <Lamp size={18} aria-hidden="true" />
            )}
            Lamp {night ? "on" : "off"}
          </button>
        </div>
        <div className="rm-panel">
          <Pick
            label="Wall"
            items={surface(WALLS)}
            value={wall}
            onPick={setWall}
          />
          <Pick
            label="Floor"
            items={surface(FLOORS)}
            value={floor}
            onPick={setFloor}
          />
          <Pick
            label="Sofa"
            items={SOFAS.map(({ name, color }) => ({ name, fill: color }))}
            value={sofa}
            onPick={setSofa}
          />
          <div className="rm-actions">
            <Link className="ut-btn is-solid" href="/home/planner">
              Plan a room <ArrowRight size={18} aria-hidden="true" />
            </Link>
            <Link className="ut-btn" href="/home">
              Home ideas
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
