"use client";

import { useRef } from "react";
import {
  ArrowUp,
  Plus,
  Repeat,
  SkipBack,
  SkipForward,
  Undo2,
  X,
} from "lucide-react";
import {
  SOUND_TONES,
  type SoundFormat,
  type SoundRecipe,
} from "@utilora/media-engine/sound";
import { Choice, Range } from "@/components/video/video-fields";
import { clock, formatBytes } from "@/lib/format";
import {
  FORMAT_NAMES,
  SIDE_NAMES,
  signed,
  TONE_NAMES,
  type EditId,
} from "./sound-edits";

export type SoundFacts = {
  /** Seconds of the original, and of the result once it is rendered. */
  total: number;
  length: number | null;
  /** Seconds of the original that are left after cuts and silence. */
  kept: number | null;
  loudness: number | null;
  peakDb: number | null;
  stereo: boolean;
  formats: readonly SoundFormat[];
  /** Bytes the export would take at a bitrate. */
  size: (kbps: number) => number;
  files: readonly File[];
};

const LOUDNESS = [
  [0, "As is"],
  [-14, "Streaming"],
  [-16, "Podcast"],
  [-23, "Broadcast"],
] as const;

export function SoundSettings({
  edit,
  recipe,
  facts,
  at,
  set,
  setFiles,
}: {
  edit: EditId;
  recipe: SoundRecipe;
  facts: SoundFacts;
  at: number;
  set: (patch: Partial<SoundRecipe>) => void;
  setFiles: (files: File[]) => void;
}) {
  const { total } = facts;
  switch (edit) {
    case "trim": {
      const picked = recipe.end - recipe.start;
      return (
        <>
          <p className="vd-length">
            <strong>{clock(recipe.cut ? total - picked : picked)}</strong>
            of {clock(total)}
          </p>
          <Choice
            label="The selected part"
            options={[
              ["keep", "Keep it"],
              ["cut", "Take it out"],
            ]}
            value={recipe.cut ? "cut" : "keep"}
            onChange={(value) => set({ cut: value === "cut" })}
          />
          <div className="vd-pair">
            <button
              type="button"
              onClick={() => set({ start: Math.min(at, recipe.end - 0.1) })}
            >
              <SkipBack aria-hidden="true" /> Start here
            </button>
            <button
              type="button"
              onClick={() => set({ end: Math.max(at, recipe.start + 0.1) })}
            >
              <SkipForward aria-hidden="true" /> End here
            </button>
          </div>
          <Range
            label="Start"
            text={clock(recipe.start)}
            min={0}
            max={total}
            step={0.05}
            value={recipe.start}
            onChange={(value) =>
              set({ start: Math.min(value, recipe.end - 0.1) })
            }
          />
          <Range
            label="End"
            text={clock(recipe.end)}
            min={0}
            max={total}
            step={0.05}
            value={recipe.end}
            onChange={(value) =>
              set({
                end: Math.min(total, Math.max(value, recipe.start + 0.1)),
              })
            }
          />
        </>
      );
    }
    case "volume":
      return (
        <>
          <p className="vd-length">
            <strong>
              {facts.loudness !== null && Number.isFinite(facts.loudness)
                ? signed(facts.loudness, 1)
                : "–"}
            </strong>
            LUFS now
          </p>
          <Choice
            label="Loudness for"
            options={LOUDNESS.map(([value, name]) => [
              value,
              value ? `${name}, ${signed(value)}` : name,
            ])}
            value={recipe.loudness as (typeof LOUDNESS)[number][0]}
            onChange={(loudness) => set({ loudness, gain: 0 })}
          />
          {recipe.loudness === 0 && (
            <Range
              label="Turn it up or down"
              text={`${signed(recipe.gain)} dB`}
              min={-20}
              max={30}
              value={recipe.gain}
              onChange={(gain) => set({ gain })}
            />
          )}
          <p className="vd-tip">
            Peaks are held under −1 dB, so louder never means distorted.
          </p>
        </>
      );
    case "silence":
      return (
        <>
          <p className="vd-length">
            <strong>
              {facts.kept === null
                ? "–"
                : `${Math.max(0, (recipe.cut ? total - recipe.end + recipe.start : recipe.end - recipe.start) - facts.kept).toFixed(1)} s`}
            </strong>
            taken out
          </p>
          <Choice
            label="Longest pause to leave"
            options={[
              [0, "All of it"],
              [0.6, "0.6 s"],
              [0.3, "0.3 s"],
              [0.1, "0.1 s"],
            ]}
            value={recipe.pause}
            onChange={(pause) => set({ pause })}
          />
          <p className="vd-tip">
            Quiet is judged against the loud parts, so soft speech stays. If the
            pauses are noisy, reduce the noise as well.
          </p>
        </>
      );
    case "clean":
      return (
        <>
          <Choice
            label="Strength"
            options={[
              [0, "Off"],
              [1, "Light"],
              [2, "Medium"],
              [3, "Strong"],
            ]}
            value={recipe.clean}
            onChange={(clean) => set({ clean })}
          />
          <p className="vd-tip">
            Learns the noise from the quietest moments. It helps with hiss, fans
            and hum, not with echo or other voices. Strong can sound hollow.
          </p>
        </>
      );
    case "format":
      return (
        <>
          <Choice
            label="Convert to"
            options={facts.formats.map((format) => [
              format,
              FORMAT_NAMES[format],
            ])}
            value={recipe.format}
            onChange={(format) => set({ format })}
          />
          <p className="vd-tip">
            {facts.formats.includes("m4a")
              ? "M4A plays almost everywhere. Ogg uses Opus, the smallest at the same quality. WAV is exact and large."
              : "This browser cannot write M4A. Ogg uses Opus and is small. WAV is exact and large."}
          </p>
        </>
      );
    case "small":
      if (facts.formats.length < 2)
        return (
          <p className="vd-tip">
            This browser can only write WAV, which has one fixed size for its
            length. Left and right, mono, halves it.
          </p>
        );
      return (
        <>
          <p className="vd-length">
            <strong>{formatBytes(facts.size(recipe.kbps))}</strong>
            about
          </p>
          <Choice
            label="Quality"
            options={[
              [48, "Speech, low"],
              [64, "Speech"],
              [96, "Good"],
              [128, "Better"],
              [192, "Best"],
              [256, "Studio"],
            ]}
            value={recipe.kbps}
            onChange={(kbps) => set({ kbps })}
          />
          <p className="vd-tip">
            {recipe.kbps} kbps in stereo, half of that in mono.
          </p>
        </>
      );
    case "tone":
      return (
        <Choice
          label="Tone"
          options={SOUND_TONES.map((tone) => [tone, TONE_NAMES[tone]])}
          value={recipe.tone}
          onChange={(tone) => set({ tone })}
        />
      );
    case "speed":
      return (
        <>
          <p className="vd-length">
            <strong>{facts.length === null ? "–" : clock(facts.length)}</strong>
            long now
          </p>
          <Range
            label="Speed"
            text={`${recipe.speed}×`}
            min={0.5}
            max={3}
            step={0.05}
            value={recipe.speed}
            onChange={(speed) => set({ speed: Math.round(speed * 100) / 100 })}
          />
        </>
      );
    case "pitch":
      return (
        <Range
          label="Pitch"
          text={
            recipe.semitones
              ? `${signed(recipe.semitones)} semitone${Math.abs(recipe.semitones) === 1 ? "" : "s"}`
              : "As is"
          }
          min={-12}
          max={12}
          value={recipe.semitones}
          onChange={(semitones) => set({ semitones })}
        />
      );
    case "fade": {
      const most = Math.max(0.5, Math.min(10, Math.floor(total) / 2));
      return (
        <>
          <Range
            label="Fade in"
            text={`${recipe.fadeIn} s`}
            min={0}
            max={most}
            step={0.1}
            value={recipe.fadeIn}
            onChange={(fadeIn) => set({ fadeIn })}
          />
          <Range
            label="Fade out"
            text={`${recipe.fadeOut} s`}
            min={0}
            max={most}
            step={0.1}
            value={recipe.fadeOut}
            onChange={(fadeOut) => set({ fadeOut })}
          />
        </>
      );
    }
    case "join":
      return <Files files={facts.files} setFiles={setFiles} />;
    case "sides":
      return facts.stereo ? (
        <>
          <Choice
            label="Keep"
            options={(["keep", "mono", "left", "right", "center"] as const).map(
              (sides) => [sides, SIDE_NAMES[sides]],
            )}
            value={recipe.sides}
            onChange={(sides) => set({ sides })}
          />
          <p className="vd-tip">
            Without the center drops whatever both sides share. In many songs
            that is most of the voice, and the bass with it.
          </p>
        </>
      ) : (
        <p className="vd-tip">This recording has one channel already.</p>
      );
    case "loop":
      return (
        <>
          <Range
            label="Play it"
            text={recipe.repeat === 1 ? "Once" : `${recipe.repeat} times`}
            min={1}
            max={20}
            value={recipe.repeat}
            onChange={(repeat) => set({ repeat })}
          />
          <div className="vd-pair is-one">
            <button
              type="button"
              aria-pressed={recipe.reverse}
              onClick={() => set({ reverse: !recipe.reverse })}
            >
              {recipe.reverse ? (
                <Undo2 aria-hidden="true" />
              ) : (
                <Repeat aria-hidden="true" />
              )}{" "}
              Backwards
            </button>
          </div>
        </>
      );
  }
}

