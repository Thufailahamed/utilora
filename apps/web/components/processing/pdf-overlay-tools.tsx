"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from "react";
import {
  Circle,
  Eraser,
  Image as ImageIcon,
  LoaderCircle,
  Minus,
  MousePointer2,
  PenLine,
  Redo2,
  Square,
  StickyNote,
  Trash2,
  Type,
  Undo2,
  Upload,
  X,
} from "lucide-react";
import type { PickedFile } from "@/components/processing/file-selection";
import { cx } from "@/components/ui/primitives";
import { useBrowserPdf } from "@/lib/pdf-browser";
import {
  PdfPageNav,
  PdfPageView,
  clamp01,
  pointerToNormalized,
} from "@/components/processing/pdf-page-canvas";

type VisualProps = {
  toolId: string;
  files: PickedFile[];
  inputs: Record<string, unknown>;
  disabled?: boolean;
  onChange: (patch: Record<string, unknown>) => void;
};

const FONT_CSS: Record<string, string> = {
  helvetica: "Arial, Helvetica, sans-serif",
  "helvetica-bold": "Arial, Helvetica, sans-serif",
  "helvetica-italic": "Arial, Helvetica, sans-serif",
  times: "'Times New Roman', Times, serif",
  "times-bold": "'Times New Roman', Times, serif",
  "times-italic": "'Times New Roman', Times, serif",
  courier: "'Courier New', Courier, monospace",
  "courier-bold": "'Courier New', Courier, monospace",
};

function fontCss(font: string | undefined) {
  return FONT_CSS[font ?? "helvetica"] ?? FONT_CSS.helvetica!;
}

function fontStyle(font: string | undefined) {
  return {
    fontFamily: fontCss(font),
    fontWeight: font?.includes("bold") ? 700 : 400,
    fontStyle: font?.includes("italic") ? "italic" : "normal",
  } as const;
}

function usePDFStage(file: PickedFile | undefined) {
  const { open, pageCount, loading, error } = useBrowserPdf(
    file?.bytes ?? null,
    file?.id,
  );
  const [page, setPage] = useState(1);
  useEffect(() => {
    setPage(1);
  }, [file?.id]);
  useEffect(() => {
    if (pageCount && page > pageCount) setPage(pageCount);
  }, [pageCount, page]);
  return { open, pageCount, loading, error, page, setPage };
}

function StageShell({
  file,
  loading,
  error,
  open,
  pageCount,
  page,
  setPage,
  zoom,
  onZoom,
  toolbar,
  overlay,
  overlayHandlers,
  overlayLabel,
  footer,
}: {
  file: PickedFile | undefined;
  loading: boolean;
  error: string;
  open: ReturnType<typeof useBrowserPdf>["open"];
  pageCount: number;
  page: number;
  setPage: (page: number) => void;
  zoom: number;
  onZoom?: (zoom: number) => void;
  toolbar?: ReactNode;
  overlay?: ReactNode;
  overlayHandlers?: Parameters<typeof PdfPageView>[0]["overlayHandlers"];
  overlayLabel?: string;
  footer?: ReactNode;
}) {
  if (!file)
    return (
      <div className="callout">
        <div>
          <strong>Choose a PDF file above to open the visual workspace</strong>
          <p style={{ marginTop: 4 }}>
            The file stays in your browser memory; nothing is uploaded.
          </p>
        </div>
      </div>
    );
  return (
    <section className="pdf-studio" aria-label="PDF visual workspace">
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      {loading ? (
        <p className="status-line" role="status">
          <LoaderCircle size={14} className="spin" aria-hidden="true" /> Loading
          PDF for preview…
        </p>
      ) : (
        <>
          {toolbar}
          <div className="pdf-studio-toolbar-row">
            <PdfPageNav
              page={page}
              pageCount={Math.max(1, pageCount)}
              onPage={setPage}
            />
            {onZoom && (
              <label className="pdf-org-zoom">
                <span>Zoom</span>
                <input
                  type="range"
                  min={0.8}
                  max={2.4}
                  step={0.1}
                  value={zoom}
                  onChange={(event) => onZoom(Number(event.target.value))}
                  aria-label="Preview zoom"
                />
              </label>
            )}
          </div>
          <PdfPageView
            open={open}
            pageNumber={page}
            zoom={zoom}
            overlay={overlay}
            overlayHandlers={overlayHandlers}
            overlayLabel={overlayLabel}
          />
          {footer}
        </>
      )}
    </section>
  );
}

/* ========================================================================== */
/* Edit PDF                                                                    */
/* ========================================================================== */

type EditorEl = {
  id: string;
  type: "text" | "image" | "rectangle" | "ellipse" | "line" | "freehand";
  page: number;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation?: number;
  opacity?: number;
  color?: string;
  fill?: string;
  strokeWidth?: number;
  text?: string;
  fontSize?: number;
  font?: string;
  dataUrl?: string;
  points?: [number, number][];
};

type StoredEditorEl = Omit<EditorEl, "id">;

let localId = 0;
const newId = (prefix: string) =>
  `${prefix}_${++localId}_${Date.now().toString(36)}`;

function parseJsonArray<T>(value: unknown): T[] {
  if (typeof value !== "string" || !value.trim()) return [];
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
}

function normalizeEl(
  item: StoredEditorEl,
  index: number,
  pageCount: number,
): EditorEl {
  return {
    ...item,
    id: newId("el"),
    page: Math.min(Math.max(1, Number(item.page ?? 1)), Math.max(1, pageCount)),
    x: clamp01(Number(item.x ?? 0)),
    y: clamp01(Number(item.y ?? 0)),
    width: Math.max(0.02, Math.min(1, Number(item.width ?? 0.2))),
    height: Math.max(0.02, Math.min(1, Number(item.height ?? 0.08))),
    rotation: Number(item.rotation ?? 0),
    opacity: Number(item.opacity ?? 1),
    color: typeof item.color === "string" ? item.color : "#111827",
    fontSize: Number(item.fontSize ?? 16),
    font: typeof item.font === "string" ? item.font : "helvetica",
    strokeWidth: Number(item.strokeWidth ?? 2),
    ...(typeof item.text === "string" ? { text: item.text } : {}),
    ...(typeof item.dataUrl === "string" ? { dataUrl: item.dataUrl } : {}),
  };
}

function serializeEditorEls(items: EditorEl[]): string {
  return JSON.stringify(
    items.map((item) => {
      const { id: _id, ...rest } = item;
      void _id;
      return rest;
    }),
  );
}

function localResize(
  original: {
    x: number;
    y: number;
    width: number;
    height: number;
    rotation?: number;
  },
  dx: number,
  dy: number,
) {
  const rad = ((original.rotation ?? 0) * Math.PI) / 180;
  const localDx = dx * Math.cos(rad) + dy * Math.sin(rad);
  const localDy = -dx * Math.sin(rad) + dy * Math.cos(rad);
  const width = Math.min(1, Math.max(0.02, original.width + localDx));
  const height = Math.min(1, Math.max(0.02, original.height - localDy));
  const y = Math.max(
    0,
    Math.min(1 - height, original.y + original.height - height),
  );
  const x = Math.max(0, Math.min(1 - width, original.x));
  return { x, y, width, height };
}

type DragGeometry = {
  x: number;
  y: number;
  width: number;
  height: number;
  rotation?: number;
};

type ActiveDrag<T extends DragGeometry = DragGeometry> = {
  kind: "move" | "resize";
  id: string;
  original: T;
  start: { x: number; y: number };
  overlay: HTMLDivElement;
};

