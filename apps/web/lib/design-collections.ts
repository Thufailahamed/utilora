import type {
  ImageBrief,
  ListedBrief,
  ListedCategory,
} from "@utilora/tool-registry/design";

type Curated = {
  slug: string;
  title: string;
  blurb: string;
  category: ListedCategory;
  /** The picture that stands for the collection, when the first is a poor fit. */
  lead?: string;
  match: (r: ListedBrief) => boolean;
};
const has = (r: ListedBrief, words: RegExp) =>
  words.test(`${r.name} ${r.kind} ${r.tags.join(" ")}`);
const image = (r: ListedBrief): r is ImageBrief =>
  "colors" in r && !("body" in r);
const light = (hex = "#808080") =>
  (parseInt(hex.slice(1, 3), 16) * 2 +
    parseInt(hex.slice(3, 5), 16) * 5 +
    parseInt(hex.slice(5, 7), 16)) /
  8;

/** Editorial collections. Each is a rule over licensed records. */
export const DESIGN_COLLECTIONS: Curated[] = [
  {
    slug: "deep-space",
    title: "Deep space",
    blurb: "Nebulae, galaxies and planets from NASA and Wikimedia Commons.",
    category: "wallpapers",
    lead: "weighing-in-on-the-dumbbell-nebula-pia14417",
    match: (r) => r.kind === "Space",
  },
  {
    slug: "quiet-water",
    title: "Quiet water",
    blurb: "Lakes, coasts and rivers for a calm desktop.",
    category: "wallpapers",
    match: (r) => r.kind === "Water",
  },
  {
    slug: "high-places",
    title: "High places",
    blurb: "Peaks, valleys and glaciers photographed at full resolution.",
    category: "wallpapers",
    match: (r) => r.kind === "Mountains",
  },
  {
    slug: "museum-walls",
    title: "Museum walls",
    blurb: "Public domain paintings that hold up on a large screen.",
    category: "wallpapers",
    match: (r) => r.kind === "Art",
  },
  {
    slug: "phone-wallpapers",
    title: "Made for phones",
    blurb: "Upright images that need little cropping on a phone.",
    category: "wallpapers",
    match: (r) => image(r) && r.height > r.width,
  },
  {
    slug: "dark-desktops",
    title: "Dark desktops",
    blurb: "Low-light images that keep desktop icons readable.",
    category: "wallpapers",
    match: (r) => image(r) && r.width > r.height && light(r.colors[0]) < 45,
  },
  {
    slug: "wood-and-stone",
    title: "Wood and stone",
    blurb: "Seamless natural surfaces with full material maps.",
    category: "textures",
    match: (r) => has(r, /wood|stone|rock|marble|granite|plank/i),
  },
  {
    slug: "cloth-and-leather",
    title: "Cloth and leather",
    blurb: "Woven, knitted and tanned surfaces that tile cleanly.",
    category: "textures",
    lead: "fabric-087-fabric087",
    match: (r) => has(r, /fabric|leather|cloth|carpet|wool|linen|denim/i),
  },
  {
    slug: "historic-textiles",
    title: "Historic textiles",
    blurb: "Silks, brocades and embroidery from the Cleveland Museum of Art.",
    category: "patterns",
    match: (r) => r.kind === "Historic textile",
  },
  {
    slug: "variable-fonts",
    title: "Variable fonts",
    blurb: "One file, every weight between the extremes.",
    category: "fonts",
    match: (r) => "variable" in r && r.variable,
  },
  {
    slug: "code-fonts",
    title: "Fonts for code",
    blurb: "Monospaced families for editors, terminals and tables.",
    category: "fonts",
    lead: "jetbrains-mono",
    match: (r) => r.kind === "Monospace",
  },
  {
    slug: "handwritten-fonts",
    title: "Written by hand",
    blurb: "Scripts and handwriting for invitations and labels.",
    category: "fonts",
    match: (r) => r.kind === "Handwriting",
  },
];
