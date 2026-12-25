import type {
  AdDevice,
  AdFormat,
  AdPlacementRuntime,
  CategoryRule,
  DeviceRule,
  LegacyAdPlacement,
  PageRule,
  PageType,
  PlacementId,
} from "./types.ts";

export type {
  AdDevice,
  AdFormat,
  AdPlacementRuntime,
  CategoryRule,
  DeviceRule,
  LegacyAdPlacement,
  PageType,
  PlacementId,
} from "./types.ts";

export type TemplatePageType = Exclude<
  PageType,
  | "global"
  | "search"
  | "workspace"
  | "settings"
  | "account"
  | "auth"
  | "pricing"
  | "other"
>;

export type PlacementDefinition = {
  id: PlacementId;
  label: string;
  description: string;
  unitId: string;
  format: AdFormat;
  pageTypes: PageType[];
  devices: AdDevice[];
  minViewportWidth: number;
  minContentLength: number;
  maxPerPage: number;
  priority: number;
  defaultEnabled: boolean;
  anchor: boolean;
  suppressWhileProcessing: boolean;
  reservedHeightDesktop: number;
  reservedHeightMobile: number;
  legacyAliases: LegacyAdPlacement[];
};

export const TOOL_PAGE_TYPES: TemplatePageType[] = [
  "tool",
  "calculator",
  "converter",
  "pdf-tool",
  "image-tool",
  "file-tool",
  "media-tool",
  "developer-tool",
  "generator-tool",
  "finance-tool",
  "daily-tool",
];

export const ARTICLE_PAGE_TYPES: TemplatePageType[] = [
  "blog",
  "article",
  "help",
  "docs",
];

export const CATEGORY_PAGE_TYPES: TemplatePageType[] = [
  "category",
  "subcategory",
  "collection",
  "directory",
];

/**
 * Central placement registry. Everything else (web rendering, API runtime
 * config and the admin dashboard) derives from this source of truth.
 */
