"use client";

import { useEffect, useRef, useState } from "react";
import { Undo2 } from "lucide-react";

type Stroke = { x: number; y: number }[];

function ink(
  context: CanvasRenderingContext2D,
  strokes: Stroke[],
  color: string,
) {
  context.strokeStyle = color;
  context.fillStyle = color;
  context.lineWidth = 2.8;
  context.lineCap = "round";
  context.lineJoin = "round";
  for (const stroke of strokes) {
    const [first, ...rest] = stroke;
    if (!first) continue;
    context.beginPath();
    if (!rest.length) {
      context.arc(first.x, first.y, 1.8, 0, Math.PI * 2);
      context.fill();
      continue;
    }
    context.moveTo(first.x, first.y);
    // Curves through midpoints turn sampled points into one smooth line.
    stroke.slice(1).forEach((point, index) => {
      const before = stroke[index]!;
      context.quadraticCurveTo(
        before.x,
        before.y,
        (before.x + point.x) / 2,
        (before.y + point.y) / 2,
      );
    });
    context.lineTo(stroke.at(-1)!.x, stroke.at(-1)!.y);
    context.stroke();
  }
}

/** Only the drawn part, on a clear background. */
function trimmed(strokes: Stroke[], color: string) {
  const points = strokes.flat();
  if (!points.length) return null;
  const pad = 5;
  const left = Math.min(...points.map((p) => p.x)) - pad;
  const top = Math.min(...points.map((p) => p.y)) - pad;
  const width = Math.max(...points.map((p) => p.x)) + pad - left;
  const height = Math.max(...points.map((p) => p.y)) + pad - top;
  const canvas = document.createElement("canvas");
  const scale = 4;
  canvas.width = Math.ceil(width * scale);
  canvas.height = Math.ceil(height * scale);
  const context = canvas.getContext("2d")!;
  context.scale(scale, scale);
  context.translate(-left, -top);
  ink(context, strokes, color);
  return { dataUrl: canvas.toDataURL("image/png"), width, height };
}

export type Drawing = NonNullable<ReturnType<typeof trimmed>>;

export function SignaturePad({
  color,
  onChange,
}: {
  color: string;
  onChange: (drawing: Drawing | null) => void;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const strokes = useRef<Stroke[]>([]);
  const live = useRef(false);
  const [count, setCount] = useState(0);

  const paint = () => {
    const node = canvas.current;
    if (!node) return;
    const ratio = Math.min(3, devicePixelRatio || 1);
    node.width = node.clientWidth * ratio;
    node.height = node.clientHeight * ratio;
    const context = node.getContext("2d")!;
    context.scale(ratio, ratio);
    ink(context, strokes.current, color);
  };
  const publish = () => {
    setCount(strokes.current.length);
    onChange(trimmed(strokes.current, color));
  };
  useEffect(() => {
    paint();
    if (strokes.current.length) publish();
  }, [color]);

  const at = (event: React.PointerEvent) => {
    const box = canvas.current!.getBoundingClientRect();
    return { x: event.clientX - box.left, y: event.clientY - box.top };
  };
  const end = () => {
    if (!live.current) return;
    live.current = false;
    publish();
  };
  return (
    <div className="pt-pad">
      <canvas
        ref={canvas}
        role="img"
        aria-label="Signature drawing area. To sign with a keyboard, choose Type."
        onPointerDown={(event) => {
          event.currentTarget.setPointerCapture(event.pointerId);
          live.current = true;
          strokes.current.push([at(event)]);
          paint();
        }}
        onPointerMove={(event) => {
          if (!live.current) return;
          strokes.current.at(-1)!.push(at(event));
          paint();
        }}
        onPointerUp={end}
        onPointerCancel={end}
      />
      {count === 0 ? (
        <span aria-hidden="true">Sign here</span>
      ) : (
        <div>
          <button
            type="button"
            aria-label="Undo last stroke"
            onClick={() => {
              strokes.current.pop();
              paint();
              publish();
            }}
          >
            <Undo2 aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => {
              strokes.current = [];
              paint();
              publish();
            }}
          >
            Clear
          </button>
        </div>
      )}
    </div>
  );
}
