"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowUpRight, Pause, Play, Upload } from "lucide-react";
import {
  defaultSoundRecipe,
  toResultTime,
  toSourceTime,
} from "@utilora/media-engine/sound";
import {
  createSoundEngine,
  createSoundPlayer,
  openSound,
  type RenderedSound,
  type SoundEngine,
  type SoundPlayer,
} from "@/lib/audio-browser";
import { PAD_WAVES } from "./sample-waves";
import { askStudio, type Preset } from "./sound-edits";
import { PADS } from "./sound-presets";

const pathOf = (peaks: number[]) =>
  peaks
    .map((peak, i) => {
      const h = Math.max(3, (peak / 99) * 56);
      return `M${i * 6 + 3} ${30 - h / 2}v${h}`;
    })
    .join("");

/** One recording on eight pads. Pressing another pad carries on from the
    same moment, so the versions can be told apart by ear. */
export function SoundPads() {
  const [on, setOn] = useState<string | null>(null);
  const [last, setLast] = useState<string | null>(null);
  const [wait, setWait] = useState<string | null>(null);
  const [problem, setProblem] = useState("");
  const root = useRef<HTMLDivElement>(null);
  const engine = useRef<Promise<{
    engine: SoundEngine;
    seconds: number;
  }> | null>(null);
  const player = useRef<SoundPlayer | null>(null);
  const made = useRef(new Map<string, RenderedSound>());
  const now = useRef<RenderedSound | null>(null);
  const wish = useRef<string | null>(null);

  useEffect(() => {
    const versions = made.current;
    return () => {
      player.current?.dispose();
      player.current = null;
      void engine.current?.then(({ engine: used }) => used.dispose());
      engine.current = null;
      versions.clear();
    };
  }, []);

  useEffect(() => {
    if (!on) return;
    let frame = requestAnimationFrame(function tick() {
      const machine = player.current;
      const sound = now.current;
      if (machine && sound)
        root.current?.style.setProperty(
          "--at",
          String(machine.position() / sound.buffer.duration),
        );
      frame = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(frame);
  }, [on]);

  const prepare = async () => {
    const response = await fetch("/audio-studio/sample.m4a");
    if (!response.ok) throw new Error();
    const { sound, seconds } = await openSound(
      new File([await response.blob()], "sample.m4a"),
      new AbortController().signal,
    );
    const fresh = createSoundEngine();
    await fresh.load(sound);
    return { engine: fresh, seconds };
  };

  async function press(id: string) {
    // Made inside the click, which is when browsers allow sound to start.
    const machine = (player.current ??= createSoundPlayer(() => setOn(null)));
    wish.current = id;
    if (on === id) {
      machine.pause();
      setOn(null);
      return;
    }
    setProblem("");
    try {
      let next = made.current.get(id);
      if (!next) {
        setWait(id);
        engine.current ??= prepare();
        const ready = await engine.current;
        const { patch } = PADS.find((pad) => pad.id === id)!;
        next =
          (await ready.engine.render({
            ...defaultSoundRecipe(ready.seconds),
            ...patch,
          })) ?? undefined;
        if (next) made.current.set(id, next);
      }
      // Another pad was pressed, or the page was left, in the meantime.
      if (!next || wish.current !== id || player.current !== machine) return;
      const old = now.current;
      const from = old
        ? toSourceTime(machine.position(), old.segments, old.recipe)
        : 0;
      now.current = next;
      machine.play(next.buffer, toResultTime(from, next.segments, next.recipe));
      setOn(id);
      setLast(id);
    } catch {
      engine.current = null;
      setProblem("The sample could not be played in this browser.");
    } finally {
      setWait((current) => (current === id ? null : current));
    }
  }

  const chosen = PADS.find((pad) => pad.id === last);
  return (
    <div className="au-sampler" ref={root}>
      <div className="au-pads">
        {PADS.map(({ id, label, hint }) => (
          <button
            key={id}
            type="button"
            aria-pressed={on === id}
            data-wait={wait === id || undefined}
            onClick={() => void press(id)}
          >
            <span className="au-pad-wave" aria-hidden="true">
              <svg viewBox="0 0 264 60" preserveAspectRatio="none">
                <path d={pathOf(PAD_WAVES[id]!)} />
              </svg>
              {on === id && (
                <svg
                  viewBox="0 0 264 60"
                  preserveAspectRatio="none"
                  className="is-played"
                >
                  <path d={pathOf(PAD_WAVES[id]!)} />
                </svg>
              )}
            </span>
            <strong>{label}</strong>
            <small>{hint}</small>
            {on === id ? (
              <Pause aria-hidden="true" fill="currentColor" />
            ) : (
              <Play aria-hidden="true" fill="currentColor" />
            )}
          </button>
        ))}
      </div>
      <div className="au-sampler-foot">
        <p role={problem ? "alert" : undefined}>
          {problem ||
            (chosen
              ? "Every version is made on your device, from one file."
              : "Press a pad to listen.")}
        </p>
        {chosen && (
          <button
            type="button"
            onClick={() => {
              player.current?.pause();
              setOn(null);
              askStudio({
                sample: true,
                edit: chosen.edit,
                patch: chosen.patch,
              });
            }}
          >
            Open “{chosen.label}” in the studio
            <ArrowUpRight aria-hidden="true" />
          </button>
        )}
      </div>
    </div>
  );
}

const JOBS: (Preset & { title: string; spec: string })[] = [
  {
    title: "Fix a voice note",
    spec: "Less noise, clearer, louder",
    edit: "clean",
    patch: { clean: 2, tone: "voice", loudness: -16 },
  },
  {
    title: "Publish an episode",
    spec: "−16 LUFS, short pauses, M4A",
    edit: "volume",
    patch: { loudness: -16, pause: 0.6, format: "m4a", kbps: 128 },
  },
  {
    title: "Make a ringtone",
    spec: "First 30 seconds, soft ends",
    edit: "trim",
    patch: { start: 0, end: 30, fadeIn: 0.3, fadeOut: 2, format: "m4a" },
  },
  {
    title: "Take the sound from a video",
    spec: "MP4, MOV or WebM to M4A",
    edit: "format",
    patch: { format: "m4a" },
  },
  {
    title: "Shrink a long recording",
    spec: "Mono, small enough to send",
    edit: "small",
    patch: { sides: "mono", kbps: 64, format: "m4a" },
  },
];

/** Whole jobs: pick a file and the settings are already in place. */
export function SoundJobs() {
  return (
    <ul className="vd-jobs">
      {JOBS.map(({ title, spec, edit, patch }) => (
        <li key={title}>
          <button
            type="button"
            onClick={() => askStudio({ sample: false, edit, patch })}
          >
            <strong>{title}</strong>
            <span>{spec}</span>
            <Upload aria-hidden="true" />
          </button>
        </li>
      ))}
    </ul>
  );
}
