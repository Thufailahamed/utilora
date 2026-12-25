import { publishedCategoryGroups, categoryHref } from "@/lib/catalog";

export type Shot = {
  key: string;
  title: string;
  /** Printed on the poster card. */
  line: string;
  href: string;
  art: string;
  clip?: string;
};

export type ShotSet = {
  id: string;
  /** Colour of the button that picks this set. */
  swatch: string;
  notes: [string, string];
  shots: Shot[];
};

const LINES: Record<string, string> = {
  image: "Crop it. Convert it.",
  pdf: "Merge it. Sign it.",
  files: "Pack it. Unpack it.",
  calculators: "Show the working.",
  text: "Count it. Clean it.",
  developer: "Format it. Decode it.",
  generators: "Roll for it.",
  finance: "Watch it compound.",
  daily: "Twenty-five minutes.",
  converters: "Miles to kilometres.",
  audio: "Trim the first bit.",
  video: "Make it vertical.",
};
/** Artwork that also has a looping render in public/home. */
const CLIPS: Record<string, string> = {
  "image-b1": "image-b",
  "pdf-a1": "pdf-a",
  "calculators-a1": "calculators-a",
  "generators-b1": "generators-b",
  "daily-a1": "daily-a",
  "audio-a1": "audio-a",
};

/** Twelve pictures each, in board order. A set shares one family of colours. */
const SETS: Omit<ShotSet, "shots">[] = [
  {
    id: "Green",
    swatch: "#b4e63f",
    notes: ["Keep the green", "Bigger, please"],
  },
  { id: "Red", swatch: "#ff5a2c", notes: ["Make it pop", "Crop it square"] },
  {
    id: "Blue",
    swatch: "#3f5cff",
    notes: ["Now in blue", "Page 3 is upside down"],
  },
  {
    id: "Violet",
    swatch: "#8a5cf6",
    notes: ["Trim the first bit", "Show the steps"],
  },
];
const PICTURES: string[][] = [
  [
    "files-a1",
    "calculators-a1",
    "converters-a2",
    "text-b2",
    "finance-a1",
    "audio-a2",
    "developer-b1",
    "pdf-b2",
    "generators-a2",
    "daily-a1",
    "video-b2",
    "image-a2",
  ],
  [
    "daily-b2",
    "pdf-a1",
    "image-b1",
    "generators-b2",
    "converters-a1",
    "text-a1",
    "audio-b2",
    "video-a2",
    "calculators-b2",
    "files-b1",
    "finance-b2",
    "daily-a1",
  ],
  [
    "converters-b2",
    "text-b1",
    "image-a1",
    "generators-b1",
    "files-a2",
    "calculators-a2",
    "video-b1",
    "daily-b1",
    "audio-b1",
    "pdf-b1",
    "developer-b2",
    "text-a2",
  ],
  [
    "image-b2",
    "video-a1",
    "audio-a1",
    "developer-a1",
    "converters-b1",
    "daily-a2",
    "generators-a1",
    "finance-b1",
    "developer-a2",
    "calculators-b1",
    "finance-a2",
    "files-b2",
  ],
];

export function boardSets(): ShotSet[] {
  const live = new Map(
    publishedCategoryGroups()
      .filter((category) => category.toolCount > 0)
      .map((category) => [category.id as string, category]),
  );
  return SETS.map((set, i) => ({
    ...set,
    // A category can be unpublished later: its pictures leave the board.
    shots: PICTURES[i]!.flatMap((picture) => {
      const id = picture.split("-")[0]!;
      const category = live.get(id);
      if (!category) return [];
      const clip = CLIPS[picture];
      return {
        key: picture,
        title: `${category.name} tools`,
        line: LINES[id] ?? "",
        href: categoryHref(category),
        art: `/home/${picture}.webp`,
        clip: clip && `/home/${clip}.mp4`,
      };
    }),
  }));
}

/** Names for the strip under the headline. */
export function stripCategories() {
  return publishedCategoryGroups()
    .filter((category) => category.toolCount > 0)
    .map((category) => ({
      id: category.id as string,
      name: category.name,
      href: categoryHref(category),
    }));
}
