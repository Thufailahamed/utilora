// Platform-neutral contract for the effects library: web animations and UI
// components that each run as one HTML document. Utilora originals are written
// in scripts/effects/src and use no library. Image transitions are collected
// from GL Transitions. The rest is collected from the open-source projects in
// sources.json, see scripts/effects/collect/README.md.

export const EFFECT_TRIGGERS = [
  { slug: "scroll", title: "Scroll" },
  { slug: "pointer", title: "Hover and mouse" },
  { slug: "drag", title: "Drag" },
  { slug: "click", title: "Click" },
  { slug: "loop", title: "Infinite" },
] as const;
export type EffectTrigger = (typeof EFFECT_TRIGGERS)[number]["slug"];

export const EFFECT_SUBJECTS = [
  { slug: "components", title: "UI components" },
  { slug: "buttons", title: "Buttons" },
  { slug: "cards", title: "Cards" },
  { slug: "loaders", title: "Loaders" },
  { slug: "toggles", title: "Switches and checkboxes" },
  { slug: "forms", title: "Inputs and forms" },
  { slug: "charts", title: "Charts" },
  { slug: "images", title: "Images" },
  { slug: "text", title: "Text" },
  { slug: "layout", title: "Layout and sections" },
  { slug: "background", title: "Backgrounds" },
  { slug: "cursor", title: "Cursor" },
  { slug: "motion", title: "Motion graphics" },
  { slug: "transitions", title: "Image transitions" },
] as const;
export type EffectSubject = (typeof EFFECT_SUBJECTS)[number]["slug"];

/** What a visitor gets to paste: plain web code or React components. */
export const EFFECT_FORMATS = [
  { slug: "plain", title: "HTML and CSS" },
  { slug: "react", title: "React" },
] as const;
export type EffectFormat = (typeof EFFECT_FORMATS)[number]["slug"];

/** How the preview plays by itself, without a visitor. */
export type EffectAutoplay =
  "scroll" | "pointer" | "hover" | "drag" | "click" | "replay" | "none";

/** Open-source projects that effects are collected from. */
export const EFFECT_SOURCES = [
  "uiverse",
  "magicui",
  "smoothui",
  "kokonutui",
  "animata",
  "cultui",
  "fancy",
  "motionprimitives",
  "eldoraui",
  "yui540",
  "aos",
] as const;
export type EffectSource = (typeof EFFECT_SOURCES)[number];

export type EffectTech =
  | "CSS"
  | "JavaScript"
  | "Canvas"
  | "WebGL"
  | "SVG"
  | "React"
  | "Motion"
  | "Tailwind";

/** What a gallery card needs. */
export type EffectBrief = {
  id: string;
  name: string;
  summary: string;
  triggers: EffectTrigger[];
  subject: EffectSubject;
  tech: EffectTech[];
  tags: string[];
  author: string;
  /** `utilora` for originals, otherwise the project it comes from. */
  source: "utilora" | "gl-transitions" | EffectSource;
  license: "MIT";
  autoplay: EffectAutoplay;
  /** Shader name in the GL Transitions collection. */
  file?: string;
  /** Address of the original file, for collected pages. */
  url?: string;
  /** Flashes more than once within a second, so it never plays unasked. */
  flashes?: boolean;
};

export type EffectCode = { html: string; css: string; js: string };
/** One of the files in /design/effects/source, chosen with shardOf(). */
export type EffectSourcePart = {
  codes: Record<string, EffectCode>;
  /** Collected shaders by file name. */
  shaders: Record<string, string>;
};

/** The original source of a collected React component. */
export type EffectSourceFiles = {
  lib: EffectSource;
  /** The file that shows the component. */
  demo: string;
  npm: string[];
  files: Record<string, string>;
};
/** A finished page from another project, stored as one HTML file. */
export const isCollectedPage = (e: Pick<EffectBrief, "source">) =>
  (EFFECT_SOURCES as readonly string[]).includes(e.source);
export const isReactEffect = (e: Pick<EffectBrief, "tech">) =>
  e.tech.includes("React");
export const effectSourceFile = (id: string) =>
  `/design/effects/code/${id}.json`;
export const effectThemeFile = (lib: EffectSource) =>
  `/design/effects/code/theme-${lib}.css`;

/** The markup, styles and script a collected plain page is made of. */
export function readCollectedPage(page: string): EffectCode {
  const css = [...page.matchAll(/<style>\n([\s\S]*?)<\/style>/g)].at(-1)?.[1];
  const body = page.slice(
    page.indexOf("<body>") + 6,
    page.lastIndexOf("</body>"),
  );
  const script = /<script>\n?([\s\S]*?)<\/script>/;
  return {
    html: body.replace(/<script[\s\S]*?<\/script>/g, "").trim(),
    css: css?.trim() ?? "",
    js: body.match(script)?.[1]?.trim() ?? "",
  };
}

