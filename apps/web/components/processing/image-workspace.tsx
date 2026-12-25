"use client";

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
} from "react";
import {
  Image as ImageIcon,
  Maximize2,
  Minus,
  Plus,
  RotateCcw,
  Trash2,
  X,
} from "lucide-react";
import { Dialog } from "@/components/ui/dialog";
import { formatBytes } from "@/lib/format";
import { cx } from "@/components/ui/primitives";

export type WorkspaceImage = {
  bytes: Uint8Array;
  name: string;
  mime: string;
  format?: string;
};

export type ImageWorkspaceProps = {
  toolId: string;
  toolName: string;
  fileCount: number;
  before: WorkspaceImage | null;
  result: WorkspaceImage | null;
  output: Record<string, unknown> | null;
  inputs: Record<string, unknown>;
  busy: boolean;
  onChange: (patch: Record<string, unknown>) => void;
};

type CropRect = { x: number; y: number; width: number; height: number };
type Region = { x: number; y: number; width: number; height: number };

const CROP_TOOL = "image_cropper";
const REGION_TOOLS = new Set([
  "image_remove_object",
  "image_pixelate",
  "image_blur_face",
]);
const ADJUST_TOOLS = new Set([
  "image_brightness",
  "image_contrast",
  "image_saturation",
  "image_exposure",
  "image_temperature",
  "image_sharpen",
  "image_blur",
  "image_noise_reduction",
  "image_grayscale",
  "image_sepia",
  "image_invert",
  "image_auto_enhance",
]);

const ASPECT_OPTIONS: { id: string; label: string; ratio: number | null }[] = [
  { id: "free", label: "Free", ratio: null },
  { id: "1:1", label: "1:1", ratio: 1 },
  { id: "4:3", label: "4:3", ratio: 4 / 3 },
  { id: "3:2", label: "3:2", ratio: 3 / 2 },
  { id: "16:9", label: "16:9", ratio: 16 / 9 },
  { id: "9:16", label: "9:16", ratio: 9 / 16 },
  { id: "4:5", label: "4:5", ratio: 4 / 5 },
];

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

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value));
}

function parseRegions(value: unknown): Region[] {
  if (typeof value !== "string" || !value.trim()) return [];
  try {
    const parsed = JSON.parse(value);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map((item) => {
        const record = item as Record<string, unknown>;
        return {
          x: Number(record.x),
          y: Number(record.y),
          width: Number(record.width),
          height: Number(record.height),
        };
      })
      .filter(
        (region) =>
          [region.x, region.y, region.width, region.height].every(
            Number.isFinite,
          ) &&
          region.width > 0 &&
          region.height > 0 &&
          region.x >= 0 &&
          region.y >= 0,
      );
  } catch {
    return [];
  }
}

function previewFilter(toolId: string, inputs: Record<string, unknown>) {
  const num = (key: string, fallback = 0) => {
    const value = Number(inputs[key]);
    return Number.isFinite(value) ? value : fallback;
  };
  switch (toolId) {
    case "image_brightness":
      return `brightness(${Math.max(0, 1 + num("brightness") / 100)})`;
    case "image_contrast":
      return `contrast(${Math.max(0, 1 + num("contrast") / 100)})`;
    case "image_saturation":
      return `saturate(${Math.max(0, 1 + num("saturation") / 100)})`;
    case "image_exposure":
      return `brightness(${Math.pow(2, clamp(num("exposure"), -3, 3))})`;
    case "image_grayscale":
      return `grayscale(${clamp(num("intensity", 100), 0, 100)}%)`;
    case "image_sepia":
      return `sepia(${clamp(num("intensity", 100), 0, 100)}%)`;
    case "image_invert":
      return "invert(100%)";
    case "image_blur":
      return `blur(${clamp(Math.round(num("radius", 4) * 0.55), 1, 18)}px)`;
    case "image_sharpen":
      return `contrast(${1 + clamp(num("amount", 120) / 900, 0, 0.25)})`;
    case "image_auto_enhance":
      return `contrast(${1 + (clamp(num("strength", 65), 0, 100) / 100) * 0.16}) saturate(${1 + (clamp(num("strength", 65), 0, 100) / 100) * 0.22})`;
    default:
      return undefined;
  }
}

