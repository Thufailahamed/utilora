import type { CSSProperties } from "react";

export const SERIES = [
  "var(--s1)",
  "var(--s2)",
  "var(--s3)",
  "var(--s4)",
  "var(--s5)",
  "var(--s6)",
];
export type Sized = { name: string; w: number; h: number; d?: number };
/** Outlines on one ground line, all at one scale, in millimetres. */
export function SizeOverlay({
  items,
  label,
  round = 0.06,
  unit = "mm",
}: {
  items: Sized[];
  label: string;
  round?: number;
  unit?: string;
}) {
  if (!items.length) return null;
  const tall = Math.max(...items.map((i) => i.h));
  const gap = Math.max(...items.map((i) => i.w)) * 0.14;
  const total = items.reduce((n, i) => n + i.w + gap, gap);
  const k = Math.min(300 / tall, 760 / total);
  let x = 400 - (total * k) / 2 + gap * k;
  const step =
    [1, 2, 5, 10, 20, 50, 100, 200, 500].find((s) => s * k > 34) ?? 500;
  return (
    <figure className="tc-figure tc-panel">
      <svg
        viewBox={`0 ${Math.floor(310 - tall * k)} 800 ${Math.ceil(62 + tall * k)}`}
        role="img"
        aria-label={`${label}: ${items.map((i) => `${i.name} ${i.w} by ${i.h} ${unit}`).join(", ")}`}
      >
        <path d="M20 322H780" className="tc-axis" />
        {items.map((item, i) => {
          const [w, h, at] = [item.w * k, item.h * k, x];
          x += w + gap * k;
          return (
            <g
              key={item.name}
              style={{ "--c": SERIES[i % 6] } as CSSProperties}
            >
              <rect
                x={at}
                y={322 - h}
                width={w}
                height={h}
                rx={Math.min(w, h) * round}
                className="tc-outline"
              />
              <text x={at + w / 2} y={340} textAnchor="middle">
                {item.w} × {item.h}
              </text>
            </g>
          );
        })}
        <path
          d={`M20 362h${step * k}m0 -5v10m${-step * k} 0v-10`}
          className="tc-axis is-strong"
        />
        <text x={28 + step * k} y={366}>
          {step} {unit}
        </text>
      </svg>
      <figcaption>
        <ul className="tc-legend">
          {items.map((item, i) => (
            <li
              key={item.name}
              style={{ "--c": SERIES[i % 6] } as CSSProperties}
            >
              <i />
              {item.name}
              {item.d ? `, ${item.d} ${unit} thick` : ""}
            </li>
          ))}
        </ul>
      </figcaption>
    </figure>
  );
}
