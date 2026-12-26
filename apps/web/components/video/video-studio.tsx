"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent,
} from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowUpRight,
  Clapperboard,
  Download,
  LoaderCircle,
  Pause,
  Play,
  RotateCcw,
  Undo2,
  Upload,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import {
  defaultRecipe,
  editedDuration,
  planEncode,
  planFrame,
  type VideoRecipe,
} from "@utilora/media-engine/edit";
import { LoopVideo } from "@/components/home/loop-video";
import { WeightText } from "@/components/home/weight-text";
import { useToast } from "@/components/ui/toast";
import { useFileDrop } from "@/components/ui/use-file-drop";
import { clock, formatBytes, megabytes } from "@/lib/format";
import { recordDownload } from "@/lib/local-store";
import {
  createCompositor,
  ExportCancelled,
  exportVideo,
  openVideo,
  type OpenedVideo,
  type VideoResult,
} from "@/lib/video-browser";
import {
  applyPreset,
  FORMAT_NAMES,
  onStudioRequest,
  STUDIO_EDITS,
  type EditId,
  type Preset,
} from "./studio-edits";
import { VideoIcon } from "./video-icon";
import { VideoSettings } from "./video-settings";
import { VideoTimeline } from "./video-timeline";

type Clip = { file: File; source: OpenedVideo; base: VideoRecipe };
type Result = VideoResult & { url: string; name: string };

const SAMPLE = "/video-studio/sample.mp4";

/** Kept in memory only, so Back from a tool page still finds the clip. */
let session: { clip: Clip; recipe: VideoRecipe } | null = null;

const DEMOS: (Preset & { art: string; label: string; at: number })[] = [
  {
    art: "trim",
    label: "Trim it",
    at: 1,
    edit: "trim",
    patch: { start: 2, end: 6 },
  },
  {
    art: "tall",
    label: "Make it vertical",
    at: 7,
    edit: "shape",
    patch: { shape: "9:16" },
  },
  {
    art: "gif",
    label: "Turn it into a GIF",
    at: 9,
    edit: "gif",
    patch: { format: "gif", start: 8, end: 10 },
  },
  {
    art: "look",
    label: "Give it a look",
    at: 11,
    edit: "look",
    patch: { look: "noir" },
  },
];

const isVideoFile = (format: string) =>
  format === "mp4" || format === "webm" || format === "mov";
const isSoundFile = (format: string) => format === "wav" || format === "m4a";

