"use client";

import {
  fitsPdfFonts,
  measureText,
  pdfFont,
  textAsImage,
  wrapText,
} from "@/lib/pdf-type";
import type { PageSize } from "./use-pdf-docs";

export type MarkKind =
  | "text"
  | "image"
  | "rectangle"
  | "ellipse"
  | "line"
  | "freehand"
  | "highlight"
  | "underline"
  | "strikeout"
  | "note"
  | "textbox"
  | "redact"
  | "signature";

export type Style = {
  color: string;
  opacity: number;
  strokeWidth: number;
  fill: string;
  fontSize: number;
  font: string;
};

/** Everything a person can put on a page. Positions are 0–1 of the page. */
export type Mark = Style & {
  id: string;
  kind: MarkKind;
  page: number;
  /** Page size in points, needed to measure text on any page. */
  paper: PageSize;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
  text: string;
  dataUrl: string;
  points: [number, number][];
  label: string;
  date: string;
};

export const LINE = 1.25;
export const BASE_STYLE: Style = {
  color: "#111827",
  opacity: 1,
  strokeWidth: 2,
  fill: "",
  fontSize: 16,
  font: "helvetica",
};

export const isStroke = (kind: MarkKind) =>
  kind === "line" || kind === "freehand";

export function linesOf(mark: Mark) {
  const room = Math.max(24, (1 - mark.x) * mark.paper.width);
  return wrapText(mark.text, mark.font, mark.fontSize, room);
}

/** Text boxes always hug their words. */
export function hugText(mark: Mark): Mark {
  if (mark.kind !== "text") return mark;
  const lines = linesOf(mark);
  const wide = Math.max(
    mark.fontSize * 0.6,
    ...lines.map((line) => measureText(line, mark.font, mark.fontSize)),
  );
  return {
    ...mark,
    width: Math.min(1, wide / mark.paper.width),
    height: Math.min(
      1,
      (lines.length * LINE * mark.fontSize) / mark.paper.height,
    ),
  };
}

/** Lines and drawings get their box from their points. */
export function hugPoints(mark: Mark): Mark {
  if (!isStroke(mark.kind) || !mark.points.length) return mark;
  const xs = mark.points.map(([x]) => x);
  const ys = mark.points.map(([, y]) => y);
  const x = Math.min(...xs);
  const y = Math.min(...ys);
  return {
    ...mark,
    x,
    y,
    width: Math.max(...xs) - x,
    height: Math.max(...ys) - y,
  };
}

export function moveMark(mark: Mark, dx: number, dy: number): Mark {
  const x = Math.min(1 - mark.width, Math.max(0, mark.x + dx));
  const y = Math.min(1 - mark.height, Math.max(0, mark.y + dy));
  const by = [x - mark.x, y - mark.y] as const;
  return {
    ...mark,
    x,
    y,
    points: mark.points.map(([px, py]) => [px + by[0], py + by[1]]),
  };
}

/* ---------- To the tool ---------- */
const round = (value: number) => Math.round(value * 1e5) / 1e5;
/** The engine refuses empty boxes and boxes past the page edge. */
function box(mark: Mark) {
  const x = Math.min(0.9985, Math.max(0, mark.x));
  const y = Math.min(0.9985, Math.max(0, mark.y));
  return {
    page: mark.page,
    x: round(x),
    y: round(y),
    width: round(Math.max(0.001, Math.min(mark.width, 0.9999 - x))),
    height: round(Math.max(0.001, Math.min(mark.height, 0.9999 - y))),
  };
}

function thin(points: [number, number][]) {
  const step = Math.max(1, Math.ceil(points.length / 390));
  return points
    .filter((_, index) => index % step === 0 || index === points.length - 1)
    .map(([x, y]) => [round(x), round(y)]);
}

const FIELD: Record<string, string> = {
  pdf_edit: "elements",
  pdf_annotate: "annotations",
  pdf_sign: "signature",
  pdf_redact: "regions",
};

