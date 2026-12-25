import { useEffect, useState, type ReactNode } from "react";
import { CheckCircle2 } from "lucide-react";
import { Badge, Callout } from "@/components/ui/primitives";
import { CopyButton } from "@/components/ui/copy-button";
import { formatBytes } from "@/lib/format";
import { unitNames } from "@/lib/unit-names";
import { asRecord, formatNumber } from "./result-export";
import {
  BeforeAfterPreview,
  FilePreview,
  ImagePreview,
  PdfPreview,
} from "@/components/processing/file-preview";
import { ImageCompareResultView } from "@/components/processing/image-workspace";
import { FileResultSummary } from "@/components/processing/file-result-summary";

export type ResultFile = {
  bytes: Uint8Array;
  name: string;
  mime: string;
  format?: string;
};
export type ResultFiles = Record<string, ResultFile>;

function bytesFrom(value: unknown): Uint8Array | null {
  if (value instanceof Uint8Array) return value;
  if (Array.isArray(value) && value.every((item) => typeof item === "number"))
    return Uint8Array.from(value as number[]);
  return null;
}

function outputFileBytes(
  data: Record<string, unknown>,
  files?: ResultFiles,
): { bytes: Uint8Array; file?: ResultFile } | null {
  const direct = bytesFrom(data.bytes);
  if (direct) {
    const file = files?.output ?? {
      bytes: direct,
      name: String(data.filename ?? "result"),
      mime: String(data.mime ?? "application/octet-stream"),
      format: String(data.format ?? ""),
    };
    return { bytes: direct, file };
  }
  const fileId = typeof data.fileId === "string" ? data.fileId : "";
  const stored =
    files?.output ?? (fileId ? files?.[fileId] : undefined) ?? undefined;
  if (stored) return { bytes: stored.bytes, file: stored };
  return null;
}

function inputFileBytes(
  inputs: Record<string, unknown>,
  files?: ResultFiles,
): ResultFile | null {
  if (files?.input) return files.input;
  const bytes = bytesFrom(inputs.bytes);
  if (!bytes) return null;
  return {
    bytes,
    name: inputs.name ? String(inputs.name) : "input file",
    mime: "application/octet-stream",
  };
}

function pageList(value: unknown) {
  return Array.isArray(value) ? value.map(Number).filter(Number.isFinite) : [];
}

function pagesLabel(pages: number[]) {
  if (pages.length === 0) return "—";
  if (pages.length <= 12) return pages.join(", ");
  return `${pages.slice(0, 12).join(", ")} +${pages.length - 12} more`;
}

function splitDiffLines(text: string) {
  const segments = text.split("\n");
  if (segments.length > 1 && segments[segments.length - 1] === "")
    segments.pop();
  return segments;
}

function hexPreview(bytes: number[]) {
  const lines: string[] = [];
  for (let offset = 0; offset < bytes.length; offset += 16) {
    const row = bytes.slice(offset, offset + 16);
    const hex = row.map((byte) => byte.toString(16).padStart(2, "0")).join(" ");
    const ascii = row
      .map((byte) =>
        byte >= 32 && byte <= 126 ? String.fromCharCode(byte) : ".",
      )
      .join("");
    lines.push(
      `${offset.toString(16).padStart(4, "0")}  ${hex.padEnd(47, " ")}  ${ascii}`,
    );
  }
  return lines.join("\n");
}

function Metric({
  label,
  value,
  note,
}: {
  label: string;
  value: string;
  note?: string;
}) {
  return (
    <div className="metric-card">
      <span>{label}</span>
      <strong>{value}</strong>
      {note && <small>{note}</small>}
    </div>
  );
}

function humanizeKey(key: string) {
  return key
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/^./, (char) => char.toUpperCase());
}

type CalculatorUiMeta = {
  outputs: {
    key: string;
    label: string;
    kind: string;
    unit?: string;
    format?: "currency" | "percent" | "plain";
    chart?: boolean;
  }[];
  formula?: string;
  assumptions?: string[];
  currencyField?: string;
  finance?: boolean;
};

const CALCULATOR_LIST_DISPLAY_LIMIT = 200;

function formatCalculatorValue(
  value: unknown,
  kind?: string,
  unit?: string,
  format?: "currency" | "percent" | "plain",
  currency = "USD",
): string {
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (typeof value === "number") {
    if (format === "currency") {
      try {
        return new Intl.NumberFormat("en-US", {
          style: "currency",
          currency,
          maximumFractionDigits: currency === "JPY" ? 0 : 2,
          minimumFractionDigits: currency === "JPY" ? 0 : 2,
        }).format(value);
      } catch {
        return `${currency} ${formatNumber(value)}`;
      }
    }
    if (format === "percent") return `${formatNumber(value)}%`;
    const formatted = formatNumber(value);
    return unit ? `${formatted} ${unit}` : formatted;
  }
  if (Array.isArray(value)) {
    if (value.every((item) => typeof item === "number")) {
      const shown = value.slice(0, CALCULATOR_LIST_DISPLAY_LIMIT);
      const suffix =
        value.length > shown.length
          ? ` … (${formatNumber(value.length - shown.length)} more)`
          : "";
      return (
        shown.map((item) => formatNumber(Number(item))).join(", ") + suffix
      );
    }
    return value.map(String).join("\n");
  }
  if (kind === "boolean") return value ? "Yes" : "No";
  return String(value ?? "—");
}

function CalculatorResult({
  data,
  calculator,
  inputs,
}: {
  data: Record<string, unknown>;
  calculator?: CalculatorUiMeta;
  inputs?: Record<string, unknown>;
}) {
  const outputs: CalculatorUiMeta["outputs"] =
    calculator?.outputs ??
    Object.keys(data).map((key) => ({
      key,
      label: humanizeKey(key),
      kind: "text",
    }));
  const currency =
    calculator?.currencyField && inputs
      ? String(inputs[calculator.currencyField] ?? "USD")
      : "USD";
  const visible = outputs.filter((output) => !output.chart);
  const [primary, ...rest] = visible;
  return (
    <div className="result-display">
      {primary ? (
        <div className="result-hero">
          <span className="result-hero-label">{primary.label}</span>
          <span className="result-hero-value">
            {formatCalculatorValue(
              data[primary.key],
              primary.kind,
              primary.unit,
              primary.format,
              currency,
            )}
          </span>
          {calculator?.formula ? (
            <span className="result-hero-note">{calculator.formula}</span>
          ) : null}
        </div>
      ) : null}
      {rest.length > 0 ? (
        <div className="metric-grid" style={{ marginTop: 16 }}>
          {rest.map((output) => {
            const value = data[output.key];
            const text = formatCalculatorValue(
              value,
              output.kind,
              output.unit,
              output.format,
              currency,
            );
            return Array.isArray(value) && text.includes("\n") ? (
              <div
                className="metric-card"
                key={output.key}
                style={{ gridColumn: "1 / -1" }}
              >
                <span>{output.label}</span>
                <pre
                  className="code-output"
                  tabIndex={0}
                  style={{ marginTop: 6 }}
                >
                  {text}
                </pre>
              </div>
            ) : (
              <Metric key={output.key} label={output.label} value={text} />
            );
          })}
        </div>
      ) : null}
      {calculator?.assumptions && calculator.assumptions.length > 0 ? (
        <details className="image-result-details" style={{ marginTop: 12 }}>
          <summary>Assumptions</summary>
          <ul className="stack-sm" style={{ marginTop: 8 }}>
            {calculator.assumptions.map((assumption, index) => (
              <li className="small" key={index}>
                {assumption}
              </li>
            ))}
          </ul>
        </details>
      ) : null}
    </div>
  );
}

const PDF_RESULT_HIDDEN_KEYS = new Set([
  "fileId",
  "bytes",
  "filename",
  "mime",
  "format",
  "size",
  "originalSize",
  "warnings",
  "attempts",
  "groups",
  "metadata",
  "cropBoxes",
  "appliedFields",
  "warning",
  "pages",
  "repairs",
  "permissions",
  "pdfBytes",
]);

function formatMetricValue(key: string, value: unknown): string {
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (typeof value === "number") {
    if (key === "reduction") return `${(value * 100).toFixed(1)}%`;
    if (/size|bytes/i.test(key)) return formatBytes(value);
    if (key === "dpi") return `${formatNumber(value)} DPI`;
    if (/confidence/i.test(key)) return `${formatNumber(value, 1)}%`;
    return formatNumber(value, 3);
  }
  return String(value);
}

function PdfWarnings({ warnings }: { warnings: unknown }) {
  if (!Array.isArray(warnings) || warnings.length === 0) return null;
  return (
    <div style={{ marginTop: 12 }}>
      <Callout title="Notes and limitations">
        <ul>
          {warnings.map((warning, index) => (
            <li key={index}>{String(warning)}</li>
          ))}
        </ul>
      </Callout>
    </div>
  );
}

function PdfResultMetrics({
  data,
  exclude = [],
}: {
  data: Record<string, unknown>;
  exclude?: string[];
}) {
  const skip = new Set([...PDF_RESULT_HIDDEN_KEYS, ...exclude]);
  const metrics = Object.entries(data)
    .filter(([key, value]) => {
      if (skip.has(key)) return false;
      if (typeof value === "number") return Number.isFinite(value);
      if (typeof value === "boolean") return true;
      if (typeof value === "string")
        return value.length > 0 && value.length <= 120;
      return false;
    })
    .slice(0, 10);
  if (metrics.length === 0) return null;
  return (
    <div className="metric-grid metric-grid-3" style={{ marginTop: 12 }}>
      {metrics.map(([key, value]) => (
        <Metric
          key={key}
          label={humanizeKey(key)}
          value={formatMetricValue(key, value)}
        />
      ))}
    </div>
  );
}

function PdfSourcePreviews({ files }: { files?: ResultFiles }) {
  const a = files?.["input-0"];
  const b = files?.["input-1"];
  if (!a && !b) return null;
  return (
    <div className="pdf-compare-result-previews">
      {[a, b].map((source, index) =>
        source ? (
          <div key={index} style={{ minWidth: 0 }}>
            <p className="eyebrow" style={{ marginBottom: 6 }}>
              Document {index === 0 ? "A · Original" : "B · Revision"} ·{" "}
              {source.name}
            </p>
            <PdfPreview
              bytes={source.bytes}
              name={source.name}
              pageCount={1}
              initialPage={1}
            />
          </div>
        ) : null,
      )}
    </div>
  );
}

