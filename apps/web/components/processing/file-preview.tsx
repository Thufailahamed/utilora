"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Minus,
  Plus,
  RotateCw,
  Maximize2,
  ChevronLeft,
  ChevronRight,
  FileWarning,
} from "lucide-react";
import { detectFileFormat, previewKindForFormat } from "@utilora/file-core";
import { parseCsv } from "@utilora/text-engine";
import { Dialog } from "@/components/ui/dialog";
import { cx } from "@/components/ui/primitives";

function useBlobUrl(bytes: Uint8Array | null | undefined, mime: string) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!bytes || typeof URL === "undefined" || !URL.createObjectURL) {
      setUrl(null);
      return;
    }
    const blob = new Blob([bytes as unknown as BlobPart], {
      type: mime || "application/octet-stream",
    });
    const next = URL.createObjectURL(blob);
    setUrl(next);
    return () => URL.revokeObjectURL(next);
  }, [bytes, mime]);
  return url;
}

function PreviewUnavailable({
  format,
  size,
}: {
  format: string;
  size: number;
}) {
  return (
    <div className="processing-preview-unavailable">
      <FileWarning size={22} aria-hidden="true" />
      <strong>Preview is not available for .{format || "bin"} files</strong>
      <span>
        {size.toLocaleString()} bytes · Download the result to open it in a
        compatible application.
      </span>
    </div>
  );
}

export function ImagePreview({
  bytes,
  name,
  mime,
  compact = false,
}: {
  bytes: Uint8Array;
  name: string;
  mime: string;
  compact?: boolean;
}) {
  const url = useBlobUrl(bytes, mime);
  const [zoom, setZoom] = useState(1);
  const [fit, setFit] = useState(true);
  const [rotation, setRotation] = useState(0);
  const [fullscreen, setFullscreen] = useState(false);
  const transform =
    rotation === 0 ? undefined : { transform: `rotate(${rotation}deg)` };
  return (
    <div className="processing-preview">
      <div
        className="processing-preview-toolbar"
        role="toolbar"
        aria-label="Image preview controls"
      >
        <button
          type="button"
          className="button button-ghost button-small"
          onClick={() => {
            setFit(false);
            setZoom((value) =>
              Math.max(0.25, Math.round((value - 0.25) * 100) / 100),
            );
          }}
          aria-label="Zoom out"
        >
          <Minus size={15} aria-hidden="true" />
        </button>
        <button
          type="button"
          className={cx(
            "button button-small",
            fit ? "button-primary" : "button-secondary",
          )}
          aria-pressed={fit}
          onClick={() => {
            setFit(true);
            setZoom(1);
          }}
        >
          Fit
        </button>
        <span className="processing-preview-zoom" aria-live="polite">
          {fit ? "Fit" : `${Math.round(zoom * 100)}%`}
        </span>
        <button
          type="button"
          className="button button-ghost button-small"
          onClick={() => {
            setFit(false);
            setZoom((value) =>
              Math.min(4, Math.round((value + 0.25) * 100) / 100),
            );
          }}
          aria-label="Zoom in"
        >
          <Plus size={15} aria-hidden="true" />
        </button>
        <button
          type="button"
          className="button button-ghost button-small"
          onClick={() => setRotation((value) => (value + 90) % 360)}
        >
          <RotateCw size={15} aria-hidden="true" />
          Rotate
        </button>
        {!compact && (
          <button
            type="button"
            className="button button-ghost button-small"
            onClick={() => setFullscreen(true)}
          >
            <Maximize2 size={15} aria-hidden="true" />
            Fullscreen
          </button>
        )}
      </div>
      <div
        className={cx("processing-preview-stage", !fit && "is-zoomed")}
        tabIndex={0}
        role="region"
        aria-label={`Scrollable image preview of ${name}`}
      >
        {url ? (
          <img
            src={url}
            alt={`Preview of ${name}`}
            className={cx("processing-preview-image", fit && "is-fit")}
            style={
              fit
                ? undefined
                : {
                    zoom: zoom.toFixed(2),
                    ...transform,
                  }
            }
          />
        ) : (
          <span className="muted small">Preparing image preview…</span>
        )}
      </div>
      {fullscreen && url && (
        <Dialog
          open={fullscreen}
          onClose={() => setFullscreen(false)}
          title={`Image preview: ${name}`}
          size="large"
        >
          <ImagePreview bytes={bytes} name={name} mime={mime} compact />
        </Dialog>
      )}
    </div>
  );
}

