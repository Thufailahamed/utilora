"use client";

import Link from "next/link";
import {
  useId,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent,
} from "react";
import { ArrowRight } from "lucide-react";
import {
  MODES,
  POINTS,
  money,
  type Engine,
  type LiveResult,
} from "./live-modes";

const W = 480;
const H = 200;

/** Two sliders-to-chart calculators that use the real Finance engine. */
export function LiveCalculator({
  first,
}: {
  /** Results for the starting values, worked out on the server. */
  first: Record<string, LiveResult>;
}) {
  const uid = useId();
  const [index, setIndex] = useState(0);
  const [values, setValues] = useState(() => MODES.map((m) => m.start));
  const [results, setResults] = useState(() => MODES.map((m) => first[m.id]!));
  const [at, setAt] = useState<number | null>(null);
  const engine = useRef<Promise<Engine> | null>(null);
  const turn = useRef(0);
  const load = () =>
    (engine.current ??= import("@utilora/calculator-engine/finance"));
  const mode = MODES[index]!;
  const now = values[index]!;
  const result = results[index]!;

  const change = async (key: string, value: number) => {
    const next = { ...now, [key]: value };
    setValues(values.map((v, i) => (i === index ? next : v)));
    const mine = ++turn.current;
    const made = mode.run(await load(), next);
    if (mine === turn.current)
      setResults((all) => all.map((r, i) => (i === index ? made : r)));
  };

  const most = Math.max(1, ...result.main, ...result.other);
  const x = (i: number) => (i / (POINTS - 1)) * W;
  const y = (v: number) => H - 2 - (v / most) * (H - 14);
  const line = (list: number[]) =>
    list
      .map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${y(v).toFixed(1)}`)
      .join("");
  const area = (list: number[]) => `${line(list)}L${W} ${H}L0 ${H}Z`;
  const scrub = (event: PointerEvent<SVGSVGElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const part = (event.clientX - box.left) / box.width;
    setAt(Math.round(Math.min(1, Math.max(0, part)) * (POINTS - 1)));
  };
  const when = at === null ? 0 : (at / (POINTS - 1)) * now.years!;

  return (
    <section
      className="fin-live"
      aria-label="Try a calculator"
      data-mode={mode.id}
      onPointerEnter={() => void load()}
      onFocus={() => void load()}
    >
      <div className="fin-tabs" role="group" aria-label="Calculator">
        {MODES.map((m, i) => (
          <button
            key={m.id}
            type="button"
            aria-pressed={i === index}
            onClick={() => setIndex(i)}
          >
            {m.tab}
          </button>
        ))}
      </div>
      <output className="fin-answer" aria-live="polite">
        <span>{result.label}</span>
        <strong>{money(result.value)}</strong>
        <span>{result.note}</span>
      </output>
      <div className="fin-plot">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          preserveAspectRatio="none"
          aria-hidden="true"
          onPointerMove={scrub}
          onPointerLeave={() => setAt(null)}
        >
          <defs>
            <linearGradient id={`${uid}f`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="var(--tone)" stopOpacity=".42" />
              <stop offset="1" stopColor="var(--tone)" stopOpacity=".03" />
            </linearGradient>
          </defs>
          <path
            className="is-area"
            d={area(result.main)}
            fill={`url(#${uid}f)`}
            style={{ d: `path("${area(result.main)}")` } as CSSProperties}
          />
          <path
            className="is-other"
            d={line(result.other)}
            style={{ d: `path("${line(result.other)}")` } as CSSProperties}
          />
          <path
            className="is-main"
            d={line(result.main)}
            style={{ d: `path("${line(result.main)}")` } as CSSProperties}
          />
        </svg>
        {at !== null && (
          <div
            className="fin-mark"
            aria-hidden="true"
            data-side={at > POINTS / 2 ? "left" : "right"}
            style={
              {
                "--x": `${(at / (POINTS - 1)) * 100}%`,
                "--y": `${(y(result.main[at]!) / H) * 100}%`,
              } as CSSProperties
            }
          >
            <i />
            <p>
              <small>{when < 0.05 ? "Start" : `Year ${when.toFixed(1)}`}</small>
              <span>
                {result.names[0]} <b>{money(result.main[at]!)}</b>
              </span>
              <span>
                {result.names[1]} <b>{money(result.other[at]!)}</b>
              </span>
            </p>
          </div>
        )}
      </div>
      <p className="fin-key" aria-hidden="true">
        <span>{result.names[0]}</span>
        <span className="is-other">{result.names[1]}</span>
      </p>
      <div className="fin-sliders">
        {mode.fields.map((f) => (
          <label key={f.key}>
            <span>
              {f.label} <b>{f.text(now[f.key]!)}</b>
            </span>
            <input
              type="range"
              min={f.min}
              max={f.max}
              step={f.step}
              value={now[f.key]}
              aria-valuetext={f.text(now[f.key]!)}
              style={
                {
                  "--fill": `${((now[f.key]! - f.min) / (f.max - f.min)) * 100}%`,
                } as CSSProperties
              }
              onChange={(e) => void change(f.key, Number(e.target.value))}
            />
          </label>
        ))}
      </div>
      <Link href={mode.href} className="fin-more">
        Open the full calculator <ArrowRight size={16} aria-hidden />
      </Link>
      <p className="fin-small">
        An estimate at a steady rate, not a forecast or an offer.
      </p>
    </section>
  );
}
