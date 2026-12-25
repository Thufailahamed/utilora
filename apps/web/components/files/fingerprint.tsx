"use client";

import { useEffect, useRef } from "react";

export const COLS = 64;
const ROWS = 36;

/** Empty, readable text, control codes, the upper half. */
const COLORS = ["#2d2d2a", "#d3fa72", "#ffd75e", "#8656f5", "#8cc6ff"];
const colorOf = (byte: number) =>
  byte === 0 ? 0 : byte < 32 ? 2 : byte < 127 ? 1 : byte < 192 ? 3 : 4;

/** A picture of a file: every cell is one of its bytes. */
export function Fingerprint({
  bytes,
  label,
}: {
  bytes: Uint8Array;
  label: string;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const node = canvas.current;
    const pen = node?.getContext("2d");
    if (!node || !pen) return;
    const cell = 16;
    node.width = COLS * cell;
    node.height = ROWS * cell;
    const cells = COLS * ROWS;
    const step = Math.max(1, bytes.length / cells);
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let row = 0;
    let frame = 0;
    const draw = () => {
      const until = still ? ROWS : Math.min(ROWS, row + 2);
      for (; row < until; row++)
        for (let col = 0; col < COLS; col++) {
          const at = Math.floor((row * COLS + col) * step);
          const inside = at < bytes.length;
          pen.fillStyle = inside ? COLORS[colorOf(bytes[at]!)]! : "#1f1f1d";
          pen.beginPath();
          pen.roundRect(col * cell + 1, row * cell + 1, 14, 14, 4);
          pen.fill();
        }
      if (row < ROWS) frame = requestAnimationFrame(draw);
    };
    draw();
    return () => cancelAnimationFrame(frame);
  }, [bytes]);
  return (
    <canvas ref={canvas} className="fl-print" role="img" aria-label={label} />
  );
}

/** Offset, bytes and readable characters, sixteen to a row. */
export function HexView({ bytes }: { bytes: Uint8Array }) {
  const rows = [];
  for (let at = 0; at < Math.min(bytes.length, 1024); at += 16) {
    const slice = Array.from(bytes.subarray(at, at + 16));
    rows.push(
      <span key={at}>
        <i>{at.toString(16).padStart(6, "0")}</i>
        {slice
          .map((byte) => byte.toString(16).padStart(2, "0"))
          .join(" ")
          .padEnd(49)}
        <b>
          {slice
            .map((byte) =>
              byte > 31 && byte < 127 ? String.fromCharCode(byte) : "·",
            )
            .join("")}
        </b>
        {"\n"}
      </span>,
    );
  }
  return (
    <pre className="fl-hex" tabIndex={0} aria-label="The first bytes">
      {rows}
    </pre>
  );
}