export function VideoStudio() {
  const { notify } = useToast();
  const [clip, setClip] = useState<Clip | null>(null);
  const [recipe, setRecipe] = useState<VideoRecipe>(() => defaultRecipe(1));
  const [url, setUrl] = useState("");
  const [active, setActive] = useState<EditId | null>(null);
  const [opening, setOpening] = useState(false);
  const [problem, setProblem] = useState("");
  const [elsewhere, setElsewhere] = useState<"gif" | "subtitle" | null>(null);
  const [status, setStatus] = useState("");
  const [playing, setPlaying] = useState(false);
  const [quiet, setQuiet] = useState(false);
  const [blind, setBlind] = useState(false);
  const [at, setAt] = useState(0);
  const [progress, setProgress] = useState<number | null>(null);
  const [result, setResult] = useState<Result | null>(null);

  const root = useRef<HTMLElement>(null);
  const picker = useRef<HTMLInputElement>(null);
  const panelTitle = useRef<HTMLHeadingElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const playhead = useRef<HTMLSpanElement>(null);
  const timecode = useRef<HTMLSpanElement>(null);
  const abort = useRef<AbortController | null>(null);
  const ticket = useRef(0);
  /** Settings to apply once the visitor has picked a file. */
  const waiting = useRef<Preset | null>(null);
  const live = useRef({ clip, recipe });
  live.current = { clip, recipe };

  const focusPanel = () =>
    requestAnimationFrame(() => {
      // On one column the panel sits below the preview; bring both back.
      if (matchMedia("(max-width: 860px)").matches)
        root.current?.scrollIntoView({ block: "start" });
      panelTitle.current?.focus({ preventScroll: true });
    });

  const show = useCallback((next: Clip, settings: VideoRecipe) => {
    session = { clip: next, recipe: settings };
    setClip(next);
    setRecipe(settings);
    setAt(settings.start);
    setResult(null);
    setPlaying(false);
    setBlind(false);
  }, []);

  useEffect(() => {
    if (session) show(session.clip, session.recipe);
    return () => abort.current?.abort();
  }, [show]);

  useEffect(() => {
    if (!clip) return;
    const next = URL.createObjectURL(clip.file);
    setUrl(next);
    return () => {
      setUrl("");
      URL.revokeObjectURL(next);
    };
  }, [clip]);

  useEffect(
    () => () => {
      if (result) URL.revokeObjectURL(result.url);
    },
    [result],
  );

  const load = useCallback(
    async (files: File[], preset?: Preset | null) => {
      const file = files[0];
      if (!file) return;
      const mine = ++ticket.current;
      abort.current?.abort();
      setProblem("");
      setElsewhere(null);
      if (/\.gif$/i.test(file.name) || /\.(srt|vtt)$/i.test(file.name)) {
        setElsewhere(/\.gif$/i.test(file.name) ? "gif" : "subtitle");
        return;
      }
      setOpening(true);
      try {
        const source = await openVideo(file);
        if (mine !== ticket.current) return;
        const base = defaultRecipe(source.durationSec);
        if (/\.webm$/i.test(file.name)) base.format = "webm";
        show(
          { file, source, base },
          preset ? applyPreset(base, preset.patch, source) : base,
        );
        setActive(preset?.edit ?? null);
        setStatus(`${file.name} is open. Choose what to do with it.`);
        requestAnimationFrame(() => {
          root.current?.scrollIntoView({ block: "start" });
          panelTitle.current?.focus({ preventScroll: true });
        });
      } catch (cause) {
        if (mine === ticket.current)
          setProblem(
            cause instanceof Error && cause.message
              ? cause.message
              : "This video could not be opened.",
          );
      } finally {
        if (mine === ticket.current) setOpening(false);
      }
    },
    [show],
  );

  const loadSample = useCallback(
    async (preset: Preset) => {
      setOpening(true);
      try {
        const response = await fetch(SAMPLE);
        if (!response.ok) throw new Error();
        const blob = await response.blob();
        await load(
          [new File([blob], "sample.mp4", { type: "video/mp4" })],
          preset,
        );
      } catch {
        setOpening(false);
        setProblem("The sample clip could not be loaded. Try your own video.");
      }
    },
    [load],
  );

  const change = useCallback((patch: Partial<VideoRecipe>) => {
    setResult(null);
    setProblem("");
    setRecipe((now) => {
      const next = { ...now, ...patch };
      if (session) session.recipe = next;
      return next;
    });
  }, []);

  // Requests from the sections further down the page.
  useEffect(
    () =>
      onStudioRequest(({ sample, edit, patch }) => {
        const open = live.current.clip;
        if (sample) void loadSample({ edit, patch });
        else if (open) {
          abort.current?.abort();
          change(applyPreset(open.base, patch, open.source));
          setActive(edit);
          root.current?.scrollIntoView({ block: "start" });
          focusPanel();
        } else {
          waiting.current = { edit, patch };
          picker.current?.click();
        }
      }),
    [change, loadSample],
  );

  const dragging = useFileDrop(load);

  /* ------------------------------- preview ------------------------------- */

  const editing = Boolean(clip) && !result;
  const compositor = useRef<{
    canvas: HTMLCanvasElement;
    draw: ReturnType<typeof createCompositor>;
  } | null>(null);

  const paint = useCallback(() => {
    const player = video.current;
    const surface = canvas.current;
    const now = live.current;
    if (!player || !surface || !now.clip || player.readyState < 2) return;
    if (compositor.current?.canvas !== surface)
      compositor.current = { canvas: surface, draw: createCompositor(surface) };
    compositor.current.draw(
      (ctx, ...box) => ctx.drawImage(player, ...box),
      now.recipe,
      planFrame(now.clip.source, now.recipe, 720),
    );
  }, []);

  useEffect(paint, [paint, recipe, editing]);

  useEffect(() => {
    const player = video.current;
    if (!player || !editing) return;
    let frame = 0;
    const mark = () => {
      const { clip: open } = live.current;
      if (!open) return;
      playhead.current?.style.setProperty(
        "--at",
        String(player.currentTime / open.source.durationSec),
      );
      if (timecode.current)
        timecode.current.textContent = clock(player.currentTime);
    };
    const tick = () => {
      const { start, end } = live.current.recipe;
      // Playback loops inside the trimmed part.
      if (player.currentTime >= end - 0.02 || player.currentTime < start - 0.1)
        player.currentTime = start;
      paint();
      mark();
      if (!player.paused) frame = requestAnimationFrame(tick);
    };
    const settle = () => {
      paint();
      mark();
      if (player.paused) setAt(player.currentTime);
    };
    const onPlay = () => {
      setPlaying(true);
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(tick);
    };
    const onPause = () => {
      setPlaying(false);
      setAt(player.currentTime);
    };
    const onEnded = () => {
      player.currentTime = live.current.recipe.start;
      void player.play().catch(() => {});
    };
    const onReady = () => {
      player.currentTime = live.current.recipe.start;
      settle();
    };
    player.addEventListener("loadeddata", onReady);
    player.addEventListener("seeked", settle);
    player.addEventListener("play", onPlay);
    player.addEventListener("pause", onPause);
    player.addEventListener("ended", onEnded);
    if (player.readyState >= 2) settle();
    return () => {
      cancelAnimationFrame(frame);
      player.removeEventListener("loadeddata", onReady);
      player.removeEventListener("seeked", settle);
      player.removeEventListener("play", onPlay);
      player.removeEventListener("pause", onPause);
      player.removeEventListener("ended", onEnded);
    };
  }, [editing, paint, url]);

  const silent = recipe.mute || recipe.format === "gif" || quiet;
  useEffect(() => {
    if (!video.current) return;
    video.current.playbackRate = recipe.speed;
    video.current.muted = silent;
  }, [recipe.speed, silent, url, editing]);

  function seek(seconds: number) {
    if (!video.current) return;
    video.current.currentTime = seconds;
    setAt(seconds);
  }

  function toggle() {
    const player = video.current;
    if (!player) return;
    if (player.paused) void player.play().catch(() => {});
    else player.pause();
  }

  const slides = recipe.shape !== "original" && recipe.fit === "crop";
  /** Dragging the picture moves the crop; a plain click plays or pauses. */
  function grab(event: PointerEvent<HTMLButtonElement>) {
    if (!slides || !clip || !canvas.current || event.button !== 0) return;
    const target = event.currentTarget;
    const box = canvas.current.getBoundingClientRect();
    const plan = planFrame(clip.source, recipe);
    const spare = Math.max(plan.w - plan.width, plan.h - plan.height);
    if (spare < 1) return;
    const across = plan.w - plan.width >= plan.h - plan.height;
    const from = across ? event.clientX : event.clientY;
    const { focus } = recipe;
    const scale = plan.width / box.width;
    let moved = false;
    const move = (next: globalThis.PointerEvent) => {
      const by = (across ? next.clientX : next.clientY) - from;
      if (!moved && Math.abs(by) < 4) return;
      moved = true;
      change({
        focus: Math.round(
          Math.min(100, Math.max(0, focus - ((by * scale) / spare) * 100)),
        ),
      });
    };
    const stop = () => {
      target.removeEventListener("pointermove", move);
      target.removeEventListener("pointerup", stop);
      target.removeEventListener("pointercancel", stop);
      if (moved)
        target.addEventListener("click", (click) => click.stopPropagation(), {
          capture: true,
          once: true,
        });
    };
    target.setPointerCapture(event.pointerId);
    target.addEventListener("pointermove", move);
    target.addEventListener("pointerup", stop);
    target.addEventListener("pointercancel", stop);
  }

  /* -------------------------------- actions ------------------------------- */

  function choose(id: EditId) {
    setActive(id);
    // These three decide what kind of file comes out.
    if (id === "gif" && recipe.format !== "gif") change({ format: "gif" });
    if (id === "frame" && recipe.format !== "png") change({ format: "png" });
    if (id === "format" && !isVideoFile(recipe.format))
      change({ format: clip!.base.format });
    focusPanel();
  }

  function reset(id: EditId) {
    const edit = STUDIO_EDITS.find((entry) => entry.id === id)!;
    change(Object.fromEntries(edit.keys.map((key) => [key, clip!.base[key]])));
  }

  function close() {
    ticket.current++;
    abort.current?.abort();
    session = null;
    setClip(null);
    setResult(null);
    setActive(null);
    setProblem("");
    setStatus("Video closed.");
    requestAnimationFrame(() =>
      root.current
        ?.querySelector<HTMLElement>(".vd-slate")
        ?.focus({ preventScroll: true }),
    );
  }

  async function render() {
    if (!clip) return;
    const controller = new AbortController();
    abort.current?.abort();
    abort.current = controller;
    video.current?.pause();
    setProblem("");
    setProgress(0);
    setStatus("Export started.");
    try {
      const made = await exportVideo(clip.file, clip.source, recipe, {
        signal: controller.signal,
        at: video.current?.currentTime ?? at,
        onProgress: (value) => {
          if (abort.current === controller) setProgress(Math.min(1, value));
        },
      });
      if (controller.signal.aborted) return;
      const stem = clip.file.name.replace(/\.[^.]+$/, "");
      setResult({
        ...made,
        url: URL.createObjectURL(made.blob),
        name: `${stem}-zappykit.${made.extension}`,
      });
      setStatus(
        `Done. ${FORMAT_NAMES[made.extension]}, ${formatBytes(made.blob.size)}.`,
      );
      focusPanel();
    } catch (cause) {
      if (cause instanceof ExportCancelled || controller.signal.aborted)
        setStatus("Export cancelled.");
      else {
        setStatus("");
        setProblem(
          cause instanceof Error && cause.message
            ? cause.message
            : "The export did not finish. Try a shorter part or a smaller size.",
        );
      }
    } finally {
      if (abort.current === controller) {
        abort.current = null;
        setProgress(null);
      }
    }
  }

  function download() {
    if (!result) return;
    const anchor = document.createElement("a");
    anchor.href = result.url;
    anchor.download = result.name;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    recordDownload({
      toolId: "video_compressor",
      toolName: "Video studio",
      filename: result.name,
    });
    notify(`Downloaded ${result.name}.`);
  }

  /* --------------------------------- view --------------------------------- */

  const base = clip?.base;
  const done = useMemo(
    () =>
      base
        ? STUDIO_EDITS.flatMap((edit) => {
            const value = edit.state(recipe, base);
            return value ? [[edit.id, value] as const] : [];
          })
        : [],
    [base, recipe],
  );
  const states = new Map(done);
  const plan = clip ? planEncode(clip.source, recipe) : null;
  const seen = clip ? planFrame(clip.source, recipe) : null;
  const edit = STUDIO_EDITS.find((entry) => entry.id === active);
  const busy = progress !== null;
  const chooseFile = () => {
    waiting.current = null;
    picker.current?.click();
  };
  const saved =
    result && clip
      ? Math.round((1 - result.blob.size / clip.source.sizeBytes) * 100)
      : 0;

  const outcome = !clip
    ? ""
    : recipe.format === "png"
      ? `${seen!.width} × ${seen!.height}`
      : isSoundFile(recipe.format)
        ? clock(editedDuration(recipe))
        : recipe.format === "gif"
          ? `${clock(editedDuration(recipe))}, ${seen!.width} × ${seen!.height}`
          : `${clock(editedDuration(recipe))}, ${plan!.frame.width} × ${plan!.frame.height}${
              recipe.target ? `, under ${megabytes(recipe.target)}` : ""
            }`;

  return (
    <section
      ref={root}
      className="im-hero vd-hero"
      data-open={clip ? "" : undefined}
      data-dragging={dragging || undefined}
      data-opening={opening || undefined}
      aria-labelledby="video-title"
    >
      <h1 id="video-title">
        <WeightText>Drop a video.</WeightText>{" "}
        <WeightText>Call the shots.</WeightText>
      </h1>
      <input
        ref={picker}
        type="file"
        className="sr-only"
        accept="video/*,.mkv,.mov,.webm,.mp4,.m4v,.ts"
        tabIndex={-1}
        aria-label="Choose a video"
        onChange={(event) => {
          void load(Array.from(event.target.files ?? []), waiting.current);
          waiting.current = null;
          event.target.value = "";
        }}
      />
      <p className="sr-only" role="status">
        {status}
      </p>

      {!clip || !base ? (
        <>
          <p className="im-lead">
            Stack any edits you like, then export once. Right here in your
            browser.
          </p>
          <div className="vd-set">
            {[DEMOS.slice(0, 2), DEMOS.slice(2)].map((pair, reel) => (
              <div className="vd-reel" key={reel}>
                {pair.map((demo) => (
                  <button
                    key={demo.art}
                    type="button"
                    className={`vd-frame is-${demo.art}`}
                    disabled={opening}
                    aria-label={`${demo.label}: try it on a sample clip`}
                    onClick={() => void loadSample(demo)}
                  >
                    <span className="vd-frame-art" aria-hidden="true">
                      <LoopVideo
                        src={`${SAMPLE}#t=${demo.at}`}
                        poster={`/video-studio/frame-${demo.at}.webp`}
                      />
                      <b />
                    </span>
                    <span className="im-print-label">
                      {demo.label} <ArrowUpRight aria-hidden="true" />
                    </span>
                  </button>
                ))}
              </div>
            ))}
            <button
              type="button"
              className="vd-slate"
              onClick={chooseFile}
              disabled={opening}
              aria-describedby="vd-note"
            >
              <span className="vd-sticks" aria-hidden="true">
                <i />
                <i />
              </span>
              <span className="vd-board">
                <span className="im-drop-icon" aria-hidden="true">
                  {opening ? (
                    <LoaderCircle className="im-spin" />
                  ) : (
                    <Clapperboard strokeWidth={1.6} />
                  )}
                </span>
                <strong>
                  {opening
                    ? "Opening…"
                    : dragging
                      ? "And… action"
                      : "Drop a video here"}
                </strong>
                <span className="im-drop-cta">Choose a file</span>
                <span id="vd-note" className="im-drop-note">
                  MP4, MOV, WebM or MKV, up to 500 MB. It never leaves your
                  device.
                </span>
              </span>
            </button>
          </div>
        </>
      ) : (
        <div
          className="im-studio vd-studio"
          data-editing={edit && !result ? "" : undefined}
        >
          <div className="im-stage" role="group" aria-label="Your video">
            <div className="im-bar">
              <p>
                <strong title={clip.file.name}>{clip.file.name}</strong>
                <span>
                  {clip.source.width} × {clip.source.height} ·{" "}
                  {clock(clip.source.durationSec)} ·{" "}
                  {formatBytes(clip.source.sizeBytes)}
                </span>
              </p>
              {result && (
                <button type="button" onClick={() => setResult(null)}>
                  <Undo2 aria-hidden="true" /> Keep editing
                </button>
              )}
              <button type="button" onClick={chooseFile} disabled={busy}>
                <Upload aria-hidden="true" /> Replace
              </button>
              <button type="button" aria-label="Close video" onClick={close}>
                <X aria-hidden="true" />
              </button>
            </div>

            {result ? (
              <div className="im-canvas vd-result">
                {isVideoFile(result.extension) ? (
                  <video
                    src={result.url}
                    controls
                    autoPlay
                    loop
                    playsInline
                    aria-label="Finished video"
                  />
                ) : isSoundFile(result.extension) ? (
                  <audio
                    src={result.url}
                    controls
                    aria-label="Finished sound"
                  />
                ) : (
                  <img src={result.url} alt={`Finished ${result.name}`} />
                )}
              </div>
            ) : (
              <>
                <div className="im-canvas">
                  <div
                    className="vd-screen"
                    data-sound={isSoundFile(recipe.format) || undefined}
                    style={
                      {
                        "--ratio": seen!.width / seen!.height,
                      } as CSSProperties
                    }
                  >
                    <video
                      ref={video}
                      src={url || undefined}
                      playsInline
                      preload="auto"
                      tabIndex={-1}
                      aria-hidden="true"
                      onError={() => setBlind(true)}
                    />
                    <canvas ref={canvas} aria-hidden="true" />
                    <button
                      type="button"
                      className="vd-touch"
                      data-slides={slides || undefined}
                      aria-label={playing ? "Pause" : "Play"}
                      onPointerDown={grab}
                      onClick={toggle}
                      disabled={busy}
                    >
                      {!playing && !busy && (
                        <Play aria-hidden="true" fill="currentColor" />
                      )}
                    </button>
                    {blind && (
                      <p className="vd-blind">
                        This browser cannot play the file live, but edits and
                        export still work.
                      </p>
                    )}
                  </div>
                </div>
                <div className="vd-deck">
                  <button
                    type="button"
                    onClick={toggle}
                    disabled={busy}
                    aria-label={playing ? "Pause preview" : "Play preview"}
                  >
                    {playing ? (
                      <Pause aria-hidden="true" fill="currentColor" />
                    ) : (
                      <Play aria-hidden="true" fill="currentColor" />
                    )}
                  </button>
                  <p>
                    <span ref={timecode}>{clock(at)}</span>
                    <span>{clock(recipe.end - recipe.start)} selected</span>
                  </p>
                  {clip.source.hasAudio && (
                    <button
                      type="button"
                      onClick={() => setQuiet((now) => !now)}
                      aria-label="Mute preview"
                      aria-pressed={quiet}
                    >
                      {silent ? (
                        <VolumeX aria-hidden="true" />
                      ) : (
                        <Volume2 aria-hidden="true" />
                      )}
                    </button>
                  )}
                </div>
                <VideoTimeline
                  file={clip.file}
                  source={clip.source}
                  start={recipe.start}
                  end={recipe.end}
                  at={at}
                  playhead={playhead}
                  disabled={busy}
                  progress={progress}
                  onSeek={seek}
                  onTrim={(start, end, moved) => {
                    video.current?.pause();
                    change({ start, end });
                    seek(
                      moved === "start" ? start : Math.max(start, end - 0.03),
                    );
                  }}
                />
              </>
            )}
          </div>

          <div className="im-panel">
            {result ? (
              <div className="im-settings vd-done" key="done">
                <h2 ref={panelTitle} tabIndex={-1}>
                  That&rsquo;s a wrap.
                </h2>
                <p>
                  {result.extension !== "wav" && result.extension !== "m4a"
                    ? `${result.width} × ${result.height}`
                    : FORMAT_NAMES[result.extension]}
                  {result.durationSec > 0 && ` · ${clock(result.durationSec)}`}
                </p>
                <dl className="vd-score">
                  <div>
                    <dt>Before</dt>
                    <dd>{formatBytes(clip.source.sizeBytes)}</dd>
                  </div>
                  <div>
                    <dt>After</dt>
                    <dd>{formatBytes(result.blob.size)}</dd>
                  </div>
                </dl>
                {result.notes.length > 0 && (
                  <ul className="im-notes">
                    {result.notes.map((note) => (
                      <li key={note}>{note}</li>
                    ))}
                  </ul>
                )}
                <button
                  type="button"
                  className="im-back"
                  onClick={() => {
                    setResult(null);
                    setActive(null);
                    focusPanel();
                  }}
                >
                  <ArrowLeft aria-hidden="true" /> Change something
                </button>
              </div>
            ) : edit ? (
              <div className="im-settings" key={edit.id}>
                <button
                  type="button"
                  className="im-back"
                  onClick={() => {
                    setActive(null);
                    focusPanel();
                  }}
                >
                  <ArrowLeft aria-hidden="true" /> All edits
                </button>
                <h2 ref={panelTitle} tabIndex={-1}>
                  {edit.label}
                </h2>
                <p>{edit.hint}.</p>
                <fieldset className="vd-fields" disabled={busy}>
                  <legend className="sr-only">{edit.label} settings</legend>
                  <VideoSettings
                    edit={edit.id}
                    source={clip.source}
                    recipe={recipe}
                    base={base}
                    video={video}
                    at={at}
                    set={change}
                  />
                </fieldset>
                {states.has(edit.id) && !busy && (
                  <button
                    type="button"
                    className="im-more vd-reset"
                    onClick={() => reset(edit.id)}
                  >
                    <RotateCcw aria-hidden="true" /> Reset
                  </button>
                )}
              </div>
            ) : (
              <div className="im-pick">
                <h2 ref={panelTitle} tabIndex={-1}>
                  {done.length ? "What else?" : "What should we do?"}
                </h2>
                <ul className="im-options vd-options">
                  {STUDIO_EDITS.map((entry, i) => {
                    const value = states.get(entry.id);
                    return (
                      <li
                        key={entry.id}
                        style={{ "--n": i } as CSSProperties}
                        data-on={value ? "" : undefined}
                      >
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => choose(entry.id)}
                        >
                          <VideoIcon id={entry.icon} />
                          <span>
                            <strong>{entry.label}</strong>
                            <small>{value ?? entry.hint}</small>
                          </span>
                        </button>
                        {value && (
                          <button
                            type="button"
                            className="vd-off"
                            disabled={busy}
                            aria-label={`Remove: ${entry.label}`}
                            onClick={() => reset(entry.id)}
                          >
                            <X aria-hidden="true" />
                          </button>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}

            <div className="im-foot">
              {elsewhere && <Elsewhere kind={elsewhere} />}
              {problem && (
                <p className="im-problem" role="alert">
                  {problem}
                </p>
              )}
              {!result &&
                plan &&
                !plan.reachable &&
                isVideoFile(recipe.format) && (
                  <p className="im-notice">
                    That is very small for {clock(plan.durationSec)} of video.
                    Trim it, or expect a rough picture.
                  </p>
                )}
              {result ? (
                <button type="button" className="im-save" onClick={download}>
                  <Download aria-hidden="true" />
                  <span>
                    <strong>Download {FORMAT_NAMES[result.extension]}</strong>
                    <small>
                      {formatBytes(result.blob.size)}
                      {saved > 0 ? `, ${saved}% smaller` : ""}
                    </small>
                  </span>
                </button>
              ) : busy ? (
                <button
                  type="button"
                  className="im-save vd-export"
                  onClick={() => abort.current?.abort()}
                >
                  <LoaderCircle className="im-spin" aria-hidden="true" />
                  <span>
                    <strong>Rendering {Math.round(progress * 100)}%</strong>
                    <small>Press to cancel</small>
                  </span>
                </button>
              ) : (
                done.length > 0 && (
                  <button
                    type="button"
                    className="im-save vd-export"
                    onClick={() => void render()}
                  >
                    <Clapperboard aria-hidden="true" />
                    <span>
                      <strong>Export {FORMAT_NAMES[recipe.format]}</strong>
                      <small>{outcome}</small>
                    </span>
                  </button>
                )
              )}
            </div>
          </div>
        </div>
      )}
      {!clip && problem && (
        <p className="im-problem" role="alert">
          {problem}
        </p>
      )}
      {!clip && elsewhere && <Elsewhere kind={elsewhere} />}
    </section>
  );
}

function Elsewhere({ kind }: { kind: "gif" | "subtitle" }) {
  return (
    <p className="im-notice vd-elsewhere" role="alert">
      {kind === "gif" ? (
        <>
          That is a GIF, not a video. Open it in the{" "}
          <Link href="/video/gif-optimizer">GIF optimizer</Link> or the{" "}
          <Link href="/video/gif-inspector">GIF inspector</Link>.
        </>
      ) : (
        <>
          That is a subtitle file. Open it in the{" "}
          <Link href="/video/video-subtitle-editor">subtitle editor</Link>.
        </>
      )}
    </p>
  );
}
