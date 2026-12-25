"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import {
  Circle,
  Copy,
  CopyPlus,
  Highlighter,
  ImagePlus,
  Minus,
  MousePointer2,
  PenLine,
  Redo2,
  RotateCw,
  Square,
  SquareX,
  StickyNote,
  Strikethrough,
  TextCursorInput,
  Trash2,
  Type,
  Underline,
  Undo2,
} from "lucide-react";
import type { FieldSpec } from "@/lib/pdf-fields";
import { PDF_FONTS, pdfFont, textAsImage } from "@/lib/pdf-type";
import { readImage, type LoadedImage } from "@/lib/pdf-image";
import { range } from "@/lib/pdf-pages";
import { BarButton, type CanvasProps } from "./board";
import { Field } from "./fields";
import {
  BASE_STYLE,
  LINE,
  MarkShape,
  hugPoints,
  hugText,
  isStroke,
  moveMark,
  toInput,
  type Mark,
  type MarkKind,
  type Style,
} from "./marks";
import { SignaturePad, type Drawing } from "./signature-pad";
import { Stage, type StageFrame } from "./stage";
import { useHistory } from "./use-history";

type Tool = MarkKind | "select";

const NAMES: Record<MarkKind, string> = {
  text: "Text",
  image: "Image",
  rectangle: "Rectangle",
  ellipse: "Ellipse",
  line: "Line",
  freehand: "Draw",
  highlight: "Highlight",
  underline: "Underline",
  strikeout: "Strike out",
  note: "Note",
  textbox: "Text box",
  redact: "Black box",
  signature: "Signature",
};

const ICONS: Record<Tool, ReactNode> = {
  select: <MousePointer2 aria-hidden="true" />,
  text: <Type aria-hidden="true" />,
  image: <ImagePlus aria-hidden="true" />,
  rectangle: <Square aria-hidden="true" />,
  ellipse: <Circle aria-hidden="true" />,
  line: <Minus aria-hidden="true" />,
  freehand: <PenLine aria-hidden="true" />,
  highlight: <Highlighter aria-hidden="true" />,
  underline: <Underline aria-hidden="true" />,
  strikeout: <Strikethrough aria-hidden="true" />,
  note: <StickyNote aria-hidden="true" />,
  textbox: <TextCursorInput aria-hidden="true" />,
  redact: <SquareX aria-hidden="true" />,
  signature: <PenLine aria-hidden="true" />,
};

const TOOLS: Record<string, Tool[]> = {
  pdf_edit: [
    "select",
    "text",
    "image",
    "rectangle",
    "ellipse",
    "line",
    "freehand",
  ],
  pdf_annotate: [
    "select",
    "highlight",
    "underline",
    "strikeout",
    "note",
    "textbox",
    "rectangle",
    "ellipse",
    "line",
    "freehand",
  ],
  pdf_redact: ["select", "redact"],
  pdf_sign: [],
};

const LIMIT: Record<string, number> = {
  pdf_edit: 200,
  pdf_annotate: 150,
  pdf_redact: 100,
  pdf_sign: 30,
};

const ANNOTATION_STYLE: Partial<Record<MarkKind, Partial<Style>>> = {
  highlight: { color: "#facc15" },
  underline: { color: "#2563eb" },
  strikeout: { color: "#dc2626" },
  note: { color: "#fde68a", fontSize: 12 },
  textbox: { color: "#fde68a", fontSize: 12 },
  rectangle: { color: "#dc2626" },
  ellipse: { color: "#dc2626" },
  line: { color: "#dc2626" },
  freehand: { color: "#dc2626" },
};

/** Size in points when someone clicks instead of dragging. */
const CLICK_SIZE: Partial<Record<MarkKind, [number, number]>> = {
  highlight: [160, 18],
  underline: [160, 18],
  strikeout: [160, 18],
  note: [170, 80],
  textbox: [200, 60],
  redact: [160, 20],
};

/** These stay active, because one rarely needs only one. */
const REPEATS = new Set<Tool>([
  "freehand",
  "highlight",
  "underline",
  "strikeout",
  "redact",
]);