export function toInput(toolId: string, marks: Mark[]) {
  const live = marks.filter((mark) => mark.kind !== "text" || mark.text.trim());
  const list = live.map((mark) => {
    const at = box(mark);
    if (toolId === "pdf_redact") return at;
    if (toolId === "pdf_sign") {
      const image =
        mark.dataUrl ||
        (fitsPdfFonts(mark.text)
          ? ""
          : textAsImage(mark.text, {
              css: `{size} ${pdfFont(mark.font).family}`,
              size: 40,
              color: mark.color,
            }).dataUrl);
      return {
        ...at,
        ...(image
          ? { kind: "image", imageDataUrl: image }
          : { kind: "text", text: mark.text, font: mark.font }),
        color: mark.color,
        includeDate: Boolean(mark.date),
        dateText: mark.date || undefined,
        label: mark.label || undefined,
      };
    }
    const shared = {
      ...at,
      color: mark.color,
      opacity: mark.opacity,
      strokeWidth: mark.strokeWidth,
      ...(isStroke(mark.kind) ? { points: thin(mark.points) } : {}),
    };
    if (toolId === "pdf_annotate")
      return {
        type: mark.kind === "ellipse" ? "circle" : mark.kind,
        ...shared,
        text: mark.text,
        fontSize: mark.fontSize,
      };
    if (mark.kind === "image")
      return {
        type: "image",
        ...shared,
        dataUrl: mark.dataUrl,
        rotation: mark.rotation,
      };
    if (mark.kind === "text") {
      const text = linesOf(mark).join("\n");
      if (!fitsPdfFonts(text)) {
        const face = pdfFont(mark.font);
        const image = textAsImage(text, {
          css: `${face.style} ${face.weight} {size} ${face.family}`,
          size: mark.fontSize,
          color: mark.color,
        });
        const wide = image.width / mark.paper.width;
        return {
          type: "image",
          ...shared,
          x: round(Math.max(-0.04, mark.x - (wide - mark.width) / 2)),
          width: round(Math.min(1, wide)),
          dataUrl: image.dataUrl,
          rotation: mark.rotation,
        };
      }
      return {
        type: "text",
        ...shared,
        text,
        font: mark.font,
        fontSize: mark.fontSize,
        rotation: mark.rotation,
      };
    }
    return {
      type: mark.kind,
      ...shared,
      rotation: mark.rotation,
      ...(mark.fill ? { fill: mark.fill } : {}),
    };
  });
  return { [FIELD[toolId]!]: list.length ? JSON.stringify(list) : "" };
}

/* ---------- On screen ---------- */
function TextLines({
  lines,
  mark,
  x,
  y,
  fill,
  font = mark.font,
}: {
  lines: string[];
  mark: Mark;
  x: number;
  y: number;
  fill: string;
  font?: string;
}) {
  const face = pdfFont(font);
  return (
    <text
      fontFamily={face.family}
      fontWeight={face.weight}
      fontStyle={face.style}
      fontSize={mark.fontSize}
      fill={fill}
      style={{ whiteSpace: "pre" }}
    >
      {lines.map((line, index) => (
        <tspan key={index} x={x} y={y + mark.fontSize * (0.97 + index * LINE)}>
          {line}
        </tspan>
      ))}
    </text>
  );
}

