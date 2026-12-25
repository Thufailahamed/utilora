import summaryFile from "@utilora/tech-engine/data/summary.json";
import { communityTemplates } from "@utilora/tool-registry/community-templates";
import { sites } from "@utilora/tool-registry/discover";
import { templateCatalog } from "@utilora/tool-registry/templates-catalog";
import { catalogTools } from "@utilora/tool-registry/catalog";
import { total as designTotal } from "@/lib/design-data";
import { effects } from "@/lib/effect-data";
import { gradients } from "@/lib/gradient-data";
import { hostedTotal } from "@/lib/home-data";
import { photosOf } from "@/lib/tech/examples";
import { games } from "@/lib/play/games";

export type Section = {
  id: string;
  name: string;
  href: string;
  title: string;
  line: string;
  /** Real total for the section; left out where there is no fixed one. */
  count?: string;
  art: string[];
};

const n = (value: number, noun: string) =>
  `${value.toLocaleString("en")} ${noun}`;

const techTotal = Object.values(
  (summaryFile as unknown as { categories: Record<string, { count: number }> })
    .categories,
).reduce((sum, category) => sum + category.count, 0);

/** Real totals, counted from the catalogues. */
export const sectionTotals = {
  tech: techTotal,
  design: designTotal + gradients.length + effects.length,
  home: hostedTotal,
};

/** Surface pictures ship with the site; room photos are not in every copy. */
const rooms = [
  "brick-wall-001-brick-wall-001",
  "herringbone-parquet-herringbone-parquet",
  "marble-001-marble001",
];

/** Everything the site holds, in the order of the header. */
export function homeSections(): Section[] {
  return [
    {
      id: "tools",
      name: "Tools",
      href: "/tools",
      title: "Do the small jobs",
      line: "Images, PDFs, files, numbers, text and code, in your browser.",
      count: n(catalogTools.length, "tools"),
      art: [
        "/home/image-b1.webp",
        "/home/calculators-a1.webp",
        "/home/pdf-a1.webp",
      ],
    },
    {
      id: "play",
      name: "Play",
      href: "/play",
      title: "Take a break",
      line: "Puzzles, board, card and arcade games. No download.",
      count: n(games.length, "games"),
      art: [
        "/play/cards/gem-cascade.webp",
        "/play/cards/chess.webp",
        "/play/cards/klondike.webp",
      ],
    },
    {
      id: "tech",
      name: "Tech",
      href: "/tech",
      title: "Compare before you buy",
      line: "Real specifications, side by side, with sources. Plan a PC.",
      count: n(sectionTotals.tech, "products"),
      art: ["gpus", "cameras", "headphones"].flatMap((slug) =>
        photosOf(slug, 1).map((photo) => photo.file),
      ),
    },
    {
      id: "deals",
      name: "Deals",
      href: "/deals",
      title: "Free offers and discounts",
      line: "Deals, freebies and codes with their terms checked.",
      art: [],
    },
    {
      id: "design",
      name: "Design",
      href: "/design",
      title: "Find something to design with",
      line: "Icons, fonts, gradients, effects and wallpapers, licence attached.",
      count: n(sectionTotals.design, "resources"),
      art: [
        "/gradients/previews/festival-liquid.webp",
        "/gradients/previews/orchid-silk.webp",
        "/folders/thumbs/advent-doors.webp",
      ],
    },
    {
      id: "home",
      name: "Home",
      href: "/home",
      title: "Plan your home",
      line: "House and interior ideas, a room planner and cost calculators.",
      count: n(sectionTotals.home, "ideas"),
      art: rooms.map((id) => `/design/textures/${id}.webp`),
    },
    {
      id: "templates",
      name: "Templates",
      href: "/templates",
      title: "Start from a template",
      line: "Resumes, slides, invoices, websites and diagrams.",
      count: n(communityTemplates.length + templateCatalog.length, "templates"),
      art: [
        "/templates-previews/community/tu-light-cv.webp",
        "/templates-previews/community/tu-ledger-rail.webp",
        "/templates-previews/community/tu-breezy-report.webp",
      ],
    },
    {
      id: "discover",
      name: "Discover",
      href: "/discover",
      title: "Find a useful website",
      line: "Websites and apps worth knowing, with short guides.",
      count: n(sites.length, "sites"),
      art: [
        "/discover/sites/verdiqt.webp",
        "/discover/sites/rove.webp",
        "/discover/sites/humo.webp",
      ],
    },
    {
      id: "developers",
      name: "Developers",
      href: "/developers",
      title: "Build with it",
      line: "API, MCP, SDKs and CLI on the same tool definitions.",
      art: [],
    },
    {
      id: "agents",
      name: "Agents",
      href: "/agents",
      title: "Give your agent tools",
      line: "Typed tool contracts and MCP setup guides.",
      art: [],
    },
  ];
}