const STYLE_FIELDS: Record<string, FieldSpec> = {
  color: { key: "color", label: "Colour", control: { type: "color" } },
  font: {
    key: "font",
    label: "Font",
    control: {
      type: "select",
      options: Object.entries(PDF_FONTS).map(([id, font]) => [id, font.label]),
    },
  },
  fontSize: {
    key: "fontSize",
    label: "Text size",
    control: { type: "range", min: 6, max: 96, unit: "pt" },
  },
  strokeWidth: {
    key: "strokeWidth",
    label: "Line width",
    control: { type: "range", min: 0.5, max: 24, step: 0.5, unit: "pt" },
  },
  opacity: {
    key: "opacity",
    label: "Strength",
    control: {
      type: "range",
      min: 0.05,
      max: 1,
      step: 0.05,
      scale: 100,
      unit: "%",
    },
  },
  rotation: {
    key: "rotation",
    label: "Angle",
    control: { type: "range", min: -180, max: 180, unit: "°" },
  },
};

function fieldsFor(kind: MarkKind): string[] {
  switch (kind) {
    case "text":
      return ["font", "fontSize", "color", "opacity"];
    case "image":
      return ["opacity"];
    case "highlight":
      return ["color", "opacity"];
    case "note":
    case "textbox":
      return ["color", "fontSize", "opacity"];
    case "redact":
    case "signature":
      return [];
    default:
      return ["color", "strokeWidth", "opacity"];
  }
}

let made = 0;
const newId = () => `mark-${++made}`;

function today() {
  const now = new Date();
  const two = (value: number) => String(value).padStart(2, "0");
  return `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}`;
}

type Gesture = {
  kind: "move" | "draw" | "turn" | "resize" | "end";
  /** Corner signs, or the index of a line end. */
  corner: [number, number];
  start: [number, number];
  mark: Mark;
  moved: boolean;
};

