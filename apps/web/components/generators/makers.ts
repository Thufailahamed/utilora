import type { Tone } from "@/components/hub/glyph";

export type Value = string | number | boolean;
export type Values = Record<string, Value>;

export type Maker = {
  /** Capability id in the generator catalog. */
  id: string;
  name: string;
  mark: string;
  tone: Tone;
  /** The settings shown here. The tool page has all of them. */
  keys: string[];
  /** Settings that differ from the catalog's own defaults. */
  start?: Values;
  /** What changes when you ask for another one. Left out when nothing can. */
  again?: () => Values;
  /** How the result is laid out. */
  show: "svg" | "page" | "big" | "colors" | "list" | "code";
};

const pick = <T>(list: readonly T[]) =>
  list[Math.floor(Math.random() * list.length)]!;
const seed = () => Math.random().toString(36).slice(2, 10);
const color = () => {
  // Bright enough to be worth looking at.
  const hue = Math.random() * 6;
  const channel = (offset: number) => {
    const at = (offset + hue) % 6;
    const level = Math.max(0, Math.min(1, Math.min(at, 4 - at)));
    return Math.round(70 + level * 165)
      .toString(16)
      .padStart(2, "0");
  };
  return `#${channel(5)}${channel(3)}${channel(1)}`;
};

const FIRST = ["Ada", "Noor", "Milo", "Iris", "Theo", "Yuna", "Omar", "Lena"];
const LAST = [
  "Park",
  "Silva",
  "Osei",
  "Novak",
  "Reyes",
  "Holm",
  "Khan",
  "Voss",
];

export const MAKERS: Maker[] = [
  {
    id: "qr_website",
    name: "QR code",
    mark: "QR",
    tone: "YELLOW",
    keys: ["url", "foreground", "background", "errorCorrection"],
    show: "svg",
  },
  {
    id: "password",
    name: "Password",
    mark: "•••",
    tone: "GREEN",
    keys: ["length", "digits", "symbols", "excludeSimilar"],
    start: { count: 1 },
    again: () => ({}),
    show: "big",
  },
  {
    id: "palette",
    name: "Palette",
    mark: "RGB",
    tone: "PINK",
    keys: ["baseColor", "scheme", "count"],
    start: { baseColor: "#ff6b57", scheme: "analogous" },
    again: () => ({
      baseColor: color(),
      scheme: pick(["analogous", "triadic", "tetradic", "split-complementary"]),
      seed: seed(),
    }),
    show: "colors",
  },
  {
    id: "invoice",
    name: "Invoice",
    mark: "$",
    tone: "SKY",
    keys: [
      "companyName",
      "clientName",
      "items",
      "currency",
      "taxRate",
      "accentColor",
      "draft",
    ],
    start: { draft: false },
    show: "page",
  },
  {
    id: "sudoku",
    name: "Sudoku",
    mark: "9×9",
    tone: "ORANGE",
    keys: ["difficulty", "includeSolutions"],
    start: { count: 1, includeSolutions: false },
    again: () => ({ seed: seed() }),
    show: "page",
  },
  {
    id: "mesh_gradient",
    name: "Background",
    mark: "~",
    tone: "VIOLET",
    keys: ["colors", "blobs"],
    start: {
      width: 1200,
      height: 800,
      blobs: 9,
      seed: "sun",
      colors: "#8656f5, #ffb0cf, #ffc82e, #ff6937",
    },
    again: () => ({
      seed: seed(),
      colors: [color(), color(), color(), color()].join(", "),
    }),
    show: "svg",
  },
  {
    id: "business_name",
    name: "Business name",
    mark: "Co.",
    tone: "LIME",
    keys: ["industry", "style"],
    start: { count: 5 },
    again: () => ({ seed: seed() }),
    show: "big",
  },
  {
    id: "avatar",
    name: "Avatar",
    mark: ":)",
    tone: "AQUA",
    keys: ["seed", "style"],
    start: { size: 480 },
    again: () => ({ seed: `${pick(FIRST)} ${pick(LAST)}` }),
    show: "svg",
  },
  {
    id: "team_generator",
    name: "Teams",
    mark: "A/B",
    tone: "YELLOW",
    keys: ["names", "teamCount"],
    again: () => ({ seed: seed() }),
    show: "list",
  },
  {
    id: "mock_csv",
    name: "Test data",
    mark: "a,b",
    tone: "SKY",
    keys: ["schema", "count"],
    again: () => ({ seed: seed() }),
    show: "code",
  },
];
