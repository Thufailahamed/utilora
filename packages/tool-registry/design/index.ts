// Platform-neutral contract for the design resource hub: categories, licence
// rules, record types, search and rendering helpers. Records are written only
// by scripts/design/*. The large data files live in apps/web/public/design and
// are fetched in small parts; nothing here imports them.

export const DESIGN_CATEGORIES = [
  { slug: "icons", title: "Icons", one: "icon", target: 50_000 },
  { slug: "fonts", title: "Fonts", one: "font family", target: 2_000 },
  {
    slug: "illustrations",
    title: "Illustrations",
    one: "illustration",
    target: 10_000,
  },
  { slug: "textures", title: "Textures", one: "texture", target: 5_000 },
  { slug: "patterns", title: "Patterns", one: "pattern", target: 5_000 },
  { slug: "mockups", title: "Mockups", one: "mockup", target: 2_000 },
  { slug: "wallpapers", title: "Wallpapers", one: "wallpaper", target: 10_000 },
] as const;
export type DesignCategory = (typeof DESIGN_CATEGORIES)[number]["slug"];
/** Categories whose items are vectors stored in shared packs. */
export const PACKED = ["icons", "illustrations"] as const;
/** Categories with one record per item. */
export const LISTED = [
  "fonts",
  "textures",
  "patterns",
  "mockups",
  "wallpapers",
] as const;
export type ListedCategory = (typeof LISTED)[number];

type Rule = {
  label: string;
  url: string;
  /** Credit must travel with copies. */
  credit: boolean;
  /** What a person downloading one file needs to do. */
  terms: string;
};
const notice = "Keep the copyright and licence notice with copies.";
const credit =
  "Credit the author, link the licence and say if you changed the work.";
/**
 * The only licences that may be published. Each permits commercial use,
 * modification and redistribution without share-alike terms. Anything else is
 * rejected by the importer.
 */
export const DESIGN_LICENSES = {
  "CC0-1.0": {
    label: "CC0 1.0",
    url: "https://creativecommons.org/publicdomain/zero/1.0/",
    credit: false,
    terms: "No conditions. Credit is appreciated.",
  },
  PD: {
    label: "Public domain",
    url: "https://creativecommons.org/publicdomain/mark/1.0/",
    credit: false,
    terms: "No known copyright restrictions. Credit is appreciated.",
  },
  "PD-NASA": {
    label: "Public domain (NASA)",
    url: "https://www.nasa.gov/nasa-brand-center/images-and-media/",
    credit: true,
    terms:
      "Credit NASA. Do not use its insignia or imply that NASA endorses you.",
  },
  "CC-BY-4.0": {
    label: "CC BY 4.0",
    url: "https://creativecommons.org/licenses/by/4.0/",
    credit: true,
    terms: credit,
  },
  "CC-BY-3.0": {
    label: "CC BY 3.0",
    url: "https://creativecommons.org/licenses/by/3.0/",
    credit: true,
    terms: credit,
  },
  "CC-BY-2.5": {
    label: "CC BY 2.5",
    url: "https://creativecommons.org/licenses/by/2.5/",
    credit: true,
    terms: credit,
  },
  "CC-BY-2.0": {
    label: "CC BY 2.0",
    url: "https://creativecommons.org/licenses/by/2.0/",
    credit: true,
    terms: credit,
  },
  MIT: {
    label: "MIT",
    url: "https://opensource.org/license/mit",
    credit: true,
    terms: notice,
  },
  ISC: {
    label: "ISC",
    url: "https://opensource.org/license/isc-license-txt",
    credit: true,
    terms: notice,
  },
  "Apache-2.0": {
    label: "Apache 2.0",
    url: "https://www.apache.org/licenses/LICENSE-2.0",
    credit: true,
    terms: `${notice} State changes.`,
  },
  "BSD-3-Clause": {
    label: "BSD 3-Clause",
    url: "https://opensource.org/license/bsd-3-clause",
    credit: true,
    terms: notice,
  },
  "OFL-1.1": {
    label: "SIL Open Font License 1.1",
    url: "https://openfontlicense.org/open-font-license-official-text/",
    credit: true,
    terms:
      "Free in any project, including commercial. Do not sell the font file on its own. Modified fonts keep this licence and may need a new name.",
  },
  "UFL-1.0": {
    label: "Ubuntu Font Licence 1.0",
    url: "https://ubuntu.com/legal/font-licence",
    credit: true,
    terms:
      "Free in any project. Modified fonts keep this licence and need a new name.",
  },
} as const satisfies Record<string, Rule>;
export type DesignLicense = keyof typeof DESIGN_LICENSES;
export const isDesignLicense = (value: string): value is DesignLicense =>
  Object.hasOwn(DESIGN_LICENSES, value);

