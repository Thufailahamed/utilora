"use client";

import { LoaderCircle } from "lucide-react";
import { cx } from "@/components/ui/primitives";

export function ProcessingProgress({
  stage,
  progress,
  usedWorker,
}: {
  stage: string;
  progress: number | null;
  usedWorker?: boolean;
}) {
  const determinate = progress !== null;
  const percent = determinate
    ? Math.round(Math.max(0, Math.min(1, progress)) * 100)
    : null;
  return (
    <div className="processing-progress" role="status" aria-live="polite">
      <div className="processing-progress-row">
        <span className="status-line">
          <LoaderCircle size={15} className="spin" aria-hidden="true" />
          {stage}
        </span>
        <span className="muted small">
          {determinate ? `${percent}%` : "Working — progress is indeterminate"}
          {usedWorker ? " · Web Worker" : ""}
        </span>
      </div>
      <div
        className="progress-track"
        role="progressbar"
        aria-label="Processing progress"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={determinate ? (percent ?? undefined) : undefined}
        aria-valuetext={determinate ? `${percent}%` : "In progress"}
      >
        {determinate ? (
          <div
            className="progress-fill"
            style={{ width: `${Math.max(2, percent ?? 0)}%` }}
          />
        ) : (
          <div className="progress-bar" />
        )}
      </div>
    </div>
  );
}

export function SizeDelta({
  originalSize,
  resultSize,
  className,
}: {
  originalSize?: number;
  resultSize?: number;
  className?: string;
}) {
  if (originalSize === undefined || resultSize === undefined) return null;
  const diff = resultSize - originalSize;
  const percent = originalSize > 0 ? Math.abs(diff / originalSize) * 100 : 0;
  const reduced = diff < 0;
  const unchanged = diff === 0;
  return (
    <span
      className={cx(
        "processing-size-delta",
        reduced ? "is-smaller" : unchanged ? "is-same" : "is-larger",
        className,
      )}
    >
      {unchanged
        ? "Same size"
        : reduced
          ? `${percent.toFixed(1)}% smaller (${formatSigned(diff)} bytes)`
          : `${percent.toFixed(1)}% larger (+${diff.toLocaleString()} bytes)`}
    </span>
  );
}

function formatSigned(value: number) {
  const abs = Math.abs(value).toLocaleString();
  return `${value < 0 ? "−" : "+"}${abs}`;
}
