"use client";

import { useEffect, useRef, useState } from "react";
import { parsePages } from "@/lib/pdf-pages";
import { measureText, pdfFont } from "@/lib/pdf-type";
import type { Values } from "@/lib/pdf-fields";
import type { CanvasProps } from "./board";
import { Stage, type StageFrame } from "./stage";

const text = (value: unknown) => String(value ?? "");

function Line({
  look,
  size,
  x,
  baseline,
  children,
  ...rest
}: {
  look: Values;
  size: number;
  x: number;
  baseline: number;
  children: string;
} & React.SVGProps<SVGTextElement>) {
  const face = pdfFont(look.font);
  return (
    <text
      {...rest}
      x={x}
      y={baseline}
      fontFamily={face.family}
      fontWeight={face.weight}
      fontStyle={face.style}
      fontSize={size}
      fill={text(look.color)}
      style={{ whiteSpace: "pre" }}
    >
      {children}
    </text>
  );
}

/** Where a block goes. The result is its bottom-left corner, from the top. */
function place(
  position: string,
  frame: StageFrame,
  width: number,
  height: number,
  margin: number,
) {
  const x = position.endsWith("left")
    ? margin
    : position.endsWith("right")
      ? frame.width - margin - width
      : (frame.width - width) / 2;
  const y = position.startsWith("top")
    ? margin + height
    : position.startsWith("bottom")
      ? frame.height - margin
      : (frame.height + height) / 2;
  return { x, y };
}

function numeral(value: number, format: string) {
  if (value < 1) return String(value);
  if (format === "alpha") {
    let left = value;
    let out = "";
    while (left > 0) {
      left--;
      out = String.fromCharCode(97 + (left % 26)) + out;
      left = Math.floor(left / 26);
    }
    return out;
  }
  if (value > 3999) return String(value);
  const table: [number, string][] = [
    [1000, "M"],
    [900, "CM"],
    [500, "D"],
    [400, "CD"],
    [100, "C"],
    [90, "XC"],
    [50, "L"],
    [40, "XL"],
    [10, "X"],
    [9, "IX"],
    [5, "V"],
    [4, "IV"],
    [1, "I"],
  ];
  let left = value;
  let out = "";
  for (const [amount, letters] of table)
    while (left >= amount) {
      out += letters;
      left -= amount;
    }
  return out;
}

function Numbers({
  values,
  frame,
  index,
  total,
}: {
  values: Values;
  frame: StageFrame;
  index: number;
  total: number;
}) {
  const value = Number(values.start) + index;
  const format = text(values.format);
  const label =
    format === "number-of-total"
      ? `${value} of ${total}`
      : format === "page-x-of-y"
        ? `Page ${value} of ${total}`
        : format === "number"
          ? String(value)
          : numeral(value, format);
  const line = `${text(values.prefix)}${label}${text(values.suffix)}`;
  const size = Number(values.fontSize);
  const width = measureText(line, values.font, size);
  const at = place(
    text(values.position),
    frame,
    width,
    size,
    Number(values.margin),
  );
  return (
    <>
      <rect
        x={at.x - 5}
        y={at.y - size - 2}
        width={width + 10}
        height={size + 6}
        rx={3}
        fill="#d3fa72"
        opacity={0.55}
      />
      <Line look={values} size={size} x={at.x} baseline={at.y - size * 0.2}>
        {line}
      </Line>
    </>
  );
}

