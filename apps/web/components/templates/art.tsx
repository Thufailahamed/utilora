import {
  lines,
  type Layer,
  type Project,
} from "@utilora/text-engine/templates";
import type { PointerEvent } from "react";
function display(l: Layer) {
  try {
    return lines(l);
  } catch {
    return ["Check item rows and rates"];
  }
}
export function Art({
  doc,
  index = 0,
  selected = -1,
  press,
  guide = false,
}: {
  doc: Project;
  index?: number;
  selected?: number;
  press?: (i: number, e: PointerEvent<SVGGElement>) => void;
  guide?: boolean;
}) {
  const page = doc.pages[index]!;
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={doc.width}
      height={doc.height}
      viewBox={`0 0 ${doc.width} ${doc.height}`}
      role="img"
      aria-label={doc.id + " page " + (index + 1)}
      style={{ display: "block", width: "100%", height: "auto" }}
    >
      <rect width={doc.width} height={doc.height} fill={page.background} />
      {page.layers.map((l, i) => (
        <g
          key={i}
          onPointerDown={press ? (e) => press(i, e) : undefined}
          style={
            press
              ? { cursor: "move", touchAction: "none", userSelect: "none" }
              : undefined
          }
          transform={`translate(${l.x} ${l.y}) rotate(${l.angle})`}
          fill={l.color}
        >
          {l.kind === "rect" ? (
            <rect width={l.w} height={l.h} />
          ) : l.kind === "ellipse" ? (
            <ellipse cx={l.w / 2} cy={l.h / 2} rx={l.w / 2} ry={l.h / 2} />
          ) : l.kind === "image" ? (
            <image href={l.value} width={l.w} height={l.h} />
          ) : (
            display(l).map((s, j) => (
              <text
                key={j}
                y={l.size * (1 + 1.3 * j)}
                fontFamily={l.font}
                fontSize={l.size}
                fontWeight={l.bold ? 700 : 400}
                xmlSpace="preserve"
                style={{ whiteSpace: "pre" }}
              >
                {s}
              </text>
            ))
          )}
          {i === selected && <circle r={5} fill="#d3fa72" stroke="#181818" />}
        </g>
      ))}
      {guide && (
        <path
          d={`M${doc.width / 2} 0v${doc.height}M0 ${doc.height / 2}h${doc.width}`}
          stroke="#52720f"
          strokeDasharray="4 4"
        />
      )}
    </svg>
  );
}
