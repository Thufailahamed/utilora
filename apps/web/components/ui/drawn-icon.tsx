import type { ReactNode } from "react";
import { getToolIcon } from "@/lib/tool-icons";

/**
 * Parts for the drawn tool icons. One 48-unit grid, one 2-unit ink line, flat
 * colour, no shading. The tile colour tells the task group.
 */
export const INK = "#171716";
export const RED = "#f4503a";
export const ORANGE = "#ff8a4c";
export const YELLOW = "#ffc62e";
export const LIME = "#d3fa72";
export const GREEN = "#2fc48d";
export const SKY = "#8cc6ff";
export const BLUE = "#4f6bff";
export const VIOLET = "#b79bff";
export const AQUA = "#7fe0e0";
export const PINK = "#ffb0cf";

export function Page({
  x,
  y,
  w,
  h,
  f = 6,
  fill = "#fff",
}: {
  x: number;
  y: number;
  w: number;
  h: number;
  f?: number;
  fill?: string;
}) {
  return (
    <>
      <path
        fill={fill}
        d={`M${x + 2.5} ${y}H${x + w - f}L${x + w} ${y + f}V${y + h - 2.5}a2.5 2.5 0 0 1-2.5 2.5H${x + 2.5}a2.5 2.5 0 0 1-2.5-2.5V${y + 2.5}a2.5 2.5 0 0 1 2.5-2.5Z`}
      />
      {f > 0 && <path d={`M${x + w - f} ${y}V${y + f}H${x + w}`} />}
    </>
  );
}

export const Line = ({ d, c }: { d: string; c?: string }) => (
  <path d={d} stroke={c ?? INK} />
);
export const Dot = ({
  x,
  y,
  r = 7,
  fill = LIME,
  children,
}: {
  x: number;
  y: number;
  r?: number;
  fill?: string;
  children?: ReactNode;
}) => (
  <>
    <circle cx={x} cy={y} r={r} fill={fill} />
    {children}
  </>
);
export const Word = ({
  x,
  y,
  size,
  fill = INK,
  children,
}: {
  x: number;
  y: number;
  size: number;
  fill?: string;
  children: string;
}) => (
  <text
    x={x}
    y={y}
    fontSize={size}
    fill={fill}
    stroke="none"
    fontWeight="800"
    textAnchor="middle"
    letterSpacing="-0.02em"
  >
    {children}
  </text>
);
export const Tag = ({
  x,
  y,
  w,
  fill,
  color = "#fff",
  children,
}: {
  x: number;
  y: number;
  w: number;
  fill: string;
  color?: string;
  children: string;
}) => (
  <>
    <rect x={x} y={y} width={w} height="11" rx="3" fill={fill} />
    <Word x={x + w / 2} y={y + 8.2} size={7.4} fill={color}>
      {children}
    </Word>
  </>
);

/** A small landscape, or what makes this format different from the others. */
export function Photo({
  x,
  y,
  w,
  h,
  kind = "jpg",
}: {
  x: number;
  y: number;
  w: number;
  h: number;
  kind?: string;
}) {
  const b = y + h;
  return (
    <>
      <rect
        x={x}
        y={y}
        width={w}
        height={h}
        rx="2.5"
        fill={kind === "png" || kind === "svg" ? "#fff" : SKY}
      />
      {kind === "png" && (
        <path
          stroke="none"
          fill="#c9c9c4"
          d={[0, 1, 2, 3, 4, 5]
            .map(
              (i) =>
                `M${x + 1 + ((i % 3) * (w - 2)) / 3 + (i > 2 ? (w - 2) / 6 : 0)} ${y + 1 + (i > 2 ? (h - 2) / 4 : 0)}h${(w - 2) / 6}v${(h - 2) / 4}h${-(w - 2) / 6}z`,
            )
            .join("")}
        />
      )}
      {kind === "svg" ? (
        <>
          <path
            stroke={BLUE}
            d={`M${x + 4} ${b - 4}C${x + 4} ${y + 2} ${x + w - 4} ${b - 1} ${x + w - 4} ${y + 4}`}
          />
          <rect x={x + 2} y={b - 6} width="4" height="4" fill={YELLOW} />
          <rect x={x + w - 6} y={y + 2} width="4" height="4" fill={YELLOW} />
        </>
      ) : kind === "webp" ? (
        <>
          <circle cx={x + w / 2} cy={y + h / 2} r={h / 3} fill={GREEN} />
          <path
            d={`M${x + w / 2 - h / 3} ${y + h / 2}h${(h / 3) * 2}M${x + w / 2} ${y + h / 6}c${-h / 4.5} ${h / 4.5} ${-h / 4.5} ${h / 2.25} 0 ${h / 1.5}c${h / 4.5} ${-h / 4.5} ${h / 4.5} ${-h / 2.25} 0 ${-h / 1.5}`}
          />
        </>
      ) : (
        <>
          <circle
            cx={x + w * 0.72}
            cy={y + h * 0.3}
            r={h * 0.13}
            fill={YELLOW}
          />
          <path
            fill={GREEN}
            d={`M${x} ${b - 2.5}V${b - h * 0.28}L${x + w * 0.33} ${y + h * 0.42}L${x + w * 0.58} ${b - h * 0.24}L${x + w * 0.74} ${b - h * 0.42}L${x + w} ${b - h * 0.18}V${b - 2.5}a2.5 2.5 0 0 1-2.5 2.5H${x + 2.5}a2.5 2.5 0 0 1-2.5-2.5Z`}
          />
        </>
      )}
    </>
  );
}

export type DrawnArt = Record<string, [tile: string, art: ReactNode]>;

/** The drawing for a tool, or its line icon when none has been drawn yet. */
export function DrawnIcon({ art: set, id }: { art: DrawnArt; id: string }) {
  const drawn = set[id];
  if (!drawn) {
    const Icon = getToolIcon(id);
    return <Icon className="pd-icon" aria-hidden="true" />;
  }
  const [tile, art] = drawn;
  return (
    <svg
      className="pd-icon"
      viewBox="0 0 48 48"
      fill="none"
      stroke={INK}
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect width="48" height="48" rx="12" fill={tile} stroke="none" />
      {art}
    </svg>
  );
}
