import type { SoundRecipe } from "@utilora/media-engine/sound";
import type { EditId } from "./sound-edits";

/** Presets the page plays on its own sample recording. */

export type SoundPatch = Partial<SoundRecipe>;

export const HERO_DEMOS: {
  art: "tight" | "loud" | "clean" | "slow";
  label: string;
  edit: EditId;
  patch: SoundPatch;
}[] = [
  {
    art: "tight",
    label: "Cut the silence",
    edit: "silence",
    patch: { pause: 0.1 },
  },
  {
    art: "loud",
    label: "Make it loud",
    edit: "volume",
    patch: { loudness: -14 },
  },
  { art: "clean", label: "Lose the hiss", edit: "clean", patch: { clean: 3 } },
  { art: "slow", label: "Slow it down", edit: "speed", patch: { speed: 0.5 } },
];

const UP = { clean: 2, loudness: -14 };

export const PADS: {
  id: string;
  label: string;
  hint: string;
  edit: EditId;
  patch: SoundPatch;
}[] = [
  {
    id: "raw",
    label: "As recorded",
    hint: "Quiet, with hiss",
    edit: "trim",
    patch: {},
  },
  {
    id: "clean",
    label: "Clean and loud",
    hint: "Hiss down, level up",
    edit: "volume",
    patch: UP,
  },
  {
    id: "deep",
    label: "Deep",
    hint: "7 semitones down",
    edit: "pitch",
    patch: { ...UP, semitones: -7 },
  },
  {
    id: "high",
    label: "Chipmunk",
    hint: "9 semitones up",
    edit: "pitch",
    patch: { ...UP, semitones: 9 },
  },
  {
    id: "slow",
    label: "Half speed",
    hint: "Same pitch, twice as long",
    edit: "speed",
    patch: { ...UP, speed: 0.5 },
  },
  {
    id: "back",
    label: "Backwards",
    hint: "Last note first",
    edit: "loop",
    patch: { ...UP, reverse: true },
  },
  {
    id: "phone",
    label: "On the phone",
    hint: "Only the middle",
    edit: "tone",
    patch: { ...UP, tone: "phone" },
  },
  {
    id: "door",
    label: "Party next door",
    hint: "Only the bass",
    edit: "tone",
    patch: { ...UP, tone: "door" },
  },
];
