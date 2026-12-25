/**
 * Pure planning math for one-pass video edits: geometry, bitrates, color
 * matrices and pitch-preserving time stretch. No browser APIs, so the preview
 * and the export of any adapter agree by construction.
 */

export type VideoSource = {
  /** Display size, after the file's own rotation. */
  width: number;
  height: number;
  durationSec: number;
  fps: number;
  sizeBytes: number;
  hasAudio: boolean;
};

export const VIDEO_LOOKS = [
  "none",
  "vivid",
  "warm",
  "cool",
  "faded",
  "mono",
  "noir",
  "sepia",
] as const;
export type VideoLook = (typeof VIDEO_LOOKS)[number];

export type VideoFormat =
  "mp4" | "webm" | "mov" | "gif" | "wav" | "m4a" | "png";

export type VideoRecipe = {
  start: number;
  end: number;
  /** "original" or a ratio such as "9:16". */
  shape: string;
  /** Crop trims the edges, blur and black fill the space around the frame. */
  fit: "crop" | "blur" | "black";
  /** Which part a crop keeps, 0 to 100 along the axis that is cut. */
  focus: number;
  rotate: 0 | 90 | 180 | 270;
  flip: boolean;
  look: VideoLook;
  strength: number;
  speed: number;
  mute: boolean;
  caption: string;
  captionAt: "top" | "middle" | "bottom";
  /** Longest allowed short side in pixels, or 0 to keep the size. */
  short: number;
  /** Target size in bytes, or 0 for no target. */
  target: number;
  format: VideoFormat;
  gifFps: number;
  gifWidth: number;
};

export function defaultRecipe(durationSec: number): VideoRecipe {
  return {
    start: 0,
    end: durationSec,
    shape: "original",
    fit: "crop",
    focus: 50,
    rotate: 0,
    flip: false,
    look: "none",
    strength: 100,
    speed: 1,
    mute: false,
    caption: "",
    captionAt: "bottom",
    short: 0,
    target: 0,
    format: "mp4",
    gifFps: 12,
    gifWidth: 480,
  };
}

const even = (value: number) => Math.max(2, Math.round(value / 2) * 2);

export type FramePlan = {
  width: number;
  height: number;
  /** Where the turned source frame lands in the output. */
  x: number;
  y: number;
  w: number;
  h: number;
};

/** Output size and placement of the source frame for a recipe. */
export function planFrame(
  source: Pick<VideoSource, "width" | "height">,
  recipe: Pick<
    VideoRecipe,
    "shape" | "fit" | "focus" | "rotate" | "short" | "format" | "gifWidth"
  >,
  maxShort = Infinity,
): FramePlan {
  const turned = recipe.rotate % 180 !== 0;
  const sw = turned ? source.height : source.width;
  const sh = turned ? source.width : source.height;
  if (!(sw > 0 && sh > 0)) throw new Error("The video has no picture size.");
  let width = sw;
  let height = sh;
  if (recipe.shape !== "original") {
    const [a, b] = recipe.shape.split(":").map(Number);
    if (!(a! > 0 && b! > 0)) throw new Error("Unknown shape.");
    const ratio = a! / b!;
    const wide = sw / sh > ratio;
    if (recipe.fit === "crop") {
      if (wide) width = sh * ratio;
      else height = sw / ratio;
    } else {
      // Keep the long side, so a tall frame around a wide clip stays sensible.
      const long = Math.max(sw, sh);
      width = ratio >= 1 ? long : long * ratio;
      height = ratio >= 1 ? long / ratio : long;
    }
  }
  const limit = Math.min(recipe.short || Infinity, maxShort);
  let scale = Math.min(1, limit / Math.min(width, height));
  if (recipe.format === "gif")
    scale = Math.min(scale, recipe.gifWidth / Math.max(width, height));
  width = even(width * scale);
  height = even(height * scale);
  const fill = recipe.fit === "crop" || recipe.shape === "original";
  const place = (fill ? Math.max : Math.min)(width / sw, height / sh);
  const w = sw * place;
  const h = sh * place;
  const at = fill ? Math.min(100, Math.max(0, recipe.focus)) / 100 : 0.5;
  return { width, height, x: (width - w) * at, y: (height - h) * at, w, h };
}

export function editedDuration(recipe: VideoRecipe): number {
  return Math.max(0, recipe.end - recipe.start) / recipe.speed;
}

