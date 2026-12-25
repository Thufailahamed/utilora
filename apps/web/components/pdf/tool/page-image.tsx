"use client";

import { useEffect, useRef, useState } from "react";
import {
  renderPdfPageToCanvas,
  schedulePdfTask,
  useIsVisible,
} from "@/lib/pdf-browser";
import type { PdfDoc } from "./use-pdf-docs";

/** One page, drawn when it scrolls near the screen. */
export function PageImage({
  doc,
  page,
  turn = 0,
  width = 360,
}: {
  doc: PdfDoc;
  page: number;
  turn?: number;
  width?: number;
}) {
  const [box, visible] = useIsVisible<HTMLSpanElement>("400px");
  const canvas = useRef<HTMLCanvasElement>(null);
  const [size, setSize] = useState(doc.first);
  const [drawn, setDrawn] = useState(false);
  const angle = ((turn % 360) + 360) % 360;

  useEffect(() => {
    if (!visible || !doc.open) return;
    const abort = new AbortController();
    const { pdf } = doc.open;
    schedulePdfTask(async () => {
      if (abort.signal.aborted || !canvas.current) return;
      const { width: w, height: h } = (await pdf.getPage(page)).getViewport({
        scale: 1,
      });
      if (abort.signal.aborted || !canvas.current) return;
      setSize({ width: w, height: h });
      const done = await renderPdfPageToCanvas(pdf, page, canvas.current, {
        targetWidth: width,
        signal: abort.signal,
      });
      if (done && !abort.signal.aborted) setDrawn(true);
    }).catch(() => {});
    return () => abort.abort();
  }, [doc.open, page, visible, width]);

  const side = angle % 180 !== 0;
  const w = side ? size.height : size.width;
  const h = side ? size.width : size.height;
  return (
    <span
      ref={box}
      className="pt-page"
      style={{ aspectRatio: `${w} / ${h}` }}
      data-wide={w * 1.3 > h ? "" : undefined}
    >
      <canvas
        ref={canvas}
        data-drawn={drawn ? "" : undefined}
        aria-hidden="true"
        style={{
          width: `${(size.width / w) * 100}%`,
          height: `${(size.height / h) * 100}%`,
          rotate: `${turn}deg`,
        }}
      />
    </span>
  );
}