function HeaderFooter({
  values,
  frame,
  page,
  pages,
  title,
}: {
  values: Values;
  frame: StageFrame;
  page: number;
  pages: number;
  title: string;
}) {
  const size = Number(values.fontSize);
  const margin = Number(values.margin);
  const fill = (key: string) =>
    text(values[key])
      .replaceAll("{page}", String(page))
      .replaceAll("{pages}", String(pages))
      .replaceAll("{date}", new Date().toISOString().slice(0, 10))
      .replaceAll("{title}", title);
  const row = (name: "header" | "footer") => {
    const [left, center, right] = ["Left", "Center", "Right"].map((side) =>
      fill(name + side),
    ) as [string, string, string];
    if (![left, center, right].some((item) => item.trim())) return null;
    const base = name === "header" ? margin + size : frame.height - margin;
    const rule = name === "header" ? base + size * 0.45 : base - size * 1.35;
    const wide = (value: string) => measureText(value, values.font, size);
    return (
      <g>
        <Line look={values} size={size} x={margin} baseline={base}>
          {left}
        </Line>
        <Line
          look={values}
          size={size}
          x={Math.max(margin, (frame.width - wide(center)) / 2)}
          baseline={base}
        >
          {center}
        </Line>
        <Line
          look={values}
          size={size}
          x={Math.max(margin, frame.width - margin - wide(right))}
          baseline={base}
        >
          {right}
        </Line>
        {values.line === "yes" && (
          <line
            x1={margin}
            x2={frame.width - margin}
            y1={rule}
            y2={rule}
            stroke="#c7ccd6"
            strokeWidth={0.6}
            opacity={0.8}
          />
        )}
      </g>
    );
  };
  return (
    <>
      {row("header")}
      {row("footer")}
    </>
  );
}

function Watermark({ values, frame }: { values: Values; frame: StageFrame }) {
  const { width: W, height: H } = frame;
  const [ratio, setRatio] = useState(1);
  const image = text(values.imageDataUrl);
  useEffect(() => {
    if (!image) return;
    const probe = new Image();
    probe.onload = () => setRatio(probe.naturalHeight / probe.naturalWidth);
    probe.src = image;
  }, [image]);
  const opacity = Number(values.opacity);
  const angle = -Number(values.rotation);
  const margin = Number(values.margin);
  const position = text(values.position);
  if (values.watermarkType === "image") {
    if (!image) return null;
    const w = W * Number(values.scale);
    const h = w * ratio;
    const at = place(
      position === "tile" ? "center" : position,
      frame,
      w,
      h,
      margin,
    );
    return (
      <image
        href={image}
        x={at.x}
        y={at.y - h}
        width={w}
        height={h}
        opacity={opacity}
        transform={`rotate(${angle} ${at.x + w / 2} ${at.y - h / 2})`}
      />
    );
  }
  const words = text(values.text).trim();
  if (!words) return null;
  const wanted = Number(values.fontSize);
  const perPoint = Math.max(0.01, measureText(words, values.font, 1));
  const size = Math.min(wanted, (Math.min(W, H) * 0.92) / perPoint, 300);
  const one = (cx: number, cy: number, at: number, key: string) => (
    <g key={key} transform={`rotate(${angle} ${cx} ${cy})`}>
      <Line
        look={values}
        size={at}
        x={cx}
        baseline={cy + at * 0.16}
        textAnchor="middle"
      >
        {words}
      </Line>
    </g>
  );
  if (position !== "tile") {
    const w = perPoint * size;
    const at = place(position, frame, w, size * 1.05, margin);
    return (
      <g opacity={opacity}>
        {one(at.x + w / 2, at.y - size * 0.55, size, "one")}
      </g>
    );
  }
  const small = Math.max(8, size * 0.42);
  const stepX = Math.max(perPoint * small * 1.35, W * 0.34);
  const stepY = Math.max(small * 4.2, H * 0.2);
  const cols = Math.min(8, Math.ceil(W / stepX) + 1);
  const rows = Math.min(12, Math.ceil(H / stepY) + 1);
  return (
    <g opacity={opacity}>
      {Array.from({ length: rows * cols }, (_, index) => {
        const row = Math.floor(index / cols);
        const col = index % cols;
        return one(
          (col + (row % 2 ? 0.5 : 0)) * stepX + stepX / 2,
          H - (row * stepY + stepY / 2),
          small,
          String(index),
        );
      })}
    </g>
  );
}

const EDGES = ["top", "right", "bottom", "left"] as const;
type Edge = (typeof EDGES)[number];
const GRIPS: Edge[][] = [
  ["top"],
  ["right"],
  ["bottom"],
  ["left"],
  ["top", "left"],
  ["top", "right"],
  ["bottom", "left"],
  ["bottom", "right"],
];

