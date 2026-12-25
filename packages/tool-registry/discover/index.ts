import catalog from "./catalog.json" with { type: "json" };
import captures from "./captures.json" with { type: "json" };
import { z } from "../zod-setup.ts";

export const sites = catalog;
export type Site = (typeof sites)[number];
export const bySlug = new Map(sites.map((s) => [s.slug, s]));
export const categories = [...new Set(sites.map((s) => s.category))].sort();
export const pages: Record<string, string> = {
  home: "Discover",
  websites: "Websites",
  apps: "Apps",
  inspiration: "Design inspiration",
  trending: "Trending",
  new: "New discoveries",
  free: "Free resources",
  "hidden-gems": "Hidden gems",
  interactive: "Interactive",
  categories: "Categories",
  collections: "Collections",
  compare: "Compare",
  random: "Random",
  favorites: "Saved",
  submit: "Submit a site",
};
export const awards: Record<
  string,
  { credit: string; date: string; technology: string[] }
> = {
  "the-aviator": {
    credit: "EPIC Agency",
    date: "2026-12-23",
    technology: ["WebGL", "Three.js"],
  },
  loopsii: { credit: "Stas Bondar", date: "2026-12-22", technology: ["WebGL"] },
  "baseline-studio": {
    credit: "Victor Deaconu",
    date: "2026-12-20",
    technology: [],
  },
};
export const guides: Record<
  string,
  {
    audience: string;
    steps: string[];
    benefit: string;
    limit: string;
    source: string;
  }