export const PLACEMENT_REGISTRY: Record<PlacementId, PlacementDefinition> = {
  homepage_between_sections: {
    id: "homepage_between_sections",
    label: "Homepage between sections",
    description:
      "Responsive display placement between major homepage sections, outside search and tool controls.",
    unitId: "homepage_between_sections",
    format: "responsive-display",
    pageTypes: ["home"],
    devices: ["desktop", "tablet", "mobile"],
    minViewportWidth: 320,
    minContentLength: 0,
    maxPerPage: 2,
    priority: 100,
    defaultEnabled: true,
    anchor: false,
    suppressWhileProcessing: false,
    reservedHeightDesktop: 302,
    reservedHeightMobile: 270,
    legacyAliases: ["web-display"],
  },
  category_infeed: {
    id: "category_infeed",
    label: "Category in-feed",
    description:
      "In-feed unit inside populated tool directories and category listings, separated from tool actions.",
    unitId: "category_infeed",
    format: "in-feed",
    pageTypes: ["category", "subcategory", "collection", "directory"],
    devices: ["desktop", "tablet", "mobile"],
    minViewportWidth: 320,
    minContentLength: 0,
    maxPerPage: 1,
    priority: 95,
    defaultEnabled: false,
    anchor: false,
    suppressWhileProcessing: false,
    reservedHeightDesktop: 280,
    reservedHeightMobile: 260,
    legacyAliases: ["category"],
  },
  category_desktop_sidebar: {
    id: "category_desktop_sidebar",
    label: "Category desktop sidebar",
    description:
      "Desktop-only sidebar placement for category pages and the tools directory.",
    unitId: "category_desktop_sidebar",
    format: "sidebar",
    pageTypes: ["category", "subcategory", "collection", "directory"],
    devices: ["desktop"],
    minViewportWidth: 1180,
    minContentLength: 0,
    maxPerPage: 1,
    priority: 85,
    defaultEnabled: true,
    anchor: false,
    suppressWhileProcessing: false,
    reservedHeightDesktop: 600,
    reservedHeightMobile: 0,
    legacyAliases: ["web-sidebar"],
  },
  category_below_content: {
    id: "category_below_content",
    label: "Category below content",
    description:
      "Responsive unit after category explanatory content and related links.",
    unitId: "category_below_content",
    format: "responsive-display",
    pageTypes: ["category", "subcategory", "collection", "directory"],
    devices: ["desktop", "tablet", "mobile"],
    minViewportWidth: 320,
    minContentLength: 0,
    maxPerPage: 1,
    priority: 55,
    defaultEnabled: true,
    anchor: false,
    suppressWhileProcessing: false,
    reservedHeightDesktop: 280,
    reservedHeightMobile: 260,
    legacyAliases: [],
  },
  tool_desktop_sidebar: {
    id: "tool_desktop_sidebar",
    label: "Tool desktop sidebar",
    description:
      "Desktop-only fixed sidebar outside the tool content column, only where sufficient viewport margin exists (≥ 1880px).",
    unitId: "tool_desktop_sidebar",
    format: "sidebar",
    pageTypes: TOOL_PAGE_TYPES.filter((type) => type !== "daily-tool"),
    devices: ["desktop"],
    // Fixed outside the 1200px content column so ads never squeeze the tool
    // workspace or cause layout shift when runtime configuration loads.
    minViewportWidth: 1880,
    minContentLength: 0,
    maxPerPage: 1,
    priority: 90,
    defaultEnabled: true,
    anchor: false,
    suppressWhileProcessing: false,
    reservedHeightDesktop: 600,
    reservedHeightMobile: 0,
    legacyAliases: ["web-sidebar"],
  },
  tool_below_result: {
    id: "tool_below_result",
    label: "Tool below result",
    description:
      "Responsive display unit below the primary tool workspace and result, never inside inputs or action rows.",
    unitId: "tool_below_result",
    format: "responsive-display",
    pageTypes: TOOL_PAGE_TYPES.filter((type) => type !== "daily-tool"),
    devices: ["desktop", "tablet", "mobile"],
    minViewportWidth: 320,
    minContentLength: 0,
    maxPerPage: 1,
    priority: 88,
    defaultEnabled: true,
    anchor: false,
    suppressWhileProcessing: true,
    reservedHeightDesktop: 280,
    reservedHeightMobile: 260,
    legacyAliases: ["below-results"],
  },
  tool_related_content: {
    id: "tool_related_content",
    label: "Tool related content",
    description:
      "In-content unit within explanatory, FAQ or related educational content below the tool workflow.",
    unitId: "tool_related_content",
    format: "in-content",
    pageTypes: TOOL_PAGE_TYPES,
    devices: ["desktop", "tablet", "mobile"],
    minViewportWidth: 320,
    minContentLength: 500,
    maxPerPage: 1,
    priority: 45,
    defaultEnabled: false,
    anchor: false,
    suppressWhileProcessing: true,
    reservedHeightDesktop: 250,
    reservedHeightMobile: 230,
    legacyAliases: [],
  },
  article_incontent: {
    id: "article_incontent",
    label: "Article in-content",
    description:
      "In-article unit between explanatory sections after a substantial amount of content.",
    unitId: "article_incontent",
    format: "in-content",
    pageTypes: ARTICLE_PAGE_TYPES,
    devices: ["desktop", "tablet", "mobile"],
    minViewportWidth: 320,
    minContentLength: 800,
    maxPerPage: 1,
    priority: 92,
    defaultEnabled: true,
    anchor: false,
    suppressWhileProcessing: false,
    reservedHeightDesktop: 280,
    reservedHeightMobile: 260,
    legacyAliases: [],
  },
  article_end: {
    id: "article_end",
    label: "Article end",
    description:
      "Responsive unit after an article, tutorial, help page or developer guide.",
    unitId: "article_end",
    format: "responsive-display",
    pageTypes: ARTICLE_PAGE_TYPES,
    devices: ["desktop", "tablet", "mobile"],
    minViewportWidth: 320,
    minContentLength: 400,
    maxPerPage: 1,
    priority: 58,
    defaultEnabled: true,
    anchor: false,
    suppressWhileProcessing: false,
    reservedHeightDesktop: 280,
    reservedHeightMobile: 260,
    legacyAliases: [],
  },
  mobile_anchor: {
    id: "mobile_anchor",
    label: "Mobile anchor",
    description:
      "Optional dismissible bottom anchor on mobile/tablet. Disabled by default and hidden in fullscreen or dialogs.",
    unitId: "mobile_anchor",
    format: "anchor",
    pageTypes: [
      "global",
      "home",
      "category",
      "subcategory",
      "collection",
      "directory",
      ...TOOL_PAGE_TYPES.filter((type) => type !== "daily-tool"),
      ...ARTICLE_PAGE_TYPES,
    ],
    devices: ["mobile", "tablet"],
    minViewportWidth: 0,
    minContentLength: 0,
    maxPerPage: 1,
    priority: 35,
    defaultEnabled: false,
    anchor: true,
    suppressWhileProcessing: true,
    reservedHeightDesktop: 0,
    reservedHeightMobile: 104,
    legacyAliases: ["anchor"],
  },
};