/** A set of vectors drawn as one family, stored in numbered pack files. */
export type VectorSet = {
  id: string;
  category: (typeof PACKED)[number];
  name: string;
  author: string;
  authorUrl?: string;
  sourceUrl: string;
  license: DesignLicense;
  licenseUrl: string;
  version: string;
  count: number;
  /** Designs left after weight, fill and size variants are folded together. */
  unique: number;
  style: string;
  /** Items per pack file; heavier sets use smaller packs. */
  pack: number;
  /** Recolourable, drawn with currentColor. */
  mono: boolean;
  stroke: boolean;
  /** Brand marks: free to copy, still protected as trademarks. */
  trademark?: boolean;
  samples: string[];
};
/** Body, width, height, and per-item credit where a set mixes authors. */
export type Vector = {
  b: string;
  w: number;
  h: number;
  x?: number;
  y?: number;
  by?: string;
  l?: DesignLicense;
  u?: string;
};
export type VectorPack = Record<string, Vector>;
/** Names per set in pack order, newline separated. */
export type VectorIndex = Record<string, string>;

type Base = {
  id: string;
  name: string;
  source: string;
  author: string;
  sourceUrl: string;
  license: DesignLicense;
  tags: string[];
  description?: string;
};
export type ImageResource = Base & {
  preview: string;
  /** Set when the publisher serves the picture. See previewUrl(). */
  link?: string;
  /** Unmodified files on the publisher's server, or a hosted copy. */
  files: { label: string; url: string; format: string; bytes?: number }[];
  width: number;
  height: number;
  colors: string[];
  kind: string;
  /** Texture repeats without seams, as stated by the publisher. */
  seamless?: boolean;
  /** Screen area inside a mockup, in fractions of its size. */
  screen?: {
    x: number;
    y: number;
    w: number;
    h: number;
    round?: boolean;
    /** Corner radius, as a fraction of the frame width. The frame is see-through
     * here, so it is drawn above the inserted image. */
    r?: number;
    /** Corners and camera cutout, drawn above the inserted image. */
    mask?: string;
  };
};
/** Vector tile. The body marks its colours $1, $2...; colors[0] fills behind. */
export type PatternResource = Base & {
  kind: string;
  body: string;
  width: number;
  height: number;
  colors: string[];
  seamless: true;
};
export type FontResource = Base & {
  kind: string;
  subsets: string[];
  weights: number[];
  italic: boolean;
  axes: { tag: string; min: number; max: number; start: number }[];
  /** Font file for live preview, on the publisher's CDN when `link` is set. */
  file: string;
  link?: string;
  variable: boolean;
  /** "full" keeps every glyph, "latin" is the publisher's Latin subset. */
  coverage: "full" | "latin";
  bytes: number;
  copyright: string;
  /** Unmodified originals at the pinned commit. */
  originals: string[];
  styles: number;
};
export type ListedResource = ImageResource | PatternResource | FontResource;

/** What a gallery needs. The rest stays in the item shards. */
type Heavy =
  | "description"
  | "files"
  | "originals"
  | "copyright"
  | "sourceUrl"
  | "preview"
  | "file"
  | "bytes";
type Slim<T> = T extends unknown ? Omit<T, Heavy> : never;
export type ListedBrief = Slim<ListedResource>;
export type FontBrief = Slim<FontResource>;
export type ImageBrief = Slim<ImageResource>;
export const SHARDS = 64;
/** Stable shard number, so one item can be read without the whole list. */
export function shardOf(id: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < id.length; i++)
    hash = Math.imul(hash ^ id.charCodeAt(i), 0x01000193) >>> 0;
  return hash % SHARDS;
}
export const previewPath = (category: string, id: string) =>
  `/design/${category}/${id}.webp`;

