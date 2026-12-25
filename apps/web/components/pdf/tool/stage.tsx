"use client";

import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { ChevronLeft, ChevronRight, ZoomIn, ZoomOut } from "lucide-react";
import { renderPdfPageToCanvas } from "@/lib/pdf-browser";
import type { PageSize, PdfDoc } from "./use-pdf-docs";

export type StageFrame = PageSize & {
  /** Screen pixels per PDF point. */
  scale: number;
};

const ZOOMS = [0.5, 0.75, 1, 1.25, 1.5, 2, 3];

/** One large page with anything drawn over it, sized in PDF points. */
export function Stage({
  doc,
  page,
  onPage,
  toolbar,
  label,
  children,
}: {
  doc: PdfDoc;
  page: number;
  onPage: (page: number) => void;
  toolbar?: ReactNode;
  label: string;
  children?: (frame: StageFrame) => ReactNode;
}) {
  const room = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [space, setSpace] = useState<PageSize | null>(null);
  const [size, setSize] = useState<PageSize>(doc.first);
  const [zoom, setZoom] = useState(1);

  useLayoutEffect(() => {
    const node = room.current;
    if (!node) return;
    const measure = () =>
      setSpace({ width: node.clientWidth, height: node.clientHeight });
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    let gone = false;
    void doc.open?.pdf.getPage(page).then((loaded) => {
      if (gone) return;
      const { width, height } = loaded.getViewport({ scale: 1 });
      setSize({ width, height });
    });
    return () => {
      gone = true;
    };
  }, [doc.open, page]);

  // Phones fit the width and scroll; wider screens show the whole page.
  const pad = space && space.width < 600 ? 24 : 64;
  const fit = !space
    ? 0
    : space.width < 600
      ? (space.width - pad) / size.width
      : Math.min(
          (space.width - pad) / size.width,
          (space.height - pad) / size.height,
        );
  const scale = Math.min(4, Math.max(0.05, fit * zoom));

  useEffect(() => {
    const target = canvas.current;
    if (!doc.open || !target || !fit) return;
    const abort = new AbortController();
    const wait = setTimeout(async () => {
      // Draw off screen first, so the page never flashes white on zoom.
      const next = document.createElement("canvas");
      const sharp = Math.min(3, scale * Math.min(2, devicePixelRatio));
      const done = await renderPdfPageToCanvas(doc.open!.pdf, page, next, {
        scale: sharp,
        signal: abort.signal,
      }).catch(() => null);
      if (!done || abort.signal.aborted) return;
      target.width = next.width;
      target.height = next.height;
      target.getContext("2d")!.drawImage(next, 0, 0);
      target.dataset.drawn = "";
    }, 60);
    return () => {
      clearTimeout(wait);
      abort.abort();
    };
  }, [doc.open, page, scale, fit]);

  const step = (by: number) => {
    const at = ZOOMS.indexOf(zoom);
    setZoom(ZOOMS[Math.min(ZOOMS.length - 1, Math.max(0, at + by))]!);
  };

  return (
    <div className="pt-stage">
      {toolbar}
      <div
        className="pt-room"
        ref={room}
        tabIndex={0}
        role="region"
        aria-label={label}
      >
        <div
          className="pt-sheet"
          style={{ width: size.width * scale, height: size.height * scale }}
        >
          <canvas ref={canvas} aria-hidden="true" />
          {space && children?.({ ...size, scale })}
        </div>
      </div>
      <div className="pt-nav">
        <div>
          <button
            type="button"
            onClick={() => onPage(page - 1)}
            disabled={page <= 1}
            aria-label="Previous page"
          >
            <ChevronLeft aria-hidden="true" />
          </button>
          <span aria-live="polite">
            Page {page} of {doc.pages}
          </span>
          <button
            type="button"
            onClick={() => onPage(page + 1)}
            disabled={page >= doc.pages}
            aria-label="Next page"
          >
            <ChevronRight aria-hidden="true" />
          </button>
        </div>
        <div>
          <button
            type="button"
            onClick={() => step(-1)}
            disabled={zoom === ZOOMS[0]}
            aria-label="Zoom out"
          >
            <ZoomOut aria-hidden="true" />
          </button>
          <span>{Math.round(zoom * 100)}%</span>
          <button
            type="button"
            onClick={() => step(1)}
            disabled={zoom === ZOOMS.at(-1)}
            aria-label="Zoom in"
          >
            <ZoomIn aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
}
