"use client";

import {
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from "react";
import { ChevronLeft, ChevronRight, LoaderCircle } from "lucide-react";
import { cx } from "@/components/ui/primitives";
import {
  renderPdfPageToCanvas,
  schedulePdfTask,
  type OpenedBrowserPdf,
} from "@/lib/pdf-browser";

export function PdfPageNav({
  page,
  pageCount,
  onPage,
  disabled = false,
  label = "Page",
}: {
  page: number;
  pageCount: number;
  onPage: (page: number) => void;
  disabled?: boolean;
  label?: string;
}) {
  const safeCount = Math.max(1, pageCount);
  return (
    <div className="pdf-page-nav" role="group" aria-label="Page navigation">
      <button
        type="button"
        className="button button-secondary button-small"
        onClick={() => onPage(Math.max(1, page - 1))}
        disabled={disabled || page <= 1}
        aria-label="Previous page"
      >
        <ChevronLeft size={15} aria-hidden="true" />
        Previous
      </button>
      <label className="pdf-page-nav-field">
        <span>{label}</span>
        <input
          type="number"
          min={1}
          max={safeCount}
          value={page}
          disabled={disabled}
          aria-label={`${label} number`}
          onChange={(event) => {
            const next = Number(event.target.value);
            if (Number.isFinite(next))
              onPage(Math.min(safeCount, Math.max(1, Math.round(next))));
          }}
        />
        <span>of {safeCount}</span>
      </label>
      <button
        type="button"
        className="button button-secondary button-small"
        onClick={() => onPage(Math.min(safeCount, page + 1))}
        disabled={disabled || page >= safeCount}
        aria-label="Next page"
      >
        Next
        <ChevronRight size={15} aria-hidden="true" />
      </button>
    </div>
  );
}

export function PdfPageView({
  open,
  pageNumber,
  zoom = 1,
  rotation = 0,
  overlay,
  overlayHandlers,
  overlayLabel,
  emptyMessage = "Choose a PDF file above to start.",
  className,
}: {
  open: OpenedBrowserPdf | null;
  pageNumber: number;
  zoom?: number;
  rotation?: number;
  overlay?: ReactNode;
  overlayHandlers?: {
    onPointerDown?: (event: ReactPointerEvent<HTMLDivElement>) => void;
    onPointerMove?: (event: ReactPointerEvent<HTMLDivElement>) => void;
    onPointerUp?: (event: ReactPointerEvent<HTMLDivElement>) => void;
    onPointerCancel?: (event: ReactPointerEvent<HTMLDivElement>) => void;
  };
  overlayLabel?: string;
  emptyMessage?: string;
  className?: string;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [rendering, setRendering] = useState(false);
  const [renderError, setRenderError] = useState("");
  const scale = Math.max(0.8, Math.min(3, 1.35 * zoom));

  useEffect(() => {
    if (!open || !canvasRef.current) return;
    const controller = new AbortController();
    let active = true;
    setRendering(true);
    setRenderError("");
    schedulePdfTask(async () => {
      if (!active || !canvasRef.current) return;
      try {
        await renderPdfPageToCanvas(open.pdf, pageNumber, canvasRef.current, {
          scale,
          rotation,
          signal: controller.signal,
        });
      } catch {
        if (active && !controller.signal.aborted)
          setRenderError("This page could not be rendered in your browser.");
      }
    })
      .catch(() => {
        if (active)
          setRenderError("This page could not be rendered in your browser.");
      })
      .finally(() => {
        if (active) setRendering(false);
      });
    return () => {
      active = false;
      controller.abort();
    };
  }, [open, pageNumber, scale, rotation]);

  if (!open)
    return (
      <div className="pdf-stage-empty">
        <p>{emptyMessage}</p>
      </div>
    );

  return (
    <div className={cx("pdf-stage-shell", className)}>
      <div className="pdf-stage">
        <canvas
          ref={canvasRef}
          className="pdf-stage-canvas"
          aria-label={`Page ${pageNumber} preview`}
        />
        <div
          className="pdf-stage-overlay"
          aria-label={overlayLabel ?? "Page overlay"}
          {...overlayHandlers}
        >
          {overlay}
        </div>
        {rendering && (
          <span className="pdf-stage-status" role="status">
            <LoaderCircle size={14} className="spin" aria-hidden="true" />
            Rendering page…
          </span>
        )}
      </div>
      {renderError && (
        <p className="field-error" role="alert">
          {renderError}
        </p>
      )}
    </div>
  );
}

export function clamp01(value: number) {
  return Math.min(1, Math.max(0, value));
}

export function pointerToNormalized(
  event: { clientX: number; clientY: number },
  element: HTMLElement,
) {
  const rect = element.getBoundingClientRect();
  return {
    x: clamp01((event.clientX - rect.left) / Math.max(1, rect.width)),
    y: clamp01((event.clientY - rect.top) / Math.max(1, rect.height)),
  };
}