/** Publishers that serve their own files. Only these hosts can be linked. */
export const LINK_HOSTS = {
  w: "https://upload.wikimedia.org",
  c: "https://openaccess-cdn.clevelandart.org",
  n: "https://images-assets.nasa.gov",
  g: "https://cdn.jsdelivr.net",
  e: "https://cdn.eso.org",
  h: "https://cdn.esahubble.org",
  b: "https://cdn.esawebb.org",
} as const;
const IMAGE_FOLDERS: Record<string, string> = {
  e: "/images",
  h: "/archives/images",
  b: "/archives/images",
};
export const FONT_HOST = LINK_HOSTS.g;
const LINK =
  /^(?:w:[0-9a-f]\/[0-9a-f]{2}\/[^/?#\s]+|c:[^/?#\s]+|[nehb]:[^/?#\s]+|g:[\w.-]+\/[\w.-]+@[0-9a-f]{40}\/[^?#\s]+)$/;
export const isLink = (link: string) => LINK.test(link);
/**
 * Address of a preview. A link is a host letter and a file key, so a record
 * can never point at an arbitrary site. Wikimedia serves fixed widths only.
 */
export function previewUrl(
  category: string,
  item: { id: string; link?: string; width?: number },
  wide: 500 | 960 | 1280 = 960,
): string {
  const { link } = item;
  if (!link) return previewPath(category, item.id);
  if (!isLink(link)) throw Error("Unknown picture link");
  const key = link.slice(2);
  const folder = IMAGE_FOLDERS[link[0]!];
  if (folder)
    return `${LINK_HOSTS[link[0] as "e"]}${folder}/${wide === 500 ? "thumb700x" : "screen"}/${key}.jpg`;
  if (link[0] === "g") return `${LINK_HOSTS.g}/gh/${key}`;
  if (link[0] === "w") {
    const px = (item.width ?? 0) > wide ? wide : 500;
    return `${LINK_HOSTS.w}/wikipedia/commons/thumb/${key}/${px}px-${key.split("/")[2]}`;
  }
  return link[0] === "c"
    ? `${LINK_HOSTS.c}/${key}/${key}_web.jpg`
    : `${LINK_HOSTS.n}/image/${key}/${key}~medium.jpg`;
}
/** A canvas may only read pixels the publisher shares with other sites. */
export const readableUrl = (
  category: string,
  item: { id: string; link?: string; width?: number },
) =>
  item.link && !/^[wgehb]:/.test(item.link)
    ? `/design/picture/${category}/${item.id}`
    : previewUrl(category, item);
/** Font previews: "npm" paths on Fontsource, "gh" originals at a commit. */
export const fontUrl = (font: { id: string; link?: string }) =>
  font.link ? `${FONT_HOST}/${font.link}` : `/design/fonts/${font.id}.woff2`;
/** Pages with nothing distinctive to say stay out of search engines. */
export const isIndexable = (r: ListedResource) =>
  "file" in r ||
  (!("body" in r) && (r.description?.length ?? 0) >= 80 && !r.seamless);

export type DesignSource = {
  id: string;
  name: string;
  category: DesignCategory;
  url: string;
  method: string;
  license: string;
  evidence: string;
  version: string;
  found: number;
  published: number;
  duplicates: number;
  rejected: Record<string, number>;
  importedAt: string;
};
export type DesignSummary = {
  updatedAt: string;
  counts: Record<DesignCategory, number>;
  /** Base designs, without weight, fill and size variants. */
  uniqueVectors: Record<"icons" | "illustrations", number>;
  fontStyles: number;
  bytes: Record<DesignCategory, number>;
  files: number;
  sources: DesignSource[];
};

export const words = (value: string) =>
  value
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/[-_]+/g, " ")
    .trim();
export const titleCase = (value: string) =>
  words(value).replace(/^./, (c) => c.toUpperCase());

const VARIANT =
  /[-_](outline|outlined|filled|fill|line|linear|bold|bold-duotone|duotone|duotone-line|line-duotone|broken|thin|light|regular|solid|round|rounded|sharp|twotone|two-tone|20-solid|16-solid|off|\d+|\d+-(regular|filled|light|color)|loop|twotone-loop|variant)$/;
/** Folds weight, fill and size variants, so "bell-fill" counts as "bell". */
export function baseName(name: string): string {
  let current = name;
  for (;;) {
    const next = current.replace(VARIANT, "");
    if (next === current || !next) return current;
    current = next;
  }
}

/** Complete SVG document. Colour replaces currentColor when given. */
export function vectorSvg(
  v: Vector,
  options: { size?: number; color?: string; stroke?: number } = {},
): string {
  let body = v.b;
  if (options.stroke)
    body = body.replace(
      /stroke-width="[\d.]+"/g,
      `stroke-width="${options.stroke}"`,
    );
  if (options.color) body = body.replaceAll("currentColor", options.color);
  const size = options.size;
  const [w, h] = size
    ? v.w >= v.h
      ? [size, (size * v.h) / v.w]
      : [(size * v.w) / v.h, size]
    : [v.w, v.h];
  const round = (n: number) => Math.round(n * 100) / 100;
  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${round(w)}" height="${round(h)}" viewBox="${v.x ?? 0} ${v.y ?? 0} ${v.w} ${v.h}">${body}</svg>`;
}
export const svgUri = (svg: string) =>
  `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;

export const isVectorPattern = <T extends object>(
  r: T,
): r is Extract<T, { body: string }> => "body" in r;
export function patternSvg(
  p: Pick<PatternResource, "body" | "width" | "height" | "colors">,
  colors: string[] = p.colors,
  scale = 1,
): string {
  const body = p.body.replace(
    /\$(\d)/g,
    (_, n) => colors[Number(n)] ?? p.colors[Number(n)] ?? "currentColor",
  );
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${p.width * scale}" height="${p.height * scale}" viewBox="0 0 ${p.width} ${p.height}"><rect width="100%" height="100%" fill="${colors[0] ?? p.colors[0]}"/>${body}</svg>`;
}

