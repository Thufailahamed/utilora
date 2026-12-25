export type SpecValue = number | string | boolean | string[];
export type SpecDef = {
  key: string;
  label: string;
  group: string;
  unit?: string;
  /** n = number, t = text, b = yes or no, l = list. */
  kind: "n" | "t" | "b" | "l";
  /** Set only when more or less is better for every buyer. */
  better?: "high" | "low";
  /** Glossary entry that explains the field. */
  term?: string;
  /** Kept in the category index, so filters, cards and the PC builder can read it. */
  index?: boolean;
  /** Offered in the filter panel. */
  filter?: boolean;
  /** Shown on cards, in this order. */
  card?: boolean;
};
export type CategoryGroup =
  | "Computers"
  | "PC parts"
  | "Mobile"
  | "Displays"
  | "Photo and audio"
  | "Desk and office";
export type TechCategory = {
  slug: string;
  name: string;
  one: string;
  group: CategoryGroup;
  tone: string;
  blurb: string;
  specs: SpecDef[];
  /** Keys that must all be known before a product gets a page. */
  need: string[];
  /** Known fields required in total. */
  min: number;
  /** Score groups: title and the numeric specs behind each. */
  score?: { key: string; title: string; from: string[]; weight: number }[];
};

/** `[value, source index, original text when it was converted]` */
export type Fact = [SpecValue, number, string?];
export type Photo = {
  file: string;
  w: number;
  h: number;
  author: string;
  license: string;
  url: string;
};
export type Bench = {
  /** Benchmark id, such as `blender-4.5-gpu`. */
  id: string;
  median: number;
  low: number;
  high: number;
  samples: number;
  /** Rendering backend for GPU results. */
  api?: string;
  rank?: number;
  of?: number;
};
export type Product = {
  slug: string;
  category: string;
  name: string;
  brand: string;
  year?: number;
  /** ISO date with the precision the source gives. */
  released?: string;
  series?: string;
  /** Product kind when a category holds more than one, such as a GPU chip and a graphics card. */
  kind?: string;
  specs: Record<string, Fact>;
  sources: { id: string; url?: string }[];
  mpn?: string[];
  official?: string;
  variants?: string[];
  photo?: Photo;
  bench?: Bench[];
  scores?: Record<string, number>;
  overall?: number;
  before?: string;
  after?: string;
  /** The chip that a graphics card carries. */
  parent?: string;
  /** Percent of the category's fields that are known. */
  complete: number;
  checked: string;
};
/** One line of a category index. */
export type Row = {
  s: string;
  n: string;
  b: string;
  y?: number;
  d?: string;
  k?: string;
  v: Record<string, SpecValue>;
  /** Completeness, 0 to 100. */
  c: number;
  /** 1 when there is a licensed photo. */
  p?: 1;
  /** Overall score and group scores. */
  o?: number;
  g?: Record<string, number>;
  /** Median of the category's main benchmark. */
  r?: number;
  m?: string;
  q?: number;
};