export function ImageWorkspace({
  toolId,
  toolName,
  fileCount,
  before,
  result,
  output,
  inputs,
  busy,
  onChange,
}: ImageWorkspaceProps) {
  const beforeUrl = useBlobUrl(before?.bytes, before?.mime ?? "");
  const resultUrl = useBlobUrl(result?.bytes, result?.mime ?? "");
  const [natural, setNatural] = useState<{
    width: number;
    height: number;
  } | null>(null);
  const [resultNatural, setResultNatural] = useState<{
    width: number;
    height: number;
  } | null>(null);
  const [zoom, setZoom] = useState(1);
  const [view, setView] = useState<"original" | "result" | "split">("original");
  const [split, setSplit] = useState(50);
  const [fullscreen, setFullscreen] = useState(false);
  const [aspectId, setAspectId] = useState("free");
  const [crop, setCrop] = useState<CropRect>({
    x: 0,
    y: 0,
    width: 1,
    height: 1,
  });
  const cropRef = useRef<CropRect>({ x: 0, y: 0, width: 1, height: 1 });
  const [dragRegion, setDragRegion] = useState<Region | null>(null);
  const overlayRef = useRef<HTMLDivElement>(null);
  const cropDragRef = useRef<{
    mode: "move" | "nw" | "ne" | "sw" | "se";
    startX: number;
    startY: number;
    startCrop: CropRect;
  } | null>(null);
  const regionStartRef = useRef<{ x: number; y: number } | null>(null);
  const initializedSource = useRef<string>("");
  const sourceKey = before
    ? `${before.name}:${before.bytes.length}:${before.bytes[0] ?? 0}:${before.bytes[before.bytes.length - 1] ?? 0}`
    : "";
  const resultKey = result
    ? `${result.name}:${result.bytes.length}:${result.bytes[0] ?? 0}`
    : "";

  const isCrop = toolId === CROP_TOOL;
  const isRegionTool = REGION_TOOLS.has(toolId);
  const isAdjust = ADJUST_TOOLS.has(toolId);
  const regions = useMemo(() => parseRegions(inputs.regions), [inputs.regions]);

  // Reset preview zoom when the source changes.
  useEffect(() => {
    setZoom(1);
  }, [sourceKey]);

  // Initialize the crop box to the full image whenever a new source loads.
  useEffect(() => {
    if (!before || !natural) return;
    if (initializedSource.current === sourceKey) return;
    initializedSource.current = sourceKey;
    if (isCrop) {
      const full = {
        x: 0,
        y: 0,
        width: natural.width,
        height: natural.height,
      };
      cropRef.current = full;
      setCrop(full);
      setAspectId("free");
      onChange({
        x: 0,
        y: 0,
        width: natural.width,
        height: natural.height,
      });
    } else if (isRegionTool) {
      // Clear old privacy regions when the user replaces the image.
      const existing = parseRegions(inputs.regions);
      if (existing.length > 0) onChange({ regions: "" });
    }
    setDragRegion(null);
  }, [sourceKey, natural?.width, natural?.height]);

  // Switch to split comparison automatically when a visual result arrives.
  useEffect(() => {
    if (result && resultUrl) {
      setView("split");
      setSplit(50);
    } else {
      setView("original");
    }
  }, [resultKey, resultUrl]);

  // Keep local crop box in sync with external numeric inputs.
  useEffect(() => {
    if (!isCrop || !natural || cropDragRef.current) return;
    const x = Number(inputs.x);
    const y = Number(inputs.y);
    const width = Number(inputs.width);
    const height = Number(inputs.height);
    if (
      [x, y, width, height].every(Number.isFinite) &&
      width > 0 &&
      height > 0 &&
      x >= 0 &&
      y >= 0 &&
      x + width <= natural.width &&
      y + height <= natural.height
    ) {
      setCrop((current) => {
        if (
          current.x === x &&
          current.y === y &&
          current.width === width &&
          current.height === height
        )
          return current;
        const next = { x, y, width, height };
        cropRef.current = next;
        return next;
      });
    }
  }, [
    inputs.x,
    inputs.y,
    inputs.width,
    inputs.height,
    natural?.width,
    natural?.height,
  ]);

  const filter = isAdjust ? previewFilter(toolId, inputs) : undefined;
  const canPanZoom = zoom > 1;
  const previewScale = (dims: { width: number; height: number } | null) =>
    dims
      ? Math.max(
          1,
          Math.min(100, Math.floor(220 / Math.max(1, dims.width, dims.height))),
        )
      : 1;
  const originalScale = previewScale(natural);
  const resultScale = previewScale(resultNatural);
  const originalDisplayStyle: CSSProperties | undefined =
    natural && originalScale > 1
      ? {
          width: natural.width * originalScale,
          height: natural.height * originalScale,
          maxWidth: "none",
          maxHeight: "none",
          imageRendering: "pixelated",
        }
      : undefined;
  const resultDisplayStyle: CSSProperties | undefined =
    resultNatural && resultScale > 1
      ? {
          width: resultNatural.width * resultScale,
          height: resultNatural.height * resultScale,
          maxWidth: "none",
          maxHeight: "none",
          imageRendering: "pixelated",
        }
      : undefined;
  const cropMinSize = natural
    ? Math.max(
        1,
        Math.min(8, Math.floor(Math.min(natural.width, natural.height) / 4)),
      )
    : 4;

  function naturalPoint(event: ReactPointerEvent<HTMLElement>) {
    const rect = overlayRef.current?.getBoundingClientRect();
    if (!rect || !natural) return { x: 0, y: 0 };
    return {
      x: clamp(
        ((event.clientX - rect.left) / rect.width) * natural.width,
        0,
        natural.width,
      ),
      y: clamp(
        ((event.clientY - rect.top) / rect.height) * natural.height,
        0,
        natural.height,
      ),
    };
  }

  function commitCrop(next: CropRect) {
    const rounded = {
      x: Math.round(clamp(next.x, 0, Math.max(0, (natural?.width ?? 1) - 1))),
      y: Math.round(clamp(next.y, 0, Math.max(0, (natural?.height ?? 1) - 1))),
      width: Math.max(1, Math.round(next.width)),
      height: Math.max(1, Math.round(next.height)),
    };
    if (natural) {
      rounded.x = Math.min(rounded.x, natural.width - 1);
      rounded.y = Math.min(rounded.y, natural.height - 1);
      rounded.width = Math.min(rounded.width, natural.width - rounded.x);
      rounded.height = Math.min(rounded.height, natural.height - rounded.y);
    }
    cropRef.current = rounded;
    setCrop(rounded);
    onChange({
      x: rounded.x,
      y: rounded.y,
      width: rounded.width,
      height: rounded.height,
    });
  }

  function applyAspect(nextAspectId: string) {
    setAspectId(nextAspectId);
    if (!natural) return;
    const option = ASPECT_OPTIONS.find((item) => item.id === nextAspectId);
    if (!option?.ratio) return;
    const ratio = option.ratio;
    const centerX = crop.x + crop.width / 2;
    const centerY = crop.y + crop.height / 2;
    let width = crop.width;
    let height = width / ratio;
    if (height > natural.height) {
      height = natural.height;
      width = height * ratio;
    }
    if (width > natural.width) {
      width = natural.width;
      height = width / ratio;
    }
    let x = clamp(centerX - width / 2, 0, natural.width - width);
    let y = clamp(centerY - height / 2, 0, natural.height - height);
    // Snap width/height to whole pixels while respecting ratio within 1px.
    width = Math.max(1, Math.round(width));
    height = Math.max(1, Math.round(height));
    x = clamp(Math.round(x), 0, natural.width - width);
    y = clamp(Math.round(y), 0, natural.height - height);
    commitCrop({ x, y, width, height });
  }

  function beginCropDrag(
    event: ReactPointerEvent<HTMLElement>,
    mode: "move" | "nw" | "ne" | "sw" | "se",
  ) {
    if (!natural) return;
    event.preventDefault();
    event.stopPropagation();
    const point = naturalPoint(event);
    cropDragRef.current = {
      mode,
      startX: point.x,
      startY: point.y,
      startCrop: { ...crop },
    };
    overlayRef.current?.setPointerCapture(event.pointerId);
  }

  function handleOverlayPointerMove(event: ReactPointerEvent<HTMLElement>) {
    if (isCrop) {
      const drag = cropDragRef.current;
      if (!drag || !natural) return;
      const point = naturalPoint(event);
      const dx = point.x - drag.startX;
      const dy = point.y - drag.startY;
      const start = drag.startCrop;
      const next: CropRect = { ...start };
      if (drag.mode === "move") {
        next.x = clamp(start.x + dx, 0, natural.width - start.width);
        next.y = clamp(start.y + dy, 0, natural.height - start.height);
      } else {
        const right = start.x + start.width;
        const bottom = start.y + start.height;
        let left = start.x;
        let top = start.y;
        if (drag.mode.includes("w"))
          left = clamp(start.x + dx, 0, right - cropMinSize);
        if (drag.mode.includes("n"))
          top = clamp(start.y + dy, 0, bottom - cropMinSize);
        if (drag.mode.includes("e")) {
          const width = clamp(
            start.width + dx,
            cropMinSize,
            natural.width - start.x,
          );
          next.width = width;
        }
        if (drag.mode.includes("s")) {
          const height = clamp(
            start.height + dy,
            cropMinSize,
            natural.height - start.y,
          );
          next.height = height;
        }
        if (drag.mode.includes("w")) {
          next.x = left;
          next.width = right - left;
        }
        if (drag.mode.includes("n")) {
          next.y = top;
          next.height = bottom - top;
        }
        const option = ASPECT_OPTIONS.find((item) => item.id === aspectId);
        if (option?.ratio) {
          const ratio = option.ratio;
          if (drag.mode === "nw" || drag.mode === "se") {
            // Adjust height to match width for corner drags.
            if (drag.mode === "se") {
              next.height = Math.min(
                natural.height - next.y,
                next.width / ratio,
              );
              next.width = next.height * ratio;
            } else {
              next.height = Math.min(bottom, next.width / ratio);
              next.y = bottom - next.height;
              next.x = right - next.width;
            }
          } else {
            if (drag.mode === "ne") {
              next.height = Math.min(
                natural.height - next.y,
                next.width / ratio,
              );
              next.width = next.height * ratio;
            } else {
              next.height = Math.min(bottom, next.width / ratio);
              next.y = bottom - next.height;
              next.x = right - next.width;
            }
          }
        }
      }
      cropRef.current = next;
      setCrop(next);
      return;
    }
    if (isRegionTool) {
      const start = regionStartRef.current;
      if (!start || !natural) return;
      const point = naturalPoint(event);
      const x = Math.min(start.x, point.x);
      const y = Math.min(start.y, point.y);
      const width = Math.abs(point.x - start.x);
      const height = Math.abs(point.y - start.y);
      setDragRegion({ x, y, width, height });
    }
  }

  function handleOverlayPointerUp(event: ReactPointerEvent<HTMLElement>) {
    if (isCrop && cropDragRef.current) {
      cropDragRef.current = null;
      if (overlayRef.current?.hasPointerCapture(event.pointerId))
        overlayRef.current.releasePointerCapture(event.pointerId);
      commitCrop(cropRef.current);
      return;
    }
    if (isRegionTool && regionStartRef.current) {
      regionStartRef.current = null;
      if (dragRegion && dragRegion.width >= 0.25 && dragRegion.height >= 0.25) {
        const x = Math.max(0, Math.round(dragRegion.x));
        const y = Math.max(0, Math.round(dragRegion.y));
        const width = Math.max(1, Math.round(dragRegion.width));
        const height = Math.max(1, Math.round(dragRegion.height));
        if (natural) {
          const clampedWidth = Math.min(width, natural.width - x);
          const clampedHeight = Math.min(height, natural.height - y);
          if (clampedWidth >= 1 && clampedHeight >= 1) {
            const next = [
              ...regions,
              { x, y, width: clampedWidth, height: clampedHeight },
            ];
            onChange({ regions: JSON.stringify(next) });
          }
        }
      }
      setDragRegion(null);
    }
  }

  function beginRegionDraw(event: ReactPointerEvent<HTMLElement>) {
    if (!isRegionTool || !natural) return;
    if (event.button !== undefined && event.button !== 0) return;
    event.preventDefault();
    const point = naturalPoint(event);
    regionStartRef.current = { x: point.x, y: point.y };
    setDragRegion({ x: point.x, y: point.y, width: 0, height: 0 });
    overlayRef.current?.setPointerCapture(event.pointerId);
  }

  function removeRegion(index: number) {
    const next = regions.filter((_, itemIndex) => itemIndex !== index);
    onChange({ regions: JSON.stringify(next) });
  }

  const hasVisualResult = Boolean(result && resultUrl);
  const originalMeta = natural;
  const outputRecord = output ?? {};
  const resultWidth = Number(outputRecord.width) || resultNatural?.width;
  const resultHeight = Number(outputRecord.height) || resultNatural?.height;
  const reduction =
    result && before
      ? before.bytes.length
        ? 1 - result.bytes.length / before.bytes.length
        : 0
      : Number(outputRecord.reduction);

  const stageImageStyle: CSSProperties = {
    filter,
  };

  const zoomControls = (
    <>
      <button
        type="button"
        className="button button-ghost button-small"
        onClick={() =>
          setZoom((value) =>
            Math.max(1, Math.round((value - 0.25) * 100) / 100),
          )
        }
        aria-label="Zoom out"
        disabled={zoom <= 1}
      >
        <Minus size={15} aria-hidden="true" />
      </button>
      <button
        type="button"
        className={cx(
          "button button-small",
          zoom === 1 ? "button-primary" : "button-secondary",
        )}
        aria-pressed={zoom === 1}
        onClick={() => setZoom(1)}
      >
        Fit
      </button>
      <span className="image-workspace-zoom" aria-live="polite">
        {Math.round(zoom * 100)}%
      </span>
      <button
        type="button"
        className="button button-ghost button-small"
        onClick={() =>
          setZoom((value) =>
            Math.min(4, Math.round((value + 0.25) * 100) / 100),
          )
        }
        aria-label="Zoom in"
        disabled={zoom >= 4}
      >
        <Plus size={15} aria-hidden="true" />
      </button>
    </>
  );

  return (
    <section
      className="image-workspace"
      aria-label={`${toolName} image workspace`}
    >
      <div className="image-workspace-head">
        <div>
          <p className="eyebrow">Image workspace</p>
          <strong className="image-workspace-title">
            {fileCount > 1
              ? `Previewing image 1 of ${fileCount}`
              : isCrop
                ? "Crop framing"
                : isRegionTool
                  ? "Privacy region editing"
                  : "Preview & compare"}
          </strong>
        </div>
        <span className="badge badge-neutral">
          <ImageIcon size={13} aria-hidden="true" />
          {before?.format?.toUpperCase() || "LOCAL"}
        </span>
      </div>

      <div
        className="image-workspace-toolbar"
        role="toolbar"
        aria-label="Workspace preview controls"
      >
        {hasVisualResult && (
          <div
            className="image-workspace-view-modes"
            role="group"
            aria-label="Preview mode"
          >
            <button
              type="button"
              className={cx(
                "button button-small",
                view === "original" ? "button-primary" : "button-secondary",
              )}
              aria-pressed={view === "original"}
              onClick={() => setView("original")}
            >
              Original
            </button>
            <button
              type="button"
              className={cx(
                "button button-small",
                view === "result" ? "button-primary" : "button-secondary",
              )}
              aria-pressed={view === "result"}
              onClick={() => setView("result")}
            >
              Result
            </button>
            <button
              type="button"
              className={cx(
                "button button-small",
                view === "split" ? "button-primary" : "button-secondary",
              )}
              aria-pressed={view === "split"}
              onClick={() => setView("split")}
            >
              Before / After
            </button>
          </div>
        )}
        <div
          className="image-workspace-zoom-controls"
          role="group"
          aria-label="Zoom controls"
        >
          {zoomControls}
        </div>
        <button
          type="button"
          className="button button-ghost button-small"
          onClick={() => setFullscreen(true)}
          disabled={!beforeUrl && !resultUrl}
        >
          <Maximize2 size={15} aria-hidden="true" />
          Fullscreen
        </button>
      </div>

      {before && isCrop && (
        <div
          className="image-workspace-subbar"
          role="group"
          aria-label="Crop aspect ratio"
        >
          <span className="eyebrow">Aspect</span>
          <div className="chip-row">
            {ASPECT_OPTIONS.map((option) => (
              <button
                key={option.id}
                type="button"
                className={cx("chip", aspectId === option.id && "is-active")}
                aria-pressed={aspectId === option.id}
                onClick={() => applyAspect(option.id)}
                disabled={busy}
              >
                {option.label}
              </button>
            ))}
          </div>
          <button
            type="button"
            className="button button-ghost button-small"
            onClick={() => {
              if (!natural) return;
              setAspectId("free");
              commitCrop({
                x: 0,
                y: 0,
                width: natural.width,
                height: natural.height,
              });
            }}
            disabled={busy}
          >
            <RotateCcw size={14} aria-hidden="true" />
            Reset crop
          </button>
        </div>
      )}

      {before && isRegionTool && (
        <div className="image-workspace-subbar">
          <span className="muted small">
            {regions.length === 0
              ? "Drag on the image to add a region."
              : `${regions.length} region${regions.length === 1 ? "" : "s"} selected.`}
          </span>
          {regions.length > 0 && (
            <button
              type="button"
              className="button button-ghost button-small"
              onClick={() => onChange({ regions: "" })}
              disabled={busy}
            >
              <Trash2 size={14} aria-hidden="true" />
              Clear regions
            </button>
          )}
        </div>
      )}

      <div
        className={cx(
          "image-workspace-stage",
          hasVisualResult && view === "split" && "is-split",
        )}
        tabIndex={0}
        role="region"
        aria-label={`Scrollable preview for ${toolName}`}
      >
        {!before ? (
          <div className="image-workspace-empty">
            <ImageIcon size={28} aria-hidden="true" />
            <strong>Choose an image to start</strong>
            <span>Your preview and before/after comparison appear here.</span>
          </div>
        ) : hasVisualResult && view === "result" ? (
          <div
            className="image-workspace-canvas"
            style={{ transform: zoom > 1 ? `scale(${zoom})` : undefined }}
          >
            <img
              src={resultUrl ?? undefined}
              alt={`Processed result of ${result?.name ?? "image"}`}
              className="image-workspace-image"
              style={resultDisplayStyle}
              onLoad={(event) =>
                setResultNatural({
                  width: event.currentTarget.naturalWidth,
                  height: event.currentTarget.naturalHeight,
                })
              }
              draggable={false}
            />
          </div>
        ) : hasVisualResult && view === "split" ? (
          <div
            className="image-workspace-canvas"
            style={{ transform: zoom > 1 ? `scale(${zoom})` : undefined }}
          >
            <div className="image-workspace-split">
              <img
                src={resultUrl ?? undefined}
                alt={`Processed result of ${result?.name ?? "image"}`}
                className="image-workspace-image"
                style={resultDisplayStyle}
                onLoad={(event) =>
                  setResultNatural({
                    width: event.currentTarget.naturalWidth,
                    height: event.currentTarget.naturalHeight,
                  })
                }
                draggable={false}
              />
              <div
                className="image-workspace-split-before"
                style={{ clipPath: `inset(0 ${100 - split}% 0 0)` }}
              >
                <img
                  src={beforeUrl ?? undefined}
                  alt={`Original ${before.name}`}
                  className="image-workspace-image"
                  draggable={false}
                />
              </div>
              <span
                className="image-workspace-split-line"
                style={{ left: `${split}%` }}
                aria-hidden="true"
              />
            </div>
          </div>
        ) : (
          <div
            className="image-workspace-canvas"
            style={{ transform: zoom > 1 ? `scale(${zoom})` : undefined }}
          >
            <div className="image-workspace-image-wrap">
              <img
                src={beforeUrl ?? undefined}
                alt={`Original ${before.name}`}
                className="image-workspace-image"
                style={{ ...stageImageStyle, ...(originalDisplayStyle ?? {}) }}
                onLoad={(event) =>
                  setNatural({
                    width: event.currentTarget.naturalWidth,
                    height: event.currentTarget.naturalHeight,
                  })
                }
                draggable={false}
              />
              {(isCrop || isRegionTool) && natural && (
                <div
                  ref={overlayRef}
                  className={cx(
                    "image-workspace-overlay",
                    isCrop ? "is-crop" : "is-regions",
                  )}
                  onPointerDown={
                    isRegionTool && !dragRegion
                      ? (event) => {
                          if (
                            (event.target as HTMLElement).closest(
                              ".image-workspace-region-box, button",
                            )
                          )
                            return;
                          beginRegionDraw(event);
                        }
                      : undefined
                  }
                  onPointerMove={
                    isRegionTool
                      ? (event) => {
                          if (regionStartRef.current)
                            handleOverlayPointerMove(event);
                        }
                      : handleOverlayPointerMove
                  }
                  onPointerUp={handleOverlayPointerUp}
                  onPointerCancel={
                    isRegionTool
                      ? () => {
                          regionStartRef.current = null;
                          setDragRegion(null);
                        }
                      : () => {
                          cropDragRef.current = null;
                        }
                  }
                >
                  {isCrop && (
                    <div
                      className="image-workspace-crop-box"
                      style={{
                        left: `${(crop.x / natural.width) * 100}%`,
                        top: `${(crop.y / natural.height) * 100}%`,
                        width: `${(crop.width / natural.width) * 100}%`,
                        height: `${(crop.height / natural.height) * 100}%`,
                      }}
                      onPointerDown={(event) => beginCropDrag(event, "move")}
                    >
                      <span
                        className="image-workspace-crop-handle is-nw"
                        data-handle="nw"
                        onPointerDown={(event) => beginCropDrag(event, "nw")}
                      />
                      <span
                        className="image-workspace-crop-handle is-ne"
                        data-handle="ne"
                        onPointerDown={(event) => beginCropDrag(event, "ne")}
                      />
                      <span
                        className="image-workspace-crop-handle is-sw"
                        data-handle="sw"
                        onPointerDown={(event) => beginCropDrag(event, "sw")}
                      />
                      <span
                        className="image-workspace-crop-handle is-se"
                        data-handle="se"
                        onPointerDown={(event) => beginCropDrag(event, "se")}
                      />
                      <span className="image-workspace-crop-label">
                        {Math.round(crop.width)} × {Math.round(crop.height)} px
                      </span>
                    </div>
                  )}
                  {isRegionTool && (
                    <>
                      {regions.map((region, index) => (
                        <div
                          key={`${region.x}-${region.y}-${region.width}-${region.height}-${index}`}
                          className={cx(
                            "image-workspace-region-box",
                            toolId === "image_blur_face" &&
                              inputs.mode !== "pixelate" &&
                              "is-blur-preview",
                          )}
                          style={{
                            left: `${(region.x / natural.width) * 100}%`,
                            top: `${(region.y / natural.height) * 100}%`,
                            width: `${(region.width / natural.width) * 100}%`,
                            height: `${(region.height / natural.height) * 100}%`,
                          }}
                        >
                          <span>Region {index + 1}</span>
                          <button
                            type="button"
                            className="image-workspace-region-remove"
                            aria-label={`Remove region ${index + 1}`}
                            onClick={(event) => {
                              event.stopPropagation();
                              removeRegion(index);
                            }}
                            disabled={busy}
                          >
                            <X size={12} aria-hidden="true" />
                          </button>
                        </div>
                      ))}
                      {dragRegion && dragRegion.width > 0 && (
                        <div
                          className="image-workspace-region-box is-drawing"
                          style={{
                            left: `${(dragRegion.x / natural.width) * 100}%`,
                            top: `${(dragRegion.y / natural.height) * 100}%`,
                            width: `${(dragRegion.width / natural.width) * 100}%`,
                            height: `${(dragRegion.height / natural.height) * 100}%`,
                          }}
                        />
                      )}
                      {regions.length === 0 && !dragRegion && (
                        <span className="image-workspace-overlay-hint">
                          Drag to draw a region on the photo
                        </span>
                      )}
                    </>
                  )}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {hasVisualResult && view === "split" && (
        <label className="image-workspace-split-slider">
          <span>Before / After reveal</span>
          <input
            type="range"
            min={0}
            max={100}
            value={split}
            onChange={(event) => setSplit(Number(event.target.value))}
            aria-label="Reveal original image percentage"
          />
          <span className="muted small">{split}% original</span>
        </label>
      )}

      <div className="image-workspace-info" aria-live="polite">
        <div>
          <span className="eyebrow">Original</span>
          <strong>
            {before
              ? `${originalMeta?.width ?? (Number(outputRecord.originalWidth) || "—")} × ${originalMeta?.height ?? (Number(outputRecord.originalHeight) || "—")} px`
              : "No file selected"}
          </strong>
          <span className="muted small">
            {before
              ? `${formatBytes(before.bytes.length)} · ${(before.format ?? before.mime).toUpperCase()}`
              : "Choose a local image"}
          </span>
        </div>
        <div>
          <span className="eyebrow">Processed</span>
          <strong>
            {hasVisualResult
              ? `${resultWidth ?? "—"} × ${resultHeight ?? "—"} px`
              : result
                ? "Archive ready"
                : busy
                  ? "Processing…"
                  : "Run the tool"}
          </strong>
          <span className="muted small">
            {result
              ? `${formatBytes(result.bytes.length)} · ${(result.format ?? result.mime).toUpperCase()}`
              : before
                ? "Your result will appear here"
                : "—"}
          </span>
        </div>
        <div>
          <span className="eyebrow">Size change</span>
          <strong>
            {typeof reduction === "number" &&
            Number.isFinite(reduction) &&
            result
              ? `${reduction >= 0 ? "−" : "+"}${Math.abs(reduction * 100).toFixed(1)}%`
              : "—"}
          </strong>
          <span className="muted small">
            {result
              ? "Measured from actual file bytes"
              : "Shown after processing"}
          </span>
        </div>
        <div>
          <span className="eyebrow">Format</span>
          <strong>
            {hasVisualResult
              ? String(
                  outputRecord.format ?? result?.format ?? "image",
                ).toUpperCase()
              : result
                ? String(outputRecord.format ?? "ZIP").toUpperCase()
                : before
                  ? (before.format ?? before.mime).toUpperCase()
                  : "—"}
          </strong>
          <span className="muted small">
            {isCrop
              ? "Drag box or corners; changes update inputs"
              : isRegionTool
                ? "Drag to add; click × to remove"
                : canPanZoom
                  ? "Scroll the stage to pan at zoom"
                  : "Tap a zoom control to inspect pixels"}
          </span>
        </div>
      </div>

      {fileCount > 1 && (
        <p className="muted small image-workspace-note">
          {fileCount} images are selected. The workspace previews the first
          image; shared settings apply to every file when you run the tool.
        </p>
      )}

      {isAdjust && (
        <p className="muted small image-workspace-note">
          {filter
            ? "Preview uses an approximate live CSS filter. The exported image is produced by the full pixel engine with the same settings."
            : "This adjustment is applied by the pixel engine on run; press Run to refresh the comparison."}
        </p>
      )}

      {isCrop && (
        <p className="muted small image-workspace-note">
          The crop rectangle is stored in image pixels and maps 1:1 to exported
          pixels. Pixels outside the rectangle are discarded in the result.
        </p>
      )}

      {isRegionTool && (
        <p className="muted small image-workspace-note">
          Regions are rectangles in image pixel coordinates. Effects are applied
          to exported pixels, not as removable overlays. Automatic face
          detection is only attempted if the browser exposes FaceDetector;
          manual regions are always applied.
        </p>
      )}

      <Dialog
        open={fullscreen}
        onClose={() => setFullscreen(false)}
        title={`${toolName} — fullscreen preview`}
        description={
          before
            ? `${before.name} · ${originalMeta?.width ?? "?"} × ${originalMeta?.height ?? "?"} px`
            : undefined
        }
        size="large"
      >
        <div className="image-workspace-fullscreen">
          {hasVisualResult && view === "result" ? (
            <img
              src={resultUrl ?? undefined}
              alt={`Processed result of ${result?.name ?? "image"}`}
              className="image-workspace-image"
            />
          ) : hasVisualResult && view === "split" ? (
            <div className="image-workspace-split">
              <img
                src={resultUrl ?? undefined}
                alt={`Processed result of ${result?.name ?? "image"}`}
                className="image-workspace-image"
              />
              <div
                className="image-workspace-split-before"
                style={{ clipPath: `inset(0 ${100 - split}% 0 0)` }}
              >
                <img
                  src={beforeUrl ?? undefined}
                  alt={`Original ${before?.name ?? "image"}`}
                  className="image-workspace-image"
                />
              </div>
              <span
                className="image-workspace-split-line"
                style={{ left: `${split}%` }}
                aria-hidden="true"
              />
            </div>
          ) : beforeUrl ? (
            <img
              src={beforeUrl}
              alt={`Original ${before?.name ?? "image"}`}
              className="image-workspace-image"
              style={originalDisplayStyle}
            />
          ) : (
            <p className="muted small">No image selected.</p>
          )}
        </div>
      </Dialog>
    </section>
  );
}

// Small standalone comparison view used by result renderers for image_compare.
export function ImageCompareResultView({
  before,
  after,
  difference,
  toolName = "Image comparison",
}: {
  before: WorkspaceImage;
  after: WorkspaceImage;
  difference: WorkspaceImage;
  toolName?: string;
}) {
  const [mode, setMode] = useState<"side" | "slider" | "difference">("side");
  const [split, setSplit] = useState(50);
  const beforeUrl = useBlobUrl(before.bytes, before.mime);
  const afterUrl = useBlobUrl(after.bytes, after.mime);
  const diffUrl = useBlobUrl(difference.bytes, difference.mime);
  return (
    <div
      className="image-compare-view"
      aria-label={`${toolName} visual comparison`}
    >
      <div
        className="image-workspace-toolbar"
        role="toolbar"
        aria-label="Comparison view controls"
      >
        <div
          className="image-workspace-view-modes"
          role="group"
          aria-label="Comparison mode"
        >
          {(
            [
              ["side", "Side by side"],
              ["slider", "Before / After slider"],
              ["difference", "Difference heatmap"],
            ] as const
          ).map(([value, label]) => (
            <button
              key={value}
              type="button"
              className={cx(
                "button button-small",
                mode === value ? "button-primary" : "button-secondary",
              )}
              aria-pressed={mode === value}
              onClick={() => setMode(value)}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
      {mode === "side" && (
        <div className="processing-compare-grid">
          <figure>
            <figcaption>Image A · {before.name}</figcaption>
            <img
              src={beforeUrl ?? undefined}
              alt={`Image A ${before.name}`}
              className="image-workspace-image"
            />
          </figure>
          <figure>
            <figcaption>Image B · {after.name}</figcaption>
            <img
              src={afterUrl ?? undefined}
              alt={`Image B ${after.name}`}
              className="image-workspace-image"
            />
          </figure>
        </div>
      )}
      {mode === "slider" && (
        <div className="image-compare-slider">
          <div className="image-workspace-split">
            <img
              src={afterUrl ?? undefined}
              alt={`Image B ${after.name}`}
              className="image-workspace-image"
            />
            <div
              className="image-workspace-split-before"
              style={{ clipPath: `inset(0 ${100 - split}% 0 0)` }}
            >
              <img
                src={beforeUrl ?? undefined}
                alt={`Image A ${before.name}`}
                className="image-workspace-image"
              />
            </div>
            <span
              className="image-workspace-split-line"
              style={{ left: `${split}%` }}
              aria-hidden="true"
            />
          </div>
          <label className="image-workspace-split-slider">
            <span>Image A reveal</span>
            <input
              type="range"
              min={0}
              max={100}
              value={split}
              onChange={(event) => setSplit(Number(event.target.value))}
              aria-label="Reveal image A percentage"
            />
            <span className="muted small">{split}%</span>
          </label>
        </div>
      )}
      {mode === "difference" && (
        <figure className="image-compare-diff">
          <figcaption>Difference heatmap · {difference.name}</figcaption>
          <img
            src={diffUrl ?? undefined}
            alt="Difference heatmap between images A and B"
            className="image-workspace-image"
          />
        </figure>
      )}
      <p className="muted small" style={{ marginTop: 8 }}>
        Visual similarity is not proof of semantic equivalence. Gray pixels are
        within the sensitivity threshold; red/magenta mark changed pixels beyond
        it.
      </p>
    </div>
  );
}
