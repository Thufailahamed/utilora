"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowUpRight,
  ChevronsLeftRight,
  Download,
  ImageUp,
  LoaderCircle,
  Search,
  Undo2,
  X,
} from "lucide-react";
import { execute } from "@utilora/tool-runtime";
import { findCompatibleTools, transferFromFile } from "@utilora/tool-transfer";
import { pickedFileFromFile } from "@/components/processing/file-selection";
import { WeightText } from "@/components/home/weight-text";
import { useToast } from "@/components/ui/toast";
import { formatBytes } from "@/lib/format";
import { recordDownload } from "@/lib/local-store";
import { webFiles } from "@/lib/processing-files";
import { acceptForPolicy, getToolFilePolicy } from "@/lib/processing-policies";
import { createLocalTransfer } from "@/lib/transfer-client";
import type { ImageToolSummary } from "./image-home-client";
import { ImageIcon } from "./image-icon";
import {
  ONLY_FOR,
  OPEN_LABELS,
  POPULAR,
  SAMPLE_EVENT,
  STUDIO_ACTIONS,
  studioAction,
  type Control,
  type Params,
  type StudioAction,
  type StudioSample,
} from "./studio-actions";

type Version = {
  bytes: Uint8Array;
  name: string;
  mime: string;
  format: string;
  size: number;
  width: number;
  height: number;
  /** Object URL the browser can draw; a PNG copy for HEIC and TIFF. */
  url: string;
  actionId: string | null;
  notes: string[];
};

export type StudioGroup = { id: string; title: string; toolIds: string[] };

const POLICY = getToolFilePolicy("image_converter");
const MAX_PIXELS = 16_000_000;

/** Kept in memory only, so Back from a tool page still finds the picture. */
let session: Version[] = [];

const PRINTS: (StudioSample & { label: string; art: string })[] = [
  {
    art: "cutout",
    label: "Cut it out",
    src: "/gallery/text.webp",
    name: "poppy.webp",
    action: "image_remove_background",
  },
  {
    art: "crop",
    label: "Crop it",
    src: "/gallery/files.webp",
    name: "meadow.webp",
    action: "image_aspect_ratio",
  },
  {
    art: "mono",
    label: "Lose the color",
    src: "/gallery/image.webp",
    name: "portrait.webp",
    action: "image_grayscale",
  },
  {
    art: "convert",
    label: "Change the type",
    src: "/gallery/pdf.webp",
    name: "paper.webp",
    action: "image_converter",
  },
];

const formatName = (format: string) =>
  format === "jpeg" ? "JPG" : format === "webp" ? "WebP" : format.toUpperCase();

const startParams = (controls: Control[]): Params =>
  Object.fromEntries(controls.map((control) => [control.key, control.value]));

function blobUrl(bytes: Uint8Array, mime: string) {
  return URL.createObjectURL(
    new Blob([bytes as unknown as BlobPart], { type: mime }),
  );
}

function measure(url: string) {
  return new Promise<{ width: number; height: number }>((resolve, reject) => {
    const image = new Image();
    image.onload = () =>
      resolve({
        width: image.naturalWidth || 1,
        height: image.naturalHeight || 1,
      });
    image.onerror = () => reject(new Error("This image could not be opened."));
    image.src = url;
  });
}

async function runTool(
  toolId: string,
  input: Record<string, unknown>,
  signal: AbortSignal,
  onProgress?: (value: number) => void,
) {
  const outcome = await execute(toolId, input, {
    environment: "browser",
    randomUUID: () => crypto.randomUUID(),
    signal,
    files: webFiles.executionFiles(),
    onProgress,
  });
  if (outcome.state === "cancelled") return null;
  if (outcome.state !== "completed") throw new Error(outcome.error.message);
  const output = outcome.output as Record<string, unknown>;
  const id = String(output.fileId ?? "");
  const file = id ? await webFiles.get(id) : null;
  if (!file) throw new Error("The tool finished without an image.");
  await webFiles.deleteMany([id]);
  return { output, bytes: file.bytes, mime: file.mime, format: file.format };
}