export const PLACEMENT_IDS = Object.keys(PLACEMENT_REGISTRY) as PlacementId[];

export const AD_DEVICES: AdDevice[] = ["desktop", "tablet", "mobile"];

export const DEFAULT_DEVICE_RULES: Record<AdDevice, DeviceRule> = {
  desktop: {
    enabled: true,
    anchorEnabled: false,
    sidebarEnabled: true,
    maxPlacements: 3,
  },
  tablet: {
    enabled: true,
    anchorEnabled: false,
    sidebarEnabled: false,
    maxPlacements: 2,
  },
  mobile: {
    enabled: true,
    anchorEnabled: false,
    sidebarEnabled: false,
    maxPlacements: 2,
  },
};

export const DEFAULT_CATEGORY_RULE: CategoryRule = {
  enabled: true,
  maxPlacements: null,
  allowedPlacements: null,
};

export const DEFAULT_PLACEMENT_RUNTIME = Object.fromEntries(
  PLACEMENT_IDS.map((id) => {
    const definition = PLACEMENT_REGISTRY[id];
    return [
      id,
      {
        enabled: definition.defaultEnabled,
        desktopEnabled: definition.devices.includes("desktop"),
        tabletEnabled: definition.devices.includes("tablet"),
        mobileEnabled: definition.devices.includes("mobile"),
        minViewportWidth: definition.minViewportWidth,
        minContentLength: definition.minContentLength,
        maxPerPage: definition.maxPerPage,
      } satisfies AdPlacementRuntime,
    ];
  }),
) as Record<PlacementId, AdPlacementRuntime>;

/**
 * Sensitive or functional surfaces that must never show ads. These cannot be
 * removed through the admin page-rule editor.
 */
export const IMMUTABLE_EXCLUDED_PATTERNS: string[] = [
  "/settings",
  "/settings/*",
  "/workspace",
  "/workspace/*",
  "/account",
  "/account/*",
  "/login",
  "/register",
  "/forgot-password",
  "/reset-password",
  "/verify-email",
  "/search",
  "/search/*",
  "/pricing",
  "/pricing/*",
  "/favorites",
  "/recent",
  "/feedback",
  "/privacy",
  "/privacy-choices",
  "/cookies",
  "/terms",
  "/security",
  "/accessibility",
  "/contact",
  "/design/favorites",
  "/design/search",
  "/home/search",
  "/home/compare",
  "/home/projects",
  "/tech/saved",
  "/tech/search",
  "/tech/embed",
  "/tech/embed/*",
  "/deals/saved",
  "/deals/search",
  "/deals/profile",
  "/deals/alerts",
  "/deals/desk",
  "/deals/submit",
  "/deals/merchant",
  "/play/favorites",
  "/play/profile",
  "/play/recent",
  "/developers/playground",
  "/developers/dashboard",
  "/developers/api-keys",
  "/developers/usage",
  "/developers/executions",
  "/developers/settings",
  "/workflows/new",
  "/workflows/my-workflows",
  "/workflows/*/executions",
  "/checkout",
  "/checkout/*",
  "/admin",
  "/admin/*",
  "/api/*",
  "/mcp/*",
  "/daily/dashboard",
];

export const DEFAULT_PAGE_RULES: PageRule[] = [
  {
    id: "default-daily-hub",
    pattern: "/daily",
    mode: "exclude",
    reason: "Daily hub contains active planning and timer widgets.",
  },
];

export function validatePageRulePattern(pattern: string): string | null {
  const trimmed = pattern.trim();
  if (!trimmed.startsWith("/")) return "Patterns must start with /.";
  if (trimmed.length > 160) return "Patterns must be 160 characters or fewer.";
  if (/[^A-Za-z0-9/_\-.*:]/.test(trimmed))
    return "Patterns may use letters, digits, /, -, _, ., * and : only.";
  if (trimmed.includes("**")) return "Nested wildcards are not allowed.";
  return null;
}