export type EncodePlan = {
  frame: FramePlan;
  durationSec: number;
  videoKbps: number;
  audioKbps: number;
  fps: number;
  estimateBytes: number;
  /** False when even the lowest settings cannot reach the target. */
  reachable: boolean;
};

/** Below this many bits per pixel, a smaller picture looks better. */
const THIN = 0.04;

export function planEncode(
  source: VideoSource,
  recipe: VideoRecipe,
): EncodePlan {
  const durationSec = Math.max(0.05, editedDuration(recipe));
  const sound = source.hasAudio && !recipe.mute;
  let fps = Math.min(60, source.fps || 30);
  let frame = planFrame(source, recipe);
  if (recipe.target > 0) {
    // 4% is left for the container and for encoders that run over.
    const total = (recipe.target * 8 * 0.96) / 1000 / durationSec;
    // Hardware AAC encoders only take a few fixed rates, and none below 64.
    const share = total * 0.15;
    const audioKbps = !sound ? 0 : share >= 128 ? 128 : share >= 96 ? 96 : 64;
    const videoKbps = Math.max(60, Math.floor(total - audioKbps));
    if ((videoKbps * 1000) / (frame.width * frame.height * fps) < THIN)
      fps = Math.min(fps, 30);
    const room = (videoKbps * 1000) / THIN / fps;
    const pixels = frame.width * frame.height;
    if (pixels > room)
      frame = planFrame(
        source,
        recipe,
        Math.max(
          240,
          Math.min(frame.width, frame.height) * Math.sqrt(room / pixels),
        ),
      );
    return {
      frame,
      durationSec,
      videoKbps,
      audioKbps,
      fps,
      estimateBytes: Math.round(
        ((videoKbps + audioKbps) * 1000 * durationSec) / 8 / 0.96,
      ),
      reachable: total - audioKbps >= 60,
    };
  }
  const audioKbps = sound ? 128 : 0;
  const sourceKbps = Math.max(
    150,
    (source.sizeBytes * 8) / 1000 / Math.max(0.1, source.durationSec) -
      (source.hasAudio ? 96 : 0),
  );
  const share =
    (frame.width * frame.height) / Math.max(1, source.width * source.height);
  // A second encode needs headroom, but never more than a good first one.
  const videoKbps = Math.round(
    Math.min(
      Math.max(
        300,
        sourceKbps * 1.35 * share ** 0.75 * Math.max(1, recipe.speed) ** 0.5,
      ),
      Math.max(600, (frame.width * frame.height * fps * 0.15) / 1000),
    ),
  );
  return {
    frame,
    durationSec,
    videoKbps,
    audioKbps,
    fps,
    estimateBytes: Math.round(
      ((videoKbps + audioKbps) * 1000 * durationSec) / 8,
    ),
    reachable: true,
  };
}

/** True when the picture itself changes, so frames must be drawn again. */
export function changesPicture(recipe: VideoRecipe): boolean {
  return (
    recipe.shape !== "original" ||
    recipe.rotate !== 0 ||
    recipe.flip ||
    (recipe.look !== "none" && recipe.strength > 0) ||
    recipe.speed !== 1 ||
    recipe.caption.trim() !== "" ||
    recipe.short > 0 ||
    recipe.target > 0
  );
}

/* ---------------------------------- color --------------------------------- */

/** Three rows of [r, g, b, offset], on 0 to 1 color values. */
export type ColorMatrix = number[];

const IDENTITY: ColorMatrix = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0];

function chain(first: ColorMatrix, then: ColorMatrix): ColorMatrix {
  const out: number[] = [];
  for (let row = 0; row < 3; row += 1)
    for (let col = 0; col < 4; col += 1) {
      let sum = col === 3 ? then[row * 4 + 3]! : 0;
      for (let k = 0; k < 3; k += 1)
        sum += then[row * 4 + k]! * first[k * 4 + col]!;
      out.push(sum);
    }
  return out;
}

function saturate(s: number): ColorMatrix {
  const [r, g, b] = [0.2126 * (1 - s), 0.7152 * (1 - s), 0.0722 * (1 - s)];
  return [r + s, g, b, 0, r, g + s, b, 0, r, g, b + s, 0];
}

const contrast = (c: number, lift = 0): ColorMatrix => {
  const o = 0.5 - 0.5 * c + lift;
  return [c, 0, 0, o, 0, c, 0, o, 0, 0, c, o];
};

