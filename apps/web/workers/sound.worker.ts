import {
  processSound,
  reduceNoise,
  soundPeaks,
  type Sound,
  type SoundRecipe,
} from "@utilora/media-engine/sound";

/** Holds one recording and renders recipes from it, one at a time. */

export type SoundWork =
  | { id: number; type: "load"; sound: Sound }
  | { id: number; type: "render"; recipe: SoundRecipe }
  | { id: number; type: "original" };

const PEAKS = 640;

const scope = globalThis as unknown as {
  postMessage(message: unknown, transfer?: Transferable[]): void;
  onmessage: ((event: MessageEvent<SoundWork>) => void) | null;
};

let source: Sound | null = null;
let cleaned: { strength: number; sound: Sound } | null = null;

const buffers = (sound: Sound) =>
  sound.channels.map((channel) => channel.buffer as ArrayBuffer);

scope.onmessage = ({ data }) => {
  const { id } = data;
  try {
    if (data.type === "load") {
      source = data.sound;
      cleaned = null;
      scope.postMessage({ id, value: soundPeaks(source, PEAKS) });
      return;
    }
    if (!source) throw new Error("Open a recording first.");
    if (data.type === "original") {
      const copy: Sound = {
        sampleRate: source.sampleRate,
        channels: source.channels.map((channel) => channel.slice()),
      };
      scope.postMessage({ id, value: copy }, buffers(copy));
      return;
    }
    const { recipe } = data;
    // Noise reduction is the slow step, so its result is kept.
    if (cleaned?.strength !== recipe.clean) {
      cleaned = null;
      if (recipe.clean)
        cleaned = {
          strength: recipe.clean,
          sound: reduceNoise(source, recipe.clean),
        };
    }
    const result = processSound(source, recipe, cleaned?.sound ?? source);
    const value = { ...result, peaks: soundPeaks(result.sound, PEAKS) };
    scope.postMessage({ id, value }, buffers(result.sound));
  } catch (cause) {
    scope.postMessage({
      id,
      error:
        cause instanceof Error && cause.message
          ? cause.message
          : "This edit did not work.",
    });
  }
};
