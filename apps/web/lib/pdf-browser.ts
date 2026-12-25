"use client";

import { useEffect, useRef, useState } from "react";

type PdfJs = typeof import("pdfjs-dist/legacy/build/pdf.mjs");
export type BrowserPdfDocument = Awaited<
  ReturnType<PdfJs["getDocument"]>["promise"]
>;
export type BrowserPdfPage = Awaited<ReturnType<BrowserPdfDocument["getPage"]>>;

let pdfjsPromise: Promise<PdfJs> | null = null;

export function loadBrowserPdfJs(): Promise<PdfJs> {
  if (!pdfjsPromise) {
    pdfjsPromise = import("pdfjs-dist/legacy/build/pdf.mjs").then((pdfjs) => {
      pdfjs.GlobalWorkerOptions.workerSrc = "/pdfjs/pdf.worker.min.mjs";
      return pdfjs;
    });
  }
  return pdfjsPromise;
}

export type OpenedBrowserPdf = {
  pdfjs: PdfJs;
  pdf: BrowserPdfDocument;
  destroy: () => Promise<void>;
};

export async function openBrowserPdf(
  bytes: Uint8Array,
): Promise<OpenedBrowserPdf> {
  const pdfjs = await loadBrowserPdfJs();
  const loadingTask = pdfjs.getDocument({
    data: bytes.slice(),
    verbosity: 0,
    cMapUrl: "/pdfjs/cmaps/",
    cMapPacked: true,
    standardFontDataUrl: "/pdfjs/standard_fonts/",
  });
  const pdf = await loadingTask.promise;
  return {
    pdfjs,
    pdf,
    destroy: async () => {
      try {
        pdf.cleanup();
      } catch {
        // ignore
      }
      await loadingTask.destroy().catch(() => undefined);
    },
  };
}

/* Small concurrency limiter so page thumbnails/previews never flood the main thread. */
const queue: (() => void)[] = [];
let active = 0;
const MAX_ACTIVE = 2;

export function schedulePdfTask<T>(task: () => Promise<T>): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const run = () => {
      active++;
      task()
        .then(resolve, reject)
        .finally(() => {
          active--;
          const next = queue.shift();
          if (next) next();
        });
    };
    if (active < MAX_ACTIVE) run();
    else queue.push(run);
  });
}

export type RenderedCanvasResult = {
  width: number;
  height: number;
};

export async function renderPdfPageToCanvas(
  pdf: BrowserPdfDocument,
  pageNumber: number,
  canvas: HTMLCanvasElement,
  options: {
    scale?: number;
    targetWidth?: number;
    rotation?: number;
    signal?: AbortSignal;
  } = {},
): Promise<RenderedCanvasResult | null> {
  if (!pdf || pageNumber < 1 || pageNumber > pdf.numPages) return null;
  const page = await pdf.getPage(pageNumber);
  if (options.signal?.aborted) return null;
  const pageRotation = typeof page.rotate === "number" ? page.rotate : 0;
  const rotation =
    options.rotation === undefined
      ? (pageRotation + 360) % 360
      : (((pageRotation + options.rotation) % 360) + 360) % 360;
  let resolvedScale = options.scale ?? 1.4;
  if (options.targetWidth) {
    const baseViewport = page.getViewport({ scale: 1, rotation });
    resolvedScale = Math.max(
      0.08,
      Math.min(3, options.targetWidth / Math.max(1, baseViewport.width)),
    );
  }
  const viewport = page.getViewport({
    scale: resolvedScale,
    rotation,
  });
  const width = Math.max(1, Math.ceil(viewport.width));
  const height = Math.max(1, Math.ceil(viewport.height));
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d", { alpha: false });
  if (!context) return null;
  context.save();
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, width, height);
  context.restore();
  const renderTask = page.render({
    canvasContext: context as unknown as CanvasRenderingContext2D,
    viewport,
    canvas,
    background: "#ffffff",
  } as Parameters<typeof page.render>[0]);
  try {
    await renderTask.promise;
  } catch (error) {
    if (
      options.signal?.aborted ||
      (error instanceof Error && /cancel/i.test(error.message))
    )
      return null;
    throw error;
  }
  return { width, height };
}

export type BrowserPdfState = {
  open: OpenedBrowserPdf | null;
  pageCount: number;
  loading: boolean;
  error: string;
};

export function useBrowserPdf(
  bytes: Uint8Array | null | undefined,
  key?: string,
): BrowserPdfState {
  const [state, setState] = useState<BrowserPdfState>({
    open: null,
    pageCount: 0,
    loading: Boolean(bytes),
    error: "",
  });
  useEffect(() => {
    if (!bytes) {
      setState({ open: null, pageCount: 0, loading: false, error: "" });
      return;
    }
    let cancelled = false;
    let opened: OpenedBrowserPdf | null = null;
    setState((current) => ({
      ...current,
      loading: true,
      error: "",
    }));
    openBrowserPdf(bytes)
      .then((result) => {
        if (cancelled) {
          void result.destroy();
          return;
        }
        opened = result;
        setState({
          open: result,
          pageCount: result.pdf.numPages,
          loading: false,
          error: "",
        });
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        setState({
          open: null,
          pageCount: 0,
          loading: false,
          error:
            error instanceof Error
              ? error.message
              : "This PDF could not be opened for preview.",
        });
      });
    return () => {
      cancelled = true;
      if (opened) void opened.destroy();
    };
    // bytes identity is stable per picked file; key helps force reloads.
  }, [bytes, key]);
  return state;
}

/** Track a DOM element's visibility for incremental thumbnail rendering. */
export function useIsVisible<T extends Element>(
  rootMargin = "240px",
): [React.RefObject<T | null>, boolean] {
  const ref = useRef<T | null>(null);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const node = ref.current;
    if (!node || visible) return;
    if (typeof IntersectionObserver === "undefined") {
      setVisible(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [visible, rootMargin]);
  return [ref, visible];
}
