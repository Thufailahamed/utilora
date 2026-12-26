import {
  catalogCategories as categories,
  catalogCollections as editorialCollections,
  catalogProductCategories as productCategories,
  catalogTools,
  getCatalogCategory as getCategory,
  getCatalogCollection as getCollection,
} from "@utilora/tool-registry/catalog";

export type NavLinkItem = {
  label: string;
  href: string;
  description?: string;
  icon?: string;
  meta?: string;
  status?: "live" | "planned";
};

export type MegaMenu = {
  id: string;
  label: string;
  href: string;
  columns: { title: string; links: NavLinkItem[] }[];
};

function categoryLink(id: string, description?: string): NavLinkItem {
  const category = getCategory(id);
  const published = Boolean(category?.published);
  return {
    label: category?.name ?? id,
    href: `/${category?.slug ?? id}`,
    description: description ?? category?.summary,
    icon: id,
    meta: published ? undefined : "In development",
    status: published ? "live" : "planned",
  };
}

function planned(
  label: string,
  href: string,
  description: string,
): NavLinkItem {
  return {
    label,
    href,
    description,
    status: "planned",
    meta: "In development",
  };
}

export const liveCategories = productCategories.filter(
  (category) => category.published,
);

export const primaryNav: MegaMenu[] = [
  {
    id: "tools",
    label: "Tools",
    href: "/tools",
    columns: [
      {
        title: "Create & edit",
        links: [
          categoryLink("image", "Convert, compress and edit"),
          categoryLink("pdf", "Merge, split and convert"),
          categoryLink("video", "Trim plans, size and GIFs"),
          categoryLink("audio", "Trim, clean up and inspect"),
          planned(
            "Creative studio",
            "/studio",
            "Focused workspaces for larger edits.",
          ),
        ],
      },
      {
        title: "Write & organize",
        links: [
          categoryLink("text", "Count, compare and refine"),
          categoryLink("files", "Inspect, hash and archive"),
          categoryLink("generators", "QR codes, data and documents"),
          categoryLink("developer", "JSON, encoding and hashes"),
          {
            label: "Collections",
            href: "/collections",
            description: "Tools grouped by the job",
          },
        ],
      },
      {
        title: "Calculate & convert",
        links: [
          categoryLink("calculators", "Math, science and statistics"),
          categoryLink("finance", "Loans, savings and tax"),
          categoryLink("daily", "Time, plans and lists"),
          categoryLink("converters", "Units without guesswork"),
          {
            label: "All tools",
            href: "/tools",
            description: `${catalogTools.length} tools in one directory`,
          },
        ],
      },
      {
        title: "Calculator topics",
        links: [
          {
            label: "Statistics",
            href: "/topics/calculators/statistics",
            description: "Averages, spread and probability",
          },
          {
            label: "Construction",
            href: "/topics/calculators/construction",
            description: "Materials, areas and estimates",
          },
          {
            label: "Science",
            href: "/topics/calculators/science",
            description: "Physics, chemistry and biology",
          },
          {
            label: "Engineering",
            href: "/topics/calculators/engineering",
            description: "Units, loads and design checks",
          },
        ],
      },
    ],
  },
  {
    id: "design",
    label: "Design",
    href: "/design",
    columns: [
      {
        title: "Graphics",
        links: [
          {
            label: "Icons",
            href: "/design/icons",
            description: "Open SVG icon sets",
          },
          {
            label: "Illustrations",
            href: "/design/illustrations",
            description: "Editable SVG drawings",
          },
          {
            label: "Fonts",
            href: "/design/fonts",
            description: "Free for commercial use",
          },
          {
            label: "Mockups",
            href: "/design/mockups",
            description: "Screenshots in devices",
          },
        ],
      },
      {
        title: "Backgrounds",
        links: [
          {
            label: "Gradients",
            href: "/gradients",
            description: "Free backgrounds with licences",
          },
          {
            label: "Textures",
            href: "/design/textures",
            description: "Seamless materials",
          },
          {
            label: "Patterns",
            href: "/design/patterns",
            description: "Repeating tiles and textiles",
          },
          {
            label: "Wallpapers",
            href: "/design/wallpapers",
            description: "High-resolution pictures",
          },
        ],
      },
      {
        title: "Make",
        links: [
          {
            label: "Templates",
            href: "/templates",
            description: "Editable documents and designs",
          },
          {
            label: "Folder icons",
            href: "/folders",
            description: "3D icons for Mac and Windows",
          },
          {
            label: "Effects",
            href: "/design/effects",
            description: "Animations, buttons, loaders and React parts",
          },
          {
            label: "UI components",
            href: "/design/effects?kind=components",
            description: "Docks, tabs, menus and more, with code",
          },
        ],
      },
      {
        title: "Browse",
        links: [
          {
            label: "All design resources",
            href: "/design",
            description: "The whole library",
          },
          {
            label: "Design collections",
            href: "/design/collections",
            description: "Resources grouped by theme",
          },
          {
            label: "Saved resources",
            href: "/design/favorites",
            description: "Your design favorites",
          },
        ],
      },
    ],
  },
  {
    id: "home",
    label: "Home",
    href: "/home",
    columns: [
      {
        title: "Ideas",
        links: [
          {
            label: "House designs",
            href: "/home/houses",
            description: "Whole houses to learn from",
          },
          {
            label: "Floor plans",
            href: "/home/floor-plans",
            description: "Layouts and room plans",
          },
          {
            label: "Interiors",
            href: "/home/interiors",
            description: "Rooms and styles",
          },
          {
            label: "Exteriors",
            href: "/home/exteriors",
            description: "Facades and outdoor faces",
          },
          {
            label: "Gardens",
            href: "/home/gardens",
            description: "Yards and planting",
          },
        ],
      },
      {
        title: "Products & upkeep",
        links: [
          {
            label: "Furniture",
            href: "/home/furniture",
            description: "Pieces for every room",
          },
          {
            label: "Materials",
            href: "/home/materials",
            description: "Surfaces and finishes",
          },
          {
            label: "Organization",
            href: "/home/organization",
            description: "Storage ideas",
          },
          {
            label: "Renovation",
            href: "/home/renovation",
            description: "Guides for upgrades",
          },
        ],
      },
      {
        title: "Plan your home",
        links: [
          {
            label: "Room planner",
            href: "/home/planner",
            description: "Draw in 2D, walk through in 3D",
          },
          {
            label: "Home calculators",
            href: "/home/calculators",
            description: "Build costs, paint, tiles and soil",
          },
          {
            label: "Home projects",
            href: "/home/projects",
            description: "Mood boards, budgets and tasks",
          },
        ],
      },
      {
        title: "Browse",
        links: [
          {
            label: "ZappyKit Home",
            href: "/home",
            description: "Houses, rooms, plans and materials",
          },
          {
            label: "Home collections",
            href: "/home/collections",
            description: "Ideas grouped by theme",
          },
        ],
      },
    ],
  },
  {
    id: "developers",
    label: "Developers",
    href: "/developers",
    columns: [
      {
        title: "Build with ZappyKit",
        links: [
          {
            label: "Open source",
            href: "/opensource",
            description: "GitHub projects and setup guides",
            icon: "developers",
          },
          {
            label: "Developer portal",
            href: "/developers",
            description: "Contracts, SDKs and integration guides.",
            icon: "developers",
          },
          {
            label: "Quickstart",
            href: "/developers/quickstart",
            description: "Make your first API call.",
            icon: "api",
          },
          {
            label: "API reference",
            href: "/developers/api-reference",
            description: "Endpoints generated from the registry.",
            icon: "api",
          },
          {
            label: "API playground",
            href: "/developers/playground",
            description: "Run real requests with your key.",
            icon: "api",
          },
          {
            label: "Developer dashboard",
            href: "/developers/dashboard",
            description: "Usage for the account behind your key.",
            icon: "api",
          },
        ],
      },
      {
        title: "Integrations",
        links: [
          {
            label: "MCP overview",
            href: "/developers/mcp",
            description: "Connect AI apps to the tools.",
            icon: "agents",
          },
          {
            label: "Local MCP",
            href: "/developers/mcp/local",
            description: "Run the server on your machine.",
            icon: "agents",
          },
          {
            label: "Remote MCP",
            href: "/developers/mcp/remote",
            description: "Authenticated Streamable HTTP endpoint.",
            icon: "agents",
          },
          {
            label: "SDKs & CLI",
            href: "/developers/sdk",
            description: "TypeScript, Python and command line.",
            icon: "developers",
          },
        ],
      },
      {
        title: "AI agents",
        links: [
          {
            label: "Agent Hub",
            href: "/agents",
            description: "Tool contracts, MCP and setup guides.",
            icon: "agents",
          },
          {
            label: "Agent tool directory",
            href: "/agents/tools",
            description: "Machine-readable names and schemas.",
            icon: "agents",
          },
          {
            label: "Agent quickstart",
            href: "/agents/get-started",
            description: "Connect a supported client.",
            icon: "agents",
          },
        ],
      },
    ],
  },
];