function PdfCompareResult({
  data,
  files,
}: {
  data: Record<string, unknown>;
  files?: ResultFiles;
}) {
  const fileOut = outputFileBytes(data, files);
  const metadata = Array.isArray(data.metadata)
    ? (data.metadata as {
        field: string;
        a: string | null;
        b: string | null;
        changed: boolean;
      }[])
    : [];
  const pages = Array.isArray(data.pages)
    ? (data.pages as {
        page: number;
        inA: boolean;
        inB: boolean;
        textEqual: boolean | null;
        visualDifference: number | null;
        addedLines: string[];
        removedLines: string[];
        dimensionsDiffer: boolean;
      }[])
    : [];
  return (
    <div className="result-display">
      {fileOut && (
        <FileResultSummary
          file={{
            fileId: typeof data.fileId === "string" ? data.fileId : undefined,
            filename: String(data.filename ?? "pdf-comparison-report.zip"),
            mime: String(data.mime ?? "application/zip"),
            format: String(data.format ?? "zip"),
            size: Number(data.size ?? 0),
          }}
          originalSize={Number(data.size ?? 0)}
        />
      )}
      <div className="row" style={{ marginTop: 12, flexWrap: "wrap" }}>
        <Badge tone={data.pageCountEqual ? "success" : "warning"}>
          Pages: {formatNumber(Number(data.pageCountA))} vs{" "}
          {formatNumber(Number(data.pageCountB))}
        </Badge>
        <Badge tone={data.identicalText ? "success" : "warning"}>
          {data.identicalText ? "Extracted text matches" : "Text differs"}
        </Badge>
        <Badge tone={data.identicalVisual ? "success" : "warning"}>
          {data.visualUnavailable
            ? "Visual comparison unavailable"
            : data.identicalVisual
              ? "Rendered pages match"
              : "Visual differences found"}
        </Badge>
        <Badge tone="neutral">
          {formatNumber(pageList(data.changedPages).length)} changed page(s)
        </Badge>
      </div>
      <div className="metric-grid metric-grid-3" style={{ marginTop: 12 }}>
        <Metric
          label="Changed pages"
          value={pagesLabel(pageList(data.changedPages))}
        />
        <Metric
          label="Added pages (only in B)"
          value={pagesLabel(pageList(data.addedPages))}
        />
        <Metric
          label="Removed pages (only in A)"
          value={pagesLabel(pageList(data.removedPages))}
        />
        <Metric
          label="Text differences on pages"
          value={pagesLabel(pageList(data.textDifferentPages))}
        />
        <Metric
          label="Visual differences on pages"
          value={pagesLabel(pageList(data.visuallyDifferentPages))}
        />
        <Metric
          label="Diff images in report"
          value={formatNumber(Number(data.diffImagesIncluded ?? 0))}
        />
      </div>
      <PdfSourcePreviews files={files} />
      {metadata.length > 0 && (
        <div
          className="table-wrap"
          tabIndex={0}
          role="region"
          aria-label="Scrollable metadata comparison table"
          style={{ marginTop: 12 }}
        >
          <table className="data-table">
            <thead>
              <tr>
                <th>Field</th>
                <th>Document A</th>
                <th>Document B</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {metadata.map((item) => (
                <tr key={item.field}>
                  <td>{humanizeKey(item.field)}</td>
                  <td>{item.a ?? "—"}</td>
                  <td>{item.b ?? "—"}</td>
                  <td>{item.changed ? "Changed" : "Same"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {pages.filter((page) => page.inA && page.inB).length > 0 && (
        <div
          className="table-wrap"
          tabIndex={0}
          role="region"
          aria-label="Scrollable page comparison table"
          style={{ marginTop: 12 }}
        >
          <table className="data-table">
            <thead>
              <tr>
                <th>Page</th>
                <th>Text</th>
                <th>Visual difference</th>
                <th>Details</th>
              </tr>
            </thead>
            <tbody>
              {pages.map((page) => (
                <tr key={page.page}>
                  <td>{page.page}</td>
                  <td>
                    {!page.inA
                      ? "Added in B"
                      : !page.inB
                        ? "Removed from A"
                        : page.textEqual === null
                          ? "Not compared"
                          : page.textEqual
                            ? "Same"
                            : "Changed"}
                  </td>
                  <td>
                    {page.visualDifference === null
                      ? "Not compared"
                      : `${(page.visualDifference * 100).toFixed(2)}%`}
                    {page.dimensionsDiffer ? " · size differs" : ""}
                  </td>
                  <td>
                    {(page.removedLines ?? []).length > 0 && (
                      <div>
                        − {page.removedLines.slice(0, 3).join(" | ")}
                        {page.removedLines.length > 3 ? " …" : ""}
                      </div>
                    )}
                    {(page.addedLines ?? []).length > 0 && (
                      <div>
                        + {page.addedLines.slice(0, 3).join(" | ")}
                        {page.addedLines.length > 3 ? " …" : ""}
                      </div>
                    )}
                    {(page.removedLines ?? []).length === 0 &&
                      (page.addedLines ?? []).length === 0 &&
                      "No text line changes"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <PdfWarnings warnings={data.warnings} />
    </div>
  );
}

function PdfGenericResult({
  toolId,
  data,
  files,
}: {
  toolId: string;
  data: Record<string, unknown>;
  files?: ResultFiles;
}) {
  if (toolId === "pdf_compare")
    return <PdfCompareResult data={data} files={files} />;
  const fileOut = outputFileBytes(data, files);
  const warnings = data.warnings;
  const attempts = Array.isArray(data.attempts)
    ? (data.attempts as {
        strategy: string;
        quality: number;
        maxDimension?: number;
        dpi?: number;
        size: number;
      }[])
    : [];
  const groups = Array.isArray(data.groups)
    ? (data.groups as { name: string; pages: number[] }[])
    : [];
  const repairs = Array.isArray(data.repairs) ? data.repairs.map(String) : [];
  const text = typeof data.text === "string" ? data.text : null;
  const isTextTool = toolId === "pdf_to_text";
  return (
    <div className="result-display">
      {fileOut && (
        <FileResultSummary
          file={{
            fileId: typeof data.fileId === "string" ? data.fileId : undefined,
            filename: String(data.filename ?? fileOut.file?.name ?? "result"),
            mime: String(
              data.mime ?? fileOut.file?.mime ?? "application/octet-stream",
            ),
            format: String(data.format ?? fileOut.file?.format ?? ""),
            size: Number(data.size ?? fileOut.bytes.length),
          }}
          originalSize={Number(
            data.originalSize ?? data.size ?? fileOut.bytes.length,
          )}
        />
      )}
      {toolId === "pdf_compress" && (
        <div className="metric-grid metric-grid-3" style={{ marginTop: 12 }}>
          <Metric
            label="Original size"
            value={formatBytes(Number(data.originalSize ?? 0))}
          />
          <Metric
            label="Compressed size"
            value={formatBytes(Number(data.resultSize ?? data.size ?? 0))}
          />
          <Metric
            label="Size reduction"
            value={`${(Number(data.reduction ?? 0) * 100).toFixed(1)}%`}
            note={
              data.keptOriginal
                ? "Original returned — no smaller result"
                : `Saved ${formatBytes(Number(data.savedBytes ?? 0))}`
            }
          />
          <Metric
            label="Images optimized"
            value={formatNumber(Number(data.imagesOptimized ?? 0))}
          />
          <Metric
            label="Images downsampled"
            value={formatNumber(Number(data.imagesResampled ?? 0))}
          />
          <Metric label="Strategy" value={String(data.strategy ?? "none")} />
        </div>
      )}
      {toolId === "pdf_compress_to_size" && (
        <div className="metric-grid metric-grid-3" style={{ marginTop: 12 }}>
          <Metric
            label="Target size"
            value={formatBytes(Number(data.targetBytes ?? 0))}
          />
          <Metric
            label="Actual size"
            value={formatBytes(Number(data.resultSize ?? data.size ?? 0))}
          />
          <Metric
            label="Target met"
            value={data.targetMet ? "Yes" : "No — closest result"}
            note={`${formatNumber(attempts.length)} bounded attempt(s)`}
          />
          <Metric
            label="Original size"
            value={formatBytes(Number(data.originalSize ?? 0))}
          />
          <Metric
            label="Strategy used"
            value={String(data.strategyUsed ?? "none")}
          />
          <Metric
            label="Rasterized"
            value={data.rasterized ? "Yes — image-only output" : "No"}
          />
        </div>
      )}
      {toolId !== "pdf_compress" &&
        toolId !== "pdf_compress_to_size" &&
        toolId !== "pdf_compare" && <PdfResultMetrics data={data} />}
      {fileOut && groups.length > 0 && (
        <div
          className="table-wrap"
          tabIndex={0}
          role="region"
          aria-label="Scrollable output group table"
          style={{ marginTop: 12 }}
        >
          <table className="data-table">
            <thead>
              <tr>
                <th>Output file</th>
                <th>Pages</th>
              </tr>
            </thead>
            <tbody>
              {groups.map((group, index) => (
                <tr key={`${group.name}-${index}`}>
                  <td>{group.name}</td>
                  <td>{pagesLabel(group.pages)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {attempts.length > 0 && (
        <div
          className="table-wrap"
          tabIndex={0}
          role="region"
          aria-label="Scrollable compression attempt table"
          style={{ marginTop: 12 }}
        >
          <table className="data-table">
            <thead>
              <tr>
                <th>Attempt</th>
                <th>Strategy</th>
                <th>Settings</th>
                <th>Output size</th>
              </tr>
            </thead>
            <tbody>
              {attempts.map((attempt, index) => (
                <tr key={index}>
                  <td>{index + 1}</td>
                  <td>{attempt.strategy}</td>
                  <td>
                    quality {formatNumber(attempt.quality)}
                    {attempt.dpi ? ` · ${attempt.dpi} DPI` : ""}
                    {attempt.maxDimension
                      ? ` · max ${attempt.maxDimension}px`
                      : ""}
                  </td>
                  <td>{formatBytes(attempt.size)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {repairs.length > 0 && (
        <Callout title="Recovery steps applied">
          <ul>
            {repairs.map((repair, index) => (
              <li key={index}>{repair}</li>
            ))}
          </ul>
        </Callout>
      )}
      {fileOut && String(data.format ?? data.mime ?? "").includes("pdf") && (
        <div style={{ marginTop: 12 }}>
          <PdfPreview
            bytes={fileOut.bytes}
            name={String(data.filename ?? fileOut.file?.name ?? "result.pdf")}
            pageCount={Math.max(1, Number(data.pageCount) || 1)}
          />
        </div>
      )}
      {fileOut &&
        !String(data.format ?? data.mime ?? "").includes("pdf") &&
        String(data.mime ?? "").startsWith("image/") && (
          <div style={{ marginTop: 12 }}>
            <FilePreview
              bytes={fileOut.bytes}
              name={String(data.filename ?? fileOut.file?.name ?? "image")}
              mime={String(data.mime ?? "")}
              format={String(data.format ?? "")}
            />
          </div>
        )}
      {fileOut &&
        ["docx", "xlsx", "pptx", "zip"].includes(String(data.format ?? "")) && (
          <div style={{ marginTop: 12 }}>
            <FilePreview
              bytes={fileOut.bytes}
              name={String(data.filename ?? "result")}
              mime={String(data.mime ?? "")}
              format={String(data.format ?? "")}
            />
          </div>
        )}
      {text !== null && (
        <div style={{ marginTop: 12 }}>
          {isTextTool && data.likelyScanned === true && (
            <Callout title="Scanned PDF detected" tone="accent">
              Very little or no embedded text was found. Use OCR PDF to create a
              searchable text layer from scanned pages.
            </Callout>
          )}
          <div
            className="metric-grid metric-grid-3"
            style={{ marginTop: isTextTool ? 12 : 0 }}
          >
            <Metric
              label="Pages extracted"
              value={formatNumber(Number(data.pageCount ?? 0))}
            />
            <Metric
              label="Characters"
              value={formatNumber(Number(data.totalChars ?? text.length))}
            />
            {data.likelyScanned !== undefined && (
              <Metric
                label="Likely scanned"
                value={data.likelyScanned ? "Yes — run OCR" : "No"}
              />
            )}
            {data.averageConfidence !== undefined && (
              <Metric
                label="OCR confidence"
                value={`${formatNumber(Number(data.averageConfidence), 1)}%`}
              />
            )}
            {data.wordCount !== undefined && (
              <Metric
                label="OCR words"
                value={formatNumber(Number(data.wordCount))}
              />
            )}
          </div>
          <pre
            className="code-output"
            tabIndex={0}
            aria-label="Extracted text preview"
            style={{ marginTop: 12 }}
          >
            {text || "No extractable text was found."}
          </pre>
        </div>
      )}
      <PdfWarnings warnings={warnings} />
    </div>
  );
}

function ImageWarnings({ warnings }: { warnings: unknown }) {
  const list = Array.isArray(warnings)
    ? warnings.map(String).filter(Boolean)
    : [];
  if (!list.length) return null;
  return (
    <ul
      className="image-result-warnings"
      aria-label="Processing notes and warnings"
    >
      {list.map((warning, index) => (
        <li key={`${index}-${warning.slice(0, 24)}`}>{warning}</li>
      ))}
    </ul>
  );
}

function ImageResult({
  toolId,
  data,
  inputs,
  files,
}: {
  toolId: string;
  data: Record<string, unknown>;
  inputs: Record<string, unknown>;
  files?: ResultFiles;
}) {
  if (toolId === "image_inspector") {
    const exif = asRecord(data.exif);
    const gps = exif.gps ? asRecord(exif.gps) : null;
    const dpi = data.dpi ? asRecord(data.dpi) : null;
    const pngText = asRecord(data.pngText);
    const chunks = Array.isArray(data.chunks) ? data.chunks.map(String) : [];
    const exifRows: [string, unknown][] = [
      ["Camera make", exif.make],
      ["Camera model", exif.model],
      ["Lens", exif.lensModel],
      ["Software", exif.software],
      ["Date taken", exif.dateTimeOriginal ?? exif.dateTime],
      ["Exposure time", exif.exposureTime],
      ["Aperture", exif.fNumber ? `f/${String(exif.fNumber)}` : null],
      ["ISO", exif.iso],
      ["Focal length", exif.focalLength],
      ["Flash", exif.flash],
      ["Artist", exif.artist],
      ["Copyright", exif.copyright],
    ];
    const presentExif = exifRows.filter(
      ([, value]) => value !== null && value !== undefined && value !== "",
    );
    return (
      <div className="result-display">
        <div className="metric-grid metric-grid-3">
          <Metric
            label="Dimensions"
            value={`${formatNumber(Number(data.width))} × ${formatNumber(Number(data.height))} px`}
          />
          <Metric
            label="Format"
            value={String(data.format ?? "").toUpperCase()}
            note={String(data.mime ?? "")}
          />
          <Metric label="File size" value={formatBytes(Number(data.size))} />
          <Metric
            label="Color"
            value={String(data.colorSpace ?? "Unknown")}
            note={data.bitDepth ? `${String(data.bitDepth)}-bit` : undefined}
          />
          <Metric
            label="Channels"
            value={data.channels ? String(data.channels) : "—"}
            note={
              data.hasAlpha === true
                ? "Has alpha"
                : data.hasAlpha === false
                  ? "No alpha"
                  : "Alpha unknown"
            }
          />
          <Metric
            label="Orientation"
            value={`${formatNumber(Number(data.orientation) || 1)}`}
            note="EXIF orientation tag"
          />
          <Metric
            label="Frames"
            value={`${formatNumber(Number(data.frames) || 1)}${data.animated ? " · animated" : ""}`}
          />
          <Metric
            label="DPI"
            value={
              dpi
                ? `${formatNumber(Number(dpi.x), 2)} × ${formatNumber(Number(dpi.y), 2)}`
                : "Not present"
            }
            note={dpi ? String(dpi.source ?? "") : undefined}
          />
          <Metric
            label="Progressive"
            value={
              data.progressive === true
                ? "Yes"
                : data.progressive === false
                  ? "No"
                  : "Unknown"
            }
          />
        </div>
        {gps && (
          <div style={{ marginTop: 12 }}>
            <Callout
              title="GPS location is embedded in this file"
              tone="warning"
            >
              <p>
                {String(gps.raw ?? "")} ({formatNumber(Number(gps.latitude), 5)}
                , {formatNumber(Number(gps.longitude), 5)})
                {gps.altitude !== null && gps.altitude !== undefined
                  ? ` · altitude ${formatNumber(Number(gps.altitude), 1)} m`
                  : ""}
              </p>
              <p style={{ marginTop: 4 }}>
                Remove it before sharing publicly with{" "}
                <strong>Remove Image Metadata</strong>.
              </p>
            </Callout>
          </div>
        )}
        <div className="image-result-section">
          <p className="eyebrow">EXIF metadata</p>
          {exif.present ? (
            presentExif.length > 0 ? (
              <div
                className="table-wrap"
                tabIndex={0}
                role="region"
                aria-label="Scrollable EXIF metadata table"
              >
                <table className="data-table">
                  <tbody>
                    {presentExif.map(([label, value]) => (
                      <tr key={label}>
                        <th scope="row">{label}</th>
                        <td>{String(value)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="muted small">
                An EXIF block is present but contains no displayable camera
                fields.
              </p>
            )
          ) : (
            <p className="muted small">
              No EXIF metadata was found in this file.
            </p>
          )}
        </div>
        <div className="image-result-section">
          <p className="eyebrow">Profiles, text and chunks</p>
          <div className="chip-row">
            <Badge tone={data.embeddedThumbnail ? "warning" : "neutral"}>
              Embedded thumbnail: {data.embeddedThumbnail ? "present" : "none"}
            </Badge>
            <Badge
              tone={asRecord(data.iccProfile).present ? "neutral" : "neutral"}
            >
              ICC profile:{" "}
              {asRecord(data.iccProfile).present
                ? `present (${formatNumber(Number(asRecord(data.iccProfile).bytes))} bytes)`
                : "none"}
            </Badge>
            <Badge tone={data.xmp ? "neutral" : "neutral"}>
              XMP:{" "}
              {data.xmp
                ? `present (${formatNumber(Number(asRecord(data.xmp).bytes))} bytes)`
                : "none"}
            </Badge>
            <Badge tone={data.iptc ? "neutral" : "neutral"}>
              IPTC: {data.iptc ? "present" : "none"}
            </Badge>
          </div>
          {Object.keys(pngText).length > 0 && (
            <div
              className="table-wrap"
              tabIndex={0}
              role="region"
              aria-label="Scrollable text metadata table"
              style={{ marginTop: 10 }}
            >
              <table className="data-table">
                <tbody>
                  {Object.entries(pngText).map(([key, value]) => (
                    <tr key={key}>
                      <th scope="row">{key}</th>
                      <td style={{ whiteSpace: "pre-wrap" }}>
                        {String(value)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {chunks.length > 0 && (
            <p
              className="muted small"
              style={{ marginTop: 8, wordBreak: "break-word" }}
            >
              Structural markers: {chunks.slice(0, 32).join(", ")}
              {chunks.length > 32 ? ` +${chunks.length - 32} more` : ""}
            </p>
          )}
        </div>
        <ImageWarnings warnings={data.warnings} />
        <p className="muted small" style={{ marginTop: 8 }}>
          Only metadata actually present in the file is displayed. Parsed
          locally — nothing was uploaded.
        </p>
      </div>
    );
  }

  if (toolId === "image_palette") {
    const palette = Array.isArray(data.palette)
      ? (data.palette as Record<string, unknown>[])
      : [];
    return (
      <div className="result-display">
        <div className="metric-grid metric-grid-3">
          <Metric label="Colors" value={formatNumber(palette.length)} />
          <Metric
            label="Source dimensions"
            value={`${formatNumber(Number(data.width))} × ${formatNumber(Number(data.height))} px`}
          />
          <Metric
            label="Ignored transparent px"
            value={formatNumber(Number(data.ignoredPixels) || 0)}
          />
        </div>
        {palette.length === 0 ? (
          <Callout title="No opaque colors found" tone="warning">
            <p>
              The image contains no opaque pixels above the transparency
              threshold.
            </p>
          </Callout>
        ) : (
          <div className="palette-grid" style={{ marginTop: 12 }}>
            {palette.map((color) => (
              <div className="palette-swatch" key={String(color.hex)}>
                <span
                  className="palette-chip"
                  style={{ background: String(color.hex) }}
                  aria-hidden="true"
                />
                <div className="palette-meta">
                  <strong>{String(color.hex).toUpperCase()}</strong>
                  <span className="muted small">
                    {Number(color.percentage).toFixed(1)}% · rgb(
                    {(color.rgb as number[])?.join(", ")})
                  </span>
                  <span className="muted small">
                    hsl({(color.hsl as number[])?.join(", ")})
                  </span>
                </div>
                <CopyButton
                  text={String(color.hex)}
                  label="Copy"
                  ariaLabel={`Copy ${String(color.hex)}`}
                  className="button button-secondary button-small"
                />
              </div>
            ))}
          </div>
        )}
        <div className="image-result-section">
          <p className="eyebrow">CSS custom properties</p>
          <pre className="code-output" tabIndex={0}>
            {String(data.css ?? "")}
          </pre>
        </div>
        <details className="image-result-details">
          <summary>JSON palette export</summary>
          <pre className="code-output" tabIndex={0}>
            {String(data.json ?? "")}
          </pre>
        </details>
        <ImageWarnings warnings={data.warnings} />
      </div>
    );
  }

  if (toolId === "image_ocr") {
    const text = String(data.text ?? "");
    const osd = asRecord(data.osd);
    const osdRequested = osd.requested === true;
    const osdAvailable = osd.available === true;
    const rotated = Number(osd.rotatedDegrees ?? 0);
    const orientation = osd.orientationDegrees;
    const script = typeof osd.script === "string" ? osd.script : null;
    const orientationConfidence =
      typeof osd.orientationConfidence === "number"
        ? `${formatNumber(osd.orientationConfidence, 1)}%`
        : null;
    return (
      <div className="result-display">
        <div className="metric-grid metric-grid-3">
          <Metric
            label="Language"
            value={String(data.languageName ?? data.language ?? "Unknown")}
          />
          <Metric
            label="Confidence"
            value={`${formatNumber(Number(data.confidence), 1)}%`}
          />
          <Metric
            label="Words"
            value={formatNumber(Number(data.wordCount) || 0)}
          />
          <Metric
            label="Lines"
            value={formatNumber(Number(data.lineCount) || 0)}
          />
          <Metric
            label="Image dimensions"
            value={`${formatNumber(Number(data.width))} × ${formatNumber(Number(data.height))} px`}
          />
          <Metric
            label="Preprocessing"
            value={String(data.preprocess ?? "grayscale")}
          />
          {osdRequested && (
            <Metric
              label="OSD orientation"
              value={
                osdAvailable
                  ? orientation === null || orientation === undefined
                    ? "Unclear"
                    : rotated > 0
                      ? `Rotated ${rotated}° CLOCKWISE`
                      : "Upright (0°)"
                  : "Unavailable"
              }
              note={
                orientationConfidence
                  ? `Confidence ${orientationConfidence}`
                  : undefined
              }
            />
          )}
        </div>
        {osdRequested && (
          <p className="muted small" style={{ marginTop: 10 }}>
            {osdAvailable
              ? `Orientation and script detection ran locally${
                  script ? ` · suggested script: ${script}` : ""
                }${typeof osd.scriptConfidence === "number" ? ` (${formatNumber(osd.scriptConfidence, 1)}% confidence)` : ""}. ${String(osd.note ?? "")}`
              : String(
                  osd.note ??
                    "OSD was unavailable; OCR ran on the original orientation.",
                )}
          </p>
        )}
        {text ? (
          <pre
            className="code-output"
            style={{ marginTop: 12, whiteSpace: "pre-wrap" }}
          >
            {text}
          </pre>
        ) : (
          <div style={{ marginTop: 12 }}>
            <Callout title="No text recognized" tone="warning">
              <p>
                Try a sharper, higher-resolution, upright crop, choose the
                correct language or high-contrast preprocessing, then run OCR
                again.
              </p>
            </Callout>
          </div>
        )}
        <ImageWarnings warnings={data.warnings} />
        <p className="muted small" style={{ marginTop: 8 }}>
          OCR uses the locally loaded language and OSD models from same-origin
          assets. Proofread extracted text before relying on it.
        </p>
      </div>
    );
  }

  if (toolId === "image_to_base64") {
    return (
      <div className="result-display">
        <div className="metric-grid metric-grid-3">
          <Metric
            label="Dimensions"
            value={`${formatNumber(Number(data.width))} × ${formatNumber(Number(data.height))} px`}
          />
          <Metric
            label="Format"
            value={String(data.format ?? "").toUpperCase()}
            note={String(data.mime ?? "")}
          />
          <Metric
            label="Original size"
            value={formatBytes(Number(data.size))}
          />
        </div>
        <div className="image-result-section">
          <p className="eyebrow">Data URL</p>
          <pre
            className="code-output"
            style={{ whiteSpace: "pre-wrap", wordBreak: "break-all" }}
          >
            {String(data.dataUrl ?? "")}
          </pre>
        </div>
        <details className="image-result-details">
          <summary>Raw Base64 string</summary>
          <pre
            className="code-output"
            style={{ whiteSpace: "pre-wrap", wordBreak: "break-all" }}
          >
            {String(data.base64 ?? "")}
          </pre>
        </details>
        <p className="muted small" style={{ marginTop: 8 }}>
          Encoded byte-for-byte. Existing EXIF/GPS metadata inside the image
          remains in the Base64 payload.
        </p>
      </div>
    );
  }

  if (toolId === "image_compare") {
    const fileOut = outputFileBytes(data, files);
    const inputA = files?.["input-0"];
    const inputB = files?.["input-1"];
    const exact = data.exactPixelMatch === true;
    return (
      <div className="result-display">
        {fileOut && (
          <FileResultSummary
            file={{
              fileId: typeof data.fileId === "string" ? data.fileId : undefined,
              filename: String(data.filename ?? "image-difference.png"),
              mime: String(data.mime ?? "image/png"),
              format: "png",
              size: Number(data.size ?? fileOut.bytes.length),
            }}
            originalSize={Number(
              data.originalSize ??
                (inputA?.bytes.length ?? 0) + (inputB?.bytes.length ?? 0),
            )}
          />
        )}
        <div className="metric-grid metric-grid-3" style={{ marginTop: 12 }}>
          <Metric
            label="Changed pixels"
            value={`${formatNumber(Number(data.changedPixels) || 0)} (${formatNumber(Number(data.changedPercent) || 0, 2)}%)`}
          />
          <Metric
            label="Pixel similarity"
            value={`${formatNumber(Number(data.similarityPercent) || 0, 2)}%`}
            note="From mean absolute error — not semantic equality"
          />
          <Metric
            label="Exact RGBA match"
            value={exact ? "Yes" : "No"}
            note={
              exact
                ? "Every byte in overlapping canvas is identical"
                : `Max channel diff ${formatNumber(Number(data.maxChannelDifference) || 0)}`
            }
          />
          <Metric
            label="Mean absolute error"
            value={`${formatNumber(Number(data.meanAbsoluteError) || 0, 2)} / 255`}
          />
          <Metric
            label="Image A"
            value={`${formatNumber(Number(data.widthA))} × ${formatNumber(Number(data.heightA))} px`}
          />
          <Metric
            label="Image B"
            value={`${formatNumber(Number(data.widthB))} × ${formatNumber(Number(data.heightB))} px`}
          />
        </div>
        {inputA && inputB && fileOut ? (
          <div style={{ marginTop: 12 }}>
            <ImageCompareResultView
              before={{
                bytes: inputA.bytes,
                name: inputA.name,
                mime: inputA.mime,
              }}
              after={{
                bytes: inputB.bytes,
                name: inputB.name,
                mime: inputB.mime,
              }}
              difference={{
                bytes: fileOut.bytes,
                name:
                  fileOut.file?.name ??
                  String(data.filename ?? "image-difference.png"),
                mime: fileOut.file?.mime ?? String(data.mime ?? "image/png"),
              }}
            />
          </div>
        ) : fileOut ? (
          <div style={{ marginTop: 12 }}>
            <FilePreview
              bytes={fileOut.bytes}
              name={
                fileOut.file?.name ??
                String(data.filename ?? "image-difference.png")
              }
              mime={fileOut.file?.mime ?? String(data.mime ?? "image/png")}
              format="png"
            />
          </div>
        ) : null}
        <ImageWarnings warnings={data.warnings} />
        <details className="image-result-details">
          <summary>Comparison report JSON</summary>
          <pre className="code-output" tabIndex={0}>
            {String(data.report ?? JSON.stringify(data, null, 2))}
          </pre>
        </details>
      </div>
    );
  }

  const fileOut = outputFileBytes(data, files);
  const input = inputFileBytes(inputs, files);
  const format = String(data.format ?? fileOut?.file?.format ?? "");
  const isZip = format === "zip";
  const entries = Array.isArray(data.entries)
    ? (data.entries as Record<string, unknown>[])
    : [];
  const attempts = Array.isArray(data.attempts)
    ? (data.attempts as Record<string, unknown>[])
    : [];
  const size = Number(data.size ?? fileOut?.bytes.length ?? 0);
  const originalSize = Number(data.originalSize ?? input?.bytes.length ?? 0);
  const reduction = originalSize > 0 ? 1 - size / originalSize : 0;
  const dimensionsShown = data.width !== undefined && data.height !== undefined;
  return (
    <div className="result-display">
      {fileOut && (
        <FileResultSummary
          file={{
            fileId: typeof data.fileId === "string" ? data.fileId : undefined,
            filename: String(data.filename ?? fileOut.file?.name ?? "result"),
            mime: String(
              data.mime ?? fileOut.file?.mime ?? "application/octet-stream",
            ),
            format: String(format || "file"),
            size,
          }}
          originalSize={originalSize || undefined}
        />
      )}
      {data.targetMet === false && (
        <div style={{ marginTop: 12 }}>
          <Callout title="Target size not reached" tone="warning">
            <p>
              The requested {formatBytes(Number(data.targetBytes) || 0)} target
              could not be reached within the quality and dimension constraints.
              The closest achievable result is {formatBytes(size)}.
            </p>
          </Callout>
        </div>
      )}
      {data.targetMet === true && data.targetBytes !== undefined && (
        <div style={{ marginTop: 12 }}>
          <Callout title="Target size reached" tone="accent">
            <p>
              Output {formatBytes(size)} meets the requested{" "}
              {formatBytes(Number(data.targetBytes))} target.
            </p>
          </Callout>
        </div>
      )}
      {!isZip && (
        <div className="metric-grid metric-grid-3" style={{ marginTop: 12 }}>
          {dimensionsShown && (
            <Metric
              label="Result dimensions"
              value={`${formatNumber(Number(data.width))} × ${formatNumber(Number(data.height))} px`}
            />
          )}
          {data.originalWidth !== undefined &&
            data.originalHeight !== undefined && (
              <Metric
                label="Original dimensions"
                value={`${formatNumber(Number(data.originalWidth))} × ${formatNumber(Number(data.originalHeight))} px`}
              />
            )}
          <Metric
            label="Format"
            value={String(format || "—").toUpperCase()}
            note={
              data.originalFormat
                ? `from ${String(data.originalFormat).toUpperCase()}`
                : undefined
            }
          />
          <Metric
            label="Actual size change"
            value={
              originalSize > 0
                ? `${reduction >= 0 ? "−" : "+"}${Math.abs(reduction * 100).toFixed(1)}%`
                : "—"
            }
            note={
              data.keptOriginal
                ? "Original file kept (smaller)"
                : "Measured output vs input"
            }
          />
          {data.finalQuality !== undefined && (
            <Metric
              label="Final quality"
              value={String(data.finalQuality)}
              note={`of min ${String(inputs.minQuality ?? "—")}`}
            />
          )}
          {data.attemptsUsed !== undefined && (
            <Metric
              label="Attempts used"
              value={`${formatNumber(Number(data.attemptsUsed))}`}
              note={`max ${String(inputs.maxIterations ?? "—")}`}
            />
          )}
          {data.method !== undefined && (
            <Metric label="Method" value={String(data.method)} />
          )}
          {data.decoder !== undefined && (
            <Metric label="Decoder" value={String(data.decoder)} />
          )}
          {data.model !== undefined && (
            <Metric label="Model" value={String(data.model)} />
          )}
          {data.aiUsed === false && (
            <Metric
              label="AI model"
              value="None"
              note="Classical interpolation / pixel processing"
            />
          )}
          {data.removedPercent !== undefined && (
            <Metric
              label="Background removed"
              value={`${formatNumber(Number(data.removedPercent), 1)}%`}
            />
          )}
          {data.scale !== undefined && (
            <Metric label="Scale factor" value={`${String(data.scale)}×`} />
          )}
          {data.degrees !== undefined && (
            <Metric
              label="Rotation"
              value={`${String(data.degrees)}° clockwise`}
            />
          )}
          {data.direction !== undefined && (
            <Metric label="Direction" value={String(data.direction)} />
          )}
          {data.ratio !== undefined && (
            <Metric
              label="Aspect ratio"
              value={String(data.ratio)}
              note={String(data.mode ?? "")}
            />
          )}
          {data.dpi !== undefined && (
            <Metric
              label="DPI metadata"
              value={`${String(data.dpi)} DPI`}
              note={
                data.pixelsChanged === false
                  ? "Pixel data unchanged"
                  : undefined
              }
            />
          )}
          {data.widthMm !== undefined && (
            <Metric
              label="Physical size"
              value={`${String(data.widthMm)} × ${String(data.heightMm)} mm`}
            />
          )}
          {data.country !== undefined && (
            <Metric
              label="Preset"
              value={`${String(data.country)} · ${String(data.document ?? "")}`}
            />
          )}
          {data.presetLabel !== undefined && (
            <Metric
              label="Preset"
              value={String(data.presetLabel)}
              note={
                data.presetVerifiedAt
                  ? `Verified ${String(data.presetVerifiedAt)}`
                  : undefined
              }
            />
          )}
          {data.layout !== undefined && (
            <Metric label="Layout" value={String(data.layout)} />
          )}
          {data.tileCount !== undefined && (
            <Metric
              label="Tiles"
              value={`${formatNumber(Number(data.tileCount))} · ${formatNumber(Number(data.tileSize ?? data.tileWidth ?? 0))} px`}
            />
          )}
          {data.copiesPlaced !== undefined && (
            <Metric
              label="Photos on sheet"
              value={`${formatNumber(Number(data.copiesPlaced))} (${String(data.sheetColumns)} × ${String(data.sheetRows)} grid)`}
            />
          )}
          {data.regionCount !== undefined && (
            <Metric
              label="Regions processed"
              value={formatNumber(Number(data.regionCount))}
            />
          )}
          {data.autoDetectedCount !== undefined &&
            Number(data.autoDetectedCount) > 0 && (
              <Metric
                label="Auto-detected regions"
                value={formatNumber(Number(data.autoDetectedCount))}
              />
            )}
          {data.method === "lossless-container" && (
            <Metric
              label="Metadata handling"
              value="Lossless container strip"
              note="Pixels untouched"
            />
          )}
          {data.orientationApplied === true && (
            <Metric label="EXIF orientation" value="Applied to pixels" />
          )}
        </div>
      )}
      {isZip && (
        <div className="metric-grid metric-grid-3" style={{ marginTop: 12 }}>
          <Metric
            label="Files in ZIP"
            value={formatNumber(
              Number(
                data.entryCount ??
                  entries.filter((entry) => entry.status !== "failed").length,
              ) || 0,
            )}
          />
          <Metric
            label="Input total"
            value={formatBytes(
              Number(data.totalOriginal ?? data.originalSize ?? 0),
            )}
          />
          <Metric label="ZIP size" value={formatBytes(size)} />
          {data.failedCount !== undefined && Number(data.failedCount) > 0 && (
            <Metric
              label="Failed files"
              value={formatNumber(Number(data.failedCount))}
            />
          )}
          {data.tileCount !== undefined && (
            <Metric
              label="Tiles"
              value={`${formatNumber(Number(data.tileCount))} × ${formatNumber(Number(data.tileWidth ?? data.tileSize ?? 0))} px`}
            />
          )}
          {data.copiesPlaced !== undefined && (
            <Metric
              label="Photos on sheet"
              value={formatNumber(Number(data.copiesPlaced))}
            />
          )}
        </div>
      )}
      {attempts.length > 0 && (
        <details className="image-result-details" open>
          <summary>Compression attempts ({attempts.length})</summary>
          <div
            className="table-wrap"
            tabIndex={0}
            role="region"
            aria-label="Scrollable compression attempts table"
          >
            <table className="data-table">
              <thead>
                <tr>
                  <th>#</th>
                  <th>Quality</th>
                  <th>Dimensions</th>
                  <th>Size</th>
                </tr>
              </thead>
              <tbody>
                {attempts.map((attempt, index) => (
                  <tr key={index}>
                    <td>
                      {formatNumber(Number(attempt.attempt ?? index + 1))}
                    </td>
                    <td>{formatNumber(Number(attempt.quality))}</td>
                    <td>{`${formatNumber(Number(attempt.width))} × ${formatNumber(Number(attempt.height))}`}</td>
                    <td>{formatBytes(Number(attempt.size))}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      )}
      {entries.length > 0 && !isZip && (
        <details className="image-result-details">
          <summary>Per-file results ({entries.length})</summary>
          <div
            className="table-wrap"
            tabIndex={0}
            role="region"
            aria-label="Scrollable per-file results table"
          >
            <table className="data-table">
              <thead>
                <tr>
                  <th>File</th>
                  <th>Status</th>
                  <th>Output</th>
                  <th>Size</th>
                </tr>
              </thead>
              <tbody>
                {entries.map((entry, index) => (
                  <tr key={index}>
                    <td>{String(entry.name ?? entry.filename ?? "file")}</td>
                    <td>
                      {String(entry.status ?? "completed")}
                      {entry.error ? ` — ${String(entry.error)}` : ""}
                    </td>
                    <td>{`${formatNumber(Number(entry.width) || 0)} × ${formatNumber(Number(entry.height) || 0)} px`}</td>
                    <td>{formatBytes(Number(entry.size) || 0)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      )}
      {isZip && entries.length > 0 && (
        <details className="image-result-details" open>
          <summary>Files in archive ({entries.length})</summary>
          <div
            className="table-wrap"
            tabIndex={0}
            role="region"
            aria-label="Scrollable archive entries table"
          >
            <table className="data-table">
              <thead>
                <tr>
                  <th>Source</th>
                  <th>Output</th>
                  <th>Status</th>
                  <th>Size</th>
                </tr>
              </thead>
              <tbody>
                {entries.map((entry, index) => (
                  <tr key={index}>
                    <td>{String(entry.name ?? entry.filename ?? "file")}</td>
                    <td>{String(entry.filename ?? "—")}</td>
                    <td>
                      {String(entry.status ?? "completed")}
                      {entry.error ? ` — ${String(entry.error)}` : ""}
                    </td>
                    <td>{formatBytes(Number(entry.size) || 0)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      )}
      {data.analysis !== undefined && (
        <div className="image-result-section">
          <p className="eyebrow">Auto-enhance analysis</p>
          <p className="muted small">
            Luminance percentiles {String(asRecord(data.analysis).low)}–
            {String(asRecord(data.analysis).high)}, average RGB{" "}
            {Array.isArray(asRecord(data.analysis).average)
              ? (asRecord(data.analysis).average as number[])
                  .map((value) => Math.round(value))
                  .join(", ")
              : "—"}
            , strength {String(asRecord(data.analysis).strength)}.
          </p>
        </div>
      )}
      {data.presetSource !== undefined &&
        typeof data.presetSource === "string" &&
        data.presetSource.startsWith("http") && (
          <p className="muted small" style={{ marginTop: 8 }}>
            Requirement source:{" "}
            <a
              href={String(data.presetSource)}
              target="_blank"
              rel="noreferrer noopener"
            >
              {String(data.presetSource)}
            </a>
            {data.presetVerifiedAt
              ? ` — verified ${String(data.presetVerifiedAt)}`
              : ""}
          </p>
        )}
      {data.presetNote !== undefined && (
        <p className="muted small" style={{ marginTop: 6 }}>
          {String(data.presetNote)}
        </p>
      )}
      {data.htmlSnippet !== undefined && (
        <details className="image-result-details">
          <summary>Favicon HTML snippet</summary>
          <pre className="code-output" tabIndex={0}>
            {String(data.htmlSnippet)}
          </pre>
        </details>
      )}
      {data.manifest !== undefined && (
        <details className="image-result-details">
          <summary>Web app manifest</summary>
          <pre className="code-output" tabIndex={0}>
            {String(data.manifest)}
          </pre>
        </details>
      )}
      {data.remaining !== undefined && (
        <div className="image-result-section">
          <p className="eyebrow">Remaining metadata check</p>
          <div className="chip-row">
            {Object.entries(asRecord(data.remaining)).map(([key, value]) => (
              <Badge key={key} tone={value ? "warning" : "success"}>
                {key.toUpperCase()}: {value ? "present" : "removed"}
              </Badge>
            ))}
          </div>
        </div>
      )}
      {data.icoEntries !== undefined && Array.isArray(data.icoEntries) && (
        <p className="muted small" style={{ marginTop: 8 }}>
          ICO entries:{" "}
          {(data.icoEntries as Record<string, unknown>[])
            .map((entry) => `${String(entry.size)}px ${String(entry.format)}`)
            .join(", ")}
          .
        </p>
      )}
      <ImageWarnings warnings={data.warnings} />
      {fileOut && !isZip && (
        <div style={{ marginTop: 12 }}>
          {input && input.format !== "zip" && input.format !== "svg" ? (
            <BeforeAfterPreview
              before={{
                bytes: input.bytes,
                name: input.name,
                mime: input.mime,
              }}
              after={{
                bytes: fileOut.bytes,
                name: String(data.filename ?? fileOut.file?.name ?? "result"),
                mime: String(data.mime ?? "image/png"),
              }}
            />
          ) : ["png", "jpeg", "webp", "gif", "bmp", "avif", "ico"].includes(
              format,
            ) ? (
            <ImagePreview
              bytes={fileOut.bytes}
              name={String(data.filename ?? fileOut.file?.name ?? "result")}
              mime={String(data.mime ?? "image/png")}
              compact
            />
          ) : (
            <FilePreview
              bytes={fileOut.bytes}
              name={String(data.filename ?? "result")}
              mime={String(data.mime ?? "")}
              format={format}
            />
          )}
        </div>
      )}
    </div>
  );
}

function SpeechPlayer({
  chunks,
  settings,
}: {
  chunks: string[];
  settings: Record<string, unknown>;
}) {
  const [supported, setSupported] = useState<boolean | null>(null);
  const [voices, setVoices] = useState<
    { name: string; lang: string; voiceURI: string }[]
  >([]);
  const [voiceUri, setVoiceUri] = useState("");
  const [speaking, setSpeaking] = useState(false);
  const [paused, setPaused] = useState(false);
  const lang = String(settings.lang ?? "en-US");
  const rate = Number(settings.rate ?? 1);
  const pitch = Number(settings.pitch ?? 1);
  const volume = Number(settings.volume ?? 1);

  useEffect(() => {
    const synth =
      typeof window !== "undefined" ? window.speechSynthesis : undefined;
    setSupported(Boolean(synth));
    if (!synth) return;
    const load = () =>
      setVoices(
        synth.getVoices().map((voice) => ({
          name: voice.name,
          lang: voice.lang,
          voiceURI: voice.voiceURI,
        })),
      );
    load();
    synth.addEventListener?.("voiceschanged", load);
    return () => synth.removeEventListener?.("voiceschanged", load);
  }, []);

  const language = lang.slice(0, 2).toLowerCase();
  const matching = voices.filter((voice) =>
    voice.lang.toLowerCase().startsWith(language),
  );
  const selectedVoice = voiceUri || matching[0]?.voiceURI || "";

  function speak() {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    const synth = window.speechSynthesis;
    synth.cancel();
    const voice = synth
      .getVoices()
      .find((item) => item.voiceURI === selectedVoice);
    chunks.forEach((chunk, index) => {
      const utterance = new SpeechSynthesisUtterance(chunk);
      utterance.lang = lang;
      utterance.rate = rate;
      utterance.pitch = pitch;
      utterance.volume = volume;
      if (voice) utterance.voice = voice;
      if (index === chunks.length - 1) {
        utterance.onend = () => {
          setSpeaking(false);
          setPaused(false);
        };
      }
      utterance.onerror = () => {
        setSpeaking(false);
        setPaused(false);
      };
      synth.speak(utterance);
    });
    setSpeaking(true);
    setPaused(false);
  }

  function pause() {
    window.speechSynthesis.pause();
    setPaused(true);
  }

  function resume() {
    window.speechSynthesis.resume();
    setPaused(false);
  }

  function stop() {
    window.speechSynthesis.cancel();
    setSpeaking(false);
    setPaused(false);
  }

  if (supported === false)
    return (
      <Callout title="Speech synthesis unavailable">
        This browser does not expose the SpeechSynthesis API. The SSML plan is
        still available below and can be used with another reader.
      </Callout>
    );

  return (
    <div className="stack-sm">
      <div className="row" style={{ flexWrap: "wrap", gap: 8 }}>
        <button
          type="button"
          className="button button-primary button-small"
          onClick={speak}
          disabled={supported === null || chunks.length === 0}
        >
          {speaking ? "Play again" : "Speak text"}
        </button>
        <button
          type="button"
          className="button button-secondary button-small"
          onClick={pause}
          disabled={!speaking || paused}
        >
          Pause
        </button>
        <button
          type="button"
          className="button button-secondary button-small"
          onClick={resume}
          disabled={!paused}
        >
          Resume
        </button>
        <button
          type="button"
          className="button button-ghost button-small"
          onClick={stop}
          disabled={!speaking && !paused}
        >
          Stop
        </button>
      </div>
      {matching.length > 0 ? (
        <div className="field">
          <label className="field-label" htmlFor="tts-voice">
            Voice
          </label>
          <select
            id="tts-voice"
            value={selectedVoice}
            onChange={(event) => setVoiceUri(event.target.value)}
          >
            {matching.map((voice) => (
              <option key={voice.voiceURI} value={voice.voiceURI}>
                {voice.name} ({voice.lang})
              </option>
            ))}
          </select>
        </div>
      ) : (
        <p className="muted small">
          No matching voices were reported for {lang}; the browser default is
          used. Voice availability varies by browser and operating system.
        </p>
      )}
      <p className="muted small">
        Playback uses your browser&apos;s built-in speech synthesis. No audio is
        uploaded or downloaded.
      </p>
    </div>
  );
}

function FileEntriesResult({
  entries,
  note,
}: {
  entries: Record<string, unknown>[];
  note?: string;
}) {
  const download = (entry: Record<string, unknown>) => {
    const raw = entry.bytes;
    const bytes =
      raw instanceof Uint8Array
        ? raw
        : Array.isArray(raw)
          ? Uint8Array.from(raw.map(Number))
          : null;
    if (!bytes) return;
    const name = String(entry.name ?? entry.filename ?? "file");
    const mime = String(entry.mime ?? "application/octet-stream");
    const url = URL.createObjectURL(
      new Blob([bytes as unknown as BlobPart], { type: mime }),
    );
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = name;
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  };
  const total = entries.reduce(
    (sum, entry) => sum + (Number(entry.size) || 0),
    0,
  );
  return (
    <div className="result-display">
      <div className="diff-summary">
        <Badge tone="neutral">{entries.length} files</Badge>
        <Badge tone="neutral">{formatBytes(total)} total</Badge>
      </div>
      {entries.length === 0 ? (
        <Callout title="No files">
          The archive produced no extractable files.
        </Callout>
      ) : (
        <ul
          className="stack-sm"
          style={{ marginTop: 12, listStyle: "none", padding: 0 }}
        >
          {entries.map((entry, index) => {
            const hasBytes =
              Array.isArray(entry.bytes) || entry.bytes instanceof Uint8Array;
            return (
              <li
                key={`${index}-${String(entry.name ?? "")}`}
                style={{
                  display: "flex",
                  gap: 10,
                  alignItems: "center",
                  justifyContent: "space-between",
                  flexWrap: "wrap",
                  border: "1px solid var(--line)",
                  borderRadius: 12,
                  padding: "8px 10px",
                }}
              >
                <span style={{ minWidth: 0, overflowWrap: "anywhere" }}>
                  <strong style={{ fontSize: 13 }}>
                    {String(
                      entry.name ?? entry.filename ?? `file-${index + 1}`,
                    )}
                  </strong>
                  <span className="muted small" style={{ display: "block" }}>
                    {formatBytes(Number(entry.size) || 0)}
                    {entry.format
                      ? ` · ${String(entry.format).toUpperCase()}`
                      : ""}
                    {entry.checksum
                      ? ` · ${String(entry.checksum).slice(0, 12)}…`
                      : ""}
                  </span>
                </span>
                <button
                  type="button"
                  className="button button-secondary button-small"
                  onClick={() => download(entry)}
                  disabled={!hasBytes}
                >
                  Download
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {note && <p className="muted small">{note}</p>}
    </div>
  );
}

export function ToolResultView(
  props: Parameters<typeof renderToolResult>[0],
): ReactNode {
  return <>{renderToolResult(props)}</>;
}

export function renderToolResult({
  toolId,
  category,
  output,
  inputs,
  files,
  calculator,
}: {
  toolId: string;
  category?: string;
  output: unknown;
  inputs: Record<string, unknown>;
  files?: ResultFiles;
  calculator?: CalculatorUiMeta;
}): ReactNode {
  const data = asRecord(output);
  if (category === "image") {
    return (
      <ImageResult toolId={toolId} data={data} inputs={inputs} files={files} />
    );
  }
  if (
    (category === "calculators" || category === "finance") &&
    toolId !== "percentage_calculator"
  ) {
    return (
      <CalculatorResult data={data} calculator={calculator} inputs={inputs} />
    );
  }
  switch (toolId) {
    case "archive_zip_extractor":
    case "tar_extractor":
    case "targz_extractor": {
      const entries = Array.isArray(data.files) ? data.files.map(asRecord) : [];
      const skipped = Array.isArray(data.skipped)
        ? data.skipped.map(String)
        : [];
      return (
        <div className="result-display">
          <FileEntriesResult
            entries={entries}
            note="Download individual extracted files. Nested archives and unsafe entries are never extracted automatically."
          />
          {skipped.length > 0 && (
            <details className="image-result-details">
              <summary>Skipped entries ({skipped.length})</summary>
              <ul className="stack-sm" style={{ marginTop: 8 }}>
                {skipped.map((item, index) => (
                  <li key={index} className="small">
                    {item}
                  </li>
                ))}
              </ul>
            </details>
          )}
        </div>
      );
    }
    case "file_splitter": {
      const parts = Array.isArray(data.parts) ? data.parts.map(asRecord) : [];
      return (
        <div className="result-display">
          <FileEntriesResult
            entries={parts}
            note={`Original checksum ${String(data.originalChecksum ?? "")}. Use the manifest with the file joiner to verify reconstruction.`}
          />
        </div>
      );
    }
    case "markdown_to_html":
    case "markdown_previewer": {
      const html = String(data.html ?? "");
      const blocked = Array.isArray(data.blockedUrls)
        ? data.blockedUrls.map(String)
        : [];
      return (
        <div className="result-display">
          <div className="prose" dangerouslySetInnerHTML={{ __html: html }} />
          {blocked.length > 0 && (
            <Callout title="Unsafe URLs removed">
              {blocked.length} link or image{" "}
              {blocked.length === 1 ? "URL used" : "URLs used"} a blocked scheme
              and {blocked.length === 1 ? "was" : "were"} not rendered.
            </Callout>
          )}
          <details className="image-result-details">
            <summary>HTML source</summary>
            <pre className="code-output" tabIndex={0}>
              {html}
            </pre>
          </details>
        </div>
      );
    }
    case "text_similarity": {
      const percent = (value: unknown) =>
        value === null || value === undefined
          ? "Skipped"
          : `${(Number(value) * 100).toFixed(1)}%`;
      return (
        <div className="result-display">
          <div className="metric-grid metric-grid-3">
            <Metric label="Jaccard" value={percent(data.jaccard)} />
            <Metric label="Token overlap" value={percent(data.tokenOverlap)} />
            <Metric label="Cosine" value={percent(data.cosine)} />
            <Metric
              label="Levenshtein similarity"
              value={percent(data.levenshteinSimilarity)}
            />
            <Metric
              label="Edit distance"
              value={
                data.levenshteinDistance === null
                  ? "Skipped"
                  : formatNumber(Number(data.levenshteinDistance))
              }
            />
            <Metric
              label="Shared words"
              value={formatNumber(Number(data.sharedWords))}
            />
          </div>
          <p className="muted small">
            {String(data.note ?? "Lexical similarity only.")}
          </p>
        </div>
      );
    }
    case "text_to_speech": {
      const chunks = Array.isArray(data.chunks) ? data.chunks.map(String) : [];
      const settings = asRecord(data.settings);
      return (
        <div className="result-display">
          <SpeechPlayer chunks={chunks} settings={settings} />
          <p className="muted small" style={{ marginTop: 10 }}>
            Estimated {formatNumber(Number(data.estimatedSeconds))} seconds ·{" "}
            {chunks.length} utterance {chunks.length === 1 ? "chunk" : "chunks"}
          </p>
          <details className="image-result-details">
            <summary>SSML plan</summary>
            <pre className="code-output" tabIndex={0}>
              {String(data.ssml ?? "")}
            </pre>
          </details>
        </div>
      );
    }
    case "percentage_calculator": {
      const value = Number(data.value);
      const mode = String(inputs.mode ?? "of");
      const a = Number(inputs.a);
      const b = Number(inputs.b);
      if (mode === "of")
        return (
          <div className="result-display">
            <div className="result-hero">
              <span className="result-hero-label">
                {formatNumber(a)}% of {formatNumber(b)}
              </span>
              <span className="result-hero-value">{formatNumber(value)}</span>
              <span className="result-hero-note">
                {formatNumber(a)} ÷ 100 × {formatNumber(b)} ={" "}
                {formatNumber(value)}
              </span>
            </div>
          </div>
        );
      if (mode === "change") {
        const positive = value >= 0;
        return (
          <div className="result-display">
            <div className="result-hero">
              <span className="result-hero-label">
                Change from {formatNumber(a)} to {formatNumber(b)}
              </span>
              <span className="result-hero-value">
                {positive ? "+" : ""}
                {formatNumber(value)}%
              </span>
              <span className="result-hero-note">
                {positive ? "Increase" : "Decrease"} of{" "}
                {formatNumber(Math.abs(value))}% relative to the original value.
              </span>
            </div>
          </div>
        );
      }
      return (
        <div className="result-display">
          <div className="result-hero">
            <span className="result-hero-label">
              Difference between {formatNumber(a)} and {formatNumber(b)}
            </span>
            <span className="result-hero-value">{formatNumber(value)}%</span>
            <span className="result-hero-note">
              Absolute difference divided by the average of both values.
            </span>
          </div>
        </div>
      );
    }
    case "unit_converter": {
      const value = Number(data.value);
      const from = String(inputs.from ?? "");
      const to = String(inputs.to ?? "");
      return (
        <div className="result-display">
          <div className="result-hero">
            <span className="result-hero-label">
              {formatNumber(Number(inputs.value))} {unitNames[from] ?? from} in{" "}
              {unitNames[to] ?? to}
            </span>
            <span className="result-hero-value">
              {formatNumber(value)}{" "}
              <small style={{ fontSize: "0.42em", letterSpacing: "-0.02em" }}>
                {unitNames[to] ?? to}
              </small>
            </span>
            <span className="result-hero-note">
              {formatNumber(Number(inputs.value))} {from} ={" "}
              {formatNumber(value)} {to}
            </span>
          </div>
        </div>
      );
    }
    case "word_counter": {
      const words = Number(data.words);
      const minutes = Number(data.readingMinutes);
      const reading =
        words === 0
          ? "0 min"
          : minutes < 1
            ? "< 1 min"
            : `${Math.ceil(minutes)} min`;
      return (
        <div className="metric-grid metric-grid-3">
          <Metric label="Words" value={formatNumber(words)} />
          <Metric
            label="Characters"
            value={formatNumber(Number(data.characters))}
          />
          <Metric
            label="Non-whitespace"
            value={formatNumber(Number(data.nonWhitespace))}
          />
          <Metric
            label="Paragraphs"
            value={formatNumber(Number(data.paragraphs))}
          />
          <Metric
            label="Reading time"
            value={reading}
            note="Estimated at 200 words / minute"
          />
        </div>
      );
    }
    case "json_formatter":
      return (
        <div className="result-display">
          <div className="row" style={{ marginBottom: 10 }}>
            <Badge tone="success">
              <CheckCircle2 size={13} aria-hidden="true" />
              Valid JSON
            </Badge>
            <Badge tone="neutral">
              Mode: {String(inputs.mode ?? "format")}
            </Badge>
          </div>
          <pre className="code-output" tabIndex={0}>
            {String(data.result ?? "")}
          </pre>
        </div>
      );
    case "qr_generator": {
      const svg = String(data.svg ?? "");
      const size = Number(data.size);
      return (
        <div className="result-display">
          <div className="qr-preview">
            {/* Inline SVG preview uses a data URL so it works offline and needs no optimizer. */}
            <img
              src={`data:image/svg+xml,${encodeURIComponent(svg)}`}
              alt={`QR code for ${String(inputs.text ?? "your content")}`}
              width={size}
              height={size}
            />
          </div>
          <div className="metric-grid metric-grid-3" style={{ marginTop: 12 }}>
            <Metric label="Size" value={`${size} × ${size} px`} />
            <Metric label="Format" value="SVG" />
            <Metric label="Error correction" value="Level M" />
          </div>
          <p className="muted small" style={{ marginTop: 10 }}>
            Encoded content: <span className="mono">{String(inputs.text)}</span>
          </p>
        </div>
      );
    }
    case "image_inspector": {
      const mime = String(data.mime ?? "");
      return (
        <div className="metric-grid">
          <Metric
            label="Width"
            value={`${formatNumber(Number(data.width))} px`}
          />
          <Metric
            label="Height"
            value={`${formatNumber(Number(data.height))} px`}
          />
          <Metric
            label="File type"
            value={mime.replace("image/", "").toUpperCase()}
            note={mime}
          />
          <Metric label="File size" value={formatBytes(Number(data.size))} />
          <Metric
            label="Aspect ratio"
            value={formatNumber(Number(data.aspectRatio), 3)}
            note="width ÷ height"
          />
          <Metric label="Processing" value="Local" note="Metadata only" />
        </div>
      );
    }
    case "sha256_checksum":
      return (
        <div className="result-display">
          <pre className="code-output" style={{ wordBreak: "break-all" }}>
            {String(data.result ?? "")}
          </pre>
          <p className="muted small" style={{ marginTop: 8 }}>
            64 hexadecimal characters · 256-bit digest · SHA-256
          </p>
        </div>
      );
    case "uuid_generator": {
      const values = Array.isArray(data.values) ? data.values.map(String) : [];
      const shown = values.slice(0, 200);
      return (
        <div className="result-display">
          {values.length > shown.length && (
            <p className="muted small" style={{ marginBottom: 8 }}>
              Showing the first {shown.length} of {values.length} UUIDs. Copy
              and download include every generated value.
            </p>
          )}
          <div className="uuid-list">
            {shown.map((value, index) => (
              <div className="uuid-row" key={`${value}-${index}`}>
                <code>{value}</code>
                <CopyButton
                  text={value}
                  iconOnly
                  ariaLabel={`Copy UUID ${index + 1}`}
                  className="icon-button icon-button-small"
                  label="Copy UUID"
                />
              </div>
            ))}
          </div>
        </div>
      );
    }
    case "base64_converter": {
      if (inputs.mode === "decode-bytes") {
        const bytes = Array.isArray(data.bytes) ? data.bytes.map(Number) : [];
        return (
          <div className="result-display">
            <div className="metric-grid" style={{ marginBottom: 10 }}>
              <Metric label="Decoded size" value={`${bytes.length} bytes`} />
              <Metric
                label="Output"
                value="Raw bytes"
                note="Hex + ASCII preview"
              />
            </div>
            <pre className="bytes-preview">
              {bytes.length ? hexPreview(bytes) : "No bytes decoded."}
            </pre>
          </div>
        );
      }
      return (
        <div className="result-display">
          <pre className="code-output" tabIndex={0}>
            {String(data.result ?? "")}
          </pre>
        </div>
      );
    }
    case "url_converter":
      return (
        <div className="result-display">
          <pre className="code-output" tabIndex={0}>
            {String(data.result ?? "")}
          </pre>
        </div>
      );
    case "csv_inspector": {
      const headers = Array.isArray(data.headers)
        ? data.headers.map(String)
        : [];
      const missing = Array.isArray(data.missing)
        ? data.missing.map(Number)
        : [];
      const columns = Number(data.columns);
      return (
        <div className="result-display">
          <div className="metric-grid" style={{ marginBottom: 12 }}>
            <Metric label="Data rows" value={formatNumber(Number(data.rows))} />
            <Metric label="Columns" value={formatNumber(columns)} />
          </div>
          {headers.length > 0 ? (
            <div style={{ marginBottom: 12 }}>
              <p className="eyebrow" style={{ marginBottom: 6 }}>
                Detected headers
              </p>
              <div className="chip-row">
                {headers.map((header, index) => (
                  <Badge tone="neutral" key={`${header}-${index}`}>
                    {header || `(empty header ${index + 1})`}
                  </Badge>
                ))}
              </div>
            </div>
          ) : (
            <p className="muted small" style={{ marginBottom: 12 }}>
              No header row was detected for this CSV.
            </p>
          )}
          <div
            className="table-wrap"
            tabIndex={0}
            role="region"
            aria-label="Scrollable data table"
          >
            <table className="data-table">
              <thead>
                <tr>
                  <th>Column</th>
                  <th>Name</th>
                  <th>Missing values</th>
                </tr>
              </thead>
              <tbody>
                {missing.map((count, index) => (
                  <tr key={index}>
                    <td>{index + 1}</td>
                    <td>{headers[index] || `Column ${index + 1}`}</td>
                    <td>{formatNumber(count)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      );
    }
    case "text_diff": {
      const changes = Array.isArray(data.changes)
        ? data.changes.map((entry) => {
            const item = asRecord(entry);
            return {
              kind: String(item.kind ?? "unchanged") as
                "added" | "removed" | "unchanged",
              text: String(item.text ?? ""),
            };
          })
        : [];
      let added = 0;
      let removed = 0;
      const lines: { kind: "added" | "removed" | "unchanged"; text: string }[] =
        [];
      for (const change of changes) {
        for (const text of splitDiffLines(change.text)) {
          if (change.kind === "added") added += 1;
          if (change.kind === "removed") removed += 1;
          lines.push({ kind: change.kind, text });
        }
      }
      const hasChanges = added > 0 || removed > 0;
      return (
        <div className="result-display">
          <div className="diff-summary">
            <Badge tone="success">+{added} added</Badge>
            <Badge tone="danger">−{removed} removed</Badge>
            <Badge tone="neutral">
              {lines.length - added - removed} unchanged
            </Badge>
          </div>
          {!hasChanges && (
            <Callout title="No line changes found">
              Both versions have the same lines.
            </Callout>
          )}
          <div className="diff-list" style={{ marginTop: hasChanges ? 0 : 12 }}>
            {lines.map((line, index) => (
              <div
                className={`diff-line diff-line-${line.kind}`}
                key={`${index}-${line.kind}`}
              >
                <span className="diff-line-mark" aria-hidden="true">
                  {line.kind === "added"
                    ? "+"
                    : line.kind === "removed"
                      ? "−"
                      : " "}
                </span>
                <span>
                  <span className="sr-only">
                    {line.kind === "added"
                      ? "Added: "
                      : line.kind === "removed"
                        ? "Removed: "
                        : "Unchanged: "}
                  </span>
                  {line.text || " "}
                </span>
              </div>
            ))}
          </div>
        </div>
      );
    }
    case "pdf_inspector": {
      const pages = Array.isArray(data.pages)
        ? (data.pages as {
            page: number;
            width: number;
            height: number;
            rotation: number;
            orientation?: string;
          }[])
        : [];
      const fonts = Array.isArray(data.embeddedFonts)
        ? (data.embeddedFonts as { name: string; embedded: boolean }[])
        : [];
      const images = Array.isArray(data.embeddedImages)
        ? (data.embeddedImages as {
            name: string;
            width: number | null;
            height: number | null;
          }[])
        : [];
      const attachments = Array.isArray(data.attachments)
        ? (data.attachments as {
            name: string;
            size: number;
            mimeType: string | null;
          }[])
        : [];
      return (
        <div className="result-display">
          <div className="row" style={{ marginBottom: 10, flexWrap: "wrap" }}>
            <Badge tone="neutral">
              PDF {String(data.version ?? "unknown")}
            </Badge>
            <Badge tone={data.encrypted ? "warning" : "success"}>
              {data.encrypted ? "Encrypted (metadata locked)" : "Not encrypted"}
            </Badge>
            <Badge tone={data.hasForms ? "success" : "neutral"}>
              {data.hasForms
                ? `${formatNumber(Number(data.formFieldCount ?? 0))} form field(s)${data.isXfa ? " · XFA" : ""}`
                : "No form fields"}
            </Badge>
            <Badge tone="neutral">
              {formatNumber(Number(data.annotationCount ?? 0))} annotation(s)
            </Badge>
            <Badge
              tone={
                Number(data.signatureFieldCount ?? 0) > 0
                  ? "warning"
                  : "neutral"
              }
            >
              {formatNumber(Number(data.signatureFieldCount ?? 0))} signature
              field(s)
            </Badge>
          </div>
          <div className="metric-grid">
            <Metric
              label="Pages"
              value={formatNumber(Number(data.pageCount))}
              note={
                Array.isArray(data.distinctPageSizes) &&
                data.distinctPageSizes.length
                  ? `${data.distinctPageSizes.length} distinct size(s)`
                  : undefined
              }
            />
            <Metric label="File size" value={formatBytes(Number(data.size))} />
            <Metric label="Title" value={String(data.title || "—")} />
            <Metric label="Author" value={String(data.author || "—")} />
            <Metric label="Creator" value={String(data.creator || "—")} />
            <Metric label="Producer" value={String(data.producer || "—")} />
            <Metric label="Subject" value={String(data.subject || "—")} />
            <Metric
              label="Keywords"
              value={
                Array.isArray(data.keywords) && data.keywords.length
                  ? data.keywords.join(", ")
                  : "—"
              }
            />
            <Metric label="Created" value={String(data.creationDate ?? "—")} />
            <Metric
              label="Modified"
              value={String(data.modificationDate ?? "—")}
            />
            <Metric
              label="JavaScript markers"
              value={
                data.hasJavaScript
                  ? "Detected (never executed)"
                  : "None detected"
              }
            />
            <Metric
              label="Attachments"
              value={formatNumber(attachments.length)}
            />
          </div>
          {pages.length > 0 && (
            <div
              className="table-wrap"
              tabIndex={0}
              role="region"
              aria-label="Scrollable PDF page dimensions table"
              style={{ marginTop: 12 }}
            >
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Page</th>
                    <th>Width (pt)</th>
                    <th>Height (pt)</th>
                    <th>Orientation</th>
                    <th>Rotation</th>
                  </tr>
                </thead>
                <tbody>
                  {pages.slice(0, 100).map((page) => (
                    <tr key={page.page}>
                      <td>{page.page}</td>
                      <td>{formatNumber(page.width)}</td>
                      <td>{formatNumber(page.height)}</td>
                      <td>{page.orientation ?? "—"}</td>
                      <td>{page.rotation}°</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {pages.length > 100 && (
            <p className="muted small" style={{ marginTop: 8 }}>
              Showing the first 100 of {pages.length} pages.
            </p>
          )}
          {(fonts.length > 0 ||
            images.length > 0 ||
            attachments.length > 0) && (
            <div
              className="metric-grid metric-grid-3"
              style={{ marginTop: 12 }}
            >
              <div className="panel panel-flat">
                <strong>Fonts ({fonts.length})</strong>
                <ul className="muted small" style={{ marginTop: 6 }}>
                  {fonts.slice(0, 12).map((font) => (
                    <li key={font.name}>
                      {font.name} —{" "}
                      {font.embedded ? "embedded" : "not embedded"}
                    </li>
                  ))}
                  {fonts.length > 12 && <li>… and {fonts.length - 12} more</li>}
                </ul>
              </div>
              <div className="panel panel-flat">
                <strong>Images ({images.length})</strong>
                <ul className="muted small" style={{ marginTop: 6 }}>
                  {images.slice(0, 12).map((image, index) => (
                    <li key={`${image.name}-${index}`}>
                      {image.name}
                      {image.width && image.height
                        ? ` — ${image.width}×${image.height}`
                        : ""}
                    </li>
                  ))}
                  {images.length > 12 && (
                    <li>… and {images.length - 12} more</li>
                  )}
                </ul>
              </div>
              <div className="panel panel-flat">
                <strong>Attachments ({attachments.length})</strong>
                {attachments.length === 0 ? (
                  <p className="muted small" style={{ marginTop: 6 }}>
                    None
                  </p>
                ) : (
                  <ul className="muted small" style={{ marginTop: 6 }}>
                    {attachments.map((attachment) => (
                      <li key={attachment.name}>
                        {attachment.name} — {formatBytes(attachment.size)}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          )}
          <PdfWarnings warnings={data.warnings} />
        </div>
      );
    }
    case "pdf_page_previewer": {
      const source = inputFileBytes(inputs, files);
      const selected = Array.isArray(data.pages)
        ? (data.pages as { page: number }[])
        : [];
      const firstPage = selected[0]?.page ?? 1;
      return (
        <div className="result-display">
          <div className="metric-grid" style={{ marginBottom: 12 }}>
            <Metric
              label="Pages in document"
              value={formatNumber(Number(data.pageCount))}
            />
            <Metric
              label="Selected pages"
              value={pagesLabel(selected.map((p) => p.page))}
            />
            <Metric label="File size" value={formatBytes(Number(data.size))} />
          </div>
          {source ? (
            <PdfPreview
              bytes={source.bytes}
              name={source.name}
              pageCount={Number(data.pageCount) || 1}
              initialPage={Number(firstPage) || 1}
            />
          ) : (
            <Callout title="Preview file unavailable">
              The source PDF bytes are not available in this session. Choose the
              file again to preview it.
            </Callout>
          )}
        </div>
      );
    }
    case "pdf_page_extractor":
    case "pdf_page_rotator": {
      const fileOut = outputFileBytes(data, files);
      const isRotator = toolId === "pdf_page_rotator";
      return (
        <div className="result-display">
          <FileResultSummary
            file={{
              fileId: typeof data.fileId === "string" ? data.fileId : undefined,
              filename: String(data.filename ?? "result.pdf"),
              mime: String(data.mime ?? "application/pdf"),
              format: String(data.format ?? "pdf"),
              size: Number(data.size ?? 0),
            }}
            originalSize={Number(data.originalSize ?? data.size ?? 0)}
          />
          <div className="metric-grid" style={{ marginTop: 12 }}>
            <Metric
              label="Result pages"
              value={formatNumber(Number(data.pageCount))}
            />
            <Metric
              label={isRotator ? "Rotated pages" : "Extracted pages"}
              value={pagesLabel(pageList(data.pages))}
            />
            {isRotator && (
              <Metric
                label="Rotation"
                value={`${formatNumber(Number(data.degrees))}°`}
              />
            )}
          </div>
          {fileOut && (
            <div style={{ marginTop: 12 }}>
              <PdfPreview
                bytes={fileOut.bytes}
                name={String(data.filename ?? "result.pdf")}
                pageCount={Number(data.pageCount) || 1}
              />
            </div>
          )}
        </div>
      );
    }
    case "image_resizer":
    case "image_compressor":
    case "image_converter":
    case "image_cropper": {
      const fileOut = outputFileBytes(data, files);
      const input = inputFileBytes(inputs, files);
      const isImageResult =
        fileOut &&
        ["png", "jpeg", "webp", "gif", "bmp"].includes(
          String(data.format ?? fileOut.file?.format ?? ""),
        );
      return (
        <div className="result-display">
          <FileResultSummary
            file={{
              fileId: typeof data.fileId === "string" ? data.fileId : undefined,
              filename: String(data.filename ?? "result"),
              mime: String(data.mime ?? "application/octet-stream"),
              format: String(data.format ?? ""),
              size: Number(data.size ?? fileOut?.bytes.length ?? 0),
            }}
            originalSize={Number(data.originalSize ?? data.size ?? 0)}
          />
          <div className="metric-grid metric-grid-3" style={{ marginTop: 12 }}>
            <Metric
              label="Result dimensions"
              value={`${formatNumber(Number(data.width))} × ${formatNumber(Number(data.height))} px`}
            />
            <Metric
              label="Original dimensions"
              value={`${formatNumber(Number(data.originalWidth))} × ${formatNumber(Number(data.originalHeight))} px`}
            />
            {toolId === "image_compressor" ? (
              <Metric
                label="Size change"
                value={`${(Number(data.reduction) * 100).toFixed(1)}%`}
                note="Actual measured output vs input"
              />
            ) : (
              <Metric
                label="Format"
                value={String(data.format ?? "").toUpperCase()}
                note={
                  toolId === "image_converter"
                    ? `from ${String(data.originalFormat ?? "").toUpperCase()}`
                    : undefined
                }
              />
            )}
          </div>
          {isImageResult &&
          fileOut &&
          input &&
          input.format &&
          input.format !== "zip" ? (
            <div style={{ marginTop: 12 }}>
              <BeforeAfterPreview
                before={{
                  bytes: input.bytes,
                  name: input.name,
                  mime: input.mime,
                }}
                after={{
                  bytes: fileOut.bytes,
                  name: String(data.filename ?? fileOut.file?.name ?? "result"),
                  mime: String(data.mime ?? "image/png"),
                }}
              />
            </div>
          ) : fileOut ? (
            <div style={{ marginTop: 12 }}>
              <FilePreview
                bytes={fileOut.bytes}
                name={String(data.filename ?? "result")}
                mime={String(data.mime ?? "")}
                format={String(data.format ?? "")}
              />
            </div>
          ) : null}
        </div>
      );
    }
    case "archive_zip_creator": {
      const entries = Array.isArray(data.entries)
        ? (data.entries as { name: string; size: number }[])
        : [];
      return (
        <div className="result-display">
          <FileResultSummary
            file={{
              fileId: typeof data.fileId === "string" ? data.fileId : undefined,
              filename: String(data.filename ?? "archive.zip"),
              mime: String(data.mime ?? "application/zip"),
              format: String(data.format ?? "zip"),
              size: Number(data.size ?? 0),
            }}
            originalSize={Number(data.originalSize ?? 0)}
          />
          <div className="metric-grid metric-grid-3" style={{ marginTop: 12 }}>
            <Metric
              label="Entries"
              value={formatNumber(Number(data.entryCount))}
            />
            <Metric
              label="Original total"
              value={formatBytes(Number(data.originalSize))}
            />
            <Metric
              label="Archive size"
              value={formatBytes(Number(data.size))}
            />
          </div>
          {entries.length > 0 && (
            <div
              className="table-wrap"
              tabIndex={0}
              role="region"
              aria-label="Scrollable archive entry table"
              style={{ marginTop: 12 }}
            >
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Entry</th>
                    <th>Size</th>
                  </tr>
                </thead>
                <tbody>
                  {entries.map((entry, index) => (
                    <tr key={`${entry.name}-${index}`}>
                      <td>{entry.name}</td>
                      <td>{formatBytes(entry.size)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      );
    }
    case "archive_zip_inspector": {
      const entries = Array.isArray(data.entries)
        ? (data.entries as {
            name: string;
            size: number;
            compressedSize: number;
            ratio: number;
            encrypted: boolean;
            nestedArchive: boolean;
            unsafe: boolean;
            issues: string[];
          }[])
        : [];
      const errors = Array.isArray(data.errors) ? data.errors.map(String) : [];
      return (
        <div className="result-display">
          <div className="row" style={{ marginBottom: 10 }}>
            <Badge tone={data.valid ? "success" : "danger"}>
              {data.valid ? "Structurally valid" : "Needs attention"}
            </Badge>
            <Badge tone="neutral">
              {formatNumber(Number(data.entryCount))} entries
            </Badge>
            <Badge tone="neutral">
              {formatBytes(Number(data.totalUncompressed))} uncompressed
            </Badge>
          </div>
          {errors.length > 0 && (
            <Callout title="Archive warnings">
              <ul>
                {errors.slice(0, 8).map((error, index) => (
                  <li key={index}>{error}</li>
                ))}
              </ul>
            </Callout>
          )}
          <div
            className="table-wrap"
            tabIndex={0}
            role="region"
            aria-label="Scrollable ZIP entry table"
            style={{ marginTop: 12 }}
          >
            <table className="data-table">
              <thead>
                <tr>
                  <th>Entry</th>
                  <th>Size</th>
                  <th>Compressed</th>
                  <th>Ratio</th>
                  <th>Flags</th>
                </tr>
              </thead>
              <tbody>
                {entries.slice(0, 100).map((entry, index) => (
                  <tr key={`${entry.name}-${index}`}>
                    <td>{entry.name}</td>
                    <td>{formatBytes(entry.size)}</td>
                    <td>{formatBytes(entry.compressedSize)}</td>
                    <td>{formatNumber(entry.ratio, 2)}×</td>
                    <td>
                      {entry.unsafe
                        ? "Unsafe path"
                        : entry.encrypted
                          ? "Encrypted"
                          : entry.nestedArchive
                            ? "Nested archive"
                            : "OK"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      );
    }
    case "csv_to_json": {
      const warnings = Array.isArray(data.warnings)
        ? data.warnings.map(String)
        : [];
      return (
        <div className="result-display">
          <div
            className="metric-grid metric-grid-3"
            style={{ marginBottom: 10 }}
          >
            <Metric
              label="Records"
              value={formatNumber(Number(data.rowCount))}
            />
            <Metric
              label="Columns"
              value={formatNumber((data.columns as unknown[])?.length ?? 0)}
            />
            <Metric label="Output" value="JSON" />
          </div>
          {warnings.length > 0 && (
            <p className="muted small" style={{ marginBottom: 8 }}>
              {warnings.join(" ")}
            </p>
          )}
          <FilePreview
            bytes={new TextEncoder().encode(String(data.json ?? ""))}
            name="converted.json"
            mime="application/json"
            format="json"
          />
        </div>
      );
    }
    case "json_to_csv": {
      const warnings = Array.isArray(data.warnings)
        ? data.warnings.map(String)
        : [];
      return (
        <div className="result-display">
          <div
            className="metric-grid metric-grid-3"
            style={{ marginBottom: 10 }}
          >
            <Metric label="Rows" value={formatNumber(Number(data.rowCount))} />
            <Metric
              label="Columns"
              value={formatNumber((data.columns as unknown[])?.length ?? 0)}
            />
            <Metric label="Output" value="CSV" />
          </div>
          {warnings.length > 0 && (
            <p className="muted small" style={{ marginBottom: 8 }}>
              {warnings.join(" ")}
            </p>
          )}
          <FilePreview
            bytes={new TextEncoder().encode(String(data.csv ?? ""))}
            name="converted.csv"
            mime="text/csv"
            format="csv"
          />
        </div>
      );
    }
    case "text_encoding_converter": {
      const fileOut = outputFileBytes(data, files);
      return (
        <div className="result-display">
          <FileResultSummary
            file={{
              fileId: typeof data.fileId === "string" ? data.fileId : undefined,
              filename: String(data.filename ?? "converted.txt"),
              mime: String(data.mime ?? "text/plain"),
              format: String(data.format ?? "txt"),
              size: Number(data.size ?? 0),
            }}
            originalSize={Number(data.inputSize ?? data.size ?? 0)}
          />
          <div className="metric-grid metric-grid-3" style={{ marginTop: 12 }}>
            <Metric
              label="Source encoding"
              value={String(data.sourceEncoding ?? "—").toUpperCase()}
            />
            <Metric
              label="Target encoding"
              value={String(data.targetEncoding ?? "—").toUpperCase()}
            />
            <Metric
              label="Replacement characters"
              value={
                data.hadInvalidSequences
                  ? "Yes — check preview"
                  : "None detected"
              }
            />
          </div>
          <div style={{ marginTop: 12 }}>
            <pre className="code-output" tabIndex={0}>
              {String(data.text ?? "")}
            </pre>
          </div>
          {fileOut && (
            <p className="muted small" style={{ marginTop: 8 }}>
              The converted file ({fileOut.bytes.length.toLocaleString()} bytes)
              is available with the download action.
            </p>
          )}
        </div>
      );
    }
    case "media_metadata_inspector": {
      const audio = asRecord(data.audio);
      const video = asRecord(data.video);
      const warnings = Array.isArray(data.warnings)
        ? data.warnings.map(String)
        : [];
      const input = inputFileBytes(inputs, files);
      return (
        <div className="result-display">
          <div className="metric-grid metric-grid-3">
            <Metric
              label="Format"
              value={String(data.format ?? "").toUpperCase()}
              note={String(data.mime ?? "")}
            />
            <Metric
              label="Duration"
              value={
                data.durationSec === null || data.durationSec === undefined
                  ? "Unavailable"
                  : `${formatNumber(Number(data.durationSec), 3)} s`
              }
            />
            <Metric
              label="Bitrate"
              value={
                data.bitrate === null || data.bitrate === undefined
                  ? "Unavailable"
                  : `${formatNumber(Number(data.bitrate) / 1000, 1)} kbps`
              }
            />
            {Object.keys(audio).length > 0 && (
              <>
                <Metric
                  label="Audio codec"
                  value={String(audio.codec ?? "—")}
                />
                <Metric
                  label="Sample rate"
                  value={
                    audio.sampleRate
                      ? `${formatNumber(Number(audio.sampleRate))} Hz`
                      : "—"
                  }
                />
                <Metric
                  label="Channels"
                  value={
                    audio.channels ? formatNumber(Number(audio.channels)) : "—"
                  }
                />
              </>
            )}
            {Object.keys(video).length > 0 && (
              <>
                <Metric
                  label="Video codec"
                  value={String(video.codec ?? "—")}
                />
                <Metric
                  label="Resolution"
                  value={`${formatNumber(Number(video.width))} × ${formatNumber(Number(video.height))}`}
                />
              </>
            )}
          </div>
          {warnings.length > 0 && (
            <div style={{ marginTop: 10 }}>
              {warnings.map((warning, index) => (
                <p className="muted small" key={index}>
                  {warning}
                </p>
              ))}
            </div>
          )}
          {input &&
            ["mp3", "wav", "ogg", "flac", "m4a", "mp4", "webm", "mov"].includes(
              String(input.format ?? ""),
            ) && (
              <div style={{ marginTop: 12 }}>
                <FilePreview
                  bytes={input.bytes}
                  name={input.name}
                  mime={input.mime}
                  format={input.format}
                />
              </div>
            )}
          <p className="muted small" style={{ marginTop: 8 }}>
            Metadata is read from container headers only; no media is uploaded.
          </p>
        </div>
      );
    }
    default: {
      if (toolId.startsWith("pdf_")) {
        return <PdfGenericResult toolId={toolId} data={data} files={files} />;
      }
      const matches = Array.isArray(data.matches)
        ? data.matches.map(String)
        : null;
      if (matches) {
        const count = Number(data.count ?? matches.length);
        const shown = matches.slice(0, 500);
        return (
          <div className="result-display">
            <div className="diff-summary">
              <Badge tone="neutral">{formatNumber(count)} matches</Badge>
              {count !== matches.length && (
                <Badge tone="neutral">
                  {formatNumber(matches.length)} unique
                </Badge>
              )}
            </div>
            {matches.length === 0 ? (
              <Callout title="No matches">
                Nothing in the text matched this pattern.
              </Callout>
            ) : (
              <ol
                className="stack-sm"
                style={{ marginTop: 12, paddingLeft: 0, listStyle: "none" }}
              >
                {shown.map((match, index) => (
                  <li
                    key={`${index}-${match}`}
                    style={{
                      display: "flex",
                      gap: 10,
                      alignItems: "baseline",
                      overflowWrap: "anywhere",
                    }}
                  >
                    <span
                      className="muted small"
                      style={{
                        minWidth: 30,
                        textAlign: "right",
                        fontVariantNumeric: "tabular-nums",
                      }}
                    >
                      {index + 1}
                    </span>
                    <code>{match}</code>
                  </li>
                ))}
              </ol>
            )}
            {matches.length > shown.length && (
              <p className="muted small" style={{ marginTop: 8 }}>
                Showing the first {formatNumber(shown.length)} of{" "}
                {formatNumber(matches.length)} matches. Export the result for
                the full list.
              </p>
            )}
          </div>
        );
      }
      const keywordSource = Array.isArray(data.keywords)
        ? data.keywords
        : Array.isArray(data.topKeywords)
          ? data.topKeywords
          : null;
      const keywords = keywordSource ? keywordSource.map(asRecord) : null;
      if (keywords) {
        return (
          <div className="result-display">
            <div
              className="table-wrap"
              tabIndex={0}
              role="region"
              aria-label="Scrollable keyword table"
            >
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Word</th>
                    <th>Count</th>
                    <th>Share</th>
                  </tr>
                </thead>
                <tbody>
                  {keywords.slice(0, 100).map((item, index) => (
                    <tr key={`${index}-${String(item.word)}`}>
                      <td>{String(item.word ?? "")}</td>
                      <td>{formatNumber(Number(item.count ?? 0))}</td>
                      <td>{(Number(item.frequency ?? 0) * 100).toFixed(2)}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        );
      }
      if (typeof data.result === "string") {
        const extra = Object.entries(data).filter(([key]) => key !== "result");
        return (
          <div className="result-display">
            <pre className="code-output" tabIndex={0}>
              {data.result}
            </pre>
            {extra.length > 0 && (
              <details className="image-result-details">
                <summary>Additional output</summary>
                <pre className="code-output" tabIndex={0}>
                  {JSON.stringify(Object.fromEntries(extra), null, 2)}
                </pre>
              </details>
            )}
          </div>
        );
      }
      const numeric = Object.entries(data).filter(
        ([, value]) => typeof value === "number",
      );
      if (numeric.length >= 2) {
        const booleans = Object.entries(data).filter(
          ([, value]) => typeof value === "boolean",
        );
        const strings = Object.entries(data).filter(
          ([, value]) => typeof value === "string" && value.length > 0,
        );
        const structured = Object.fromEntries(
          Object.entries(data).filter(
            ([, value]) => value !== null && typeof value === "object",
          ),
        );
        return (
          <div className="result-display">
            <div className="metric-grid metric-grid-3">
              {numeric.map(([key, value]) => (
                <Metric
                  key={key}
                  label={humanizeKey(key)}
                  value={formatNumber(value as number)}
                />
              ))}
              {booleans.map(([key, value]) => (
                <Metric
                  key={key}
                  label={humanizeKey(key)}
                  value={value ? "Yes" : "No"}
                />
              ))}
            </div>
            {strings.map(([key, value]) => (
              <p key={key} className="muted small" style={{ marginTop: 8 }}>
                <strong>{humanizeKey(key)}:</strong> {String(value)}
              </p>
            ))}
            {Object.keys(structured).length > 0 && (
              <details className="image-result-details">
                <summary>Structured details</summary>
                <pre className="code-output" tabIndex={0}>
                  {JSON.stringify(structured, null, 2)}
                </pre>
              </details>
            )}
          </div>
        );
      }
      return (
        <pre className="code-output" tabIndex={0}>
          {JSON.stringify(data, null, 2)}
        </pre>
      );
    }
  }
}