function Crop({
  values,
  frame,
  disabled,
  set,
}: {
  values: Values;
  frame: StageFrame;
  disabled: boolean;
  set: (patch: Values) => void;
}) {
  const cut = Object.fromEntries(
    EDGES.map((edge) => [edge, Number(values[edge]) || 0]),
  ) as Record<Edge, number>;
  const latest = useRef(cut);
  latest.current = cut;
  const px = (value: number) => `${value * frame.scale}px`;
  const drag = (event: React.PointerEvent, edges: Edge[]) => {
    if (disabled || event.button !== 0) return;
    event.preventDefault();
    const from = { x: event.clientX, y: event.clientY, ...latest.current };
    const move = (next: PointerEvent) => {
      const dx = (next.clientX - from.x) / frame.scale;
      const dy = (next.clientY - from.y) / frame.scale;
      const by = { top: dy, bottom: -dy, left: dx, right: -dx };
      const opposite = {
        top: "bottom",
        bottom: "top",
        left: "right",
        right: "left",
      } as const;
      const patch: Values = {};
      for (const edge of edges) {
        const whole =
          edge === "top" || edge === "bottom" ? frame.height : frame.width;
        // Always leave half an inch of page.
        const most = whole - latest.current[opposite[edge]] - 36;
        patch[edge] = Math.round(
          Math.max(0, Math.min(most, from[edge] + by[edge])),
        );
      }
      set(patch);
    };
    const stop = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", stop);
      window.removeEventListener("pointercancel", stop);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", stop);
    window.addEventListener("pointercancel", stop);
  };
  return (
    <div
      className="pt-crop"
      style={
        {
          inset: EDGES.map((edge) => px(cut[edge])).join(" "),
          ...Object.fromEntries(
            EDGES.map((edge) => [`--${edge[0]}`, px(cut[edge])]),
          ),
        } as React.CSSProperties
      }
    >
      {GRIPS.map((edges) => (
        <i
          key={edges.join("-")}
          data-grip={edges.join(" ")}
          onPointerDown={(event) => drag(event, edges)}
        />
      ))}
      <span aria-hidden="true">
        {Math.max(0, Math.round(frame.width - cut.left - cut.right))} ×{" "}
        {Math.max(0, Math.round(frame.height - cut.top - cut.bottom))} pt
      </span>
    </div>
  );
}

/** Shows the result on the real page while options change. */
export function Live({ toolId, docs, values, disabled, set }: CanvasProps) {
  const doc = docs[0]!;
  const [page, setPage] = useState(1);
  const [title, setTitle] = useState("");
  useEffect(() => {
    void doc.open?.pdf
      .getMetadata()
      .then(({ info }) =>
        setTitle(String((info as { Title?: unknown }).Title ?? "")),
      )
      .catch(() => {});
  }, [doc.open]);
  const picked = parsePages(text(values.pages), doc.pages) ?? [];
  const index = picked.indexOf(page);
  const behind =
    toolId === "pdf_add_watermark" && values.placement === "background";
  return (
    <Stage doc={doc} page={page} onPage={setPage} label="Page preview">
      {(frame) =>
        index < 0 ? (
          <p className="pt-left-out">This page stays as it is</p>
        ) : toolId === "pdf_crop" ? (
          <Crop values={values} frame={frame} disabled={disabled} set={set} />
        ) : (
          <svg
            className="pt-marks"
            viewBox={`0 0 ${frame.width} ${frame.height}`}
            aria-hidden="true"
            style={behind ? { mixBlendMode: "multiply" } : undefined}
          >
            {toolId === "pdf_add_page_numbers" ? (
              <Numbers
                values={values}
                frame={frame}
                index={index}
                total={picked.length}
              />
            ) : toolId === "pdf_add_header_footer" ? (
              <HeaderFooter
                values={values}
                frame={frame}
                page={page}
                pages={doc.pages}
                title={title}
              />
            ) : (
              <Watermark values={values} frame={frame} />
            )}
          </svg>
        )
      }
    </Stage>
  );
}