> = {
  photopea: {
    audience:
      "Designers who need to revise a layered file on a shared computer.",
    steps: [
      "Choose File → Open and select a PSD or image.",
      "Make your changes in the layers panel.",
      "Use Save as PSD for an editable copy, or Export As → PNG for a flat image.",
    ],
    benefit:
      "You can keep the layers intact for a later revision. The browser editor has a free option.",
    limit:
      "A PNG export flattens the working document. Keep a separate PSD for future edits.",
    source: "https://www.photopea.com/learn/opening-saving",
  },
  excalidraw: {
    audience:
      "Teams sketching a process before committing to a formal diagram.",
    steps: [
      "Draw a box for each stage of your process.",
      "Use arrows to connect the stages and label each decision.",
      "Export a PNG for a slide or save the drawing file for editing.",
    ],
    benefit:
      "The free editor saves drawings in your browser and supports SVG export.",
    limit:
      "Browser storage can be cleared. Download a copy before changing devices.",
    source: "https://github.com/excalidraw/excalidraw",
  },
  pomofocus: {
    audience:
      "Students and writers who need a starting point for a long assignment.",
    steps: [
      "Add a task and estimate the number of sessions.",
      "Select the task and start a 25-minute timer.",
      "Take a five-minute break at the alarm, then repeat.",
    ],
    benefit:
      "Short timed sessions give you a concrete way to estimate the effort of recurring work.",
    limit:
      "Todoist integration is a premium feature. Use the built-in task list for a simple session.",
    source: "https://pomofocus.io/",
  },
  "project-gutenberg": {
    audience:
      "Readers looking for a classic novel or an English reading exercise.",
    steps: [
      "Search the catalog by author or title.",
      "Open the book record and choose the HTML version to read online.",
      "Select an ebook format to keep a copy for offline reading.",
    ],
    benefit: "The library offers free books without registration.",
    limit:
      "The collection focuses on older works. Check the copyright rules in your country before sharing copies.",
    source: "https://www.gutenberg.org/",
  },
  "the-aviator": {
    audience:
      "Players and creative developers interested in interactive 3D worlds.",
    steps: [
      "Open the game and choose Chill mode for a first flight.",
      "Try to dodge obstacles and see how far you can travel.",
      "Switch to the shooting mode for a more difficult run.",
    ],
    benefit:
      "The same environment supports two distinct styles of play. Watch how the movement conveys speed.",
    limit:
      "The shooting mode adds enemies and explosions. Pick Chill for a simpler experience.",
    source: "https://www.awwwards.com/sites/the-aviator",
  },
  openstreetmap: {
    audience: "Travelers planning a walk through an unfamiliar neighborhood.",
    steps: [
      "Search for your destination on the map.",
      "Zoom in to identify paths and nearby landmarks.",
      "Check the route against local conditions before setting out.",
    ],
    benefit:
      "Local contributors map details such as paths and small businesses. The data is open.",
    limit:
      "Coverage varies by area. Reusing the data requires attribution and may require sharing derivative data.",
    source: "https://www.openstreetmap.org/about",
  },
  "bbc-learning-english": {
    audience: "English learners who want a short exercise between classes.",
    steps: [
      "Open the Grammar section.",
      "Choose a lesson for your current level.",
      "Write a sentence of your own using the pattern from the lesson.",
    ],
    benefit:
      "You can focus on a single grammar topic without committing to a complete course.",
    limit:
      "For feedback on your own writing, pair the lesson with a tutor or study partner.",
    source: "https://www.bbc.co.uk/learningenglish",
  },
  "mdn-web-docs": {
    audience: "Web developers troubleshooting a feature across browsers.",
    steps: [
      "Search for the CSS property or browser API you need.",
      "Read the syntax and try the example in a small test page.",
      "Check browser compatibility for the specific feature you plan to use.",
    ],
    benefit: "Reference pages combine examples and compatibility information.",
    limit:
      "A compatibility table cannot account for the rest of your application. Test in your target browsers.",
    source: "https://developer.mozilla.org/en-US/",
  },
};
export const collections = [
  {
    id: "weekend",
    name: "A weekend on the web",
    description:
      "Travel from a radio station in another city to a distant planet, all from your browser.",
    slugs: ["radio-garden", "windowswap", "earth-nullschool", "stellarium"],
  },
  {
    id: "studio",
    name: "The browser studio",
    description:
      "Sketch a layout, choose a palette and prepare the finished image for the web.",
    slugs: ["excalidraw", "coolors", "photopea", "penpot"],
  },
  {
    id: "study",
    name: "One quiet hour",
    description:
      "Set a timer, find a book and spend a little time practicing English.",
    slugs: [
      "pomofocus",
      "bbc-learning-english",
      "project-gutenberg",
      "open-library",
    ],
  },
  {
    id: "motion",
    name: "Design in motion",
    description:
      "Study the relationship between motion and interaction in games, product pages and 3D examples.",
    slugs: ["the-aviator", "loopsii", "three-js", "neal-fun"],
  },
  {
    id: "studios",
    name: "Studios that show their craft",
    description:
      "Visit creative studios whose own homepages are the best argument for hiring them.",
    slugs: ["lusion", "active-theory", "synchronized", "noomo", "rove"],
  },
  {
    id: "shops",
    name: "Shop windows worth a look",
    description:
      "See how small brands use photography, type and motion to present one product well.",
    slugs: ["chawan", "infinity-socks", "humo", "selva-del-rey", "armada"],
  },
  {
    id: "stays",
    name: "Places to stay",
    description:
      "Compare the mood of a forest cabin, a Naples grand hotel and a quiet house in Cali.",
    slugs: ["stay-veluwe", "grand-hotel-vesuvio", "casa-tori", "casa-momo"],
  },
  {
    id: "stories",
    name: "Stories you can walk through",
    description:
      "Follow maps, paintings and sound through pages that explain by letting you explore.",
    slugs: ["atlas-of-uzbekistan", "monet-100", "four-forty", "switched-on"],
  },
  {
    id: "play",
    name: "Five minutes of play",
    description: "Deliver a letter, drift a car or fight a French studio.",
    slugs: ["messenger", "sidewaysss", "no-mercy-michel", "bruno-simon"],
  },
];
export const editors = [
  "lando-norris",
  "chawan",
  "lusion",
  "a-life-in-storeys",
  "loaf-purr",
  "radio-garden",
  "the-pudding",
  "the-spark",
  "pep-pals",
  "monet-100",
  "the-aviator",
  "stay-veluwe",
  "excalidraw",
  "windowswap",
  "earth-nullschool",
  "pointer-pointer",
  "a-soft-murmur",
  "atlas-of-uzbekistan",
  "messenger",
];
export const groups = [
  "Websites",
  "Apps",
  "Inspiration",
  "Interactive",
  "Free",
  "Hidden gems",
];
export const pathFor = (site: Site) => "/discover/site/" + site.slug;
export const platform = (site: Site) =>
  site.category === "Extensions"
    ? "Browser extension"
    : site.category === "Free software" && site.kind === "App"
      ? "Desktop"
      : "Web";
export const technologies = (site: Site) => awards[site.slug]?.technology ?? [];
export const languages = [
  ...new Set(sites.map((s) => s.lang).filter(Boolean)),
].sort();
export const styles = [
  "3D",
  "Animation",
  "Agency",
  "Portfolio",
  "Typography",
  "Landing page",
  "Dark",
  "SaaS",
  "E-commerce",
  "WebGL",
];
// Homepage screenshots taken by scripts/discover/capture.mjs, keyed by slug.
// Listings without one refused the capture and show their domain instead.
const shots: Record<string, { date: string; mat: string }> = captures;
export const previews: Record<
  string,
  { source: string; label: string; captured: string; mat: string }