function escapeRegexCharacter(character: string) {
  return character.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** Convert a small glob pattern (single *) to an anchored RegExp safely. */
export function pagePatternToRegExp(pattern: string): RegExp {
  const normalized = pattern.trim();
  const source = normalized.split("*").map(escapeRegexCharacter).join("[^?#]*");
  return new RegExp(`^${source}$`);
}

export function matchPagePattern(pattern: string, pathname: string): boolean {
  const path = (pathname.split("?")[0] ?? "/").replace(/\/+$/, "") || "/";
  const cleanPattern = pattern.trim();
  if (cleanPattern.endsWith("/*")) {
    const base = cleanPattern.slice(0, -2);
    const regex = new RegExp(`^${escapeRegexCharacter(base)}(?:/.*)?$`);
    return regex.test(path);
  }
  const regex = pagePatternToRegExp(cleanPattern);
  if (regex.test(path)) return true;
  if (cleanPattern === "/settings" || cleanPattern === "/pricing")
    return path === cleanPattern || path.startsWith(`${cleanPattern}/`);
  return false;
}

export function isPathExcluded(
  pathname: string,
  rules: { pattern: string }[],
): { excluded: boolean; pattern: string | null } {
  for (const pattern of [
    ...IMMUTABLE_EXCLUDED_PATTERNS,
    ...rules.map((rule) => rule.pattern),
  ]) {
    if (matchPagePattern(pattern, pathname)) return { excluded: true, pattern };
  }
  return { excluded: false, pattern: null };
}

const TOOL_CATEGORY_PAGE_TYPES: Record<string, PageType> = {
  calculators: "calculator",
  finance: "finance-tool",
  converters: "converter",
  pdf: "pdf-tool",
  image: "image-tool",
  files: "file-tool",
  archive: "file-tool",
  video: "media-tool",
  audio: "media-tool",
  developer: "developer-tool",
  generators: "generator-tool",
  daily: "daily-tool",
  text: "tool",
  generators_legacy: "generator-tool",
};

export function toolPageTypeForCategory(categoryId: string): TemplatePageType {
  return (TOOL_CATEGORY_PAGE_TYPES[categoryId] ?? "tool") as TemplatePageType;
}

export function pageTypeForCategoryPage(): TemplatePageType {
  return "category";
}

type PathInference = {
  pageType: PageType;
  categoryId?: string;
};

const FIRST_SEGMENT_PAGE_TYPES: Record<string, PageType> = {
  calculators: "calculator",
  finance: "finance-tool",
  converters: "converter",
  pdf: "pdf-tool",
  image: "image-tool",
  files: "file-tool",
  archive: "file-tool",
  video: "media-tool",
  audio: "media-tool",
  developer: "developer-tool",
  generators: "generator-tool",
  daily: "daily-tool",
  text: "tool",
  tools: "directory",
  topics: "subcategory",
  collections: "collection",
  explore: "directory",
  discover: "directory",
  opensource: "directory",
  gradients: "directory",
  templates: "directory",
  folders: "directory",
  design: "directory",
  home: "directory",
  tech: "directory",
  deals: "directory",
  play: "directory",
  workflows: "directory",
  agents: "docs",
  blog: "article",
  help: "help",
  developers: "docs",
  about: "article",
  changelog: "article",
  faq: "help",
  mobile: "article",
  roadmap: "article",
  status: "docs",
  "compress-image-to-100kb": "image-tool",
  "compress-pdf-to-100kb": "pdf-tool",
  "compress-pdf-to-200kb": "pdf-tool",
  "heic-to-jpg": "image-tool",
  "jpg-to-png": "image-tool",
  "remove-image-background": "image-tool",
  "monthly-loan-payment-calculator": "finance-tool",
  "mortgage-payment-calculator": "finance-tool",
  "wifi-qr-code-generator": "generator-tool",
  workspace: "workspace",
  settings: "settings",
  account: "account",
  login: "auth",
  register: "auth",
  "forgot-password": "auth",
  "reset-password": "auth",
  "verify-email": "auth",
  pricing: "pricing",
  search: "search",
};

export function inferPageTypeFromPath(pathname: string): PathInference {
  const clean = (pathname.split("?")[0] ?? "/").replace(/\/+$/, "") || "/";
  if (clean === "/") return { pageType: "home" };
  const segments = clean.split("/").filter(Boolean);
  const first = segments[0] ?? "";
  const second = segments[1] ?? "";
  if (first === "blog")
    return { pageType: segments.length === 1 ? "blog" : "article" };
  if (first === "collections" && segments.length === 1)
    return { pageType: "collection" };
  if (first === "tools" && segments.length === 1)
    return { pageType: "directory" };
  if (first === "converters" && second === "pairs")
    return { pageType: "converter", categoryId: "converters" };
  if (first === "workflows") {
    if (second === "run") return { pageType: "tool" };
    return { pageType: "directory" };
  }
  if (first === "design") {
    if (second === "collections") return { pageType: "collection" };
    return { pageType: segments.length === 2 ? "category" : "directory" };
  }
  if (first === "home") {
    if (second === "collections") return { pageType: "collection" };
    if (second === "calculators") return { pageType: "calculator" };
    return { pageType: segments.length === 2 ? "category" : "directory" };
  }
  if (first === "gradients") {
    if (second === "collections") return { pageType: "collection" };
    return { pageType: "directory" };
  }
  if (first === "tech") {
    if (
      second === "guides" ||
      second === "glossary" ||
      second === "compare" ||
      second === "best"
    )
      return { pageType: segments.length > 2 ? "article" : "directory" };
    if (second === "about") return { pageType: "docs" };
    if (
      segments.length === 2 &&
      ![
        "ai-hardware",
        "ai-models",
        "benchmarks",
        "brands",
        "compare",
        "compatibility",
        "deals",
        "embed",
        "finder",
        "games",
        "glossary",
        "guides",
        "pc-builder",
        "products",
        "rankings",
        "saved",
        "search",
        "tools",
      ].includes(second)
    )
      return { pageType: "category" };
    return { pageType: "directory" };
  }
  if (first === "deals") {
    if (second === "category") return { pageType: "category" };
    if (second === "collection" || second === "collections")
      return { pageType: "collection" };
    if (second === "guides")
      return { pageType: segments.length > 2 ? "article" : "directory" };
    if (second === "how-it-works") return { pageType: "docs" };
    if (
      segments.length === 2 &&
      ![
        "alerts",
        "browse",
        "collections",
        "countries",
        "desk",
        "free",
        "guides",
        "how-it-works",
        "merchant",
        "newsletter",
        "pc-games",
        "profile",
        "saved",
        "search",
        "stores",
        "submit",
      ].includes(second)
    )
      return { pageType: "article" };
    return { pageType: "directory" };
  }
  if (first === "play") {
    if (second === "category") return { pageType: "category" };
    if (second === "collection") return { pageType: "collection" };
    if (second === "credits" || second === "licensing" || second === "policies")
      return { pageType: "docs" };
    if (
      segments.length === 2 &&
      ![
        "daily",
        "favorites",
        "games",
        "leaderboards",
        "profile",
        "recent",
      ].includes(second)
    )
      return { pageType: "tool" };
    return { pageType: "directory" };
  }
  if (
    [
      "calculators",
      "finance",
      "converters",
      "pdf",
      "image",
      "files",
      "archive",
      "video",
      "audio",
      "developer",
      "generators",
      "daily",
      "text",
    ].includes(first)
  ) {
    if (segments.length === 1)
      return { pageType: pageTypeForCategoryPage(), categoryId: first };
    return {
      pageType: toolPageTypeForCategory(first),
      categoryId: first === "archive" ? "files" : first,
    };
  }
  if (first === "topics") return { pageType: "subcategory" };
  if (first === "help")
    return { pageType: segments.length > 1 ? "help" : "docs" };
  if (first === "developers" || first === "agents") return { pageType: "docs" };
  return { pageType: FIRST_SEGMENT_PAGE_TYPES[first] ?? "other" };
}

export function deviceForViewport(width: number): AdDevice {
  if (width < 768) return "mobile";
  if (width < 1024) return "tablet";
  return "desktop";
}

export function normalizePlacementId(
  placement: PlacementId | LegacyAdPlacement,
): PlacementId {
  switch (placement) {
    case "web-display":
      return "homepage_between_sections";
    case "web-sidebar":
      return "tool_desktop_sidebar";
    case "below-results":
      return "tool_below_result";
    case "category":
      return "category_infeed";
    case "anchor":
      return "mobile_anchor";
    default:
      return placement;
  }
}
