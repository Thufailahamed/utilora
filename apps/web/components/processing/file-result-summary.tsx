import type { ReactNode } from "react";
import { Badge } from "@/components/ui/primitives";
import { formatBytes } from "@/lib/format";
import { SizeDelta } from "./progress";

export type OutputFileInfo = {
  fileId?: string;
  filename: string;
  mime: string;
  format: string;
  size: number;
};

export function FileResultSummary({
  file,
  originalSize,
  children,
}: {
  file: OutputFileInfo;
  originalSize?: number;
  children?: ReactNode;
}) {
  return (
    <div className="processing-result-summary">
      <div className="processing-result-file">
        <div>
          <span className="eyebrow">Output file</span>
          <strong>{file.filename}</strong>
          <span className="muted small">
            {file.format.toUpperCase()} · {file.mime}
          </span>
        </div>
        <div className="processing-result-meta">
          {originalSize !== undefined && (
            <Badge tone="neutral">Original {formatBytes(originalSize)}</Badge>
          )}
          <Badge tone="accent">Result {formatBytes(file.size)}</Badge>
          {originalSize !== undefined && (
            <SizeDelta originalSize={originalSize} resultSize={file.size} />
          )}
        </div>
      </div>
      {children}
    </div>
  );
}