export function PdfEditor({ files, inputs, onChange, disabled }: VisualProps) {
  const file = files[0];
  const stage = usePDFStage(file);
  const [zoom, setZoom] = useState(1.15);
  const [elements, setElements] = useState<EditorEl[]>(() =>
    parseJsonArray<StoredEditorEl>(inputs.elements)
      .slice(0, 200)
      .map((item, index) => normalizeEl(item, index, 1)),
  );
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [tool, setTool] = useState<"select" | EditorEl["type"]>("select");
  const [style, setStyle] = useState({
    color: "#111827",
    fill: "",
    fillEnabled: false,
    fontSize: 16,
    font: "helvetica",
    opacity: 1,
    strokeWidth: 2,
  });
  const [past, setPast] = useState<EditorEl[][]>([]);
  const [future, setFuture] = useState<EditorEl[][]>([]);
  const [draft, setDraft] = useState<EditorEl | null>(null);
  const draftRef = useRef<EditorEl | null>(null);
  const setDraftBoth = useCallback((value: EditorEl | null) => {
    draftRef.current = value;
    setDraft(value);
  }, []);
  const [activeDrag, setActiveDrag] = useState<ActiveDrag<EditorEl> | null>(
    null,
  );
  const [notice, setNotice] = useState("");
  const overlayRef = useRef<HTMLDivElement | null>(null);
  const drawRef = useRef<{
    startX: number;
    startY: number;
    points: [number, number][];
  } | null>(null);
  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const pendingImagePoint = useRef({ x: 0.15, y: 0.15 });
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  const lastFileRef = useRef<string | undefined>(file?.id);
  const pageCountRef = useRef(stage.pageCount);
  pageCountRef.current = stage.pageCount;

  useEffect(() => {
    if (lastFileRef.current === file?.id) return;
    lastFileRef.current = file?.id;
    setElements(
      parseJsonArray<StoredEditorEl>(inputs.elements)
        .slice(0, 200)
        .map((item, index) =>
          normalizeEl(item, index, Math.max(1, stage.pageCount)),
        ),
    );
    setSelectedId(null);
    setPast([]);
    setFuture([]);
    setDraftBoth(null);
    // State intentionally resets when the selected file or tool changes.
  }, [file?.id]);

  useEffect(() => {
    onChangeRef.current({ elements: serializeEditorEls(elements) });
  }, [elements]);

  const selected = elements.find((item) => item.id === selectedId) ?? null;
  const pageElements = useMemo(
    () => elements.filter((item) => item.page === stage.page),
    [elements, stage.page],
  );

  const pushHistory = useCallback((snapshot: EditorEl[]) => {
    setPast((current) => [...current.slice(-29), snapshot]);
    setFuture([]);
  }, []);

  const commit = useCallback(
    (next: EditorEl[]) => {
      pushHistory(elements);
      setElements(next);
    },
    [elements, pushHistory],
  );

  const updateSelected = (patch: Partial<EditorEl>) => {
    if (!selectedId) return;
    const next = elements.map((item) =>
      item.id === selectedId ? { ...item, ...patch } : item,
    );
    // Live style adjustments do not spam undo history; commit once per change.
    setElements(next);
    onChangeRef.current({ elements: serializeEditorEls(next) });
  };

  const undo = () => {
    const previous = past[past.length - 1];
    if (!previous) return;
    setFuture((current) => [elements, ...current].slice(0, 30));
    setPast((current) => current.slice(0, -1));
    setElements(previous);
    setSelectedId(null);
  };
  const redo = () => {
    const next = future[0];
    if (!next) return;
    setPast((current) => [...current, elements].slice(-30));
    setFuture((current) => current.slice(1));
    setElements(next);
    setSelectedId(null);
  };

  useEffect(() => {
    if (!activeDrag) return;
    const move = (event: PointerEvent) => {
      const point = pointerToNormalized(event, activeDrag.overlay);
      const dx = point.x - activeDrag.start.x;
      const dy = point.y - activeDrag.start.y;
      setElements((current) =>
        current.map((item) => {
          if (item.id !== activeDrag.id) return item;
          if (activeDrag.kind === "move") {
            return {
              ...item,
              x: Math.min(
                1 - item.width,
                Math.max(0, activeDrag.original.x + dx),
              ),
              y: Math.min(
                1 - item.height,
                Math.max(0, activeDrag.original.y + dy),
              ),
            };
          }
          const resized = localResize(activeDrag.original, dx, dy);
          return { ...item, ...resized };
        }),
      );
    };
    const up = () => {
      pushHistory(
        elements.map((item) =>
          item.id === activeDrag.id ? activeDrag.original : item,
        ),
      );
      setActiveDrag(null);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    return () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
    };
    // State intentionally resets when the selected file or tool changes.
  }, [activeDrag]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (!selectedId || disabled) return;
      const target = event.target as HTMLElement | null;
      if (target && ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName))
        return;
      if (event.key === "Delete" || event.key === "Backspace") {
        event.preventDefault();
        commit(elements.filter((item) => item.id !== selectedId));
        setSelectedId(null);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [selectedId, elements, commit, disabled]);

  function startDraw(event: ReactPointerEvent<HTMLDivElement>) {
    if (disabled) return;
    const point = pointerToNormalized(event, event.currentTarget);
    overlayRef.current = event.currentTarget;
    if (tool === "select") {
      setSelectedId(null);
      return;
    }
    if (tool === "text") {
      const element: EditorEl = {
        id: newId("el"),
        type: "text",
        page: stage.page,
        x: Math.min(0.98 - 0.34, point.x),
        y: Math.min(0.98 - 0.07, point.y),
        width: 0.34,
        height: 0.07,
        rotation: 0,
        opacity: style.opacity,
        color: style.color,
        text: "New text",
        fontSize: style.fontSize,
        font: style.font,
      };
      commit([...elements, element]);
      setSelectedId(element.id);
      setTool("select");
      return;
    }
    if (tool === "image") {
      pendingImagePoint.current = { x: point.x, y: point.y };
      imageInputRef.current?.click();
      return;
    }
    drawRef.current = {
      startX: point.x,
      startY: point.y,
      points: tool === "freehand" ? [[point.x, point.y]] : [],
    };
    if (tool === "freehand") {
      setDraftBoth({
        id: "draft",
        type: "freehand",
        page: stage.page,
        x: point.x,
        y: point.y,
        width: 0.002,
        height: 0.002,
        opacity: style.opacity,
        color: style.color,
        strokeWidth: style.strokeWidth,
        points: [[point.x, point.y]],
      });
    } else {
      setDraftBoth({
        id: "draft",
        type: tool,
        page: stage.page,
        x: point.x,
        y: point.y,
        width: 0,
        height: 0,
        opacity: style.opacity,
        color: style.color,
        fill:
          style.fill && (tool === "rectangle" || tool === "ellipse")
            ? style.fill
            : undefined,
        strokeWidth: style.strokeWidth,
      });
    }
  }

  function moveDraw(event: ReactPointerEvent<HTMLDivElement>) {
    const currentDraft = draftRef.current;
    if (!drawRef.current || !currentDraft) return;
    const point = pointerToNormalized(event, event.currentTarget);
    const draw = drawRef.current;
    if (currentDraft.type === "freehand") {
      const last = draw.points[draw.points.length - 1];
      if (last && Math.hypot(point.x - last[0], point.y - last[1]) < 0.004)
        return;
      draw.points.push([point.x, point.y]);
      const xs = draw.points.map((p) => p[0]);
      const ys = draw.points.map((p) => p[1]);
      const x = Math.min(...xs);
      const y = Math.min(...ys);
      setDraftBoth({
        ...currentDraft,
        x,
        y,
        width: Math.max(0.002, Math.max(...xs) - x),
        height: Math.max(0.002, Math.max(...ys) - y),
        points: [...draw.points],
      });
      return;
    }
    const x = Math.min(draw.startX, point.x);
    const y = Math.min(draw.startY, point.y);
    setDraftBoth({
      ...currentDraft,
      x,
      y,
      width: Math.abs(point.x - draw.startX),
      height: Math.abs(point.y - draw.startY),
    });
  }

  function endDraw() {
    const currentDraft = draftRef.current;
    if (!currentDraft || !drawRef.current) return;
    const minimum = currentDraft.type === "freehand" ? 0.003 : 0.012;
    const valid =
      currentDraft.type === "freehand"
        ? (currentDraft.points?.length ?? 0) > 1
        : currentDraft.width >= minimum && currentDraft.height >= minimum;
    if (valid) {
      const withId = { ...currentDraft, id: newId("el") } as EditorEl;
      commit([...elements, withId]);
      setSelectedId(withId.id);
    }
    setDraftBoth(null);
    drawRef.current = null;
  }

  function onImageChosen(fileList: FileList | null) {
    const image = fileList?.[0];
    if (!image) return;
    if (image.size > 5_000_000) {
      setNotice("Images for the editor are limited to 5 MB.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result ?? "");
      if (!dataUrl.startsWith("data:image/")) return;
      const width = 0.26;
      const height = 0.18;
      const element: EditorEl = {
        id: newId("el"),
        type: "image",
        page: stage.page,
        x: Math.min(
          1 - width,
          Math.max(0, pendingImagePoint.current.x - width / 2),
        ),
        y: Math.min(
          1 - height,
          Math.max(0, pendingImagePoint.current.y - height / 2),
        ),
        width,
        height,
        rotation: 0,
        opacity: style.opacity,
        dataUrl,
      };
      commit([...elements, element]);
      setSelectedId(element.id);
      setTool("select");
    };
    reader.readAsDataURL(image);
  }

  const overlay = (
    <>
      {[...pageElements, ...(draft ? [draft] : [])].map((item) => (
        <OverlayElementBox
          key={item.id}
          item={item}
          selected={item.id === selectedId}
          disabled={disabled}
          onPointerDown={(event) => {
            if (disabled || tool !== "select" || item.id === "draft") return;
            event.stopPropagation();
            setSelectedId(item.id);
            overlayRef.current = event.currentTarget.closest(
              ".pdf-stage-overlay",
            ) as HTMLDivElement | null;
            const overlayNode = overlayRef.current;
            if (!overlayNode) return;
            const point = pointerToNormalized(event, overlayNode);
            setActiveDrag({
              kind: "move",
              id: item.id,
              original: { ...item },
              start: point,
              overlay: overlayNode,
            });
          }}
          onResizePointerDown={(event) => {
            if (disabled || item.id === "draft") return;
            event.stopPropagation();
            const overlayNode = event.currentTarget.closest(
              ".pdf-stage-overlay",
            ) as HTMLDivElement | null;
            if (!overlayNode) return;
            overlayRef.current = overlayNode;
            const point = pointerToNormalized(event, overlayNode);
            setActiveDrag({
              kind: "resize",
              id: item.id,
              original: { ...item },
              start: point,
              overlay: overlayNode,
            });
          }}
        />
      ))}
    </>
  );

  return (
    <StageShell
      file={file}
      loading={stage.loading}
      error={stage.error}
      open={stage.open}
      pageCount={stage.pageCount}
      page={stage.page}
      setPage={stage.setPage}
      zoom={zoom}
      onZoom={setZoom}
      overlay={overlay}
      overlayHandlers={{
        onPointerDown: startDraw,
        onPointerMove: moveDraw,
        onPointerUp: endDraw,
        onPointerCancel: endDraw,
      }}
      overlayLabel="PDF editor canvas"
      toolbar={
        <div className="pdf-tool-wrap">
          <div
            className="pdf-tool-row"
            role="toolbar"
            aria-label="Editor tools"
          >
            {(
              [
                ["select", MousePointer2, "Select / move"],
                ["text", Type, "Add text"],
                ["image", ImageIcon, "Add image"],
                ["rectangle", Square, "Rectangle"],
                ["ellipse", Circle, "Ellipse"],
                ["line", Minus, "Line"],
                ["freehand", PenLine, "Freehand"],
              ] as const
            ).map(([value, Icon, label]) => (
              <button
                key={value}
                type="button"
                className={cx(
                  "button button-small",
                  tool === value ? "button-primary" : "button-secondary",
                )}
                aria-pressed={tool === value}
                disabled={disabled}
                onClick={() => {
                  if (value === "image") {
                    pendingImagePoint.current = { x: 0.5, y: 0.5 };
                    imageInputRef.current?.click();
                    setTool("image");
                  } else setTool(value);
                }}
              >
                <Icon size={14} aria-hidden="true" /> {label}
              </button>
            ))}
            <span className="pdf-tool-sep" aria-hidden="true" />
            <label className="pdf-color-field">
              <span>Color</span>
              <input
                type="color"
                value={style.color}
                disabled={disabled}
                onChange={(event) => {
                  setStyle((current) => ({
                    ...current,
                    color: event.target.value,
                  }));
                  if (selected) updateSelected({ color: event.target.value });
                }}
                aria-label="Element color"
              />
            </label>
            <label className="pdf-inline-check">
              <input
                type="checkbox"
                checked={style.fillEnabled}
                disabled={disabled}
                onChange={(event) =>
                  setStyle((current) => ({
                    ...current,
                    fillEnabled: event.target.checked,
                  }))
                }
              />
              Fill shapes
            </label>
            <label className="pdf-color-field">
              <span>Fill</span>
              <input
                type="color"
                value={style.fill || "#fde68a"}
                disabled={disabled || !style.fillEnabled}
                onChange={(event) => {
                  setStyle((current) => ({
                    ...current,
                    fill: event.target.value,
                  }));
                  if (selected && style.fillEnabled)
                    updateSelected({ fill: event.target.value });
                }}
                aria-label="Shape fill color"
              />
            </label>
            <button
              type="button"
              className="button button-ghost button-small"
              onClick={undo}
              disabled={disabled || past.length === 0}
            >
              <Undo2 size={14} aria-hidden="true" /> Undo
            </button>
            <button
              type="button"
              className="button button-ghost button-small"
              onClick={redo}
              disabled={disabled || future.length === 0}
            >
              <Redo2 size={14} aria-hidden="true" /> Redo
            </button>
          </div>
          <input
            ref={imageInputRef}
            type="file"
            accept="image/png,image/jpeg"
            className="sr-only"
            tabIndex={-1}
            aria-hidden="true"
            onChange={(event) => {
              onImageChosen(event.target.files);
              event.target.value = "";
            }}
          />
          <p className="muted small">
            Pick a tool and click or drag on the page. Existing embedded text is
            not edited; edits are added as new overlay content and flattened on
            export. Elements on other pages:{" "}
            {elements.length - pageElements.length}.
          </p>
          {notice && (
            <p className="status-line" role="status">
              {notice}
            </p>
          )}
          {selected && (
            <div
              className="pdf-properties"
              aria-label="Selected element properties"
            >
              <strong>Selected: {selected.type}</strong>
              {selected.type === "text" && (
                <>
                  <label className="field">
                    <span className="field-label">Text</span>
                    <textarea
                      rows={2}
                      value={selected.text ?? ""}
                      disabled={disabled}
                      onChange={(event) =>
                        updateSelected({
                          text: event.target.value.slice(0, 5000),
                        })
                      }
                    />
                  </label>
                  <div className="pdf-props-grid">
                    <label className="field">
                      <span className="field-label">Font size</span>
                      <input
                        type="number"
                        min={4}
                        max={200}
                        value={selected.fontSize ?? 16}
                        disabled={disabled}
                        onChange={(event) =>
                          updateSelected({
                            fontSize: Math.max(
                              4,
                              Math.min(200, Number(event.target.value) || 16),
                            ),
                          })
                        }
                      />
                    </label>
                    <label className="field">
                      <span className="field-label">Font</span>
                      <select
                        value={selected.font ?? "helvetica"}
                        disabled={disabled}
                        onChange={(event) =>
                          updateSelected({ font: event.target.value })
                        }
                      >
                        {[
                          "helvetica",
                          "helvetica-bold",
                          "helvetica-italic",
                          "times",
                          "times-bold",
                          "times-italic",
                          "courier",
                          "courier-bold",
                        ].map((font) => (
                          <option key={font} value={font}>
                            {font}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>
                </>
              )}
              <div className="pdf-props-grid">
                <label className="field">
                  <span className="field-label">Rotation (° clockwise)</span>
                  <input
                    type="number"
                    min={-180}
                    max={180}
                    value={Math.round(selected.rotation ?? 0)}
                    disabled={disabled}
                    onChange={(event) =>
                      updateSelected({
                        rotation: Math.max(
                          -180,
                          Math.min(180, Number(event.target.value) || 0),
                        ),
                      })
                    }
                  />
                </label>
                <label className="field">
                  <span className="field-label">Opacity</span>
                  <input
                    type="range"
                    min={0.05}
                    max={1}
                    step={0.05}
                    value={selected.opacity ?? 1}
                    disabled={disabled}
                    onChange={(event) =>
                      updateSelected({ opacity: Number(event.target.value) })
                    }
                  />
                </label>
                <label className="field">
                  <span className="field-label">Stroke width</span>
                  <input
                    type="number"
                    min={0.5}
                    max={30}
                    step={0.5}
                    value={selected.strokeWidth ?? 2}
                    disabled={disabled}
                    onChange={(event) =>
                      updateSelected({
                        strokeWidth: Math.max(
                          0.5,
                          Math.min(30, Number(event.target.value) || 2),
                        ),
                      })
                    }
                  />
                </label>
              </div>
              <button
                type="button"
                className="button button-secondary button-small"
                disabled={disabled}
                onClick={() => {
                  commit(elements.filter((item) => item.id !== selected.id));
                  setSelectedId(null);
                }}
              >
                <Trash2 size={14} aria-hidden="true" /> Delete selected element
              </button>
            </div>
          )}
        </div>
      }
    />
  );
}

function OverlayElementBox({
  item,
  selected,
  disabled,
  onPointerDown,
  onResizePointerDown,
}: {
  item: EditorEl;
  selected: boolean;
  disabled?: boolean;
  onPointerDown: (event: ReactPointerEvent<HTMLDivElement>) => void;
  onResizePointerDown: (event: ReactPointerEvent<HTMLButtonElement>) => void;
}) {
  const style: React.CSSProperties = {
    left: `${item.x * 100}%`,
    top: `${item.y * 100}%`,
    width: `${item.width * 100}%`,
    height: `${item.height * 100}%`,
    transform: `rotate(${item.rotation ?? 0}deg)`,
    transformOrigin: "0% 100%",
    opacity: item.opacity ?? 1,
  };
  const color = item.color ?? "#111827";
  let inner: ReactNode = null;
  if (item.type === "text") {
    inner = (
      <span
        style={{
          ...fontStyle(item.font),
          color,
          fontSize: `${item.fontSize ?? 16}px`,
          lineHeight: 1.2,
          whiteSpace: "pre-wrap",
          overflow: "hidden",
          display: "block",
          width: "100%",
          height: "100%",
        }}
      >
        {item.text || "Text"}
      </span>
    );
  } else if (item.type === "image" && item.dataUrl) {
    inner = (
      // State intentionally resets when the selected file or tool changes.
      <img
        src={item.dataUrl}
        alt="Placed image"
        style={{
          width: "100%",
          height: "100%",
          objectFit: "contain",
          display: "block",
          pointerEvents: "none",
        }}
        draggable={false}
      />
    );
  } else if (item.type === "rectangle") {
    inner = (
      <span
        style={{
          display: "block",
          width: "100%",
          height: "100%",
          border: `${item.strokeWidth ?? 2}px solid ${color}`,
          background: item.fill || "transparent",
          boxSizing: "border-box",
        }}
      />
    );
  } else if (item.type === "ellipse") {
    inner = (
      <span
        style={{
          display: "block",
          width: "100%",
          height: "100%",
          border: `${item.strokeWidth ?? 2}px solid ${color}`,
          background: item.fill || "transparent",
          borderRadius: "50%",
          boxSizing: "border-box",
        }}
      />
    );
  } else if (item.type === "line") {
    inner = (
      <svg
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        style={{ width: "100%", height: "100%", overflow: "visible" }}
        aria-hidden="true"
      >
        <line
          x1="0"
          y1="0"
          x2="100"
          y2="100"
          stroke={color}
          strokeWidth={3}
          vectorEffect="non-scaling-stroke"
        />
      </svg>
    );
  } else if (item.type === "freehand") {
    const points = (item.points ?? []).map(([px, py]) => {
      const relX = item.width > 0 ? ((px - item.x) / item.width) * 100 : 0;
      const relY = item.height > 0 ? ((py - item.y) / item.height) * 100 : 0;
      return `${relX},${relY}`;
    });
    inner = (
      <svg
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        style={{ width: "100%", height: "100%", overflow: "visible" }}
        aria-hidden="true"
      >
        <polyline
          points={points.join(" ")}
          fill="none"
          stroke={color}
          strokeWidth={3}
          vectorEffect="non-scaling-stroke"
          strokeLinejoin="round"
          strokeLinecap="round"
        />
      </svg>
    );
  }
  return (
    <div
      className={cx(
        "pdf-overlay-item",
        selected && "is-selected",
        item.id === "draft" && "is-draft",
      )}
      style={style}
      onPointerDown={onPointerDown}
      role="group"
      aria-label={`${item.type} element${selected ? " (selected)" : ""}`}
    >
      {inner}
      {selected && item.id !== "draft" && !disabled && (
        <button
          type="button"
          className="pdf-overlay-handle pdf-overlay-handle-editor"
          aria-label="Resize selected element"
          onPointerDown={onResizePointerDown}
        />
      )}
    </div>
  );
}

/* ========================================================================== */
/* Annotate PDF                                                                */
/* ========================================================================== */

type AnnotationType =
  | "highlight"
  | "underline"
  | "strikeout"
  | "rectangle"
  | "circle"
  | "line"
  | "freehand"
  | "note"
  | "textbox";

type AnnotationItem = {
  id: string;
  type: AnnotationType;
  page: number;
  x: number;
  y: number;
  width: number;
  height: number;
  color?: string;
  opacity?: number;
  strokeWidth?: number;
  text?: string;
  fontSize?: number;
  points?: [number, number][];
};

const ANNOTATION_COLORS: Record<AnnotationType, string> = {
  highlight: "#facc15",
  underline: "#2563eb",
  strikeout: "#dc2626",
  rectangle: "#dc2626",
  circle: "#dc2626",
  line: "#dc2626",
  freehand: "#2563eb",
  note: "#fde68a",
  textbox: "#fef3c7",
};

const ANNOTATION_TOOLS: [AnnotationType, string][] = [
  ["highlight", "Highlight"],
  ["underline", "Underline"],
  ["strikeout", "Strike-through"],
  ["rectangle", "Rectangle"],
  ["circle", "Circle"],
  ["line", "Line"],
  ["freehand", "Freehand"],
  ["note", "Note"],
  ["textbox", "Text box"],
];

function serializeAnnotations(items: AnnotationItem[]) {
  return JSON.stringify(
    items.map((item) => {
      const { id: _id, ...rest } = item;
      void _id;
      return rest;
    }),
  );
}

export function PdfAnnotate({
  files,
  inputs,
  onChange,
  disabled,
}: VisualProps) {
  const file = files[0];
  const stage = usePDFStage(file);
  const [zoom, setZoom] = useState(1.15);
  const [annotations, setAnnotations] = useState<AnnotationItem[]>(() =>
    parseJsonArray<Omit<AnnotationItem, "id">>(inputs.annotations)
      .slice(0, 150)
      .map((item) => ({
        ...item,
        id: newId("an"),
        page: Math.max(1, Number(item.page ?? 1)),
        x: clamp01(Number(item.x ?? 0)),
        y: clamp01(Number(item.y ?? 0)),
        width: Math.max(0.01, Number(item.width ?? 0.2)),
        height: Math.max(0.01, Number(item.height ?? 0.05)),
        opacity: Number(item.opacity ?? 0.95),
        strokeWidth: Number(item.strokeWidth ?? 2),
        fontSize: Number(item.fontSize ?? 12),
        color: item.color ?? ANNOTATION_COLORS[item.type ?? "highlight"],
      })),
  );
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [tool, setTool] = useState<AnnotationType>("highlight");
  const [color, setColor] = useState("#facc15");
  const [opacity, setOpacity] = useState(0.95);
  const [strokeWidth, setStrokeWidth] = useState(2);
  const [past, setPast] = useState<AnnotationItem[][]>([]);
  const [future, setFuture] = useState<AnnotationItem[][]>([]);
  const [draft, setDraft] = useState<AnnotationItem | null>(null);
  const draftRef = useRef<AnnotationItem | null>(null);
  const setDraftBoth = useCallback((value: AnnotationItem | null) => {
    draftRef.current = value;
    setDraft(value);
  }, []);
  const [activeDrag, setActiveDrag] =
    useState<ActiveDrag<AnnotationItem> | null>(null);
  const drawRef = useRef<{
    startX: number;
    startY: number;
    points: [number, number][];
  } | null>(null);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  const lastFileRef = useRef<string | undefined>(file?.id);

  useEffect(() => {
    if (lastFileRef.current === file?.id) return;
    lastFileRef.current = file?.id;
    setAnnotations(
      parseJsonArray<Omit<AnnotationItem, "id">>(inputs.annotations)
        .slice(0, 150)
        .map((item) => ({
          ...item,
          id: newId("an"),
          page: Math.max(1, Number(item.page ?? 1)),
          x: clamp01(Number(item.x ?? 0)),
          y: clamp01(Number(item.y ?? 0)),
          width: Math.max(0.01, Number(item.width ?? 0.2)),
          height: Math.max(0.01, Number(item.height ?? 0.05)),
          opacity: Number(item.opacity ?? 0.95),
          strokeWidth: Number(item.strokeWidth ?? 2),
          fontSize: Number(item.fontSize ?? 12),
        })),
    );
    setSelectedId(null);
    setPast([]);
    setFuture([]);
    setDraftBoth(null);
    // State intentionally resets when the selected file or tool changes.
  }, [file?.id]);

  useEffect(() => {
    onChangeRef.current({ annotations: serializeAnnotations(annotations) });
  }, [annotations]);

  // Keep annotation colours in sync with the type-specific default when the
  // user switches tools, unless they already picked a custom colour for it.
  const selected = annotations.find((item) => item.id === selectedId) ?? null;
  const pageAnnotations = useMemo(
    () => annotations.filter((item) => item.page === stage.page),
    [annotations, stage.page],
  );

  function pushHistory(snapshot: AnnotationItem[]) {
    setPast((current) => [...current.slice(-29), snapshot]);
    setFuture([]);
  }
  function commit(next: AnnotationItem[]) {
    pushHistory(annotations);
    setAnnotations(next);
  }
  function undo() {
    const previous = past[past.length - 1];
    if (!previous) return;
    setFuture((current) => [annotations, ...current].slice(0, 30));
    setPast((current) => current.slice(0, -1));
    setAnnotations(previous);
    setSelectedId(null);
  }
  function redo() {
    const next = future[0];
    if (!next) return;
    setPast((current) => [...current, annotations].slice(-30));
    setFuture((current) => current.slice(1));
    setAnnotations(next);
    setSelectedId(null);
  }
  function updateSelected(patch: Partial<AnnotationItem>) {
    if (!selectedId) return;
    setAnnotations((current) =>
      current.map((item) =>
        item.id === selectedId ? { ...item, ...patch } : item,
      ),
    );
  }

  useEffect(() => {
    if (!activeDrag) return;
    const move = (event: PointerEvent) => {
      const point = pointerToNormalized(event, activeDrag.overlay);
      const dx = point.x - activeDrag.start.x;
      const dy = point.y - activeDrag.start.y;
      setAnnotations((current) =>
        current.map((item) => {
          if (item.id !== activeDrag.id) return item;
          const original = activeDrag.original;
          if (activeDrag.kind === "move") {
            return {
              ...item,
              x: Math.min(1 - item.width, Math.max(0, original.x + dx)),
              y: Math.min(1 - item.height, Math.max(0, original.y + dy)),
            };
          }
          return { ...item, ...localResize(original, dx, dy) };
        }),
      );
    };
    const up = () => {
      pushHistory(
        annotations.map((item) =>
          item.id === activeDrag.id ? activeDrag.original : item,
        ),
      );
      setActiveDrag(null);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    return () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
    };
    // State intentionally resets when the selected file or tool changes.
  }, [activeDrag]);

  function start(event: ReactPointerEvent<HTMLDivElement>) {
    if (disabled) return;
    const point = pointerToNormalized(event, event.currentTarget);
    if (tool === "note") {
      const item: AnnotationItem = {
        id: newId("an"),
        type: "note",
        page: stage.page,
        x: Math.min(0.9, point.x),
        y: Math.min(0.9, point.y),
        width: 0.09,
        height: 0.07,
        color,
        opacity,
        text: "Note",
        fontSize: 10,
      };
      commit([...annotations, item]);
      setSelectedId(item.id);
      return;
    }
    drawRef.current = {
      startX: point.x,
      startY: point.y,
      points: tool === "freehand" ? [[point.x, point.y]] : [],
    };
    setSelectedId(null);
    setDraftBoth({
      id: "draft",
      type: tool,
      page: stage.page,
      x: point.x,
      y: point.y,
      width: 0,
      height: 0,
      color,
      opacity,
      strokeWidth,
      fontSize: 12,
      text: tool === "textbox" ? "Comment text" : undefined,
      points: tool === "freehand" ? [[point.x, point.y]] : undefined,
    });
  }
  function move(event: ReactPointerEvent<HTMLDivElement>) {
    const currentDraft = draftRef.current;
    if (!drawRef.current || !currentDraft) return;
    const point = pointerToNormalized(event, event.currentTarget);
    const draw = drawRef.current;
    if (currentDraft.type === "freehand") {
      const last = draw.points[draw.points.length - 1];
      if (last && Math.hypot(point.x - last[0], point.y - last[1]) < 0.004)
        return;
      draw.points.push([point.x, point.y]);
      const xs = draw.points.map((p) => p[0]);
      const ys = draw.points.map((p) => p[1]);
      const x = Math.min(...xs);
      const y = Math.min(...ys);
      setDraftBoth({
        ...currentDraft,
        x,
        y,
        width: Math.max(0.003, Math.max(...xs) - x),
        height: Math.max(0.003, Math.max(...ys) - y),
        points: [...draw.points],
      });
      return;
    }
    const x = Math.min(draw.startX, point.x);
    const y = Math.min(draw.startY, point.y);
    setDraftBoth({
      ...currentDraft,
      x,
      y,
      width: Math.max(0.003, Math.abs(point.x - draw.startX)),
      height: Math.max(0.003, Math.abs(point.y - draw.startY)),
    });
  }
  function end() {
    const currentDraft = draftRef.current;
    if (!currentDraft || !drawRef.current) return;
    const draw = drawRef.current;
    let next = currentDraft;
    if (currentDraft.type === "freehand") {
      if ((currentDraft.points?.length ?? 0) > 1) {
        next = { ...currentDraft, id: newId("an") };
        commit([...annotations, next]);
        setSelectedId(next.id);
      }
    } else {
      // Click without dragging creates a sensible default-sized annotation.
      if (currentDraft.width < 0.012 && currentDraft.height < 0.012) {
        const defaults: Record<string, { width: number; height: number }> = {
          highlight: { width: 0.32, height: 0.055 },
          underline: { width: 0.32, height: 0.03 },
          strikeout: { width: 0.32, height: 0.03 },
          rectangle: { width: 0.25, height: 0.1 },
          circle: { width: 0.18, height: 0.12 },
          line: { width: 0.25, height: 0.03 },
          textbox: { width: 0.3, height: 0.1 },
        };
        const size = defaults[currentDraft.type] ?? {
          width: 0.25,
          height: 0.08,
        };
        next = {
          ...currentDraft,
          id: newId("an"),
          x: Math.min(1 - size.width, Math.max(0, draw.startX)),
          y: Math.min(1 - size.height, Math.max(0, draw.startY)),
          width: size.width,
          height: size.height,
        };
      } else {
        next = {
          ...currentDraft,
          id: newId("an"),
          x: Math.min(draw.startX, currentDraft.x),
          y: Math.min(draw.startY, currentDraft.y),
        };
      }
      commit([...annotations, next]);
      setSelectedId(next.id);
    }
    setDraftBoth(null);
    drawRef.current = null;
  }

  const overlay = (
    <>
      {[...pageAnnotations, ...(draft ? [draft] : [])].map((item) => (
        <AnnotationBox
          key={item.id}
          item={item}
          selected={item.id === selectedId}
          onPointerDown={(event) => {
            if (disabled || item.id === "draft") return;
            event.stopPropagation();
            setSelectedId(item.id);
            const overlayNode = event.currentTarget.closest(
              ".pdf-stage-overlay",
            ) as HTMLDivElement | null;
            if (!overlayNode) return;
            const point = pointerToNormalized(event, overlayNode);
            setActiveDrag({
              kind: "move",
              id: item.id,
              original: { ...item },
              start: point,
              overlay: overlayNode,
            });
          }}
          onResizePointerDown={(event) => {
            if (disabled || item.id === "draft") return;
            event.stopPropagation();
            const overlayNode = event.currentTarget.closest(
              ".pdf-stage-overlay",
            ) as HTMLDivElement | null;
            if (!overlayNode) return;
            const point = pointerToNormalized(event, overlayNode);
            setActiveDrag({
              kind: "resize",
              id: item.id,
              original: { ...item },
              start: point,
              overlay: overlayNode,
            });
          }}
        />
      ))}
    </>
  );

  return (
    <StageShell
      file={file}
      loading={stage.loading}
      error={stage.error}
      open={stage.open}
      pageCount={stage.pageCount}
      page={stage.page}
      setPage={stage.setPage}
      zoom={zoom}
      onZoom={setZoom}
      overlay={overlay}
      overlayHandlers={{
        onPointerDown: start,
        onPointerMove: move,
        onPointerUp: end,
        onPointerCancel: end,
      }}
      overlayLabel="PDF annotation canvas"
      toolbar={
        <div className="pdf-tool-wrap">
          <div
            className="pdf-tool-row"
            role="toolbar"
            aria-label="Annotation tools"
          >
            {ANNOTATION_TOOLS.map(([value, label]) => (
              <button
                key={value}
                type="button"
                className={cx(
                  "button button-small",
                  tool === value ? "button-primary" : "button-secondary",
                )}
                aria-pressed={tool === value}
                disabled={disabled}
                onClick={() => {
                  setTool(value);
                  setColor(ANNOTATION_COLORS[value]);
                }}
              >
                {label}
              </button>
            ))}
            <span className="pdf-tool-sep" aria-hidden="true" />
            <label className="pdf-color-field">
              <span>Color</span>
              <input
                type="color"
                value={color}
                disabled={disabled}
                onChange={(event) => {
                  setColor(event.target.value);
                  if (selected) updateSelected({ color: event.target.value });
                }}
                aria-label="Annotation color"
              />
            </label>
            <label className="pdf-compact-field">
              <span>Opacity</span>
              <input
                type="number"
                min={0.05}
                max={1}
                step={0.05}
                value={opacity}
                disabled={disabled}
                onChange={(event) =>
                  setOpacity(
                    Math.max(
                      0.05,
                      Math.min(1, Number(event.target.value) || 0.95),
                    ),
                  )
                }
              />
            </label>
            <label className="pdf-compact-field">
              <span>Width</span>
              <input
                type="number"
                min={0.5}
                max={20}
                step={0.5}
                value={strokeWidth}
                disabled={disabled}
                onChange={(event) =>
                  setStrokeWidth(
                    Math.max(
                      0.5,
                      Math.min(20, Number(event.target.value) || 2),
                    ),
                  )
                }
              />
            </label>
            <button
              type="button"
              className="button button-ghost button-small"
              onClick={undo}
              disabled={disabled || past.length === 0}
            >
              <Undo2 size={14} aria-hidden="true" /> Undo
            </button>
            <button
              type="button"
              className="button button-ghost button-small"
              onClick={redo}
              disabled={disabled || future.length === 0}
            >
              <Redo2 size={14} aria-hidden="true" /> Redo
            </button>
          </div>
          <p className="muted small">
            Pick an annotation tool, then click or drag on the page. Click an
            annotation to select it, drag to move it and use the corner handle
            to resize. Annotations on other pages:{" "}
            {annotations.length - pageAnnotations.length}.
          </p>
          {selected && (
            <div
              className="pdf-properties"
              aria-label="Selected annotation properties"
            >
              <strong>Selected: {selected.type}</strong>
              {(selected.type === "note" ||
                selected.type === "textbox" ||
                selected.type === "highlight") && (
                <label className="field">
                  <span className="field-label">
                    {selected.type === "note"
                      ? "Note text"
                      : selected.type === "textbox"
                        ? "Text box content"
                        : "Annotation comment"}
                  </span>
                  <textarea
                    rows={2}
                    value={selected.text ?? ""}
                    disabled={disabled}
                    onChange={(event) =>
                      updateSelected({
                        text: event.target.value.slice(0, 2000),
                      })
                    }
                  />
                </label>
              )}
              {selected.type === "textbox" && (
                <label className="field">
                  <span className="field-label">Font size</span>
                  <input
                    type="number"
                    min={6}
                    max={72}
                    value={selected.fontSize ?? 12}
                    disabled={disabled}
                    onChange={(event) =>
                      updateSelected({
                        fontSize: Math.max(
                          6,
                          Math.min(72, Number(event.target.value) || 12),
                        ),
                      })
                    }
                  />
                </label>
              )}
              <div className="pdf-props-grid">
                <label className="field">
                  <span className="field-label">Stroke width</span>
                  <input
                    type="number"
                    min={0.5}
                    max={20}
                    step={0.5}
                    value={selected.strokeWidth ?? 2}
                    disabled={disabled}
                    onChange={(event) =>
                      updateSelected({
                        strokeWidth: Math.max(
                          0.5,
                          Math.min(20, Number(event.target.value) || 2),
                        ),
                      })
                    }
                  />
                </label>
                <label className="field">
                  <span className="field-label">Opacity</span>
                  <input
                    type="range"
                    min={0.05}
                    max={1}
                    step={0.05}
                    value={selected.opacity ?? 0.95}
                    disabled={disabled}
                    onChange={(event) =>
                      updateSelected({ opacity: Number(event.target.value) })
                    }
                  />
                </label>
              </div>
              <button
                type="button"
                className="button button-secondary button-small"
                disabled={disabled}
                onClick={() => {
                  commit(annotations.filter((item) => item.id !== selected.id));
                  setSelectedId(null);
                }}
              >
                <Trash2 size={14} aria-hidden="true" /> Delete annotation
              </button>
            </div>
          )}
        </div>
      }
    />
  );
}

function AnnotationBox({
  item,
  selected,
  onPointerDown,
  onResizePointerDown,
}: {
  item: AnnotationItem;
  selected: boolean;
  onPointerDown: (event: ReactPointerEvent<HTMLDivElement>) => void;
  onResizePointerDown: (event: ReactPointerEvent<HTMLButtonElement>) => void;
}) {
  const color = item.color ?? ANNOTATION_COLORS[item.type];
  const opacity = item.opacity ?? 0.95;
  const style: React.CSSProperties = {
    left: `${item.x * 100}%`,
    top: `${item.y * 100}%`,
    width: `${item.width * 100}%`,
    height: `${item.height * 100}%`,
    opacity,
  };
  let inner: ReactNode;
  if (item.type === "highlight") {
    inner = (
      <span className="pdf-annot-highlight" style={{ background: color }}>
        {item.text ? <em className="sr-only">{item.text}</em> : null}
      </span>
    );
  } else if (item.type === "underline" || item.type === "strikeout") {
    inner = (
      <span
        style={{
          display: "block",
          width: "100%",
          height: "100%",
          borderBottom: `${Math.max(1.5, item.strokeWidth ?? 2)}px solid ${color}`,
          position: "relative",
        }}
      >
        {item.type === "strikeout" && (
          <span
            style={{
              position: "absolute",
              left: 0,
              right: 0,
              top: "50%",
              borderTop: `${Math.max(1.5, item.strokeWidth ?? 2)}px solid ${color}`,
            }}
          />
        )}
      </span>
    );
  } else if (item.type === "rectangle") {
    inner = (
      <span
        style={{
          display: "block",
          width: "100%",
          height: "100%",
          border: `${item.strokeWidth ?? 2}px solid ${color}`,
          boxSizing: "border-box",
        }}
      />
    );
  } else if (item.type === "circle") {
    inner = (
      <span
        style={{
          display: "block",
          width: "100%",
          height: "100%",
          border: `${item.strokeWidth ?? 2}px solid ${color}`,
          borderRadius: "50%",
          boxSizing: "border-box",
        }}
      />
    );
  } else if (item.type === "line") {
    inner = (
      <svg
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        style={{ width: "100%", height: "100%", overflow: "visible" }}
        aria-hidden="true"
      >
        <line
          x1="0"
          y1="0"
          x2="100"
          y2="100"
          stroke={color}
          strokeWidth={3}
          vectorEffect="non-scaling-stroke"
        />
      </svg>
    );
  } else if (item.type === "freehand") {
    const points = (item.points ?? []).map(([px, py]) => {
      const relX = item.width > 0 ? ((px - item.x) / item.width) * 100 : 0;
      const relY = item.height > 0 ? ((py - item.y) / item.height) * 100 : 0;
      return `${relX},${relY}`;
    });
    inner = (
      <svg
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        style={{ width: "100%", height: "100%", overflow: "visible" }}
        aria-hidden="true"
      >
        <polyline
          points={points.join(" ")}
          fill="none"
          stroke={color}
          strokeWidth={3}
          vectorEffect="non-scaling-stroke"
          strokeLinejoin="round"
          strokeLinecap="round"
        />
      </svg>
    );
  } else if (item.type === "note") {
    inner = (
      <span className="pdf-annot-note">
        <StickyNote size={14} aria-hidden="true" />
        <span>{item.text || "Note"}</span>
      </span>
    );
  } else {
    inner = (
      <span
        className="pdf-annot-textbox"
        style={{ fontSize: `${Math.max(8, (item.fontSize ?? 12) * 0.85)}px` }}
      >
        {item.text || "Comment text"}
      </span>
    );
  }
  return (
    <div
      className={cx(
        "pdf-overlay-item pdf-annot-item",
        selected && "is-selected",
        item.id === "draft" && "is-draft",
      )}
      style={style}
      onPointerDown={onPointerDown}
      role="group"
      aria-label={`${item.type} annotation${selected ? " (selected)" : ""}`}
    >
      {inner}
      {selected && item.id !== "draft" && (
        <button
          type="button"
          className="pdf-overlay-handle pdf-overlay-handle-annotate"
          aria-label="Resize selected annotation"
          onPointerDown={onResizePointerDown}
        />
      )}
    </div>
  );
}

/* ========================================================================== */
/* Sign PDF                                                                    */
/* ========================================================================== */

type SignaturePlacementItem = {
  id: string;
  page: number;
  x: number;
  y: number;
  width: number;
  height: number;
  kind: "text" | "image";
  text?: string;
  imageDataUrl?: string;
  font?: string;
  includeDate?: boolean;
  dateText?: string;
  label?: string;
};

function serializePlacements(items: SignaturePlacementItem[]) {
  return JSON.stringify(
    items.map((item) => {
      const { id: _id, ...rest } = item;
      void _id;
      return rest;
    }),
  );
}

export function PdfSign({ files, inputs, onChange, disabled }: VisualProps) {
  const file = files[0];
  const stage = usePDFStage(file);
  const [zoom, setZoom] = useState(1.1);
  const [sigMode, setSigMode] = useState<"draw" | "type" | "upload">("draw");
  const [signature, setSignature] = useState<
    | { kind: "text"; text: string; font: string }
    | { kind: "image"; imageDataUrl: string }
    | null
  >(null);
  const [typedText, setTypedText] = useState("");
  const [typedFont, setTypedFont] = useState("times-italic");
  const [hasDrawn, setHasDrawn] = useState(false);
  const [placements, setPlacements] = useState<SignaturePlacementItem[]>(() =>
    parseJsonArray<Omit<SignaturePlacementItem, "id">>(inputs.signature)
      .slice(0, 30)
      .map((item) => ({
        ...item,
        id: newId("sig"),
        page: Math.max(1, Number(item.page ?? 1)),
        x: clamp01(Number(item.x ?? 0.5)),
        y: clamp01(Number(item.y ?? 0.75)),
        width: Math.max(0.05, Math.min(1, Number(item.width ?? 0.32))),
        height: Math.max(0.03, Math.min(1, Number(item.height ?? 0.09))),
        kind: item.kind === "image" ? "image" : "text",
      })),
  );
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [activeDrag, setActiveDrag] =
    useState<ActiveDrag<SignaturePlacementItem> | null>(null);
  const [notice, setNotice] = useState("");
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  const lastFileRef = useRef<string | undefined>(file?.id);
  const padRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);
  const uploadRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (lastFileRef.current === file?.id) return;
    lastFileRef.current = file?.id;
    setPlacements(
      parseJsonArray<Omit<SignaturePlacementItem, "id">>(inputs.signature)
        .slice(0, 30)
        .map((item) => ({
          ...item,
          id: newId("sig"),
          page: Math.max(1, Number(item.page ?? 1)),
          x: clamp01(Number(item.x ?? 0.5)),
          y: clamp01(Number(item.y ?? 0.75)),
          width: Math.max(0.05, Math.min(1, Number(item.width ?? 0.32))),
          height: Math.max(0.03, Math.min(1, Number(item.height ?? 0.09))),
          kind: item.kind === "image" ? "image" : "text",
        })),
    );
    setSelectedId(null);
    // State intentionally resets when the selected file or tool changes.
  }, [file?.id]);

  useEffect(() => {
    onChangeRef.current({ signature: serializePlacements(placements) });
  }, [placements]);

  useEffect(() => {
    if (!activeDrag) return;
    const move = (event: PointerEvent) => {
      const point = pointerToNormalized(event, activeDrag.overlay);
      const dx = point.x - activeDrag.start.x;
      const dy = point.y - activeDrag.start.y;
      setPlacements((current) =>
        current.map((item) => {
          if (item.id !== activeDrag.id) return item;
          const original = activeDrag.original;
          if (activeDrag.kind === "move")
            return {
              ...item,
              x: Math.min(1 - item.width, Math.max(0, original.x + dx)),
              y: Math.min(1 - item.height, Math.max(0, original.y + dy)),
            };
          const resized = localResize(original, dx, dy);
          return {
            ...item,
            width: Math.max(0.04, resized.width),
            height: Math.max(0.025, resized.height),
            x: resized.x,
            y: resized.y,
          };
        }),
      );
    };
    const up = () => setActiveDrag(null);
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    return () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
    };
  }, [activeDrag]);

  useEffect(() => {
    const canvas = padRef.current;
    if (!canvas || sigMode !== "draw") return;
    const context = canvas.getContext("2d");
    if (!context) return;
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    setHasDrawn(false);
  }, [sigMode]);

  function padPoint(event: ReactPointerEvent<HTMLCanvasElement>) {
    const canvas = event.currentTarget;
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / Math.max(1, rect.width)) * canvas.width,
      y:
        ((event.clientY - rect.top) / Math.max(1, rect.height)) * canvas.height,
    };
  }
  function padDown(event: ReactPointerEvent<HTMLCanvasElement>) {
    event.preventDefault();
    const canvas = event.currentTarget;
    canvas.setPointerCapture?.(event.pointerId);
    const context = canvas.getContext("2d");
    if (!context) return;
    const point = padPoint(event);
    drawingRef.current = true;
    context.strokeStyle = "#111827";
    context.fillStyle = "#111827";
    context.lineWidth = 4.5;
    context.lineCap = "round";
    context.lineJoin = "round";
    context.beginPath();
    context.moveTo(point.x, point.y);
    context.lineTo(point.x + 0.2, point.y + 0.2);
    context.stroke();
    setHasDrawn(true);
  }
  function padMove(event: ReactPointerEvent<HTMLCanvasElement>) {
    if (!drawingRef.current) return;
    event.preventDefault();
    const context = event.currentTarget.getContext("2d");
    if (!context) return;
    const point = padPoint(event);
    context.lineTo(point.x, point.y);
    context.stroke();
  }
  function padUp(event: ReactPointerEvent<HTMLCanvasElement>) {
    if (!drawingRef.current) return;
    drawingRef.current = false;
    const canvas = event.currentTarget;
    try {
      const dataUrl = canvas.toDataURL("image/png");
      if (hasInk(canvas)) {
        setSignature({ kind: "image", imageDataUrl: dataUrl });
        setNotice("");
      } else {
        setSignature(null);
      }
    } catch {
      setNotice(
        "The drawing could not be captured. Try using a typed or uploaded signature.",
      );
    }
  }
  function hasInk(canvas: HTMLCanvasElement) {
    const context = canvas.getContext("2d");
    if (!context) return false;
    const data = context.getImageData(0, 0, canvas.width, canvas.height).data;
    let ink = 0;
    for (let i = 0; i < data.length; i += 40) {
      if (data[i]! < 120 && data[i + 1]! < 120 && data[i + 2]! < 120) {
        ink++;
        if (ink > 12) return true;
      }
    }
    return false;
  }
  function clearPad() {
    const canvas = padRef.current;
    if (!canvas) return;
    const context = canvas.getContext("2d");
    if (!context) return;
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    setHasDrawn(false);
    setSignature(null);
  }
  function onUpload(fileList: FileList | null) {
    const image = fileList?.[0];
    if (!image) return;
    if (image.size > 3_000_000) {
      setNotice("Signature images are limited to 3 MB.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result ?? "");
      if (!dataUrl.startsWith("data:image/")) {
        setNotice("Choose a PNG or JPEG signature image.");
        return;
      }
      setSignature({ kind: "image", imageDataUrl: dataUrl });
      setNotice("");
    };
    reader.readAsDataURL(image);
  }
  function currentSignature() {
    if (sigMode === "draw") return signature;
    if (sigMode === "type")
      return typedText.trim()
        ? { kind: "text" as const, text: typedText.trim(), font: typedFont }
        : null;
    return signature?.kind === "image" ? signature : null;
  }
  function addPlacement() {
    const active = currentSignature();
    if (!active) {
      setNotice(
        sigMode === "draw"
          ? "Draw your signature in the pad first."
          : sigMode === "type"
            ? "Type your signature first."
            : "Upload a signature image first.",
      );
      return;
    }
    if (placements.length >= 30) {
      setNotice("Up to 30 signature placements are supported per PDF.");
      return;
    }
    const width = 0.3;
    const height = 0.085;
    const item: SignaturePlacementItem = {
      id: newId("sig"),
      page: stage.page,
      x: 0.62,
      y: 0.8,
      width,
      height,
      kind: active.kind,
      ...(active.kind === "text"
        ? { text: active.text, font: active.font }
        : { imageDataUrl: active.imageDataUrl }),
      includeDate: false,
      dateText: new Date().toISOString().slice(0, 10),
    };
    setPlacements((current) => [...current, item]);
    setSelectedId(item.id);
    setNotice("");
  }
  function updateSelected(patch: Partial<SignaturePlacementItem>) {
    if (!selectedId) return;
    setPlacements((current) =>
      current.map((item) =>
        item.id === selectedId ? { ...item, ...patch } : item,
      ),
    );
  }

  const selected = placements.find((item) => item.id === selectedId) ?? null;
  const pagePlacements = placements.filter((item) => item.page === stage.page);

  const overlay = (
    <>
      {pagePlacements.map((item) => (
        <div
          key={item.id}
          className={cx(
            "pdf-overlay-item pdf-sign-item",
            item.id === selectedId && "is-selected",
          )}
          style={{
            left: `${item.x * 100}%`,
            top: `${item.y * 100}%`,
            width: `${item.width * 100}%`,
            height: `${item.height * 100}%`,
          }}
          role="group"
          aria-label={`${item.kind} signature placement on page ${item.page}${item.id === selectedId ? " (selected)" : ""}`}
          onPointerDown={(event) => {
            if (disabled) return;
            event.stopPropagation();
            setSelectedId(item.id);
            const overlayNode = event.currentTarget.closest(
              ".pdf-stage-overlay",
            ) as HTMLDivElement | null;
            if (!overlayNode) return;
            setActiveDrag({
              kind: "move",
              id: item.id,
              original: { ...item },
              start: pointerToNormalized(event, overlayNode),
              overlay: overlayNode,
            });
          }}
        >
          {item.kind === "image" && item.imageDataUrl ? (
            // State intentionally resets when the selected file or tool changes.
            <img
              src={item.imageDataUrl}
              alt="Visual signature preview"
              style={{ width: "100%", height: "100%", objectFit: "contain" }}
              draggable={false}
            />
          ) : (
            <span
              className="pdf-sign-text"
              style={{
                ...fontStyle(item.font),
                fontSize: "clamp(14px, 2.4vw, 28px)",
              }}
            >
              {item.text}
            </span>
          )}
          {item.includeDate && (
            <span className="pdf-sign-date">
              {item.dateText || new Date().toISOString().slice(0, 10)}
            </span>
          )}
          {item.id === selectedId && !disabled && (
            <button
              type="button"
              className="pdf-overlay-handle pdf-overlay-handle-sign"
              aria-label="Resize selected signature"
              onPointerDown={(event) => {
                event.stopPropagation();
                const overlayNode = event.currentTarget.closest(
                  ".pdf-stage-overlay",
                ) as HTMLDivElement | null;
                if (!overlayNode) return;
                setActiveDrag({
                  kind: "resize",
                  id: item.id,
                  original: { ...item },
                  start: pointerToNormalized(event, overlayNode),
                  overlay: overlayNode,
                });
              }}
            />
          )}
        </div>
      ))}
    </>
  );

  return (
    <StageShell
      file={file}
      loading={stage.loading}
      error={stage.error}
      open={stage.open}
      pageCount={stage.pageCount}
      page={stage.page}
      setPage={stage.setPage}
      zoom={zoom}
      onZoom={setZoom}
      overlay={overlay}
      overlayLabel="PDF signature placement canvas"
      toolbar={
        <div className="pdf-tool-wrap">
          <div className="callout">
            <div>
              <strong>
                Visual electronic signature — not a cryptographic digital
                signature.
              </strong>
              <p style={{ marginTop: 4 }}>
                Signatures stay in this browser tab only. They are never stored
                or uploaded. Adding visual content may invalidate an existing
                certificate-based signature.
              </p>
            </div>
          </div>
          <div
            className="pdf-tool-row"
            role="tablist"
            aria-label="Signature creation method"
          >
            {(
              [
                ["draw", PenLine, "Draw"],
                ["type", Type, "Type"],
                ["upload", Upload, "Upload image"],
              ] as const
            ).map(([value, Icon, label]) => (
              <button
                key={value}
                type="button"
                role="tab"
                aria-selected={sigMode === value}
                className={cx(
                  "button button-small",
                  sigMode === value ? "button-primary" : "button-secondary",
                )}
                onClick={() => {
                  setSigMode(value);
                  setNotice("");
                }}
                disabled={disabled}
              >
                <Icon size={14} aria-hidden="true" /> {label}
              </button>
            ))}
          </div>
          {sigMode === "draw" && (
            <div className="pdf-signature-pad">
              <canvas
                ref={padRef}
                width={600}
                height={190}
                aria-label="Signature drawing pad"
                onPointerDown={padDown}
                onPointerMove={padMove}
                onPointerUp={padUp}
                onPointerCancel={padUp}
              />
              <div className="pdf-tool-row">
                <button
                  type="button"
                  className="button button-secondary button-small"
                  onClick={clearPad}
                  disabled={disabled}
                >
                  <Eraser size={14} aria-hidden="true" /> Clear pad
                </button>
                <span className="muted small">
                  {hasDrawn
                    ? "Drawing captured in memory. Use Place signature on this page."
                    : "Draw your signature above with mouse, pen or touch."}
                </span>
              </div>
            </div>
          )}
          {sigMode === "type" && (
            <div className="pdf-props-grid">
              <label className="field">
                <span className="field-label">Type your signature</span>
                <input
                  type="text"
                  value={typedText}
                  maxLength={80}
                  disabled={disabled}
                  onChange={(event) => setTypedText(event.target.value)}
                  placeholder="e.g. Ada Lovelace"
                />
              </label>
              <label className="field">
                <span className="field-label">Signature style</span>
                <select
                  value={typedFont}
                  disabled={disabled}
                  onChange={(event) => setTypedFont(event.target.value)}
                >
                  <option value="times-italic">
                    Times Italic (script-like)
                  </option>
                  <option value="helvetica-italic">Helvetica Italic</option>
                  <option value="times-bold">Times Bold</option>
                  <option value="helvetica-bold">Helvetica Bold</option>
                </select>
              </label>
              {typedText.trim() && (
                <div
                  className="pdf-signature-typed-preview"
                  aria-label="Typed signature preview"
                  style={{ ...fontStyle(typedFont), fontSize: 30 }}
                >
                  {typedText}
                </div>
              )}
            </div>
          )}
          {sigMode === "upload" && (
            <div className="pdf-tool-row">
              <input
                ref={uploadRef}
                type="file"
                accept="image/png,image/jpeg"
                className="sr-only"
                aria-hidden="true"
                tabIndex={-1}
                onChange={(event) => {
                  onUpload(event.target.files);
                  event.target.value = "";
                }}
              />
              <button
                type="button"
                className="button button-secondary button-small"
                onClick={() => uploadRef.current?.click()}
                disabled={disabled}
              >
                <Upload size={14} aria-hidden="true" /> Choose signature image
                (PNG/JPG)
              </button>
              {signature?.kind === "image" && (
                <span className="pdf-signature-upload-preview">
                  // State intentionally resets when the selected file or tool
                  changes.
                  <img
                    src={signature.imageDataUrl}
                    alt="Uploaded signature preview"
                  />
                </span>
              )}
            </div>
          )}
          <div className="pdf-tool-row">
            <button
              type="button"
              className="button button-primary button-small"
              onClick={addPlacement}
              disabled={disabled}
            >
              <PenLine size={14} aria-hidden="true" /> Place signature on page{" "}
              {stage.page}
            </button>
            {!stage.loading && (
              <span className="muted small">
                {currentSignature()
                  ? "Signature ready. Place it, then drag or resize it on the page."
                  : "Create a signature to place it."}
              </span>
            )}
          </div>
          {notice && (
            <p className="status-line" role="status">
              {notice}
            </p>
          )}
          {selected && (
            <div
              className="pdf-properties"
              aria-label="Selected signature properties"
            >
              <strong>Selected signature on page {selected.page}</strong>
              <div className="pdf-tool-row">
                <label className="pdf-inline-check">
                  <input
                    type="checkbox"
                    checked={Boolean(selected.includeDate)}
                    disabled={disabled}
                    onChange={(event) =>
                      updateSelected({ includeDate: event.target.checked })
                    }
                  />
                  Include date
                </label>
                {selected.includeDate && (
                  <label className="pdf-compact-field">
                    <span>Date</span>
                    <input
                      type="text"
                      value={
                        selected.dateText ??
                        new Date().toISOString().slice(0, 10)
                      }
                      disabled={disabled}
                      onChange={(event) =>
                        updateSelected({
                          dateText: event.target.value.slice(0, 40),
                        })
                      }
                    />
                  </label>
                )}
                <label className="pdf-compact-field">
                  <span>Caption</span>
                  <input
                    type="text"
                    value={selected.label ?? ""}
                    placeholder="Optional, e.g. Signed by…"
                    disabled={disabled}
                    onChange={(event) =>
                      updateSelected({
                        label: event.target.value.slice(0, 120),
                      })
                    }
                  />
                </label>
              </div>
              <div className="pdf-tool-row">
                <button
                  type="button"
                  className="button button-secondary button-small"
                  disabled={disabled}
                  onClick={() => {
                    setPlacements((current) =>
                      current.filter((item) => item.id !== selected.id),
                    );
                    setSelectedId(null);
                  }}
                >
                  <Trash2 size={14} aria-hidden="true" /> Remove signature from
                  PDF
                </button>
              </div>
            </div>
          )}
          <p className="muted small">
            Signatures on other pages:{" "}
            {placements.length - pagePlacements.length}. Placements are stored
            only while this page is open.
          </p>
        </div>
      }
    />
  );
}