/** Makes picture and licence addresses absolute, for copies that leave the site. */
export const withOrigin = (page: string, origin: string) =>
  page.replace(
    /(["'`(])\/design\/effects\//g,
    (_, open: string) => `${open}${origin}/design/effects/`,
  );

const VENDOR = /<script src="(\/design\/effects\/vendor\/[\w.-]+)"><\/script>/g;
/** One file that needs nothing else: shared scripts are written into it. */
export async function standalonePage(
  page: string,
  origin: string,
  load: (url: string) => Promise<string>,
): Promise<string> {
  const urls = [...page.matchAll(VENDOR)].map((m) => m[1]!);
  const texts = new Map(
    await Promise.all(urls.map(async (u) => [u, await load(u)] as const)),
  );
  return withOrigin(
    page.replace(VENDOR, (_, u: string) => `<script>${texts.get(u)}</script>`),
    origin,
  );
}
/** Adds the preview driver at the end of a finished page. */
export function withAutoplay(page: string, autoplay: string) {
  const at = page.lastIndexOf("</body>");
  return `${page.slice(0, at)}<script>${autoplay}</script>\n${page.slice(at)}`;
}

export type EffectOption = {
  name: string;
  label: string;
  type: "float" | "int" | "bool";
  value: number;
  min: number;
  max: number;
};

/** Pinned so the linked shader files never change under the site. */
export const TRANSITIONS_COMMIT = "938f483816ad85bfb93d5ea20201e9be211f3d07";
export const TRANSITIONS_REPO =
  "https://github.com/gl-transitions/gl-transitions";
/** File name in the collection, for example `AccretionDisk`. */
export const transitionFile = (tag: string) =>
  `transitions/${encodeURIComponent(tag)}.glsl`;
export const transitionUrl = (file: string) =>
  `https://cdn.jsdelivr.net/gh/gl-transitions/gl-transitions@${TRANSITIONS_COMMIT}/${transitionFile(file)}`;

export const effectPoster = (id: string) =>
  `/design/effects/posters/${id}.webp`;
/** Not next to the effect pages: the host would serve this file at both. */
export const effectFile = (id: string) => `/design/effects/pages/${id}.html`;

export const triggerNames = (e: EffectBrief) =>
  EFFECT_TRIGGERS.filter((t) => e.triggers.includes(t.slug))
    .map((t) => t.title)
    .join(", ");

/** Search ranks a name match over a tag match over a summary match. */
export function searchEffects<T extends EffectBrief>(
  all: readonly T[],
  {
    q = "",
    trigger,
    subject,
    format,
  }: {
    q?: string;
    trigger?: EffectTrigger;
    subject?: EffectSubject;
    format?: EffectFormat;
  },
): T[] {
  const words = q.toLowerCase().split(/\s+/).filter(Boolean).slice(0, 8);
  const scored = all.flatMap((e) => {
    if (trigger && !e.triggers.includes(trigger)) return [];
    if (subject && e.subject !== subject) return [];
    if (format && isReactEffect(e) !== (format === "react")) return [];
    const name = e.name.toLowerCase();
    const tags = [
      ...e.tags,
      ...e.triggers,
      ...e.tech,
      e.subject,
      e.author,
      e.source,
    ]
      .join(" ")
      .toLowerCase();
    const summary = e.summary.toLowerCase();
    let score = 0;
    for (const w of words) {
      const s = name.startsWith(w)
        ? 5
        : name.includes(w)
          ? 4
          : tags.includes(w)
            ? 2
            : summary.includes(w)
              ? 1
              : 0;
      if (!s) return [];
      score += s;
    }
    return [{ e, score }];
  });
  return words.length
    ? scored.sort((a, b) => b.score - a.score).map((x) => x.e)
    : scored.map((x) => x.e);
}

const BASE = `*{box-sizing:border-box;margin:0}
html{background:#0b0b0c;color:#f5f5f2;-webkit-font-smoothing:antialiased}
body{overflow-x:hidden;font:500 16px/1.2 Geist,Inter,"Helvetica Neue",Arial,sans-serif}
img{display:block;width:100%;height:100%;object-fit:cover}
h1,h2,h3{font-weight:540;letter-spacing:-.05em;line-height:.98}
button{font:inherit;color:inherit;cursor:pointer}`;

const escapeHtml = (s: string) =>
  s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);

/**
 * One complete HTML document. `origin` makes picture addresses absolute, for
 * copies that leave the site. `autoplay` adds the preview driver.
 */
export function effectDocument(
  effect: Pick<EffectBrief, "name" | "author" | "source">,
  code: EffectCode,
  { origin = "", autoplay }: { origin?: string; autoplay?: string } = {},
): string {
  const by =
    effect.source === "utilora"
      ? "Utilora, MIT licence"
      : `${effect.author}, MIT licence, from ${TRANSITIONS_REPO}. Keep this notice. Full text: ${TRANSITIONS_REPO}/blob/${TRANSITIONS_COMMIT}/LICENSE`;
  const page = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex">
<title>${escapeHtml(effect.name)}</title>
<!-- ${escapeHtml(`${effect.name} by ${by}`).replace(/--/g, "- -")} -->
<style>
${BASE}
${code.css.trim()}
</style>
</head>
<body>
${code.html.trim()}
<script>
${code.js.trim()}
</script>${autoplay ? `\n<script>${autoplay}</script>` : ""}
</body>
</html>
`;
  return origin ? withOrigin(page, origin) : page;
}
export const EFFECT_BASE_CSS = BASE;