> = Object.fromEntries(
  sites.flatMap((site) => {
    const shot = shots[site.slug];
    return shot
      ? [
          [
            site.slug,
            {
              source: site.url,
              label: site.name + " homepage",
              captured: shot.date,
              mat: shot.mat,
            },
          ],
        ]
      : [];
  }),
);
export const previewCredits: Record<string, string> = {
  wikipedia: "Text and media: Wikipedia contributors, CC BY-SA 4.0.",
  wikivoyage: "Text and media: Wikivoyage contributors, CC BY-SA 4.0.",
  openstreetmap: "Map data © OpenStreetMap contributors, ODbL.",
};
export const coverFor = (site: Site) =>
  "/discover/sites/" + site.slug + ".webp";
export const viewFor = (site: Site, view: string) =>
  "/discover/pages/" + site.slug + "-" + view + ".webp";

const editorial: Record<string, string[]> = {
  "Art & illustration": [
    "google-arts-culture",
    "krita",
    "inkscape",
    "photopea",
    "excalidraw",
  ],
  "Business & corporate": [
    "stripe",
    "shopify",
    "indeed",
    "wellfound",
    "y-combinator",
  ],
  "Culture & education": [
    "wikipedia",
    "open-library",
    "project-gutenberg",
    "duolingo",
    "bbc-learning-english",
    "british-council-learnenglish",
    "google-arts-culture",
    "inaturalist",
    "medlineplus",
    "investopedia",
    "o-net-online",
  ],
  "Design agencies": ["baseline-studio"],
  "E-commerce": ["shopify", "ikea", "keepa", "camelcamelcamel"],
  Experimental: [
    "the-aviator",
    "neal-fun",
    "pointer-pointer",
    "the-useless-web",
    "earth-nullschool",
    "radio-garden",
    "the-pudding",
    "windowswap",
  ],
  "Food & drink": ["budget-bytes", "serious-eats", "recipetin-eats"],
  "Games & entertainment": [
    "the-aviator",
    "neal-fun",
    "pointer-pointer",
    "the-useless-web",
  ],
  "Health & fitness": [
    "nhs",
    "medlineplus",
    "strava",
    "equinox",
    "fitlab",
    "breakpoint-tennis-club",
  ],
  "Home & interiors": [
    "houzz",
    "the-spruce",
    "ikea",
    "kim-gordon-designs",
    "capezzone-architecture",
    "first-chair",
    "made-good",
    "casa-momo",
    "nama",
  ],
  "Magazines & blogs": [
    "the-pudding",
    "a-list-apart",
    "serious-eats",
    "the-spruce",
    "budget-bytes",
    "recipetin-eats",
  ],
  "Mobile & apps": [
    "f-droid",
    "strava",
    "notion",
    "obsidian",
    "trello",
    "todoist",
    "duolingo",
    "bitwarden",
    "vlc",
    "chatgpt",
    "perplexity",
    "google-earth",
  ],
  "Music & sound": ["radio-garden", "a-soft-murmur"],
  Photography: ["pexels", "windowswap", "photopea"],
  Sports: ["strava"],
  Startups: ["y-combinator", "wellfound"],
  Technology: [
    "three-js",
    "github",
    "codepen",
    "stackblitz",
    "mdn-web-docs",
    "hugging-face",
    "google-ai-studio",
    "chatgpt",
    "perplexity",
    "penpot",
    "excalidraw",
    "loopsii",
    "bitwarden",
    "dark-reader",
    "ublock-origin",
    "libreoffice",
    "vlc",
    "f-droid",
  ],
  "Travel & maps": [
    "wikivoyage",
    "rome2rio",
    "atlas-obscura",
    "google-earth",
    "openstreetmap",
    "windowswap",
    "radio-garden",
  ],
  "Web & interactive": sites
    .filter((site) => site.tags.includes("Interactive"))
    .map((site) => site.slug),
};
// Hand-picked groups first, then the subjects recorded with each listing.
export const subjects: Record<string, string[]> = Object.fromEntries(
  [
    ...new Set([
      ...Object.keys(editorial),
      ...sites.flatMap((site) => site.subjects as string[]),
    ]),
  ]
    .sort()
    .map((name) => [
      name,
      [
        ...new Set([
          ...(editorial[name] ?? []),
          ...sites
            .filter((site) => (site.subjects as string[]).includes(name))
            .map((site) => site.slug),
        ]),
      ],
    ]),
);
export const tags = [...new Set(sites.flatMap((site) => site.tags))].sort();
export const filters = z
  .object({
    q: z.string().max(160).optional(),
    preview: z.literal("published").optional(),
    subject: z.string().max(40).optional(),
    tag: z.string().max(40).optional(),
    award: z.literal("Awwwards").optional(),
    category: z.string().max(40).optional(),
    price: z.string().max(20).optional(),
    account: z.string().max(20).optional(),
    platform: z.string().max(30).optional(),
    language: z.string().max(12).optional(),
    style: z.string().max(30).optional(),
    technology: z.string().max(30).optional(),
    kind: z.enum(["App", "Website"]).optional(),
    offset: z.coerce.number().int().min(0).max(100000).default(0),
    limit: z.coerce.number().int().min(1).max(50).default(20),
  })
  .strict();