export const footerGroups: {
  title: string;
  links: { label: string; href: string }[];
}[] = [
  {
    title: "Product",
    links: [
      { label: "All tools", href: "/tools" },
      { label: "Tech", href: "/tech" },
      { label: "Deals", href: "/deals" },
      { label: "Play games", href: "/play" },
      { label: "Discover", href: "/discover" },
      { label: "Search", href: "/search" },
      { label: "Collections", href: "/collections" },
      { label: "Workspace", href: "/workspace" },
      { label: "Workflows", href: "/workflows" },
      { label: "Pricing", href: "/pricing" },
      { label: "Mobile app", href: "/mobile" },
    ],
  },
  {
    title: "Categories",
    links: [
      ...liveCategories.map((category) => ({
        label: category.name,
        href: `/${category.slug}`,
      })),
      { label: "Explore all", href: "/explore" },
    ],
  },
  {
    title: "Developers",
    links: [
      { label: "Developer portal", href: "/developers" },
      { label: "Quickstart", href: "/developers/quickstart" },
      { label: "API reference", href: "/developers/api-reference" },
      { label: "MCP", href: "/developers/mcp" },
      { label: "Playground", href: "/developers/playground" },
      { label: "Agent Hub", href: "/agents" },
      { label: "Status", href: "/status" },
    ],
  },
  {
    title: "Company",
    links: [
      { label: "About", href: "/about" },
      { label: "Blog", href: "/blog" },
      { label: "Changelog", href: "/changelog" },
      { label: "Roadmap", href: "/roadmap" },
      { label: "Contact", href: "/contact" },
    ],
  },
  {
    title: "Support",
    links: [
      { label: "Help", href: "/help" },
      { label: "FAQ", href: "/faq" },
      { label: "Feedback", href: "/feedback" },
      { label: "Accessibility", href: "/accessibility" },
      { label: "Security", href: "/security" },
    ],
  },
  {
    title: "Legal",
    links: [
      { label: "Privacy", href: "/privacy" },
      { label: "Terms", href: "/terms" },
      { label: "Cookies", href: "/cookies" },
      { label: "Privacy choices", href: "/privacy-choices" },
    ],
  },
];