/* ========================================================================== */
/* Redact PDF                                                                  */
/* ========================================================================== */

type RedactionItem = {
  id: string;
  page: number;
  x: number;
  y: number;
  width: number;
  height: number;
};

export function PdfRedact({ files, inputs, onChange, disabled }: VisualProps) {
  const file = files[0];
  const stage = usePDFStage(file);
  const [zoom, setZoom] = useState(1.1);
  const [regions, setRegions] = useState<RedactionItem[]>(() =>
    parseJsonArray<Omit<RedactionItem, "id">>(inputs.regions)
      .slice(0, 100)
      .map((item) => ({
        id: newId("rd"),
        page: Math.max(1, Number(item.page ?? 1)),
        x: clamp01(Number(item.x ?? 0)),
        y: clamp01(Number(item.y ?? 0)),
        width: Math.max(0.005, Math.min(1, Number(item.width ?? 0.2))),
        height: Math.max(0.005, Math.min(1, Number(item.height ?? 0.05))),
      })),
  );
  const [confirmed, setConfirmed] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [draft, setDraft] = useState<RedactionItem | null>(null);
  const draftRef = useRef<RedactionItem | null>(null);
  const setDraftBoth = useCallback((value: RedactionItem | null) => {
    draftRef.current = value;
    setDraft(value);
  }, []);
  const [activeDrag, setActiveDrag] =
    useState<ActiveDrag<RedactionItem> | null>(null);
  const [past, setPast] = useState<RedactionItem[][]>([]);
  const [future, setFuture] = useState<RedactionItem[][]>([]);
  const [notice, setNotice] = useState("");
  const drawRef = useRef<{ startX: number; startY: number } | null>(null);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  const lastFileRef = useRef<string | undefined>(file?.id);

  useEffect(() => {
    if (lastFileRef.current === file?.id) return;
    lastFileRef.current = file?.id;
    setRegions(
      parseJsonArray<Omit<RedactionItem, "id">>(inputs.regions)
        .slice(0, 100)
        .map((item) => ({
          id: newId("rd"),
          page: Math.max(1, Number(item.page ?? 1)),
          x: clamp01(Number(item.x ?? 0)),
          y: clamp01(Number(item.y ?? 0)),
          width: Math.max(0.005, Math.min(1, Number(item.width ?? 0.2))),
          height: Math.max(0.005, Math.min(1, Number(item.height ?? 0.05))),
        })),
    );
    setSelectedId(null);
    setConfirmed(false);
    setPast([]);
    setFuture([]);
    // State intentionally resets when the selected file or tool changes.
  }, [file?.id]);

  useEffect(() => {
    const serialized = regions.map((item) => {
      const { id: _id, ...rest } = item;
      void _id;
      return rest;
    });
    onChangeRef.current({
      regions:
        confirmed && serialized.length > 0 ? JSON.stringify(serialized) : "",
    });
  }, [regions, confirmed]);

  const selected = regions.find((item) => item.id === selectedId) ?? null;
  const pageRegions = regions.filter((item) => item.page === stage.page);

  function commit(next: RedactionItem[]) {
    setPast((current) => [...current.slice(-29), regions]);
    setFuture([]);
    setRegions(next);
  }
  function undo() {
    const previous = past[past.length - 1];
    if (!previous) return;
    setFuture((current) => [regions, ...current].slice(0, 30));
    setPast((current) => current.slice(0, -1));
    setRegions(previous);
    setSelectedId(null);
  }
  function redo() {
    const next = future[0];
    if (!next) return;
    setPast((current) => [...current, regions].slice(-30));
    setFuture((current) => current.slice(1));
    setRegions(next);
    setSelectedId(null);
  }

  useEffect(() => {
    if (!activeDrag) return;
    const move = (event: PointerEvent) => {
      const point = pointerToNormalized(event, activeDrag.overlay);
      const dx = point.x - activeDrag.start.x;
      const dy = point.y - activeDrag.start.y;
      setRegions((current) =>
        current.map((item) => {
          if (item.id !== activeDrag.id) return item;
          const original = activeDrag.original;
          if (activeDrag.kind === "move")
            return {
              ...item,
              x: Math.min(1 - item.width, Math.max(0, original.x + dx)),
              y: Math.min(1 - item.height, Math.max(0, original.y + dy)),
            };
          const resized = localResize(original, dx, dy);
          return {
            ...item,
            x: resized.x,
            y: resized.y,
            width: resized.width,
            height: resized.height,
          };
        }),
      );
    };
    const up = () => {
      const original = activeDrag.original;
      setPast((current) => [
        ...current.slice(-29),
        regions.map((item) => (item.id === activeDrag.id ? original : item)),
      ]);
      setFuture([]);
      setActiveDrag(null);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    return () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
    };
    // State intentionally resets when the selected file or tool changes.
  }, [activeDrag]);

  function start(event: ReactPointerEvent<HTMLDivElement>) {
    if (disabled) return;
    const point = pointerToNormalized(event, event.currentTarget);
    setSelectedId(null);
    drawRef.current = { startX: point.x, startY: point.y };
    setDraftBoth({
      id: "draft",
      page: stage.page,
      x: point.x,
      y: point.y,
      width: 0,
      height: 0,
    });
  }
  function move(event: ReactPointerEvent<HTMLDivElement>) {
    const currentDraft = draftRef.current;
    if (!drawRef.current || !currentDraft) return;
    const point = pointerToNormalized(event, event.currentTarget);
    const draw = drawRef.current;
    setDraftBoth({
      ...currentDraft,
      x: Math.min(draw.startX, point.x),
      y: Math.min(draw.startY, point.y),
      width: Math.abs(point.x - draw.startX),
      height: Math.abs(point.y - draw.startY),
    });
  }
  function end() {
    const currentDraft = draftRef.current;
    if (!currentDraft || !drawRef.current) return;
    if (currentDraft.width >= 0.005 && currentDraft.height >= 0.005) {
      if (regions.length >= 100) {
        setNotice(
          "A redaction run supports up to 100 regions. Redact in a second pass if needed.",
        );
      } else {
        const item = { ...currentDraft, id: newId("rd") };
        commit([...regions, item]);
        setSelectedId(item.id);
        setNotice("");
      }
    }
    setDraftBoth(null);
    drawRef.current = null;
  }

  const overlay = (
    <>
      {[...pageRegions, ...(draft ? [draft] : [])].map((item) => (
        <div
          key={item.id}
          className={cx(
            "pdf-overlay-item pdf-redact-box",
            item.id === selectedId && "is-selected",
            item.id === "draft" && "is-draft",
          )}
          style={{
            left: `${item.x * 100}%`,
            top: `${item.y * 100}%`,
            width: `${item.width * 100}%`,
            height: `${item.height * 100}%`,
          }}
          role="group"
          aria-label={`Redaction box on page ${item.page}${item.id === selectedId ? " (selected)" : ""}`}
          onPointerDown={(event) => {
            if (disabled || item.id === "draft") return;
            event.stopPropagation();
            setSelectedId(item.id);
            const overlayNode = event.currentTarget.closest(
              ".pdf-stage-overlay",
            ) as HTMLDivElement | null;
            if (!overlayNode) return;
            setActiveDrag({
              kind: "move",
              id: item.id,
              original: { ...item },
              start: pointerToNormalized(event, overlayNode),
              overlay: overlayNode,
            });
          }}
        >
          {item.id === selectedId && !disabled && (
            <button
              type="button"
              className="pdf-overlay-handle pdf-overlay-handle-redact"
              aria-label="Resize selected redaction box"
              onPointerDown={(event) => {
                event.stopPropagation();
                const overlayNode = event.currentTarget.closest(
                  ".pdf-stage-overlay",
                ) as HTMLDivElement | null;
                if (!overlayNode) return;
                setActiveDrag({
                  kind: "resize",
                  id: item.id,
                  original: { ...item },
                  start: pointerToNormalized(event, overlayNode),
                  overlay: overlayNode,
                });
              }}
            />
          )}
        </div>
      ))}
    </>
  );

  return (
    <StageShell
      file={file}
      loading={stage.loading}
      error={stage.error}
      open={stage.open}
      pageCount={stage.pageCount}
      page={stage.page}
      setPage={stage.setPage}
      zoom={zoom}
      onZoom={setZoom}
      overlay={overlay}
      overlayHandlers={{
        onPointerDown: start,
        onPointerMove: move,
        onPointerUp: end,
        onPointerCancel: end,
      }}
      overlayLabel="PDF redaction canvas"
      toolbar={
        <div className="pdf-tool-wrap">
          <div className="callout">
            <div>
              <strong>Permanent redaction — secure reconstruction</strong>
              <p style={{ marginTop: 4 }}>
                Every page is re-rendered at high quality with your boxes
                painted black, then a brand-new PDF is written with no text
                layer, metadata, annotations, forms, attachments, scripts or
                hidden layers. The output is image-only and no longer
                searchable. Check the confirmation box below to enable the
                Redact permanently action.
              </p>
            </div>
          </div>
          <div
            className="pdf-tool-row"
            role="toolbar"
            aria-label="Redaction controls"
          >
            <span className="badge badge-neutral">
              Draw box: drag on the page
            </span>
            <button
              type="button"
              className="button button-ghost button-small"
              onClick={undo}
              disabled={disabled || past.length === 0}
            >
              <Undo2 size={14} aria-hidden="true" /> Undo
            </button>
            <button
              type="button"
              className="button button-ghost button-small"
              onClick={redo}
              disabled={disabled || future.length === 0}
            >
              <Redo2 size={14} aria-hidden="true" /> Redo
            </button>
            <button
              type="button"
              className="button button-secondary button-small"
              disabled={disabled || !selected}
              onClick={() => {
                if (!selected) return;
                commit(regions.filter((item) => item.id !== selected.id));
                setSelectedId(null);
              }}
            >
              <Trash2 size={14} aria-hidden="true" /> Delete selected
            </button>
            <span className="muted small">
              {regions.length} box{regions.length === 1 ? "" : "es"} across all
              pages · {pageRegions.length} on this page
            </span>
          </div>
          <label className="pdf-confirm">
            <input
              type="checkbox"
              checked={confirmed}
              disabled={disabled}
              onChange={(event) => setConfirmed(event.target.checked)}
            />
            <span>
              I understand this permanently destroys every page's text layer and
              hidden data, and I will verify the output before sharing it.
            </span>
          </label>
          {!confirmed && (
            <p className="status-line" role="status">
              Confirmation required before redaction can run.
            </p>
          )}
          {confirmed && regions.length === 0 && (
            <p className="status-line" role="status">
              Draw at least one redaction box on the page.
            </p>
          )}
          {notice && (
            <p className="status-line" role="status">
              {notice}
            </p>
          )}
          {selected && (
            <div className="pdf-properties" aria-label="Selected redaction box">
              <strong>
                Redaction box: {Math.round(selected.width * 1000) / 10}% ×{" "}
                {Math.round(selected.height * 1000) / 10}% of page
              </strong>
              <div className="pdf-tool-row">
                <label className="pdf-compact-field">
                  <span>X (%)</span>
                  <input
                    type="number"
                    min={0}
                    max={99}
                    value={Math.round(selected.x * 1000) / 10}
                    disabled={disabled}
                    onChange={(event) => {
                      const x = clamp01(
                        (Number(event.target.value) || 0) / 100,
                      );
                      commit(
                        regions.map((item) =>
                          item.id === selected.id
                            ? { ...item, x: Math.min(x, 1 - item.width) }
                            : item,
                        ),
                      );
                    }}
                  />
                </label>
                <label className="pdf-compact-field">
                  <span>Y (%)</span>
                  <input
                    type="number"
                    min={0}
                    max={99}
                    value={Math.round(selected.y * 1000) / 10}
                    disabled={disabled}
                    onChange={(event) => {
                      const y = clamp01(
                        (Number(event.target.value) || 0) / 100,
                      );
                      commit(
                        regions.map((item) =>
                          item.id === selected.id
                            ? { ...item, y: Math.min(y, 1 - item.height) }
                            : item,
                        ),
                      );
                    }}
                  />
                </label>
                <label className="pdf-compact-field">
                  <span>Width (%)</span>
                  <input
                    type="number"
                    min={0.5}
                    max={100}
                    value={Math.round(selected.width * 1000) / 10}
                    disabled={disabled}
                    onChange={(event) => {
                      const width = Math.max(
                        0.005,
                        Math.min(
                          1 - selected.x,
                          (Number(event.target.value) || 1) / 100,
                        ),
                      );
                      commit(
                        regions.map((item) =>
                          item.id === selected.id ? { ...item, width } : item,
                        ),
                      );
                    }}
                  />
                </label>
                <label className="pdf-compact-field">
                  <span>Height (%)</span>
                  <input
                    type="number"
                    min={0.5}
                    max={100}
                    value={Math.round(selected.height * 1000) / 10}
                    disabled={disabled}
                    onChange={(event) => {
                      const height = Math.max(
                        0.005,
                        Math.min(
                          1 - selected.y,
                          (Number(event.target.value) || 1) / 100,
                        ),
                      );
                      commit(
                        regions.map((item) =>
                          item.id === selected.id ? { ...item, height } : item,
                        ),
                      );
                    }}
                  />
                </label>
              </div>
            </div>
          )}
        </div>
      }
    />
  );
}