export function Markup({
  toolId,
  docs,
  disabled,
  set,
  values,
  side,
}: CanvasProps & { side: HTMLElement | null }) {
  const doc = docs[0]!;
  const history = useHistory<Mark[]>([]);
  const marks = history.now;
  const [page, setPage] = useState(1);
  const [tool, setTool] = useState<Tool>(
    toolId === "pdf_redact" ? "redact" : "select",
  );
  const [chosen, setChosen] = useState<string | null>(null);
  const [writing, setWriting] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const [styles, setStyles] = useState<Partial<Record<MarkKind, Style>>>({});
  const gesture = useRef<Gesture | null>(null);
  const overlay = useRef<SVGSVGElement>(null);
  const picture = useRef<HTMLInputElement>(null);
  const frame = useRef<StageFrame>({ ...doc.first, scale: 1 });

  const selected = marks.find((mark) => mark.id === chosen) ?? null;
  const here = marks.filter((mark) => mark.page === page);
  const limit = LIMIT[toolId]!;
  const full = marks.length >= limit;
  const signing = toolId === "pdf_sign";
  const styleFor = (kind: MarkKind): Style =>
    styles[kind] ?? {
      ...BASE_STYLE,
      ...(toolId === "pdf_annotate" ? ANNOTATION_STYLE[kind] : {}),
    };

  // Large pictures make this costly, so it waits for the gesture to finish.
  useEffect(() => {
    if (!busy) set({ ...toInput(toolId, marks), markCount: marks.length });
  }, [marks, busy]);

  const replace = (next: Mark, step: "commit" | "adjust") =>
    history[step](
      history.current().map((mark) => (mark.id === next.id ? next : mark)),
    );
  const remove = (id: string) => {
    history.commit(history.current().filter((mark) => mark.id !== id));
    setChosen(null);
    setWriting(null);
  };
  const blank = (kind: MarkKind, patch: Partial<Mark> = {}): Mark => ({
    ...styleFor(kind),
    id: newId(),
    kind,
    page,
    paper: { width: frame.current.width, height: frame.current.height },
    x: 0.3,
    y: 0.3,
    width: 0,
    height: 0,
    rotation: 0,
    text: "",
    dataUrl: "",
    points: [],
    label: "",
    date: "",
    ...patch,
  });
  const add = (mark: Mark) => {
    if (full) return setProblem(`One file can hold ${limit} of these.`);
    setProblem("");
    history.commit([...history.current(), mark]);
    setChosen(mark.id);
  };

  /** A mark of ordinary size with its middle at the given point. */
  const drop = (kind: MarkKind, x: number, y: number) => {
    const { width, height } = frame.current;
    if (kind === "text") {
      const mark = hugText(
        blank("text", { x, y: Math.max(0, y - (12 / height) * LINE) }),
      );
      add(mark);
      setWriting(mark.id);
      return;
    }
    const [w, h] = CLICK_SIZE[kind] ?? [140, 100];
    const size = {
      width: Math.min(0.9, w / width),
      height: Math.min(0.9, h / height),
    };
    const at = {
      x: Math.min(1 - size.width, Math.max(0, x - size.width / 2)),
      y: Math.min(1 - size.height, Math.max(0, y - size.height / 2)),
    };
    const mark = blank(kind, { ...at, ...size });
    if (isStroke(kind))
      mark.points = [
        [at.x, y],
        [at.x + size.width, y],
      ];
    add(hugPoints(mark));
    if (kind === "note" || kind === "textbox") setWriting(mark.id);
  };

  const choose = (next: Tool, fromKeyboard: boolean) => {
    setWriting(null);
    if (next === "image") return picture.current?.click();
    if (fromKeyboard && next !== "select" && next !== "freehand") {
      drop(next, 0.5, 0.4);
      return;
    }
    setTool(next);
    if (next !== "select") setChosen(null);
  };

  const placePicture = (image: LoadedImage) => {
    const { width, height } = frame.current;
    const scale = Math.min(
      (width * 0.5) / image.width,
      (height * 0.4) / image.height,
    );
    const size = {
      width: (image.width * scale) / width,
      height: (image.height * scale) / height,
    };
    add(
      blank("image", {
        ...size,
        x: (1 - size.width) / 2,
        y: (1 - size.height) / 2,
        dataUrl: image.dataUrl,
      }),
    );
    setTool("select");
  };

  /* ---------- Pointer ---------- */
  const spot = (event: { clientX: number; clientY: number }) => {
    const box = overlay.current!.getBoundingClientRect();
    const limitTo = (value: number) => Math.min(1, Math.max(0, value));
    return [
      limitTo((event.clientX - box.left) / box.width),
      limitTo((event.clientY - box.top) / box.height),
    ] as [number, number];
  };

  const begin = (
    event: React.PointerEvent,
    kind: Gesture["kind"],
    mark: Mark,
    corner: [number, number] = [0, 0],
  ) => {
    if (disabled || event.button !== 0) return;
    event.preventDefault();
    event.stopPropagation();
    const start = spot(event);
    gesture.current = { kind, corner, start, mark, moved: false };
    setBusy(true);
    const move = (next: PointerEvent) => {
      const now = gesture.current;
      if (!now) return;
      const [x, y] = spot(next);
      const dx = x - now.start[0];
      const dy = y - now.start[1];
      const { width: W, height: H, scale } = frame.current;
      if (!now.moved) {
        if (Math.hypot(dx * W, dy * H) * scale < 4) return;
        now.moved = true;
        if (now.kind === "draw")
          history.commit([...history.current(), now.mark]);
        else history.keep();
      }
      const from = now.mark;
      let to = from;
      if (now.kind === "move") to = moveMark(from, dx, dy);
      else if (now.kind === "draw") {
        if (from.kind === "freehand") {
          from.points = [...from.points, [x, y]];
          to = hugPoints(from);
        } else if (from.kind === "line")
          to = hugPoints({ ...from, points: [now.start, [x, y]] });
        else
          to = {
            ...from,
            x: Math.min(x, now.start[0]),
            y: Math.min(y, now.start[1]),
            width: Math.abs(dx),
            height: Math.abs(dy),
          };
      } else if (now.kind === "end")
        to = hugPoints({
          ...from,
          points: from.points.map((point, index) =>
            index === now.corner[0] ? [x, y] : point,
          ),
        });
      else {
        const cx = (from.x + from.width / 2) * W;
        const cy = (from.y + from.height / 2) * H;
        if (now.kind === "turn") {
          const angle =
            (Math.atan2(y * H - cy, x * W - cx) * 180) / Math.PI + 90;
          const near = Math.round(angle / 45) * 45;
          const snapped = Math.abs(angle - near) < 4 ? near : angle;
          to = {
            ...from,
            rotation: Math.round(((snapped + 540) % 360) - 180),
          };
        } else {
          // Resize along the box's own axes; the opposite corner stays put.
          const [sx, sy] = now.corner;
          const turn = (from.rotation * Math.PI) / 180;
          const px = dx * W;
          const py = dy * H;
          const lx = px * Math.cos(turn) + py * Math.sin(turn);
          const ly = -px * Math.sin(turn) + py * Math.cos(turn);
          const w0 = from.width * W;
          const h0 = from.height * H;
          let w = Math.max(6, w0 + sx * lx);
          let h = Math.max(6, h0 + sy * ly);
          if (from.kind === "image" || from.kind === "text") {
            const grow = Math.max(w / w0, h / h0);
            w = w0 * grow;
            h = h0 * grow;
          }
          const mx = (sx * (w - w0)) / 2;
          const my = (sy * (h - h0)) / 2;
          const nx = cx + mx * Math.cos(turn) - my * Math.sin(turn) - w / 2;
          const ny = cy + mx * Math.sin(turn) + my * Math.cos(turn) - h / 2;
          to = {
            ...from,
            x: Math.max(0, nx / W),
            y: Math.max(0, ny / H),
            width: w / W,
            height: h / H,
          };
          to.width = Math.min(to.width, 1 - to.x);
          to.height = Math.min(to.height, 1 - to.y);
          if (from.kind === "text")
            to = hugText({
              ...to,
              fontSize:
                Math.round(
                  Math.min(200, Math.max(6, (from.fontSize * w) / w0)) * 2,
                ) / 2,
            });
        }
      }
      replace(to, "adjust");
    };
    const stop = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", stop);
      window.removeEventListener("pointercancel", stop);
      const done = gesture.current;
      gesture.current = null;
      setBusy(false);
      if (done?.kind !== "draw") return;
      if (!done.moved) {
        if (done.mark.kind !== "freehand") drop(done.mark.kind, ...done.start);
      } else {
        setChosen(done.mark.kind === "freehand" ? null : done.mark.id);
        if (done.mark.kind === "note" || done.mark.kind === "textbox")
          setWriting(done.mark.id);
      }
      if (!REPEATS.has(done.mark.kind)) setTool("select");
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", stop);
    window.addEventListener("pointercancel", stop);
  };

  const onKey = (event: React.KeyboardEvent, mark: Mark) => {
    const by = event.shiftKey ? 10 : 1;
    const step: Record<string, [number, number]> = {
      ArrowLeft: [-by, 0],
      ArrowRight: [by, 0],
      ArrowUp: [0, -by],
      ArrowDown: [0, by],
    };
    const way = step[event.key];
    if (way) {
      event.preventDefault();
      replace(
        moveMark(mark, way[0] / mark.paper.width, way[1] / mark.paper.height),
        "commit",
      );
    } else if (event.key === "Delete" || event.key === "Backspace") {
      event.preventDefault();
      remove(mark.id);
    } else if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      setChosen(mark.id);
      if (["text", "note", "textbox"].includes(mark.kind)) setWriting(mark.id);
    } else if (event.key === "Escape") setChosen(null);
  };

  const patch = (change: Partial<Mark>) => {
    if (!selected) return;
    replace(hugText({ ...selected, ...change }), "commit");
  };
  const styleKind: MarkKind | null = selected
    ? selected.kind
    : tool === "select"
      ? null
      : tool;
  const setStyle = (key: string, value: unknown) => {
    if (selected) patch({ [key]: value });
    if (styleKind && key !== "rotation")
      setStyles((current) => ({
        ...current,
        [styleKind]: { ...styleFor(styleKind), [key]: value },
      }));
  };

  /** The same mark on every page, for footers, stamps and initials. */
  const everywhere = () => {
    if (!selected) return;
    const pages = range(1, doc.pages).filter((at) => at !== selected.page);
    const room = limit - marks.length;
    history.commit([
      ...marks,
      ...pages
        .slice(0, room)
        .map((at) => ({ ...selected, id: newId(), page: at })),
    ]);
    if (room < pages.length)
      setProblem(`Added to ${room} pages. One file can hold ${limit}.`);
  };

  const editing = here.find((mark) => mark.id === writing) ?? null;
  const palette = TOOLS[toolId]!;
  const perPage = new Set(marks.map((mark) => mark.page)).size;

  return (
    <>
      <Stage
        doc={doc}
        page={page}
        label="Page"
        onPage={(next) => {
          setPage(next);
          setChosen(null);
          setWriting(null);
        }}
        toolbar={
          <div className="pt-bar" role="toolbar" aria-label="Tools">
            {palette.length > 0 && (
              <div>
                {palette.map((item) => (
                  <BarButton
                    key={item}
                    label={item === "select" ? "Select" : NAMES[item]}
                    icon={ICONS[item]}
                    aria-pressed={item === "image" ? undefined : tool === item}
                    disabled={disabled}
                    onClick={(event) => choose(item, event.detail === 0)}
                  />
                ))}
              </div>
            )}
            <div>
              <BarButton
                label="Undo"
                icon={<Undo2 aria-hidden="true" />}
                disabled={!history.canUndo || disabled}
                onClick={() => {
                  history.undo();
                  setWriting(null);
                }}
              />
              <BarButton
                label="Redo"
                icon={<Redo2 aria-hidden="true" />}
                disabled={!history.canRedo || disabled}
                onClick={history.redo}
              />
              <BarButton
                label="Remove"
                icon={<Trash2 aria-hidden="true" />}
                disabled={!selected || disabled}
                onClick={() => selected && remove(selected.id)}
              />
            </div>
          </div>
        }
      >
        {(now) => {
          frame.current = now;
          const { scale, width, height } = now;
          return (
            <>
              <svg
                ref={overlay}
                className="pt-marks"
                viewBox={`0 0 ${width} ${height}`}
                role="group"
                aria-label={`Marks on page ${page}`}
                data-tool={tool}
                onPointerDown={(event) => {
                  if (writing) setWriting(null);
                  if (tool === "select" || tool === "image")
                    return setChosen(null);
                  const at = spot(event);
                  begin(
                    event,
                    "draw",
                    blank(tool, {
                      x: at[0],
                      y: at[1],
                      points: isStroke(tool) ? [at] : [],
                    }),
                  );
                }}
              >
                {here.map((mark) => (
                  <g
                    key={mark.id}
                    role="button"
                    tabIndex={0}
                    className="pt-mark"
                    data-kind={mark.kind}
                    aria-label={`${NAMES[mark.kind]}${mark.text ? `: ${mark.text.slice(0, 40)}` : ""}`}
                    aria-pressed={mark.id === chosen}
                    transform={
                      mark.rotation
                        ? `rotate(${mark.rotation} ${(mark.x + mark.width / 2) * width} ${(mark.y + mark.height / 2) * height})`
                        : undefined
                    }
                    onPointerDown={(event) => {
                      if (tool !== "select" && !REPEATS.has(tool)) return;
                      if (tool !== "select" && mark.id !== chosen) return;
                      setChosen(mark.id);
                      if (writing !== mark.id) setWriting(null);
                      event.currentTarget.focus({ preventScroll: true });
                      begin(event, "move", mark);
                    }}
                    onDoubleClick={() => {
                      if (["text", "note", "textbox"].includes(mark.kind))
                        setWriting(mark.id);
                    }}
                    onKeyDown={(event) => onKey(event, mark)}
                  >
                    <MarkShape mark={mark} plain={mark.id === writing} />
                  </g>
                ))}
              </svg>
              {selected && selected.page === page && !editing && (
                <div
                  className="pt-frame-box"
                  data-line={selected.kind === "line" ? "" : undefined}
                  style={{
                    left: selected.x * width * scale,
                    top: selected.y * height * scale,
                    width: selected.width * width * scale,
                    height: selected.height * height * scale,
                    rotate: `${selected.rotation}deg`,
                  }}
                >
                  {selected.kind === "line"
                    ? selected.points.map(([x, y], index) => (
                        <i
                          key={index}
                          style={{
                            left: (x - selected.x) * width * scale,
                            top: (y - selected.y) * height * scale,
                          }}
                          onPointerDown={(event) =>
                            begin(event, "end", selected, [index, 0])
                          }
                        />
                      ))
                    : selected.kind !== "freehand" &&
                      (
                        [
                          [-1, -1],
                          [1, -1],
                          [-1, 1],
                          [1, 1],
                        ] as [number, number][]
                      ).map((corner) => (
                        <i
                          key={corner.join()}
                          data-diagonal={
                            corner[0] === corner[1] ? "" : undefined
                          }
                          style={{
                            left: corner[0] < 0 ? 0 : "100%",
                            top: corner[1] < 0 ? 0 : "100%",
                          }}
                          onPointerDown={(event) =>
                            begin(event, "resize", selected, corner)
                          }
                        />
                      ))}
                  {toolId === "pdf_edit" && !isStroke(selected.kind) && (
                    <b
                      onPointerDown={(event) => begin(event, "turn", selected)}
                    >
                      <RotateCw aria-hidden="true" />
                    </b>
                  )}
                </div>
              )}
              {editing && (
                <textarea
                  key={editing.id}
                  className="pt-writing"
                  aria-label={`${NAMES[editing.kind]} on page ${page}`}
                  autoFocus
                  spellCheck={false}
                  value={editing.text}
                  placeholder="Type here"
                  maxLength={2000}
                  onChange={(event) =>
                    replace(
                      hugText({ ...editing, text: event.target.value }),
                      "adjust",
                    )
                  }
                  onKeyDown={(event) => {
                    if (event.key === "Escape") setWriting(null);
                  }}
                  onBlur={() => {
                    setWriting(null);
                    const mark = history
                      .current()
                      .find((item) => item.id === editing.id);
                    if (mark?.kind === "text" && !mark.text.trim())
                      remove(mark.id);
                  }}
                  style={{
                    left: editing.x * width * scale,
                    top: editing.y * height * scale,
                    width:
                      editing.kind === "text"
                        ? Math.max(
                            110,
                            Math.min(
                              (1 - editing.x) * width * scale,
                              editing.width * width * scale + 14,
                            ),
                          )
                        : editing.width * width * scale,
                    height: Math.max(
                      editing.fontSize * LINE * scale + 4,
                      editing.height * height * scale + 4,
                    ),
                    padding: editing.kind === "text" ? 0 : 4 * scale,
                    fontFamily: pdfFont(editing.font).family,
                    fontWeight: pdfFont(editing.font).weight,
                    fontStyle: pdfFont(editing.font).style,
                    fontSize: editing.fontSize * scale,
                    lineHeight: LINE,
                    color: editing.kind === "text" ? editing.color : "#1a1a1a",
                  }}
                />
              )}
            </>
          );
        }}
      </Stage>
      <input
        ref={picture}
        type="file"
        hidden
        accept="image/png,image/jpeg,image/webp"
        aria-label="Choose an image to place"
        onChange={async (event) => {
          const file = event.target.files?.[0];
          event.target.value = "";
          if (!file) return;
          try {
            placePicture(await readImage(file, 1100));
          } catch (error) {
            setProblem(
              error instanceof Error ? error.message : "Could not read it.",
            );
          }
        }}
      />
      {side &&
        createPortal(
          <>
            {signing && (
              <SignPanel
                disabled={disabled}
                page={page}
                onPlace={(signature) => {
                  const { width, height } = frame.current;
                  const w = Math.min(0.42, 190 / width);
                  const ratio = signature.ratio || 0.3;
                  const h = Math.min(
                    0.2,
                    Math.max(26 / height, (w * width * ratio) / height) +
                      (signature.date ? 0.018 : 0),
                  );
                  // Next to the last one, not on top of it.
                  const near = here.filter(
                    (mark) => Math.abs(mark.x - (0.94 - w)) < 0.02,
                  ).length;
                  add(
                    blank("signature", {
                      ...signature,
                      width: w,
                      height: h,
                      x: 0.94 - w,
                      y: Math.max(0.02, 0.9 - h - near * (h + 0.02)),
                    }),
                  );
                }}
              />
            )}
            {selected ? (
              <section className="pt-group" data-selected>
                <h2>{NAMES[selected.kind]}</h2>
                <div className="pt-fields">
                  {["text", "note", "textbox"].includes(selected.kind) && (
                    <div className="pt-field">
                      <label htmlFor="pt-mark-text">Text</label>
                      <textarea
                        id="pt-mark-text"
                        rows={3}
                        maxLength={2000}
                        value={selected.text}
                        disabled={disabled}
                        onFocus={history.keep}
                        onChange={(event) =>
                          replace(
                            hugText({ ...selected, text: event.target.value }),
                            "adjust",
                          )
                        }
                      />
                    </div>
                  )}
                  {selected.kind === "signature" && (
                    <>
                      <Field
                        spec={{
                          key: "date",
                          label: "Add the date",
                          control: { type: "switch" },
                        }}
                        value={selected.date ? "yes" : "no"}
                        disabled={disabled}
                        onChange={(value) =>
                          patch({ date: value === "yes" ? today() : "" })
                        }
                      />
                      <Field
                        spec={{
                          key: "label",
                          label: "Line above it",
                          control: {
                            type: "text",
                            max: 120,
                            placeholder: "Approved by",
                          },
                        }}
                        value={selected.label}
                        disabled={disabled}
                        onChange={(value) => patch({ label: String(value) })}
                      />
                    </>
                  )}
                  {fieldsFor(selected.kind).map((key) => (
                    <Field
                      key={key}
                      spec={STYLE_FIELDS[key]!}
                      value={selected[key as keyof Style]}
                      disabled={disabled}
                      onChange={(value) => setStyle(key, value)}
                    />
                  ))}
                  {toolId === "pdf_edit" &&
                    (selected.kind === "rectangle" ||
                      selected.kind === "ellipse") && (
                      <FillField
                        value={selected.fill}
                        disabled={disabled}
                        onChange={(value) => setStyle("fill", value)}
                      />
                    )}
                  {toolId === "pdf_edit" && !isStroke(selected.kind) && (
                    <Field
                      spec={STYLE_FIELDS.rotation!}
                      value={selected.rotation}
                      disabled={disabled}
                      onChange={(value) => setStyle("rotation", value)}
                    />
                  )}
                </div>
                {selected.kind === "note" &&
                  values.renderMode !== "flatten" && (
                    <p className="pt-help">
                      Saved as a comment icon. Readers open it to see the text.
                    </p>
                  )}
                <div className="pt-row">
                  {!signing && (
                    <button
                      type="button"
                      disabled={disabled || full}
                      onClick={() =>
                        add(
                          moveMark(
                            { ...selected, id: newId() },
                            12 / selected.paper.width,
                            12 / selected.paper.height,
                          ),
                        )
                      }
                    >
                      <Copy aria-hidden="true" /> Duplicate
                    </button>
                  )}
                  {doc.pages > 1 && (
                    <button
                      type="button"
                      disabled={disabled || full}
                      onClick={everywhere}
                    >
                      <CopyPlus aria-hidden="true" /> On every page
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={disabled}
                    onClick={() => remove(selected.id)}
                  >
                    <Trash2 aria-hidden="true" /> Remove
                  </button>
                </div>
              </section>
            ) : (
              !signing && (
                <section className="pt-group">
                  <h2>{styleKind ? NAMES[styleKind] : "Nothing selected"}</h2>
                  <p className="pt-help">
                    {styleKind
                      ? styleKind === "text"
                        ? "Click the page where the text should start."
                        : styleKind === "freehand"
                          ? "Draw on the page with your mouse, pen or finger."
                          : styleKind === "redact"
                            ? "Drag a box over anything that must go."
                            : "Drag on the page to place it."
                      : marks.length
                        ? "Click something on the page to change it."
                        : "Pick a tool above the page to begin."}
                  </p>
                  {styleKind && fieldsFor(styleKind).length > 0 && (
                    <div className="pt-fields">
                      {fieldsFor(styleKind).map((key) => (
                        <Field
                          key={key}
                          spec={STYLE_FIELDS[key]!}
                          value={styleFor(styleKind)[key as keyof Style]}
                          disabled={disabled}
                          onChange={(value) => setStyle(key, value)}
                        />
                      ))}
                    </div>
                  )}
                </section>
              )
            )}
            {problem && (
              <p className="pt-error" role="alert">
                {problem}
              </p>
            )}
            {marks.length > 0 && (
              <p className="pt-help" aria-live="polite">
                {marks.length} placed on {perPage}{" "}
                {perPage === 1 ? "page" : "pages"}.
              </p>
            )}
            {toolId === "pdf_redact" && marks.length > 0 && (
              <label className="pt-check">
                <input
                  type="checkbox"
                  checked={values.confirmed === true}
                  disabled={disabled}
                  onChange={(event) => set({ confirmed: event.target.checked })}
                />
                <span>
                  I understand this permanently removes what is under the boxes.
                  Pages become images, so text can no longer be selected.
                </span>
              </label>
            )}
          </>,
          side,
        )}
    </>
  );
}

function FillField({
  value,
  disabled,
  onChange,
}: {
  value: string;
  disabled: boolean;
  onChange: (value: string) => void;
}) {
  return (
    <>
      <Field
        spec={{ key: "filled", label: "Fill", control: { type: "switch" } }}
        value={value ? "yes" : "no"}
        disabled={disabled}
        onChange={(next) => onChange(next === "yes" ? "#d3fa72" : "")}
      />
      {value && (
        <Field
          spec={{
            key: "fill",
            label: "Fill colour",
            control: { type: "color" },
          }}
          value={value}
          disabled={disabled}
          onChange={(next) => onChange(String(next))}
        />
      )}
    </>
  );
}

/* ---------- Signature ---------- */
type NewSignature = Pick<
  Mark,
  "text" | "dataUrl" | "font" | "color" | "date"
> & { ratio: number };

const HANDS: Record<string, { label: string; css: string }> = {
  hand: {
    label: "Handwriting",
    css: '{size} "Snell Roundhand", "Segoe Script", "Brush Script MT", "Dancing Script", cursive',
  },
  "times-italic": { label: "Classic", css: "" },
  helvetica: { label: "Plain", css: "" },
};

function SignPanel({
  page,
  disabled,
  onPlace,
}: {
  page: number;
  disabled: boolean;
  onPlace: (signature: NewSignature) => void;
}) {
  const [way, setWay] = useState("draw");
  const [color, setColor] = useState("#141f38");
  const [name, setName] = useState("");
  const [hand, setHand] = useState("hand");
  const [date, setDate] = useState(false);
  const [drawing, setDrawing] = useState<Drawing | null>(null);
  const [upload, setUpload] = useState("");
  const ready =
    way === "draw" ? drawing : way === "type" ? name.trim() : upload;

  const place = async () => {
    const base = {
      text: "",
      dataUrl: "",
      font: "times-italic",
      color,
      date: date ? today() : "",
      ratio: 0,
    };
    if (way === "draw" && drawing)
      onPlace({
        ...base,
        dataUrl: drawing.dataUrl,
        ratio: drawing.height / drawing.width,
      });
    else if (way === "type" && name.trim()) {
      const { css } = HANDS[hand]!;
      if (!css) return onPlace({ ...base, text: name.trim(), font: hand });
      const image = textAsImage(name.trim(), {
        css,
        size: 48,
        color,
        lineHeight: 1.7,
      });
      onPlace({
        ...base,
        text: name.trim(),
        dataUrl: image.dataUrl,
        ratio: image.height / image.width,
      });
    } else if (way === "upload" && upload) {
      const image = new Image();
      image.src = upload;
      await image.decode().catch(() => {});
      onPlace({
        ...base,
        dataUrl: upload,
        ratio: image.naturalHeight / Math.max(1, image.naturalWidth),
      });
    }
  };

  return (
    <section className="pt-group">
      <h2>Your signature</h2>
      <div className="pt-fields">
        <Field
          spec={{
            key: "way",
            label: "How to sign",
            control: {
              type: "segments",
              options: [
                ["draw", "Draw"],
                ["type", "Type"],
                ["upload", "Upload"],
              ],
            },
          }}
          value={way}
          disabled={disabled}
          onChange={(value) => setWay(String(value))}
        />
        {way === "draw" && <SignaturePad color={color} onChange={setDrawing} />}
        {way === "type" && (
          <>
            <Field
              spec={{
                key: "name",
                label: "Your name",
                control: { type: "text", max: 80, placeholder: "Ada Lovelace" },
              }}
              value={name}
              disabled={disabled}
              onChange={(value) => setName(String(value))}
            />
            <fieldset className="pt-field">
              <legend>Style</legend>
              <div className="pt-hands">
                {Object.entries(HANDS).map(([id, item]) => (
                  <label key={id}>
                    <input
                      type="radio"
                      name="pt-hand"
                      aria-label={item.label}
                      checked={hand === id}
                      disabled={disabled}
                      onChange={() => setHand(id)}
                    />
                    <span
                      style={
                        item.css
                          ? { fontFamily: item.css.replace("{size} ", "") }
                          : {
                              fontFamily: pdfFont(id).family,
                              fontStyle: pdfFont(id).style,
                            }
                      }
                    >
                      {name.trim() || item.label}
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>
          </>
        )}
        {way === "upload" && (
          <Field
            spec={{
              key: "upload",
              label: "Signature image",
              hint: "A PNG with a clear background looks best.",
              control: { type: "image" },
            }}
            value={upload}
            disabled={disabled}
            onChange={(value) => setUpload(String(value))}
          />
        )}
        {way !== "upload" && (
          <Field
            spec={{ key: "ink", label: "Ink", control: { type: "color" } }}
            value={color}
            disabled={disabled}
            onChange={(value) => setColor(String(value))}
          />
        )}
        <Field
          spec={{
            key: "date",
            label: "Add today's date",
            control: { type: "switch" },
          }}
          value={date ? "yes" : "no"}
          disabled={disabled}
          onChange={(value) => setDate(value === "yes")}
        />
      </div>
      <button
        type="button"
        className="pt-second"
        disabled={!ready || disabled}
        onClick={place}
      >
        Place on page {page}
      </button>
      <p className="pt-help">
        This is a visible signature, not a certificate-based digital one.
      </p>
    </section>
  );
}
