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

/** Pictures from the other sections, next to the tool artwork. */
const OTHERS: Record<string, Omit<Shot, "key">> = {};
const add = (
  prefix: string,
  entries: Record<string, [title: string, href: string, art: string]>,
) => {
  for (const [id, [title, href, art]] of Object.entries(entries))
    OTHERS[`${prefix}:${id}`] = { title, line: "", href, art };
};
const game = (slug: string, title: string): [string, string, string] => [
  `Play ${title}`,
  `/play/${slug}`,
  `/play/cards/${slug}.webp`,
];
const gradient = (id: string, title: string): [string, string, string] => [
  `${title} gradient`,
  `/gradients/${id}`,
  `/gradients/previews/${id}.webp`,
];
add("play", {
  chess: game("chess", "Chess"),
  snake: game("snake", "Snake"),
  pinball: game("pinball", "Pinball"),
  words: game("word-search", "Word search"),
  backgammon: game("backgammon", "Backgammon"),
  checkers: game("checkers", "Checkers"),
  "2048": game("2048", "2048"),
  gems: game("gem-cascade", "Gem cascade"),
  klondike: game("klondike", "Klondike"),
  water: game("water-sort", "Water sort"),
  hexgl: game("hexgl", "HexGL"),
  four: game("connect-four", "Connect four"),
});
add("design", {
  jade: gradient("jade-silk", "Jade Silk"),
  citrus: gradient("citrus-borealis", "Citrus Borealis"),
  coral: gradient("coral-ember", "Coral Ember"),
  festival: gradient("festival-liquid", "Festival Liquid"),
  cobalt: gradient("cobalt-bloom", "Cobalt Bloom"),
  glacier: gradient("glacier-silk", "Glacier Silk"),
  orchid: gradient("orchid-silk", "Orchid Silk"),
  candy: gradient("candy-liquid", "Candy Liquid"),
});
add("tech", {
  galaxy: [
    "Galaxy S23 Ultra specifications",
    "/tech/products/samsung-galaxy-s23-ultra",
    "/tech/photos/samsung-galaxy-s23-ultra.webp",
  ],
  oneplus: [
    "OnePlus 7 Pro specifications",
    "/tech/products/oneplus-7-pro",
    "/tech/photos/oneplus-7-pro.webp",
  ],
  camera: [
    "Compare cameras",
    "/tech/cameras",
    "/tech/photos/fujifilm-x-e4.webp",
  ],
});
add("home", {
  parquet: [
    "Floors and walls for your home",
    "/home/materials",
    "/design/textures/herringbone-parquet-herringbone-parquet.webp",
  ],
  brick: [
    "Brick for your home",
    "/home/materials",
    "/design/textures/brick-wall-001-brick-wall-001.webp",
  ],
});
add("templates", {
  invoice: [
    "Invoice templates",
    "/templates",
    "/templates-previews/community/tu-ledger-rail.webp",
  ],
  slides: [
    "Slide templates",
    "/templates",
    "/templates-previews/community/tu-innovative-skoltech-slides.webp",
  ],
});
add("discover", {
  humo: ["Websites worth a visit", "/discover", "/discover/sites/humo.webp"],
  rove: ["Websites worth a visit", "/discover", "/discover/sites/rove.webp"],
  krita: ["Apps worth knowing", "/discover", "/discover/sites/krita.webp"],
});

/** Twelve pictures each, in board order. A set shares one family of colours
    and mixes every section of the site. The second one is the poster. */
const SETS: (Omit<ShotSet, "shots"> & { poster?: string; art: string[] })[] = [
  {
    id: "Green",
    swatch: "#b4e63f",
    notes: ["Keep the green", "One more round"],
    art: [
      "play:pinball",
      "calculators-a1",
      "play:words",
      "design:citrus",
      "finance-a1",
      "play:snake",
      "converters-a2",
      "templates:slides",
      "design:jade",
      "daily-a1",
      "tech:camera",
      "image-a2",
    ],
  },
  {
    id: "Red",
    swatch: "#ff5a2c",
    notes: ["Move the knight", "This for the floor?"],
    poster: "Your move, white.",
    art: [
      "design:coral",
      "play:chess",
      "image-b1",
      "home:parquet",
      "discover:humo",
      "pdf-a1",
      "play:checkers",
      "design:festival",
      "home:brick",
      "daily-b2",
      "tech:camera",
      "play:backgammon",
    ],
  },
  {
    id: "Blue",
    swatch: "#3f5cff",
    notes: ["Now in blue", "Send this one"],
    art: [
      "design:glacier",
      "image-a1",
      "play:hexgl",
      "tech:oneplus",
      "discover:krita",
      "files-a2",
      "play:four",
      "templates:invoice",
      "text-b1",
      "calculators-a2",
      "design:cobalt",
      "converters-b2",
    ],
  },
  {
    id: "Violet",
    swatch: "#8a5cf6",
    notes: ["Trim the first bit", "Which phone is lighter?"],
    poster: "Copy the colours.",
    art: [
      "tech:galaxy",
      "design:orchid",
      "discover:rove",
      "play:2048",
      "play:klondike",
      "audio-a1",
      "design:candy",
      "video-a1",
      "generators-a1",
      "play:gems",
      "developer-a1",
      "play:water",
    ],
  },
];

export function boardSets(): ShotSet[] {
  const live = new Map(
    publishedCategoryGroups()
      .filter((category) => category.toolCount > 0)
      .map((category) => [category.id as string, category]),
  );
  return SETS.map(({ art, poster, ...set }) => ({
    ...set,
    shots: art.flatMap((picture): Shot[] => {
      const other = OTHERS[picture];
      if (other) return [{ key: picture, ...other, line: poster ?? "" }];
      // A category can be unpublished later: its pictures leave the board.
      const id = picture.split("-")[0]!;
      const category = live.get(id);
      if (!category) return [];
      const clip = CLIPS[picture];
      return [
        {
          key: picture,
          title: `${category.name} tools`,
          line: LINES[id] ?? "",
          href: categoryHref(category),
          art: `/home/${picture}.webp`,
          clip: clip && `/home/${clip}.mp4`,
        },
      ];
    }),
  }));
}