export function PdfPreview({
  bytes,
  name,
  pageCount = 1,
  initialPage = 1,
}: {
  bytes: Uint8Array;
  name: string;
  pageCount?: number;
  initialPage?: number;
}) {
  const url = useBlobUrl(bytes, "application/pdf");
  const total = Math.max(1, pageCount);
  const [page, setPage] = useState(() =>
    Math.min(total, Math.max(1, initialPage)),
  );
  const [zoom, setZoom] = useState<"page-width" | "page-fit" | "100">(
    "page-width",
  );
  const [fullscreen, setFullscreen] = useState(false);
  useEffect(() => {
    setPage((current) => Math.min(total, Math.max(1, current)));
  }, [total]);
  const src = url ? `${url}#page=${page}&zoom=${zoom}&toolbar=1` : undefined;
  const frame = (large: boolean) => (
    <div className="processing-preview">
      <div
        className="processing-preview-toolbar"
        role="toolbar"
        aria-label="PDF preview controls"
      >
        <button
          type="button"
          className="button button-ghost button-small"
          onClick={() => setPage((value) => Math.max(1, value - 1))}
          disabled={page <= 1}
          aria-label="Previous PDF page"
        >
          <ChevronLeft size={15} aria-hidden="true" />
        </button>
        <span className="processing-preview-zoom" aria-live="polite">
          Page {page} of {total}
        </span>
        <button
          type="button"
          className="button button-ghost button-small"
          onClick={() => setPage((value) => Math.min(total, value + 1))}
          disabled={page >= total}
          aria-label="Next PDF page"
        >
          <ChevronRight size={15} aria-hidden="true" />
        </button>
        {(["page-width", "page-fit", "100"] as const).map((option) => (
          <button
            key={option}
            type="button"
            className={cx(
              "button button-small",
              zoom === option ? "button-primary" : "button-secondary",
            )}
            aria-pressed={zoom === option}
            onClick={() => setZoom(option)}
          >
            {option === "page-width"
              ? "Fit width"
              : option === "page-fit"
                ? "Fit page"
                : "100%"}
          </button>
        ))}
        {!large && (
          <button
            type="button"
            className="button button-ghost button-small"
            onClick={() => setFullscreen(true)}
          >
            <Maximize2 size={15} aria-hidden="true" />
            Fullscreen
          </button>
        )}
      </div>
      <div className={cx("processing-pdf-frame-wrap", large && "is-large")}>
        {src ? (
          <iframe
            key={`${page}-${zoom}`}
            title={`PDF preview of ${name} page ${page}`}
            src={src}
            className="processing-pdf-frame"
            referrerPolicy="no-referrer"
          />
        ) : (
          <span className="muted small">Preparing PDF preview…</span>
        )}
      </div>
      <p className="muted small">
        Rendered by your browser&apos;s built-in PDF viewer from a temporary
        local URL. No PDF is uploaded.
      </p>
    </div>
  );
  return (
    <>
      {frame(false)}
      {fullscreen && (
        <Dialog
          open={fullscreen}
          onClose={() => setFullscreen(false)}
          title={`PDF preview: ${name}`}
          size="large"
        >
          {frame(true)}
        </Dialog>
      )}
    </>
  );
}