/** Same geometry as the PDF engine, so the page here matches the file. */
export function MarkShape({ mark, plain }: { mark: Mark; plain?: boolean }) {
  const { width: W, height: H } = mark.paper;
  const x = mark.x * W;
  const y = mark.y * H;
  const w = mark.width * W;
  const h = mark.height * H;
  const pen = {
    fill: "none",
    stroke: mark.color,
    strokeWidth: mark.strokeWidth,
    opacity: mark.opacity,
  };
  switch (mark.kind) {
    case "text":
      return (
        <g opacity={mark.opacity}>
          <rect x={x} y={y} width={w} height={h} fill="transparent" />
          {!plain && (
            <TextLines
              lines={linesOf(mark)}
              mark={mark}
              x={x}
              y={y}
              fill={mark.color}
            />
          )}
        </g>
      );
    case "image":
      return (
        <image
          href={mark.dataUrl}
          x={x}
          y={y}
          width={w}
          height={h}
          opacity={mark.opacity}
        />
      );
    case "rectangle":
      return (
        <rect
          {...pen}
          x={x}
          y={y}
          width={w}
          height={h}
          fill={mark.fill || "transparent"}
        />
      );
    case "ellipse":
      return (
        <ellipse
          {...pen}
          cx={x + w / 2}
          cy={y + h / 2}
          rx={w / 2}
          ry={h / 2}
          fill={mark.fill || "transparent"}
        />
      );
    case "line":
    case "freehand": {
      const path = mark.points
        .map(([px, py]) => `${px * W},${py * H}`)
        .join(" ");
      return (
        <>
          <polyline
            points={path}
            fill="none"
            stroke="transparent"
            strokeWidth={Math.max(14, mark.strokeWidth)}
          />
          <polyline
            {...pen}
            points={path}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </>
      );
    }
    case "highlight":
      return (
        <rect
          x={x}
          y={y}
          width={w}
          height={h}
          fill={mark.color}
          opacity={mark.opacity * 0.45}
          style={{ mixBlendMode: "multiply" }}
        />
      );
    case "underline":
    case "strikeout": {
      const at =
        mark.kind === "underline" ? y + h - mark.strokeWidth / 2 : y + h / 2;
      return (
        <>
          <rect x={x} y={y} width={w} height={h} fill="transparent" />
          <line {...pen} x1={x} x2={x + w} y1={at} y2={at} />
        </>
      );
    }
    case "note":
    case "textbox": {
      const lines = wrapText(mark.text, "helvetica", mark.fontSize, w - 8);
      const room = Math.max(1, Math.floor((h - 8) / (mark.fontSize * LINE)));
      return (
        <>
          <rect
            x={x}
            y={y}
            width={w}
            height={h}
            fill={mark.color}
            opacity={mark.opacity}
          />
          <rect
            x={x}
            y={y}
            width={w}
            height={h}
            fill="none"
            stroke={mark.color}
            strokeWidth={0.7}
            style={{ filter: "brightness(0.6)" }}
          />
          {!plain && (
            <TextLines
              lines={lines.slice(0, room)}
              mark={mark}
              x={x + 4}
              y={y + 4}
              fill="#1a1a1a"
              font="helvetica"
            />
          )}
        </>
      );
    }
    case "redact":
      return <rect x={x} y={y} width={w} height={h} fill="#000" />;
    case "signature": {
      const small = Math.min(11, Math.max(5, h * 0.16));
      const above = mark.label ? small * 1.3 : 0;
      const below = mark.date ? small * 1.3 : 0;
      const room = Math.max(4, h - above - below);
      const top = y + above;
      const size = Math.max(
        4,
        Math.min(
          room * 0.8,
          w / Math.max(0.1, measureText(mark.text, mark.font, 1)),
        ),
      );
      const face = pdfFont(mark.font);
      const note = {
        x,
        fontFamily: "Arial, Helvetica, sans-serif",
        fontSize: small,
        fill: "#4d576b",
      };
      return (
        <>
          <rect x={x} y={y} width={w} height={h} fill="transparent" />
          {mark.label && (
            <text {...note} y={y + small}>
              {mark.label}
            </text>
          )}
          {mark.date && (
            <text {...note} y={y + h - small * 0.22}>
              {mark.date}
            </text>
          )}
          {mark.dataUrl ? (
            <image href={mark.dataUrl} x={x} y={top} width={w} height={room} />
          ) : (
            <text
              x={x + w / 2}
              y={top + room / 2 + size * 0.27}
              textAnchor="middle"
              fontFamily={face.family}
              fontWeight={face.weight}
              fontStyle={face.style}
              fontSize={size}
              fill={mark.color}
            >
              {mark.text}
            </text>
          )}
        </>
      );
    }
  }
}
