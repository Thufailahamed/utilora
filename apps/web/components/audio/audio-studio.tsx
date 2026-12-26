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
import {
  ArrowLeft,
  ArrowUpRight,
  Download,
  LoaderCircle,
  Music2,
  Pause,
  Play,
  RotateCcw,
  Upload,
  X,
} from "lucide-react";
import {
  defaultSoundRecipe,
  toResultTime,
  toSourceTime,
  type SoundFormat,
  type SoundRecipe,
} from "@utilora/media-engine/sound";
import { WeightText } from "@/components/home/weight-text";
import { useToast } from "@/components/ui/toast";
import { useFileDrop } from "@/components/ui/use-file-drop";
import { TrimRail } from "@/components/video/trim-rail";
import {
  createSoundEngine,
  createSoundPlayer,
  exportSound,
  joinSounds,
  openSound,
  SoundExportCancelled,
  writableFormats,
  type RenderedSound,
  type SoundEngine,
  type SoundPlayer,
} from "@/lib/audio-browser";
import { clock, formatBytes } from "@/lib/format";
import { recordDownload } from "@/lib/local-store";
import { AudioIcon } from "./audio-icon";
import { Cassette } from "./cassette";
import { HeroWave } from "./hero-wave";
import {
  applyPreset,
  FORMAT_NAMES,
  onStudioRequest,
  SOUND_EDITS,
  type EditId,
  type Preset,
} from "./sound-edits";
import { HERO_DEMOS } from "./sound-presets";
import { SOUND_ACCEPT, SoundSettings } from "./sound-settings";
import { SoundWave, type WaveLive } from "./sound-wave";

type Clip = {
  files: File[];
  name: string;
  seconds: number;
  sizeBytes: number;
  stereo: boolean;
  /** Things worth knowing about how the file was opened. */
  note: string;
  peaks: Float32Array;
  base: SoundRecipe;
  formats: SoundFormat[];
};
type Result = { blob: Blob; name: string; seconds: number };

const SAMPLE = "/audio-studio/sample.m4a";

/** Everything that changes the sound; format and bitrate only matter on export. */
const audible = (recipe: SoundRecipe) =>
  JSON.stringify({ ...recipe, format: undefined, kbps: undefined });

/** Kept in memory only, so Back from a tool page still finds the recording. */
let session: { files: File[]; recipe: SoundRecipe } | null = null;