export const popularTools = [
  "percentage_calculator",
  "json_formatter",
  "qr_generator",
  "image_inspector",
  "word_counter",
  "unit_converter",
];

export const quickLinks = [
  {
    label: "Discover",
    href: "/discover",
    description: "Find websites and apps",
  },
  {
    label: "All tools",
    href: "/tools",
    description: "Browse the full directory",
  },
  { label: "Search", href: "/search", description: "Find a tool by task" },
  {
    label: "Tech",
    href: "/tech",
    description: "Compare electronics, plan a PC and check what fits",
  },
  {
    label: "Deals",
    href: "/deals",
    description: "Free offers, discounts and codes",
  },
  {
    label: "Workspace",
    href: "/workspace",
    description: "Favorites, recents and saved work",
  },
  { label: "Explore", href: "/explore", description: "Every product division" },
  {
    label: "Developer portal",
    href: "/developers",
    description: "API, MCP, SDKs and docs",
  },
  {
    label: "Agent Hub",
    href: "/agents",
    description: "ZappyKit for AI agents",
  },
  {
    label: "Workflows",
    href: "/workflows",
    description: "Run tools in sequence",
  },
  {
    label: "Settings",
    href: "/settings",
    description: "Appearance, privacy and data",
  },
];

export const allProductCategories = categories.filter(
  (category) => category.group !== "internal",
);

export function collectionName(slug: string) {
  return getCollection(slug)?.name ?? "";
}

export function collectionCount() {
  return editorialCollections.length;
}