/** The recordings, in the order they play. */
function Files({
  files,
  setFiles,
}: {
  files: readonly File[];
  setFiles: (files: File[]) => void;
}) {
  const picker = useRef<HTMLInputElement>(null);
  return (
    <>
      <ol className="au-files">
        {files.map((file, i) => (
          <li key={`${i}-${file.name}`}>
            <span title={file.name}>{file.name}</span>
            {i > 0 && (
              <button
                type="button"
                aria-label={`Move ${file.name} up`}
                onClick={() => {
                  const next = [...files];
                  [next[i - 1], next[i]] = [next[i]!, next[i - 1]!];
                  setFiles(next);
                }}
              >
                <ArrowUp aria-hidden="true" />
              </button>
            )}
            {files.length > 1 && (
              <button
                type="button"
                aria-label={`Remove ${file.name}`}
                onClick={() => setFiles(files.filter((_, n) => n !== i))}
              >
                <X aria-hidden="true" />
              </button>
            )}
          </li>
        ))}
      </ol>
      <input
        ref={picker}
        type="file"
        multiple
        className="sr-only"
        accept={SOUND_ACCEPT}
        tabIndex={-1}
        aria-label="Add recordings"
        onChange={(event) => {
          const more = Array.from(event.target.files ?? []);
          event.target.value = "";
          if (more.length) setFiles([...files, ...more]);
        }}
      />
      <div className="vd-pair is-one">
        <button type="button" onClick={() => picker.current?.click()}>
          <Plus aria-hidden="true" /> Add files
        </button>
      </div>
      <p className="vd-tip">
        A new order starts the selection over. Your other edits stay.
      </p>
    </>
  );
}

export const SOUND_ACCEPT =
  "audio/*,video/*,.mp3,.m4a,.aac,.wav,.ogg,.oga,.opus,.flac,.weba,.mp4,.mov,.webm,.mkv";