const tint = (r: number, g: number, b: number): ColorMatrix => [
  r,
  0,
  0,
  0,
  0,
  g,
  0,
  0,
  0,
  0,
  b,
  0,
];

const LOOK_MATRICES: Record<VideoLook, ColorMatrix> = {
  none: IDENTITY,
  vivid: chain(saturate(1.45), contrast(1.1)),
  warm: chain(tint(1.1, 1.01, 0.84), saturate(1.08)),
  cool: chain(tint(0.88, 1.0, 1.12), saturate(0.95)),
  faded: chain(saturate(0.72), contrast(0.78, 0.07)),
  mono: saturate(0),
  noir: chain(saturate(0), contrast(1.45, -0.04)),
  sepia: [
    0.393, 0.769, 0.189, 0, 0.349, 0.686, 0.168, 0, 0.272, 0.534, 0.131, 0,
  ],
};

/** The matrix for a look at 0 to 100 percent strength. */
export function lookMatrix(look: VideoLook, strength = 100): ColorMatrix {
  const amount = Math.min(100, Math.max(0, strength)) / 100;
  return LOOK_MATRICES[look].map(
    (value, i) => IDENTITY[i]! + (value - IDENTITY[i]!) * amount,
  );
}

/* ------------------------------ time stretch ------------------------------ */

/**
 * Streaming WSOLA: changes the length of sound without changing its pitch.
 * Feed it planar chunks in order; it returns whatever is ready.
 */
export function createTimeStretcher(options: {
  channels: number;
  sampleRate: number;
  speed: number;
}): (chunk: readonly Float32Array[]) => Float32Array[] {
  const { channels, sampleRate, speed } = options;
  if (!(speed >= 0.25 && speed <= 4))
    throw new Error("Speed must be between 0.25 and 4.");
  const hop = Math.round(sampleRate * 0.02);
  const reach = Math.round(sampleRate * 0.008);
  const fade = Float32Array.from(
    { length: hop },
    (_, i) => 0.5 - 0.5 * Math.cos((Math.PI * (i + 0.5)) / hop),
  );
  let held = Array.from({ length: channels }, () => new Float32Array(0));
  // Input position of held[0], and the ideal next read position.
  let origin = 0;
  let ideal = 0;
  let previous = -1;

  const mixed = (index: number) => {
    let sum = 0;
    for (const channel of held) sum += channel[index]!;
    return sum;
  };

  return (chunk) => {
    held = held.map((old, c) => {
      const add = chunk[c] ?? chunk[0]!;
      const joined = new Float32Array(old.length + add.length);
      joined.set(old);
      joined.set(add, old.length);
      return joined;
    });
    const ready: Float32Array[][] = [];
    for (;;) {
      const natural = previous < 0 ? -1 : previous + hop;
      const need = Math.max(Math.round(ideal) + reach, natural) + hop - origin;
      if (need > held[0]!.length) break;
      let at = Math.round(ideal);
      if (natural >= 0) {
        // Slide to where the wave best continues what was just played.
        let best = -Infinity;
        for (let shift = -reach; shift <= reach; shift += 4) {
          const from = Math.round(ideal) + shift;
          if (from < origin) continue;
          let score = 0;
          let power = 1e-6;
          for (let i = 0; i < hop; i += 6) {
            const a = mixed(from - origin + i);
            score += a * mixed(natural - origin + i);
            power += a * a;
          }
          score /= Math.sqrt(power);
          if (score > best) {
            best = score;
            at = from;
          }
        }
      }
      ready.push(
        held.map((channel) => {
          const out = new Float32Array(hop);
          for (let i = 0; i < hop; i += 1) {
            const next = channel[at - origin + i]!;
            out[i] =
              natural < 0
                ? next
                : channel[natural - origin + i]! * (1 - fade[i]!) +
                  next * fade[i]!;
          }
          return out;
        }),
      );
      previous = at;
      ideal += hop * speed;
      const keep = Math.min(previous + hop, Math.round(ideal) - reach);
      if (keep > origin) {
        const drop = Math.min(keep - origin, held[0]!.length);
        held = held.map((channel) => channel.slice(drop));
        origin += drop;
      }
    }
    return Array.from({ length: channels }, (_, c) => {
      const out = new Float32Array(ready.length * hop);
      ready.forEach((piece, i) => out.set(piece[c]!, i * hop));
      return out;
    });
  };
}
