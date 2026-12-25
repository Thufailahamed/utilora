import type { SoundRecipe } from "@utilora/media-engine/sound";
import { clock } from "@/lib/format";

/** Edits the studio on /audio runs in place. They share one recipe, so they
    stack in any order and always start from the original recording. */

export type EditId =
  | "trim"
  | "volume"
  | "silence"
  | "clean"
  | "format"
  | "small"
  | "tone"
  | "speed"
  | "pitch"
  | "fade"
  | "join"
  | "sides"
  | "loop";

export type SoundEdit = {
  id: EditId;
  /** Drawing in audio-icon.tsx. */
  icon: string;
  label: string;
  hint: string;
  /** What is set right now, or an empty string when the edit is off. */
  state: (recipe: SoundRecipe, base: SoundRecipe) => string;
  /** Recipe keys that Reset puts back. */
  keys: (keyof SoundRecipe)[];
};

export const FORMAT_NAMES = { m4a: "M4A", ogg: "Ogg", wav: "WAV" } as const;

export const TONE_NAMES: Record<SoundRecipe["tone"], string> = {
  none: "As is",
  voice: "Clear voice",
  bass: "More bass",
  bright: "Brighter",
  warm: "Warmer",
  phone: "Telephone",
  door: "Next door",
};

export const SIDE_NAMES: Record<SoundRecipe["sides"], string> = {
  keep: "Stereo",
  mono: "Mono",
  left: "Only left",
  right: "Only right",
  center: "Without the center",
};

export const signed = (value: number, digits = 0) =>
  `${value > 0 ? "+" : value < 0 ? "−" : ""}${Math.abs(value).toFixed(digits)}`;

export const SOUND_EDITS: SoundEdit[] = [
  {
    id: "trim",
    icon: "audio_trimmer",
    label: "Trim or cut",
    hint: "Keep a part, or take one out",
    state: (r, base) =>
      r.start > 0.01 || r.end < base.end - 0.01
        ? `${r.cut ? "Without" : "Only"} ${clock(r.start)} to ${clock(r.end)}`
        : "",
    keys: ["start", "end", "cut"],
  },
  {
    id: "volume",
    icon: "audio_volume_booster",
    label: "Volume",
    hint: "Louder, or to a set loudness",
    state: (r) =>
      r.loudness
        ? `${signed(r.loudness)} LUFS`
        : r.gain
          ? `${signed(r.gain)} dB`
          : "",
    keys: ["loudness", "gain"],
  },
  {
    id: "silence",
    icon: "silence_remover",
    label: "Cut the silence",
    hint: "Shorten every pause",
    state: (r) => (r.pause ? `Pauses under ${r.pause} s` : ""),
    keys: ["pause"],
  },
  {
    id: "clean",
    icon: "audio_noise_reduction",
    label: "Reduce noise",
    hint: "For steady hiss and hum",
    state: (r) => ["", "Light", "Medium", "Strong"][r.clean]!,
    keys: ["clean"],
  },
  {
    id: "format",
    icon: "universal_audio_converter",
    label: "Convert",
    hint: "M4A, Ogg or WAV",
    state: (r, base) =>
      r.format === base.format ? "" : `To ${FORMAT_NAMES[r.format]}`,
    keys: ["format"],
  },
  {
    id: "small",
    icon: "audio_file_size_compressor",
    label: "Make it smaller",
    hint: "Pick a quality, see the size",
    state: (r, base) =>
      r.format === "wav" || r.kbps === base.kbps ? "" : `${r.kbps} kbps`,
    keys: ["kbps"],
  },
  {
    id: "tone",
    icon: "audio_equalizer",
    label: "Tone",
    hint: "Voice, bass, warm, telephone",
    state: (r) => (r.tone === "none" ? "" : TONE_NAMES[r.tone]),
    keys: ["tone"],
  },
  {
    id: "speed",
    icon: "audio_speed_changer",
    label: "Change speed",
    hint: "Voices keep their pitch",
    state: (r) => (r.speed === 1 ? "" : `${r.speed}×`),
    keys: ["speed"],
  },
  {
    id: "pitch",
    icon: "audio_pitch_changer",
    label: "Change pitch",
    hint: "Higher or lower, same length",
    state: (r) => (r.semitones ? `${signed(r.semitones)} semitones` : ""),
    keys: ["semitones"],
  },
  {
    id: "fade",
    icon: "audio_fade",
    label: "Fade in and out",
    hint: "No hard start or stop",
    state: (r) =>
      [
        r.fadeIn ? `${r.fadeIn} s in` : "",
        r.fadeOut ? `${r.fadeOut} s out` : "",
      ]
        .filter(Boolean)
        .join(", "),
    keys: ["fadeIn", "fadeOut"],
  },
  {
    id: "join",
    icon: "audio_merger",
    label: "Join files",
    hint: "Put recordings end to end",
    state: () => "",
    keys: [],
  },
  {
    id: "sides",
    icon: "audio_channel_splitter",
    label: "Left and right",
    hint: "Mono, one side, no center",
    state: (r) => (r.sides === "keep" ? "" : SIDE_NAMES[r.sides]),
    keys: ["sides"],
  },
  {
    id: "loop",
    icon: "audio_loop_maker",
    label: "Loop and reverse",
    hint: "Repeat it, or play it backwards",
    state: (r) =>
      [r.repeat > 1 ? `${r.repeat} times` : "", r.reverse ? "Backwards" : ""]
        .filter(Boolean)
        .join(", "),
    keys: ["repeat", "reverse"],
  },
];

export type Preset = { edit: EditId; patch: Partial<SoundRecipe> };

/** Opens the sample, or files the visitor picks, with settings applied. */
export type StudioRequest = Preset & { sample: boolean };

const REQUEST = "utilora:sound-studio";
export const askStudio = (request: StudioRequest) =>
  window.dispatchEvent(new CustomEvent(REQUEST, { detail: request }));
export function onStudioRequest(work: (request: StudioRequest) => void) {
  const listen = (event: Event) =>
    work((event as CustomEvent<StudioRequest>).detail);
  window.addEventListener(REQUEST, listen);
  return () => window.removeEventListener(REQUEST, listen);
}

/** Fits a preset to this recording and to what this browser can write. */
export function applyPreset(
  recipe: SoundRecipe,
  patch: Partial<SoundRecipe>,
  seconds: number,
  formats: readonly SoundRecipe["format"][],
): SoundRecipe {
  const next = { ...recipe, ...patch };
  next.end = Math.min(next.end, seconds);
  if (next.start >= next.end) next.start = 0;
  if (!formats.includes(next.format)) next.format = formats[0] ?? "wav";
  return next;
}