/* ========================================================================== */
/* Watermark image upload helper                                               */
/* ========================================================================== */

export function PdfWatermark({
  files,
  inputs,
  onChange,
  disabled,
}: VisualProps) {
  const file = files[0];
  const type = inputs.watermarkType === "image" ? "image" : "text";
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [notice, setNotice] = useState("");
  const dataUrl =
    typeof inputs.imageDataUrl === "string" ? inputs.imageDataUrl : "";
  function onChoose(fileList: FileList | null) {
    const image = fileList?.[0];
    if (!image) return;
    if (image.size > 4_000_000) {
      setNotice("Watermark images are limited to 4 MB.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result ?? "");
      if (!result.startsWith("data:image/")) {
        setNotice("Choose a PNG or JPEG watermark image.");
        return;
      }
      setNotice("");
      onChange({ imageDataUrl: result });
    };
    reader.readAsDataURL(image);
  }
  return (
    <div className="pdf-tool-wrap">
      {!file && (
        <p className="muted small">
          Choose a PDF above, then configure the watermark below.
        </p>
      )}
      {type === "text" ? (
        <p className="muted small">
          Text watermark selected — edit the watermark text and style in the
          fields below. Switch Watermark type to Image to upload a logo or
          stamp.
        </p>
      ) : (
        <>
          <div className="pdf-tool-row">
            <input
              ref={inputRef}
              type="file"
              accept="image/png,image/jpeg"
              className="sr-only"
              aria-hidden="true"
              tabIndex={-1}
              onChange={(event) => {
                onChoose(event.target.files);
                event.target.value = "";
              }}
            />
            <button
              type="button"
              className="button button-secondary button-small"
              disabled={disabled}
              onClick={() => inputRef.current?.click()}
            >
              <Upload size={14} aria-hidden="true" /> Upload watermark image
              (PNG/JPG)
            </button>
            {dataUrl && (
              <>
                <span className="pdf-watermark-preview">
                  // State intentionally resets when the selected file or tool
                  changes.
                  <img src={dataUrl} alt="Watermark image preview" />
                </span>
                <button
                  type="button"
                  className="button button-ghost button-small"
                  disabled={disabled}
                  onClick={() => onChange({ imageDataUrl: "" })}
                >
                  <X size={14} aria-hidden="true" /> Remove image
                </button>
              </>
            )}
            {!dataUrl && (
              <span className="muted small">
                PNG or JPEG, up to 4 MB. Stays in browser memory.
              </span>
            )}
          </div>
          {notice && (
            <p className="status-line" role="status">
              {notice}
            </p>
          )}
        </>
      )}
    </div>
  );
}

export { StickyNote };