function TextPreview({ bytes, format }: { bytes: Uint8Array; format: string }) {
  const preview = useMemo(() => {
    const maxBytes = 160 * 1024;
    const slice = bytes.subarray(0, maxBytes);
    const text = new TextDecoder("utf-8", { fatal: false }).decode(slice);
    return {
      text,
      truncated: bytes.length > maxBytes,
    };
  }, [bytes]);
  if (format === "csv" || format === "tsv") {
    try {
      const table = parseCsv(preview.text, {
        delimiter: format === "tsv" ? "\t" : ",",
        maxRows: 40,
      });
      const rows = table.rows.slice(0, 25);
      return (
        <div className="processing-preview">
          <div className="muted small" style={{ marginBottom: 8 }}>
            Showing {rows.length} of {table.rows.length}
            {table.truncated ? "+" : ""} rows · {table.headers.length} columns
          </div>
          <div
            className="table-wrap"
            tabIndex={0}
            role="region"
            aria-label="Scrollable CSV preview table"
          >
            <table className="data-table">
              <thead>
                <tr>
                  {table.headers.map((header, index) => (
                    <th key={`${header}-${index}`}>{header}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((row, index) => (
                  <tr key={index}>
                    {table.headers.map((header) => (
                      <td key={header}>{row[header] ?? ""}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {preview.truncated && (
            <p className="muted small" style={{ marginTop: 8 }}>
              Preview truncated to the first 160 KB. Download the file for the
              complete result.
            </p>
          )}
        </div>
      );
    } catch {
      // Fall back to raw text preview when CSV parsing is not safe.
    }
  }
  let text = preview.text;
  if (format === "json") {
    try {
      text = JSON.stringify(JSON.parse(text), null, 2);
    } catch {
      // Show raw text if truncated JSON cannot parse.
    }
  }
  return (
    <div className="processing-preview">
      <pre className="code-output processing-text-preview">{text}</pre>
      {preview.truncated && (
        <p className="muted small" style={{ marginTop: 8 }}>
          Preview truncated to the first 160 KB. Download the file for the
          complete result.
        </p>
      )}
    </div>
  );
}

function MediaPreview({
  bytes,
  mime,
  video,
}: {
  bytes: Uint8Array;
  mime: string;
  video: boolean;
}) {
  const url = useBlobUrl(bytes, mime);
  if (!url)
    return <span className="muted small">Preparing media preview…</span>;
  return video ? (
    <video className="processing-media" controls preload="metadata" src={url}>
      Your browser could not play this video.
    </video>
  ) : (
    <audio className="processing-media" controls preload="metadata" src={url}>
      Your browser could not play this audio.
    </audio>
  );
}

export function FilePreview({
  bytes,
  name,
  mime,
  format,
  pageCount,
  initialPage,
  compact = false,
}: {
  bytes: Uint8Array;
  name: string;
  mime?: string;
  format?: string;
  pageCount?: number;
  initialPage?: number;
  compact?: boolean;
}) {
  const detected = useMemo(
    () => detectFileFormat({ bytes, name, mime }),
    [bytes, name, mime],
  );
  const resolvedFormat = format ?? detected.format;
  const resolvedMime = mime ?? detected.mime;
  const kind = previewKindForFormat(resolvedFormat);
  if (kind === "image")
    return (
      <ImagePreview
        bytes={bytes}
        name={name}
        mime={resolvedMime}
        compact={compact}
      />
    );
  if (kind === "pdf")
    return (
      <PdfPreview
        bytes={bytes}
        name={name}
        pageCount={pageCount}
        initialPage={initialPage}
      />
    );
  if (kind === "csv" || kind === "json" || kind === "text")
    return <TextPreview bytes={bytes} format={resolvedFormat} />;
  if (kind === "audio")
    return <MediaPreview bytes={bytes} mime={resolvedMime} video={false} />;
  if (kind === "video")
    return <MediaPreview bytes={bytes} mime={resolvedMime} video />;
  return <PreviewUnavailable format={resolvedFormat} size={bytes.length} />;
}

export function BeforeAfterPreview({
  before,
  after,
}: {
  before: { bytes: Uint8Array; name: string; mime: string };
  after: { bytes: Uint8Array; name: string; mime: string };
}) {
  return (
    <div className="processing-compare-grid">
      <figure>
        <figcaption>Original · {before.name}</figcaption>
        <ImagePreview
          bytes={before.bytes}
          name={before.name}
          mime={before.mime}
          compact
        />
      </figure>
      <figure>
        <figcaption>Result · {after.name}</figcaption>
        <ImagePreview
          bytes={after.bytes}
          name={after.name}
          mime={after.mime}
          compact
        />
      </figure>
    </div>
  );
}