export type Filters = Partial<z.infer<typeof filters>>;
export const comparison = z
  .object({ slugs: z.array(z.string().max(80)).min(2).max(4) })
  .strict();
export function compare(slugs: string[]) {
  const matches = [...new Set(slugs)].map((slug) => bySlug.get(slug));
  return matches.length === slugs.length && matches.every(Boolean)
    ? matches
    : undefined;
}
export function search(f: Filters = {}, pool = sites) {
  const query = (f.q ?? "").toLowerCase();
  const free = /\bfree\b/.test(query),
    noAccount =
      /\b(without|no) (an? )?(account|registration|sign.?up|login)/.test(query);
  const words =
    query
      .replace(
        /\b(without|no) (an? )?(account|registration|sign.?up|login)/g,
        "",
      )
      .replace(/\b(vacations?|trips?)\b/g, "holiday")
      .replace(/\b(learn|learning)\b/g, "study")
      .replace(/\banimations\b/g, "animation")
      .replace(/\bbeautiful\b/g, "inspiration")
      .match(/[\p{L}\d]+/gu)
      ?.filter(
        (w) =>
          ![
            "free",
            "websites",
            "website",
            "sites",
            "site",
            "apps",
            "app",
            "for",
            "to",
            "the",
            "a",
            "an",
            "with",
            "when",
            "visit",
            "tools",
            "tool",
            "alternatives",
            "alternative",
            "of",
            "and",
            "i",
            "can",
            "use",
            "find",
            "me",
            "online",
            "best",
          ].includes(w),
      ) ?? [];
  return pool.filter((s) => {
    if (
      (f.preview && !previews[s.slug]) ||
      (f.subject && !subjects[f.subject]?.includes(s.slug)) ||
      (f.tag && !s.tags.includes(f.tag)) ||
      (f.award && !awards[s.slug]) ||
      (f.category && f.category !== s.category) ||
      (f.price && f.price !== s.price) ||
      (f.account && f.account !== s.account) ||
      (f.platform && f.platform !== platform(s)) ||
      (f.language && f.language !== s.lang) ||
      (f.kind && f.kind !== s.kind) ||
      (f.style && !s.tags.includes(f.style)) ||
      (f.technology && !technologies(s).includes(f.technology))
    )
      return false;
    if (
      (free && !["Free", "Freemium"].includes(s.price)) ||
      (noAccount && s.account !== "Optional")
    )
      return false;
    const haystack = [s.name, s.description, s.category, ...s.tags, s.url]
      .join(" ")
      .toLowerCase();
    return (
      words.every((w) => haystack.includes(w)) &&
      !(
        query.includes("alternative") &&
        s.name.toLowerCase() === words.join(" ")
      )
    );
  });
}
export function related(site: Site) {
  return sites
    .filter((s) => s !== site && s.slug !== site.slug)
    .map((s) => ({
      s,
      score:
        Number(s.category === site.category) +
        s.tags.filter((t) => site.tags.includes(t)).length +
        s.subjects.filter((t) => (site.subjects as string[]).includes(t))
          .length,
    }))
    .sort((a, b) => b.score - a.score)
    .filter((x) => x.score > 0)
    .slice(0, 3)
    .map((x) => x.s);
}
export function discover(f: z.infer<typeof filters>) {
  const matches = search(f);
  return {
    total: matches.length,
    items: matches.slice(f.offset, f.offset + f.limit),
  };
}
export const submission = z
  .object({
    url: z
      .string()
      .trim()
      .max(512)
      .regex(/^https:\/\/[a-z0-9.-]+\.[a-z]{2,63}(?:\/[a-zA-Z0-9_./~-]*)?$/i)
      .url(),
    type: z.enum([
      "suggestion",
      "correction",
      "ownership",
      "takedown",
      "safety",
    ]),
    note: z.string().trim().max(500),
  })
  .strict();