/** Draws the image as is, or through a PNG copy when the browser cannot. */
async function drawable(bytes: Uint8Array, mime: string, signal: AbortSignal) {
  const url = blobUrl(bytes, mime);
  try {
    return { url, ...(await measure(url)) };
  } catch {
    URL.revokeObjectURL(url);
    const png = await runTool(
      "image_converter",
      { bytes, format: "png" },
      signal,
    );
    if (!png) throw new Error("Cancelled.");
    const copy = blobUrl(png.bytes, "image/png");
    return { url: copy, ...(await measure(copy)) };
  }
}

export function ImageStudio({
  tools,
  groups,
}: {
  tools: ImageToolSummary[];
  groups: StudioGroup[];
}) {
  const router = useRouter();
  const { notify } = useToast();
  const [versions, setVersions] = useState<Version[]>([]);
  const [opening, setOpening] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [problem, setProblem] = useState("");
  const [extra, setExtra] = useState(0);

  // One open action. Applying it again replaces its own result, not the last.
  const [active, setActive] = useState<StudioAction | null>(null);
  const [base, setBase] = useState(0);
  const [params, setParams] = useState<Params>({});
  const [touched, setTouched] = useState(true);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [status, setStatus] = useState("");

  const [group, setGroup] = useState("popular");
  const [query, setQuery] = useState("");
  const [split, setSplit] = useState(50);

  const root = useRef<HTMLElement>(null);
  const picker = useRef<HTMLInputElement>(null);
  const panelTitle = useRef<HTMLHeadingElement>(null);
  const abort = useRef<AbortController | null>(null);
  const loadId = useRef(0);

  const original = versions[0];
  const current = versions[versions.length - 1];

  const commit = useCallback((next: Version[]) => {
    session = next;
    setVersions(next);
  }, []);

  const release = (list: Version[]) =>
    list.forEach((version) => URL.revokeObjectURL(version.url));

  useEffect(() => {
    if (session.length) setVersions(session);
    return () => abort.current?.abort();
  }, []);

  const apply = useCallback(
    async (
      action: StudioAction,
      values: Params,
      from: number,
      list: Version[],
    ) => {
      const source = list[from];
      if (!source) return;
      abort.current?.abort();
      const controller = new AbortController();
      abort.current = controller;
      setBusy(true);
      setProgress(0);
      setProblem("");
      setStatus(`${action.label} is running.`);
      // Let the busy state paint before pixel work takes the main thread.
      await new Promise((resolve) => setTimeout(resolve, 40));
      try {
        const result = await runTool(
          action.id,
          { ...action.fixed, ...values, bytes: source.bytes },
          controller.signal,
          setProgress,
        );
        if (!result || controller.signal.aborted) return;
        const view = await drawable(
          result.bytes,
          result.mime,
          controller.signal,
        );
        if (controller.signal.aborted) return URL.revokeObjectURL(view.url);
        const stem = list[0]!.name.replace(/\.[^.]+$/, "");
        const notes = Array.isArray(result.output.warnings)
          ? result.output.warnings.map(String)
          : [];
        if (result.output.keptOriginal)
          notes.unshift(
            "This file was already as small as these settings can make it.",
          );
        if (result.output.targetMet === false)
          notes.unshift(
            "The target was out of reach. This is the closest result.",
          );
        release(list.slice(from + 1));
        commit([
          ...list.slice(0, from + 1),
          {
            ...view,
            bytes: result.bytes,
            mime: result.mime,
            format: result.format,
            size: result.bytes.length,
            name: `${stem}-${action.suffix}.${result.format === "jpeg" ? "jpg" : result.format}`,
            actionId: action.id,
            notes: [...new Set(notes)],
          },
        ]);
        setTouched(false);
        setSplit(50);
        setStatus(
          `${action.label} done. ${view.width} by ${view.height} pixels, ${formatBytes(result.bytes.length)}.`,
        );
      } catch (cause) {
        if (controller.signal.aborted) return;
        setStatus("");
        setProblem(
          cause instanceof Error && cause.message
            ? cause.message
            : "That did not work on this image. Try other settings.",
        );
      } finally {
        if (abort.current === controller) {
          abort.current = null;
          setBusy(false);
        }
      }
    },
    [commit],
  );

  const choose = useCallback(
    (action: StudioAction, list: Version[], runNow = false) => {
      const source = list[list.length - 1];
      if (!source) return;
      const controls = action.controls(source);
      const values = startParams(controls);
      setActive(action);
      setBase(list.length - 1);
      setParams(values);
      setTouched(true);
      setProblem("");
      requestAnimationFrame(() =>
        panelTitle.current?.focus({ preventScroll: true }),
      );
      if (runNow || !controls.length)
        void apply(action, values, list.length - 1, list);
    },
    [apply],
  );

  const load = useCallback(
    async (files: File[], actionId?: string) => {
      const file = files[0];
      if (!file) return;
      const ticket = ++loadId.current;
      abort.current?.abort();
      setBusy(false);
      setProblem("");
      setOpening(true);
      try {
        const picked = await pickedFileFromFile(file, POLICY);
        if (!picked.valid)
          throw new Error(
            picked.issues.find((issue) => issue.severity === "error")
              ?.message ?? "This file is not an image ZappyKit can open.",
          );
        const view = await drawable(
          picked.bytes,
          picked.mime,
          new AbortController().signal,
        );
        if (ticket !== loadId.current) return URL.revokeObjectURL(view.url);
        release(session);
        const list: Version[] = [
          {
            ...view,
            bytes: picked.bytes,
            name: picked.name,
            mime: picked.mime,
            format: picked.format,
            size: picked.size,
            actionId: null,
            notes: [],
          },
        ];
        commit(list);
        setExtra(files.length - 1);
        setActive(null);
        setQuery("");
        setGroup("popular");
        setStatus(`${picked.name} is open. Choose what to do with it.`);
        const action = actionId ? studioAction(actionId) : undefined;
        if (action) choose(action, list, true);
        requestAnimationFrame(() => {
          root.current?.scrollIntoView({ block: "start" });
          panelTitle.current?.focus({ preventScroll: true });
        });
      } catch (cause) {
        if (ticket === loadId.current)
          setProblem(
            cause instanceof Error
              ? cause.message
              : "This image could not be opened.",
          );
      } finally {
        if (ticket === loadId.current) setOpening(false);
      }
    },
    [choose, commit],
  );

  const loadSample = useCallback(
    async ({ src, name, action }: StudioSample) => {
      try {
        const response = await fetch(src);
        if (!response.ok) throw new Error();
        const blob = await response.blob();
        await load([new File([blob], name, { type: blob.type })], action);
      } catch {
        setProblem("The sample photo could not be loaded. Try your own image.");
      }
    },
    [load],
  );

  // Drop or paste anywhere on the page.
  useEffect(() => {
    let depth = 0;
    const hasFiles = (event: DragEvent) =>
      event.dataTransfer?.types.includes("Files");
    const enter = (event: DragEvent) => {
      if (!hasFiles(event)) return;
      depth++;
      setDragging(true);
    };
    const over = (event: DragEvent) => {
      if (hasFiles(event)) event.preventDefault();
    };
    const leave = (event: DragEvent) => {
      if (!hasFiles(event)) return;
      depth = Math.max(0, depth - 1);
      if (!depth) setDragging(false);
    };
    const drop = (event: DragEvent) => {
      if (!hasFiles(event)) return;
      event.preventDefault();
      depth = 0;
      setDragging(false);
      void load(Array.from(event.dataTransfer?.files ?? []));
    };
    const paste = (event: ClipboardEvent) => {
      const files = Array.from(event.clipboardData?.files ?? []);
      if (!files.length) return;
      event.preventDefault();
      void load(files);
    };
    const sample = (event: Event) =>
      void loadSample((event as CustomEvent<StudioSample>).detail);
    window.addEventListener("dragenter", enter);
    window.addEventListener("dragover", over);
    window.addEventListener("dragleave", leave);
    window.addEventListener("drop", drop);
    window.addEventListener("paste", paste);
    window.addEventListener(SAMPLE_EVENT, sample);
    return () => {
      window.removeEventListener("dragenter", enter);
      window.removeEventListener("dragover", over);
      window.removeEventListener("dragleave", leave);
      window.removeEventListener("drop", drop);
      window.removeEventListener("paste", paste);
      window.removeEventListener(SAMPLE_EVENT, sample);
    };
  }, [load, loadSample]);

  /** Everything that takes this image: edits in place first, then tool pages. */
  const options = useMemo(() => {
    if (!current) return [];
    const byId = new Map(tools.map((tool) => [tool.id, tool]));
    const here = STUDIO_ACTIONS.filter(
      (action) =>
        byId.has(action.id) &&
        (!action.formats || action.formats.includes(current.format)),
    ).map((action) => ({
      id: action.id,
      label: action.label,
      hint: action.hint,
      action: action as StudioAction | null,
    }));
    const taken = new Set(STUDIO_ACTIONS.map((action) => action.id));
    const elsewhere = findCompatibleTools({
      id: "",
      ownerId: "",
      sourceToolId: null,
      createdAt: 0,
      expiresAt: 0,
      payload: {
        kind: "file",
        file: {
          name: current.name,
          mime: current.mime,
          format: current.format,
          bytes: current.bytes,
          size: current.size,
        },
      },
    }).flatMap(({ toolId }) => {
      const tool = byId.get(toolId);
      if (!tool || taken.has(toolId)) return [];
      if (ONLY_FOR[toolId] && !ONLY_FOR[toolId].includes(current.format))
        return [];
      return [
        {
          id: toolId,
          label: OPEN_LABELS[toolId] ?? tool.name,
          hint: "Opens with your image",
          action: null,
        },
      ];
    });
    return [...here, ...elsewhere].map((option) => ({
      ...option,
      text: [
        option.label,
        option.hint,
        byId.get(option.id)!.name,
        ...byId.get(option.id)!.keywords,
      ]
        .join(" ")
        .toLowerCase(),
    }));
  }, [current, tools]);

  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const wanted =
    group === "popular"
      ? POPULAR
      : (groups.find((entry) => entry.id === group)?.toolIds ?? []);
  const shown = words.length
    ? options.filter((option) => words.every((w) => option.text.includes(w)))
    : wanted.flatMap((id) => options.find((option) => option.id === id) ?? []);
  const openGroups = groups.filter((entry) =>
    entry.toolIds.some((id) => options.some((option) => option.id === id)),
  );

  function openTool(toolId: string) {
    const tool = tools.find((entry) => entry.id === toolId);
    if (!tool || !current) return;
    try {
      const record = createLocalTransfer(
        transferFromFile({
          name: current.name,
          mime: current.mime,
          bytes: current.bytes,
        }),
        null,
      );
      router.push(
        `/image/${tool.slug}?transfer=${encodeURIComponent(record.id)}`,
      );
    } catch (cause) {
      setProblem(
        cause instanceof Error ? cause.message : "The tool could not open.",
      );
    }
  }

  function back() {
    abort.current?.abort();
    abort.current = null;
    setBusy(false);
    setActive(null);
    setProblem("");
    requestAnimationFrame(() =>
      panelTitle.current?.focus({ preventScroll: true }),
    );
  }

  function undo() {
    if (versions.length < 2 || busy) return;
    release(versions.slice(-1));
    const next = versions.slice(0, -1);
    commit(next);
    if (active && base >= next.length) setActive(null);
    setTouched(true);
    setStatus("Last change undone.");
  }

  function clear() {
    loadId.current++;
    abort.current?.abort();
    release(versions);
    commit([]);
    setActive(null);
    setBusy(false);
    setProblem("");
    setStatus("Image closed.");
    requestAnimationFrame(() =>
      root.current
        ?.querySelector<HTMLElement>(".im-drop")
        ?.focus({ preventScroll: true }),
    );
  }

  function download() {
    if (!current) return;
    const anchor = document.createElement("a");
    const href = blobUrl(current.bytes, current.mime);
    anchor.href = href;
    anchor.download = current.name;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    window.setTimeout(() => URL.revokeObjectURL(href), 1500);
    const id = current.actionId ?? "image_converter";
    recordDownload({
      toolId: id,
      toolName: tools.find((tool) => tool.id === id)?.name ?? "Image",
      filename: current.name,
    });
    notify(`Downloaded ${current.name}.`);
  }

  const chooseFile = () => picker.current?.click();
  const source = versions[base];
  const previewing = active?.preview && touched && !busy && source;
  const seen = previewing ? source : current;
  const comparable =
    !previewing &&
    original &&
    current &&
    versions.length > 1 &&
    Math.abs(
      original.width / original.height / (current.width / current.height) - 1,
    ) < 0.01;
  const change =
    original && current && original.size
      ? Math.round((current.size / original.size - 1) * 100)
      : 0;

  return (
    <section
      ref={root}
      className="im-hero"
      data-open={current ? "" : undefined}
      data-dragging={dragging || undefined}
      aria-labelledby="image-title"
    >
      <h1 id="image-title">
        <WeightText>Every image task,</WeightText>{" "}
        <WeightText>one drop.</WeightText>
      </h1>
      <input
        ref={picker}
        type="file"
        className="sr-only"
        accept={acceptForPolicy(POLICY)}
        tabIndex={-1}
        aria-label="Choose an image"
        onChange={(event) => {
          void load(Array.from(event.target.files ?? []));
          event.target.value = "";
        }}
      />
      <p className="sr-only" role="status">
        {status}
      </p>

      {!current || !original ? (
        <>
          <p className="im-lead">
            Drop a picture first, then choose what happens to it. {tools.length}{" "}
            tools, and your files stay on your device.
          </p>
          <div className="im-board">
            {PRINTS.map((print, i) => (
              <button
                key={print.art}
                type="button"
                className={`im-print is-${print.art}`}
                style={{ "--i": i } as CSSProperties}
                aria-label={`${print.label}: try it on a sample photo`}
                onClick={() => void loadSample(print)}
              >
                <span className="im-print-art" aria-hidden="true">
                  <img
                    src={
                      print.art === "cutout"
                        ? "/image-studio/poppy-cutout.webp"
                        : print.src
                    }
                    alt=""
                    draggable={false}
                  />
                  {(print.art === "crop" || print.art === "mono") && (
                    <img src={print.src} alt="" draggable={false} />
                  )}
                  {print.art === "convert" && (
                    <span className="im-types">
                      <i data-type="WebP" />
                      <i data-type="JPG" />
                    </span>
                  )}
                  <b />
                </span>
                <span className="im-print-label">
                  {print.label} <ArrowUpRight aria-hidden="true" />
                </span>
              </button>
            ))}
            <button
              type="button"
              className="im-drop"
              onClick={chooseFile}
              disabled={opening}
              aria-describedby="im-drop-note"
            >
              <svg className="im-ants" aria-hidden="true">
                <rect />
              </svg>
              <span className="im-drop-icon" aria-hidden="true">
                {opening ? (
                  <LoaderCircle className="im-spin" />
                ) : (
                  <ImageUp strokeWidth={1.6} />
                )}
              </span>
              <strong>
                {opening
                  ? "Opening…"
                  : dragging
                    ? "Let go"
                    : "Drop an image here"}
              </strong>
              <span className="im-drop-cta">Choose a file</span>
              <span id="im-drop-note" className="im-drop-note">
                Or paste one. JPG, PNG, WebP, HEIC, AVIF, GIF, TIFF, BMP, SVG,
                up to 16 MB.
              </span>
            </button>
          </div>
          {problem && (
            <p className="im-problem" role="alert">
              {problem}
            </p>
          )}
        </>
      ) : (
        <div className="im-studio">
          <div className="im-stage" aria-label="Your image" role="group">
            <img className="im-glow" src={seen!.url} alt="" />
            <div className="im-bar">
              <p>
                <strong title={original.name}>{original.name}</strong>
                <span>
                  {seen!.width} × {seen!.height} · {formatName(seen!.format)} ·{" "}
                  {formatBytes(seen!.size)}
                </span>
              </p>
              {versions.length > 1 && (
                <button type="button" onClick={undo} disabled={busy}>
                  <Undo2 aria-hidden="true" /> Undo
                </button>
              )}
              <button type="button" onClick={chooseFile}>
                <ImageUp aria-hidden="true" /> Replace
              </button>
              <button type="button" aria-label="Close image" onClick={clear}>
                <X aria-hidden="true" />
              </button>
            </div>
            <div className="im-canvas">
              <div
                className="im-frame"
                data-busy={busy || undefined}
                style={
                  {
                    "--ratio": seen!.width / seen!.height,
                    "--split": `${split}%`,
                  } as CSSProperties
                }
              >
                <img
                  key={seen!.url}
                  className="im-shot"
                  src={seen!.url}
                  alt={
                    versions.length > 1 && !previewing
                      ? `Result: ${current.name}`
                      : original.name
                  }
                  style={
                    previewing
                      ? { filter: active!.preview!(params) }
                      : undefined
                  }
                />
                {comparable && !busy && (
                  <>
                    <span className="im-before" aria-hidden="true">
                      <img src={original.url} alt="" />
                    </span>
                    <span className="im-line" aria-hidden="true">
                      <ChevronsLeftRight />
                    </span>
                    <span className="im-tag is-left" aria-hidden="true">
                      Before
                    </span>
                    <span className="im-tag is-right" aria-hidden="true">
                      After
                    </span>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={split}
                      aria-label="Compare before and after"
                      onChange={(event) =>
                        setSplit(event.currentTarget.valueAsNumber)
                      }
                    />
                  </>
                )}
                {busy && <span className="im-scan" aria-hidden="true" />}
              </div>
            </div>
          </div>

          <div className="im-panel">
            {active ? (
              <div className="im-settings" key={active.id}>
                <button type="button" className="im-back" onClick={back}>
                  <ArrowLeft aria-hidden="true" /> All edits
                </button>
                <h2 ref={panelTitle} tabIndex={-1}>
                  {active.label}
                </h2>
                <p>{active.hint}.</p>
                {source &&
                  active.controls(source).map((control) => (
                    <ControlField
                      key={control.key}
                      control={control}
                      value={params[control.key] ?? control.value}
                      disabled={busy}
                      onChange={(value) => {
                        setParams((now) => ({ ...now, [control.key]: value }));
                        setTouched(true);
                      }}
                    />
                  ))}
                {busy ? (
                  <button type="button" className="im-run" onClick={back}>
                    <LoaderCircle className="im-spin" aria-hidden="true" />
                    Working
                    {progress > 0.02 && progress < 1
                      ? ` ${Math.round(progress * 100)}%`
                      : ""}
                    . Cancel
                  </button>
                ) : (
                  touched && (
                    <button
                      type="button"
                      className="im-run"
                      onClick={() => void apply(active, params, base, versions)}
                    >
                      {active.verb}
                    </button>
                  )
                )}
                <button
                  type="button"
                  className="im-more"
                  disabled={busy}
                  onClick={() => openTool(active.id)}
                >
                  More settings <ArrowUpRight aria-hidden="true" />
                </button>
                {!touched && !busy && current.notes.length > 0 && (
                  <ul className="im-notes">
                    {current.notes.map((note) => (
                      <li key={note}>{note}</li>
                    ))}
                  </ul>
                )}
              </div>
            ) : (
              <div className="im-pick">
                <h2 ref={panelTitle} tabIndex={-1}>
                  {versions.length > 1 ? "What next?" : "What should we do?"}
                </h2>
                <label className="im-find">
                  <Search aria-hidden="true" />
                  <input
                    type="search"
                    value={query}
                    placeholder="Compress, crop, blur…"
                    aria-label="Find an edit"
                    onChange={(event) => setQuery(event.target.value)}
                  />
                </label>
                <div
                  className="im-groups"
                  role="group"
                  aria-label="Kinds of edits"
                >
                  {[{ id: "popular", title: "Popular" }, ...openGroups].map(
                    (entry) => (
                      <button
                        key={entry.id}
                        type="button"
                        aria-pressed={!words.length && group === entry.id}
                        onClick={() => {
                          setGroup(entry.id);
                          setQuery("");
                        }}
                      >
                        {entry.title}
                      </button>
                    ),
                  )}
                </div>
                <ul className="im-options" key={words.length ? "find" : group}>
                  {shown.map((option, i) => (
                    <li key={option.id} style={{ "--n": i } as CSSProperties}>
                      <button
                        type="button"
                        onClick={() =>
                          option.action
                            ? choose(option.action, versions)
                            : openTool(option.id)
                        }
                      >
                        <ImageIcon id={option.id} />
                        <span>
                          <strong>{option.label}</strong>
                          <small>{option.hint}</small>
                        </span>
                        {!option.action && (
                          <ArrowUpRight className="im-out" aria-hidden="true" />
                        )}
                      </button>
                    </li>
                  ))}
                </ul>
                {!shown.length && (
                  <p className="im-none">
                    Nothing matches “{query}” for this image.
                  </p>
                )}
              </div>
            )}

            <div className="im-foot">
              {problem && (
                <p className="im-problem" role="alert">
                  {problem}
                </p>
              )}
              {extra > 0 && versions.length === 1 && (
                <p className="im-notice">
                  Opened the first of {extra + 1} images. For all of them, use{" "}
                  <Link href="/image/bulk-compress">bulk compress</Link> or{" "}
                  <Link href="/image/bulk-resize">bulk resize</Link>.
                </p>
              )}
              {original.width * original.height > MAX_PIXELS && (
                <p className="im-notice">
                  This image is{" "}
                  {Math.round((original.width * original.height) / 1e6)}{" "}
                  megapixels. The tools take up to 16.
                </p>
              )}
              {versions.length > 1 && (
                <button
                  type="button"
                  className="im-save"
                  onClick={download}
                  disabled={busy}
                >
                  <Download aria-hidden="true" />
                  <span>
                    <strong>Download {formatName(current.format)}</strong>
                    <small>
                      {formatBytes(current.size)}
                      {change < 0
                        ? `, ${-change}% smaller`
                        : `, was ${formatBytes(original.size)}`}
                    </small>
                  </span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

function ControlField({
  control,
  value,
  disabled,
  onChange,
}: {
  control: Control;
  value: string | number;
  disabled: boolean;
  onChange: (value: string | number) => void;
}) {
  const id = `im-${control.key}`;
  if (control.kind === "choice")
    return (
      <fieldset className="im-field" disabled={disabled}>
        <legend>{control.label}</legend>
        <div className="im-choices">
          {control.options.map(([option, label]) => (
            <label key={option}>
              <input
                type="radio"
                name={id}
                checked={option === value}
                onChange={() => onChange(option)}
              />
              <span>{label}</span>
            </label>
          ))}
        </div>
      </fieldset>
    );
  if (control.kind === "color")
    return (
      <div className="im-field">
        <label htmlFor={id}>{control.label}</label>
        <div className="im-colors">
          {["#ffffff", "#181818", "#d3fa72", "#ff6937", "#8656f5"].map(
            (color) => (
              <button
                key={color}
                type="button"
                aria-label={`Use ${color}`}
                aria-pressed={value === color}
                disabled={disabled}
                style={{ background: color }}
                onClick={() => onChange(color)}
              />
            ),
          )}
          <input
            id={id}
            type="color"
            value={String(value)}
            disabled={disabled}
            onChange={(event) => onChange(event.target.value)}
          />
        </div>
      </div>
    );
  const fill =
    ((Number(value) - control.min) / Math.max(1, control.max - control.min)) *
    100;
  return (
    <div className="im-field">
      <label htmlFor={id}>{control.label}</label>
      <output htmlFor={id}>
        {value}
        {control.unit}
      </output>
      <input
        id={id}
        type="range"
        min={control.min}
        max={control.max}
        step={control.step ?? 1}
        value={Number(value)}
        disabled={disabled}
        style={{ "--fill": `${fill}%` } as CSSProperties}
        onChange={(event) => onChange(event.currentTarget.valueAsNumber)}
      />
    </div>
  );
}