export function AudioStudio() {
  const { notify } = useToast();
  const [clip, setClip] = useState<Clip | null>(null);
  const [recipe, setRecipe] = useState<SoundRecipe>(() =>
    defaultSoundRecipe(1),
  );
  const [rendered, setRendered] = useState<RenderedSound | null>(null);
  const [raw, setRaw] = useState<AudioBuffer | null>(null);
  const [active, setActive] = useState<EditId | null>(null);
  const [opening, setOpening] = useState(false);
  const [problem, setProblem] = useState("");
  const [status, setStatus] = useState("");
  const [playing, setPlaying] = useState(false);
  const [at, setAt] = useState(0);
  const [progress, setProgress] = useState<number | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  const [demo, setDemo] = useState("plain");

  const root = useRef<HTMLElement>(null);
  const picker = useRef<HTMLInputElement>(null);
  const panelTitle = useRef<HTMLHeadingElement>(null);
  const playhead = useRef<HTMLSpanElement>(null);
  const timecode = useRef<HTMLSpanElement>(null);
  const engine = useRef<SoundEngine | null>(null);
  const player = useRef<SoundPlayer | null>(null);
  const abort = useRef<AbortController | null>(null);
  const loading = useRef<AbortController | null>(null);
  /** Settings to apply once the visitor has picked a file. */
  const waiting = useRef<Preset | null>(null);
  /** A place in the original to be at after the next render. */
  const landing = useRef<number | null>(null);
  const live = useRef({ clip, recipe, rendered, raw, active });
  live.current = { clip, recipe, rendered, raw, active };

  const focusPanel = () =>
    requestAnimationFrame(() => {
      // On one column the panel sits below the wave; bring both back.
      if (matchMedia("(max-width: 860px)").matches)
        root.current?.scrollIntoView({ block: "start" });
      panelTitle.current?.focus({ preventScroll: true });
    });

  /* -------------------------------- opening ------------------------------- */

  const load = useCallback(
    async (files: File[], preset?: Preset | null, settings?: SoundRecipe) => {
      if (!files.length) return;
      loading.current?.abort();
      abort.current?.abort();
      const controller = new AbortController();
      loading.current = controller;
      setProblem("");
      setOpening(true);
      player.current?.pause();
      setPlaying(false);
      let fresh: SoundEngine | null = null;
      try {
        const formats = await writableFormats();
        const opened = [];
        for (const file of files)
          opened.push(await openSound(file, controller.signal));
        const sound = await joinSounds(opened.map((entry) => entry.sound));
        controller.signal.throwIfAborted();
        const seconds = sound.channels[0]!.length / sound.sampleRate;
        const stereo = sound.channels.length > 1;
        fresh = createSoundEngine();
        const peaks = await fresh.load(sound);
        controller.signal.throwIfAborted();
        const base = defaultSoundRecipe(seconds);
        const own = /\.(wav|ogg|oga|opus|webm|weba)$/i.exec(
          files[0]!.name,
        )?.[1];
        const wanted = !own
          ? "m4a"
          : own.toLowerCase() === "wav"
            ? "wav"
            : "ogg";
        base.format = formats.includes(wanted) ? wanted : formats[0]!;
        engine.current?.dispose();
        engine.current = fresh;
        fresh = null;
        const next = settings
          ? // Coming back to the page keeps the selection; a new order cannot.
            files === session?.files
            ? settings
            : { ...settings, start: 0, end: seconds, cut: false }
          : preset
            ? applyPreset(base, preset.patch, seconds, formats)
            : base;
        session = { files, recipe: next };
        landing.current = next.cut ? 0 : next.start;
        setRendered(null);
        setRaw(null);
        setResult(null);
        setClip({
          files,
          name:
            files.length > 1
              ? `${files[0]!.name} and ${files.length - 1} more`
              : files[0]!.name,
          seconds,
          sizeBytes: opened.reduce((sum, entry) => sum + entry.sizeBytes, 0),
          stereo,
          note: opened.some(
            (entry) =>
              entry.folded ||
              entry.sound.channels.length > sound.channels.length,
          )
            ? "Over 20 minutes long, so it was opened in mono."
            : "",
          peaks,
          base,
          formats,
        });
        setRecipe(next);
        setAt(next.cut ? 0 : next.start);
        if (!settings) setActive(preset?.edit ?? null);
        setStatus(
          settings && files.length > 1
            ? `${files.length} files joined.`
            : `${files[0]!.name} is open. Choose what to do with it.`,
        );
        requestAnimationFrame(() => {
          root.current?.scrollIntoView({ block: "start" });
          panelTitle.current?.focus({ preventScroll: true });
        });
      } catch (cause) {
        fresh?.dispose();
        if (!controller.signal.aborted)
          setProblem(
            cause instanceof Error && cause.message
              ? cause.message
              : "This recording could not be opened.",
          );
      } finally {
        if (loading.current === controller) {
          loading.current = null;
          setOpening(false);
        }
      }
    },
    [],
  );

  const loadSample = useCallback(
    async (preset: Preset) => {
      setOpening(true);
      try {
        const response = await fetch(SAMPLE);
        if (!response.ok) throw new Error();
        const blob = await response.blob();
        await load(
          [new File([blob], "sample.m4a", { type: "audio/mp4" })],
          preset,
        );
      } catch {
        setOpening(false);
        setProblem("The sample could not be loaded. Try your own recording.");
      }
    },
    [load],
  );

  useEffect(() => {
    if (session) void load(session.files, null, session.recipe);
    return () => {
      loading.current?.abort();
      abort.current?.abort();
      engine.current?.dispose();
      engine.current = null;
      player.current?.dispose();
      player.current = null;
    };
  }, [load]);

  const change = useCallback((patch: Partial<SoundRecipe>) => {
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
          change(applyPreset(open.base, patch, open.seconds, open.formats));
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

  const receive = useCallback(
    (files: File[]) => {
      const { clip: open, active: edit, recipe: now } = live.current;
      if (open && edit === "join")
        void load([...open.files, ...files], null, now);
      else void load(files);
    },
    [load],
  );
  const dragging = useFileDrop(receive);

  /* ------------------------------- rendering ------------------------------ */

  const heard = audible(recipe);
  useEffect(() => {
    if (!clip || !engine.current) return;
    let stale = false;
    engine.current.render(live.current.recipe).then(
      (next) => {
        if (stale || !next) return;
        const { rendered: old, raw: original } = live.current;
        const deck = player.current;
        const from =
          landing.current ??
          (deck
            ? original || !old
              ? deck.position()
              : toSourceTime(deck.position(), old.segments, old.recipe)
            : 0);
        landing.current = null;
        const place = toResultTime(from, next.segments, next.recipe);
        if (deck?.playing()) deck.play(next.buffer, place);
        else deck?.cue(next.buffer, place);
        setRendered(next);
        setRaw(null);
        setProblem("");
      },
      (cause: Error) => {
        if (!stale) setProblem(cause.message);
      },
    );
    return () => {
      stale = true;
    };
  }, [clip, heard]);

  const fresh = rendered !== null && heard === audible(rendered.recipe);
  /** Seconds of whatever plays: the result, or the original. */
  const span = raw ? raw.duration : (rendered?.buffer.duration ?? 0);

  /* -------------------------------- playing ------------------------------- */

  const wave = useRef<WaveLive>({ at: () => 0, level: () => 0 });
  wave.current = {
    at: () => {
      const now = live.current.raw ?? live.current.rendered?.buffer;
      return now && player.current
        ? player.current.position() / now.duration
        : 0;
    },
    level: () => player.current?.level() ?? 0,
  };

  const deck = () =>
    (player.current ??= createSoundPlayer(() => setPlaying(false)));

  const mark = useCallback(() => {
    const now = live.current;
    if (!now.clip) return;
    const position = player.current?.position() ?? 0;
    const place = now.raw
      ? position
      : now.rendered
        ? toSourceTime(position, now.rendered.segments, now.rendered.recipe)
        : 0;
    playhead.current?.style.setProperty(
      "--at",
      String(place / now.clip.seconds),
    );
    if (timecode.current) timecode.current.textContent = clock(position);
    return place;
  }, []);

  useEffect(() => {
    if (!playing) {
      const place = mark();
      if (place !== undefined) setAt(place);
      return;
    }
    let frame = requestAnimationFrame(function tick() {
      mark();
      frame = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(frame);
  }, [playing, mark, rendered, raw]);

  function toggle() {
    const now = raw ?? rendered?.buffer;
    if (!now) return;
    const machine = deck();
    if (machine.playing()) {
      machine.pause();
      setPlaying(false);
    } else {
      machine.play(now, machine.position());
      setPlaying(true);
    }
  }

  /** Goes to a place in whatever is playing now. */
  function jump(seconds: number) {
    const now = raw ?? rendered?.buffer;
    if (!now) return;
    const machine = deck();
    if (machine.playing()) machine.play(now, seconds);
    else machine.cue(now, seconds);
    const place = mark();
    if (place !== undefined) setAt(place);
  }

  function seek(source: number) {
    if (raw) jump(source);
    else if (rendered)
      jump(toResultTime(source, rendered.segments, rendered.recipe));
  }

  /** Swaps the result for the original at the same moment, and back. */
  async function compare() {
    if (!rendered || !engine.current) return;
    const machine = deck();
    const swap = (to: AudioBuffer, place: number) => {
      if (machine.playing()) machine.play(to, place);
      else machine.cue(to, place);
    };
    if (raw) {
      swap(
        rendered.buffer,
        toResultTime(machine.position(), rendered.segments, rendered.recipe),
      );
      setRaw(null);
      return;
    }
    const original = await engine.current.original();
    const { rendered: now } = live.current;
    if (!now) return;
    swap(original, toSourceTime(machine.position(), now.segments, now.recipe));
    setRaw(original);
  }

  /* -------------------------------- actions ------------------------------- */

  function choose(id: EditId) {
    setActive(id);
    // A smaller file needs a format that compresses.
    if (id === "small" && recipe.format === "wav" && clip!.formats[0] !== "wav")
      change({ format: clip!.formats[0]! });
    focusPanel();
  }

  function reset(id: EditId) {
    const edit = SOUND_EDITS.find((entry) => entry.id === id)!;
    change(Object.fromEntries(edit.keys.map((key) => [key, clip!.base[key]])));
  }

  function close() {
    loading.current?.abort();
    abort.current?.abort();
    player.current?.dispose();
    player.current = null;
    engine.current?.dispose();
    engine.current = null;
    session = null;
    setPlaying(false);
    setClip(null);
    setRendered(null);
    setRaw(null);
    setResult(null);
    setActive(null);
    setProblem("");
    setStatus("Recording closed.");
    requestAnimationFrame(() =>
      root.current
        ?.querySelector<HTMLElement>(".au-tape")
        ?.focus({ preventScroll: true }),
    );
  }

  async function save() {
    if (!clip || !rendered) return;
    const controller = new AbortController();
    abort.current?.abort();
    abort.current = controller;
    setProblem("");
    setProgress(0);
    setStatus("Export started.");
    try {
      const { buffer } = rendered;
      const blob = await exportSound(buffer, recipe, {
        signal: controller.signal,
        onProgress: (value) => {
          if (abort.current === controller) setProgress(value);
        },
      });
      const stem = clip.files[0]!.name.replace(/\.[^.]+$/, "");
      setResult({
        blob,
        name: `${stem}-zappykit.${recipe.format}`,
        seconds: buffer.duration,
      });
      setStatus(
        `Done. ${FORMAT_NAMES[recipe.format]}, ${formatBytes(blob.size)}.`,
      );
      focusPanel();
    } catch (cause) {
      if (cause instanceof SoundExportCancelled || controller.signal.aborted)
        setStatus("Export cancelled.");
      else {
        setStatus("");
        setProblem(
          "This browser could not write the file. Try another format or quality.",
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
    const url = URL.createObjectURL(result.blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = result.name;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
    recordDownload({
      toolId: "universal_audio_converter",
      toolName: "Audio studio",
      filename: result.name,
    });
    notify(`Downloaded ${result.name}.`);
  }

  /* --------------------------------- view --------------------------------- */

  const base = clip?.base;
  const done = useMemo(
    () =>
      base
        ? SOUND_EDITS.flatMap((edit) => {
            const value = edit.state(recipe, base);
            return value ? [[edit.id, value] as const] : [];
          })
        : [],
    [base, recipe],
  );
  const states = new Map(done);
  if (clip && clip.files.length > 1)
    states.set("join", `${clip.files.length} files`);
  const edit = SOUND_EDITS.find((entry) => entry.id === active);
  const busy = progress !== null || (opening && clip !== null);
  const sides = rendered?.buffer.numberOfChannels ?? 2;
  const size = (rate: number) =>
    rendered
      ? recipe.format === "wav"
        ? 44 + rendered.buffer.length * sides * 2
        : (rendered.buffer.duration * rate * 1000 * (sides === 1 ? 0.5 : 1)) / 8
      : 0;
  const chooseFile = () => {
    waiting.current = null;
    picker.current?.click();
  };
  const saved =
    result && clip
      ? Math.round((1 - result.blob.size / clip.sizeBytes) * 100)
      : 0;

  return (
    <section
      ref={root}
      className="im-hero vd-hero au-hero"
      data-open={clip ? "" : undefined}
      data-dragging={dragging || undefined}
      data-opening={opening || undefined}
      aria-labelledby="audio-title"
    >
      <h1 id="audio-title">
        <WeightText>Drop a sound.</WeightText>{" "}
        <WeightText>Make it sing.</WeightText>
      </h1>
      <input
        ref={picker}
        type="file"
        multiple
        className="sr-only"
        accept={SOUND_ACCEPT}
        tabIndex={-1}
        aria-label="Choose a recording"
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
            Hear every edit the moment you make it, then export once. Right here
            in your browser.
          </p>
          <div className="au-set">
            <HeroWave shape={demo} fast={dragging || opening} />
            <button
              type="button"
              className="au-tape"
              onClick={chooseFile}
              disabled={opening}
              aria-describedby="au-note"
            >
              <Cassette>
                <strong>
                  {opening
                    ? "Opening…"
                    : dragging
                      ? "Let go to play"
                      : "Drop a sound here"}
                </strong>
                <span className="im-drop-cta">Choose a file</span>
                <span id="au-note" className="im-drop-note">
                  MP3, M4A, WAV, FLAC, Ogg, or a video. It never leaves your
                  device.
                </span>
              </Cassette>
            </button>
            <div className="au-minis">
              {HERO_DEMOS.map((entry) => (
                <button
                  key={entry.art}
                  type="button"
                  className={`au-mini is-${entry.art}`}
                  disabled={opening}
                  onClick={() => void loadSample(entry)}
                  onPointerEnter={() => setDemo(entry.art)}
                  onPointerLeave={() => setDemo("plain")}
                  onFocus={() => setDemo(entry.art)}
                  onBlur={() => setDemo("plain")}
                >
                  <Cassette>
                    {entry.label} <ArrowUpRight aria-hidden="true" />
                  </Cassette>
                  <span className="sr-only">, try it on a sample</span>
                </button>
              ))}
            </div>
          </div>
        </>
      ) : (
        <div
          className="im-studio vd-studio au-studio"
          data-editing={edit && !result ? "" : undefined}
        >
          <div className="im-stage" role="group" aria-label="Your recording">
            <div className="im-bar">
              <p>
                <strong title={clip.name}>{clip.name}</strong>
                <span>
                  {clock(clip.seconds)} · {clip.stereo ? "Stereo" : "Mono"} ·{" "}
                  {formatBytes(clip.sizeBytes)}
                </span>
              </p>
              <button type="button" onClick={chooseFile} disabled={busy}>
                <Upload aria-hidden="true" /> Replace
              </button>
              <button
                type="button"
                aria-label="Close recording"
                onClick={close}
              >
                <X aria-hidden="true" />
              </button>
            </div>

            <div className="au-screen" data-stale={!fresh || undefined}>
              <SoundWave
                peaks={raw ? clip.peaks : (rendered?.peaks ?? null)}
                playing={playing}
                live={wave}
                onSeek={(place) => jump(place * span)}
              />
            </div>

            <div className="vd-deck">
              <button
                type="button"
                className="au-play"
                onClick={toggle}
                disabled={!rendered}
                aria-label={playing ? "Pause" : "Play"}
              >
                {playing ? (
                  <Pause aria-hidden="true" fill="currentColor" />
                ) : (
                  <Play aria-hidden="true" fill="currentColor" />
                )}
              </button>
              <p>
                <span ref={timecode}>{clock(0)}</span>
                <span>of {clock(span)}</span>
              </p>
              <button
                type="button"
                className="au-compare"
                onClick={() => void compare()}
                disabled={!rendered}
                aria-pressed={raw !== null}
              >
                Original
              </button>
            </div>
            <TrimRail
              total={clip.seconds}
              start={recipe.start}
              end={recipe.end}
              cut={recipe.cut}
              at={at}
              playhead={playhead}
              disabled={busy}
              progress={progress}
              onSeek={seek}
              onTrim={(start, end, moved) => {
                player.current?.pause();
                setPlaying(false);
                landing.current =
                  moved === "start" ? start : Math.max(start, end - 1);
                change({ start, end });
              }}
            >
              <Outline peaks={clip.peaks} />
            </TrimRail>
          </div>

          <div className="im-panel">
            {result ? (
              <div className="im-settings vd-done" key="done">
                <h2 ref={panelTitle} tabIndex={-1}>
                  Sounds good.
                </h2>
                <p>
                  {FORMAT_NAMES[recipe.format]} · {clock(result.seconds)}
                </p>
                <dl className="vd-score">
                  <div>
                    <dt>Before</dt>
                    <dd>{formatBytes(clip.sizeBytes)}</dd>
                  </div>
                  <div>
                    <dt>After</dt>
                    <dd>{formatBytes(result.blob.size)}</dd>
                  </div>
                </dl>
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
                  <SoundSettings
                    edit={edit.id}
                    recipe={recipe}
                    at={at}
                    set={change}
                    setFiles={(files) => void load(files, null, recipe)}
                    facts={{
                      total: clip.seconds,
                      length: rendered?.buffer.duration ?? null,
                      kept:
                        rendered?.segments.reduce(
                          (sum, [from, to]) => sum + to - from,
                          0,
                        ) ?? null,
                      loudness: rendered?.loudness ?? null,
                      peakDb: rendered?.peakDb ?? null,
                      stereo: clip.stereo,
                      formats: clip.formats,
                      size,
                      files: clip.files,
                    }}
                  />
                </fieldset>
                {states.has(edit.id) && edit.keys.length > 0 && !busy && (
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
                  {SOUND_EDITS.map((entry, i) => {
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
                          <AudioIcon id={entry.icon} />
                          <span>
                            <strong>{entry.label}</strong>
                            <small>{value ?? entry.hint}</small>
                          </span>
                        </button>
                        {value && entry.keys.length > 0 && (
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
              {problem && (
                <p className="im-problem" role="alert">
                  {problem}
                </p>
              )}
              {clip.note && !edit && !result && (
                <p className="im-notice">{clip.note}</p>
              )}
              {result ? (
                <button type="button" className="im-save" onClick={download}>
                  <Download aria-hidden="true" />
                  <span>
                    <strong>Download {FORMAT_NAMES[recipe.format]}</strong>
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
                  disabled={progress === null}
                  onClick={() => abort.current?.abort()}
                >
                  <LoaderCircle className="im-spin" aria-hidden="true" />
                  <span>
                    <strong>
                      {progress === null
                        ? "Opening…"
                        : `Saving ${Math.round(progress * 100)}%`}
                    </strong>
                    {progress !== null && <small>Press to cancel</small>}
                  </span>
                </button>
              ) : (
                <button
                  type="button"
                  className="im-save vd-export"
                  disabled={!fresh || Boolean(problem)}
                  onClick={() => void save()}
                >
                  <Music2 aria-hidden="true" />
                  <span>
                    <strong>Export {FORMAT_NAMES[recipe.format]}</strong>
                    <small>
                      {fresh
                        ? `${clock(rendered!.buffer.duration)}, about ${formatBytes(Math.round(size(recipe.kbps)))}`
                        : "Working it out…"}
                    </small>
                  </span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}
      {!clip && problem && (
        <p className="im-problem" role="alert">
          {problem}{" "}
          <Link href="/audio/audio-metadata-inspector">Inspect a file</Link>
        </p>
      )}
    </section>
  );
}

/** The original, drawn once for the timeline. */
function Outline({ peaks }: { peaks: Float32Array }) {
  const path = useMemo(
    () =>
      Array.from({ length: peaks.length / 2 }, (_, i) => {
        const peak = Math.max(peaks[i * 2]!, peaks[i * 2 + 1]!);
        const h = Math.max(0.6, Math.sqrt(peak) * 18);
        return `M${i + 0.5} ${10 - h / 2}v${h.toFixed(2)}`;
      }).join(""),
    [peaks],
  );
  return (
    <svg
      className="au-outline"
      viewBox={`0 0 ${peaks.length / 2} 20`}
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <path d={path} />
    </svg>
  );
}
