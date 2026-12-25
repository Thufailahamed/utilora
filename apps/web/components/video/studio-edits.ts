import type { VideoRecipe, VideoSource } from "@utilora/media-engine/edit";
import { clock, megabytes } from "@/lib/format";

/** Edits the studio on /video runs in place. All of them share one recipe, so
    they stack freely and export in a single pass from the original file. */

export type EditId =
  | "trim"
  | "small"
  | "shape"
  | "gif"
  | "speed"
  | "sound"
  | "look"
  | "caption"
  | "turn"
  | "size"
  | "format"
  | "frame";

export type StudioEdit = {
  id: EditId;
  /** Drawing in video-icon.tsx. */
  icon: string;
  label: string;
  hint: string;
  /** What is set right now, or an empty string when the edit is off. */
  state: (recipe: VideoRecipe, base: VideoRecipe) => string;
  /** Recipe keys that Reset puts back. */
  keys: (keyof VideoRecipe)[];
};

export const LOOK_NAMES: Record<string, string> = {
  none: "Original",
  vivid: "Vivid",
  warm: "Warm",
  cool: "Cool",
  faded: "Faded",
  mono: "Mono",
  noir: "Noir",
  sepia: "Sepia",
};

export const FORMAT_NAMES: Record<string, string> = {
  mp4: "MP4",
  webm: "WebM",
  mov: "MOV",
  gif: "GIF",
  wav: "WAV",
  m4a: "M4A",
  png: "PNG",
};

const isFile = (format: string) =>
  format === "mp4" || format === "webm" || format === "mov";

export const STUDIO_EDITS: StudioEdit[] = [
  {
    id: "trim",
    icon: "video_trim_planner",
    label: "Trim",
    hint: "Keep only the good part",
    state: (r, base) =>
      r.start > 0.01 || r.end < base.end - 0.01
        ? `${clock(r.start)} to ${clock(r.end)}`
        : "",
    keys: ["start", "end"],
  },
  {
    id: "small",
    icon: "compress_video_to_target_size",
    label: "Make it smaller",
    hint: "Fit a size limit",
    state: (r) => (r.target ? `Under ${megabytes(r.target)}` : ""),
    keys: ["target"],
  },
  {
    id: "shape",
    icon: "video_aspect_ratio_changer",
    label: "Change the shape",
    hint: "Vertical, square or wide",
    state: (r) =>
      r.shape === "original"
        ? ""
        : `${r.shape}, ${r.fit === "crop" ? "cropped" : r.fit === "blur" ? "blurred edges" : "black edges"}`,
    keys: ["shape", "fit", "focus"],
  },
  {
    id: "gif",
    icon: "video_to_gif_planner",
    label: "Turn into a GIF",
    hint: "Loops anywhere, no sound",
    state: (r) =>
      r.format === "gif" ? `${r.gifWidth} px, ${r.gifFps} fps` : "",
    keys: ["format", "gifFps", "gifWidth"],
  },
  {
    id: "speed",
    icon: "video_speed_planner",
    label: "Change speed",
    hint: "Voices keep their pitch",
    state: (r) => (r.speed === 1 ? "" : `${r.speed}×`),
    keys: ["speed"],
  },
  {
    id: "sound",
    icon: "sound",
    label: "Sound",
    hint: "Mute it, or save only the sound",
    state: (r) =>
      r.format === "wav" || r.format === "m4a"
        ? `Only sound, ${FORMAT_NAMES[r.format]}`
        : r.mute
          ? "Muted"
          : "",
    keys: ["mute", "format"],
  },
  {
    id: "look",
    icon: "look",
    label: "Add a look",
    hint: "Seven color grades",
    state: (r) => (r.look === "none" ? "" : LOOK_NAMES[r.look]!),
    keys: ["look", "strength"],
  },
  {
    id: "caption",
    icon: "caption",
    label: "Add a caption",
    hint: "A line of text on the picture",
    state: (r) => (r.caption.trim() ? `“${r.caption.trim()}”` : ""),
    keys: ["caption", "captionAt"],
  },
  {
    id: "turn",
    icon: "turn",
    label: "Rotate and flip",
    hint: "Fix a sideways clip",
    state: (r) =>
      [r.rotate ? `${r.rotate}°` : "", r.flip ? "Mirrored" : ""]
        .filter(Boolean)
        .join(", "),
    keys: ["rotate", "flip"],
  },
  {
    id: "size",
    icon: "video_resolution_changer",
    label: "Resize",
    hint: "1080p, 720p, 480p, 360p",
    state: (r) => (r.short ? `${r.short}p` : ""),
    keys: ["short"],
  },
  {
    id: "format",
    icon: "format",
    label: "Convert",
    hint: "MP4, WebM or MOV",
    state: (r, base) =>
      isFile(r.format) && r.format !== base.format
        ? `To ${FORMAT_NAMES[r.format]}`
        : "",
    keys: ["format"],
  },
  {
    id: "frame",
    icon: "video_thumbnail_generator",
    label: "Save a frame",
    hint: "A still in full quality",
    state: (r) => (r.format === "png" ? "PNG at the playhead" : ""),
    keys: ["format"],
  },
];

export type Preset = {
  edit: EditId;
  patch: Partial<VideoRecipe>;
};

/** Opens the demo clip, or a file the visitor picks, with settings applied. */
export type StudioRequest = Preset & { sample: boolean };

const REQUEST = "utilora:video-studio";
export const askStudio = (request: StudioRequest) =>
  window.dispatchEvent(new CustomEvent(REQUEST, { detail: request }));
export function onStudioRequest(work: (request: StudioRequest) => void) {
  const listen = (event: Event) =>
    work((event as CustomEvent<StudioRequest>).detail);
  window.addEventListener(REQUEST, listen);
  return () => window.removeEventListener(REQUEST, listen);
}

/** Drops settings that make no sense for this clip. */
export function applyPreset(
  recipe: VideoRecipe,
  patch: Partial<VideoRecipe>,
  source: VideoSource,
): VideoRecipe {
  const next = { ...recipe, ...patch };
  next.end = Math.min(next.end, source.durationSec);
  if (next.start >= next.end) next.start = 0;
  if (next.target >= source.sizeBytes) next.target = 0;
  if (next.short >= Math.min(source.width, source.height)) next.short = 0;
  return next;
}
