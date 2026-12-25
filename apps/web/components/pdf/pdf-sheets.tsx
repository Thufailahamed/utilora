"use client";

import { useEffect, useRef, useState } from "react";
import type { PickedFile } from "@/components/processing/file-selection";
import {
  renderPdfPageToCanvas,
  schedulePdfTask,
  type OpenedBrowserPdf,
} from "@/lib/pdf-browser";

function PageCanvas({ open, page }: { open: OpenedBrowserPdf; page: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [drawn, setDrawn] = useState(false);
  useEffect(() => {
    const abort = new AbortController();
    setDrawn(false);
    schedulePdfTask(async () => {
      if (abort.signal.aborted || !ref.current) return;
      const size = await renderPdfPageToCanvas(open.pdf, page, ref.current, {
        targetWidth: 640,
        signal: abort.signal,
      });
      if (size && !abort.signal.aborted) setDrawn(true);
    }).catch(() => {});
    return () => abort.abort();
  }, [open, page]);
  return <canvas ref={ref} data-drawn={drawn ? "" : undefined} />;
}

function ImageSheet({ file }: { file: PickedFile }) {
  const [url, setUrl] = useState("");
  useEffect(() => {
    const next = URL.createObjectURL(
      new Blob([file.bytes as unknown as BlobPart], { type: file.mime }),
    );
    setUrl(next);
    return () => URL.revokeObjectURL(next);
  }, [file]);
  // TIFF does not show in most browsers; the paper stays blank then.
  return url && file.format !== "tiff" ? <img src={url} alt="" /> : null;
}

/** The first pages of the active file, stacked flat. */
export function PdfSheets({
  file,
  open,
  pages,
  landscape,
}: {
  file: PickedFile;
  open: OpenedBrowserPdf | null;
  pages: number;
  landscape: boolean;
}) {
  const count = open ? Math.min(3, pages) : 1;
  return (
    <div
      className="pd-sheets"
      data-landscape={landscape ? "" : undefined}
      aria-hidden="true"
    >
      {[3, 2, 1].map((page) =>
        page > count ? null : (
          <div key={page} className="pd-sheet" data-n={page}>
            {open && <PageCanvas open={open} page={page} />}
            {file.format !== "pdf" && <ImageSheet file={file} />}
          </div>
        ),
      )}
    </div>
  );
}