/** Ranks whole words before partial matches; every term must match. */
export function searchNames(
  index: VectorIndex,
  query: string,
  sets?: Set<string>,
): { set: string; name: string; at: number }[] {
  const terms = query
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(Boolean)
    .slice(0, 6);
  const exact: { set: string; name: string; at: number }[] = [];
  const loose: { set: string; name: string; at: number }[] = [];
  for (const [set, list] of Object.entries(index)) {
    if (sets && !sets.has(set)) continue;
    const names = list.split("\n");
    for (let at = 0; at < names.length; at++) {
      const name = names[at]!;
      if (!terms.every((t) => name.includes(t))) continue;
      const parts = name.split("-");
      (terms.every((t) => parts.includes(t)) ? exact : loose).push({
        set,
        name,
        at,
      });
    }
  }
  exact.sort((a, b) => a.name.length - b.name.length);
  return [...exact, ...loose];
}

export function searchListed<T extends ListedBrief>(
  items: T[],
  query: string,
): T[] {
  const terms = query.toLowerCase().split(/\s+/).filter(Boolean).slice(0, 8);
  if (!terms.length) return items;
  // Exact name, then name prefix, then name, then author or tags.
  const whole = terms.join(" ");
  const ranked: [T[], T[], T[], T[]] = [[], [], [], []];
  for (const r of items) {
    const name = r.name.toLowerCase();
    const text =
      `${name} ${r.author} ${r.kind} ${r.tags.join(" ")}`.toLowerCase();
    if (!terms.every((t) => text.includes(t))) continue;
    const rank =
      name === whole
        ? 0
        : name.startsWith(whole)
          ? 1
          : terms.every((t) => name.includes(t))
            ? 2
            : 3;
    ranked[rank]!.push(r);
  }
  return ranked.flat();
}

/** Ready-to-paste credit line. */
export function creditLine(item: {
  name: string;
  author: string;
  sourceUrl: string;
  license: DesignLicense;
}): string {
  const rule = DESIGN_LICENSES[item.license];
  return `"${item.name}" by ${item.author} (${item.sourceUrl}), ${rule.label} (${rule.url})`;
}
