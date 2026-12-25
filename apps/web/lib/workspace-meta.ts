export type WorkspaceSectionKey =
  | "overview"
  | "favorites"
  | "recent"
  | "saved"
  | "collections"
  | "files"
  | "projects"
  | "workflows"
  | "downloads"
  | "settings";

export type WorkspaceToneId =
  | "cobalt"
  | "violet"
  | "magenta"
  | "emerald"
  | "cyan"
  | "coral"
  | "lime"
  | "rose"
  | "electric-lime"
  | "slate";

export type WorkspaceTone = {
  id: WorkspaceToneId;
  label: string;
  hex: string;
  ink: string;
  cssVar: string;
};

export type WorkspaceSectionMeta = {
  key: WorkspaceSectionKey;
  href: string;
  label: string;
  shortLabel: string;
  eyebrow: string;
  description: string;
  toneId: WorkspaceToneId;
  tone: string;
  cssVar: string;
  icon:
    | "layout-grid"
    | "star"
    | "clock"
    | "calculator"
    | "layers"
    | "files"
    | "folder-kanban"
    | "workflow"
    | "download"
    | "settings";
};

export const WORKSPACE_TONES: readonly WorkspaceTone[] = [
  {
    id: "cobalt",
    label: "Cobalt",
    hex: "#425bff",
    ink: "#ffffff",
    cssVar: "--ws-tone-cobalt",
  },
  {
    id: "violet",
    label: "Violet",
    hex: "#8656f5",
    ink: "#ffffff",
    cssVar: "--ws-tone-violet",
  },
  {
    id: "magenta",
    label: "Magenta",
    hex: "#ec4799",
    ink: "#ffffff",
    cssVar: "--ws-tone-magenta",
  },
  {
    id: "emerald",
    label: "Emerald",
    hex: "#0eac81",
    ink: "#ffffff",
    cssVar: "--ws-tone-emerald",
  },
  {
    id: "cyan",
    label: "Cyan",
    hex: "#06a8dc",
    ink: "#ffffff",
    cssVar: "--ws-tone-cyan",
  },
  {
    id: "coral",
    label: "Coral",
    hex: "#ff6937",
    ink: "#1c1208",
    cssVar: "--ws-tone-coral",
  },
  {
    id: "lime",
    label: "Lime",
    hex: "#d3fa72",
    ink: "#1c2408",
    cssVar: "--ws-tone-lime",
  },
  {
    id: "rose",
    label: "Rose",
    hex: "#da4b7d",
    ink: "#ffffff",
    cssVar: "--ws-tone-rose",
  },
  {
    id: "electric-lime",
    label: "Electric lime",
    hex: "#bafa45",
    ink: "#1c2408",
    cssVar: "--ws-tone-electric-lime",
  },
  {
    id: "slate",
    label: "Slate",
    hex: "#565866",
    ink: "#ffffff",
    cssVar: "--ws-tone-slate",
  },
] as const;

export const WORKSPACE_TONE_HEXES: readonly string[] = WORKSPACE_TONES.map(
  (t) => t.hex,
);

const TONE_BY_ID = new Map<string, WorkspaceTone>(
  WORKSPACE_TONES.map((t) => [t.id, t]),
);
const TONE_BY_HEX = new Map<string, WorkspaceTone>(
  WORKSPACE_TONES.map((t) => [t.hex.toLowerCase(), t]),
);

export const DEFAULT_COLLECTION_TONE = "#8656f5";
export const DEFAULT_PROJECT_TONE = "#ec4799";

export function isSafeToneHex(value: unknown): value is string {
  return (
    typeof value === "string" && TONE_BY_HEX.has(value.trim().toLowerCase())
  );
}

export function getWorkspaceTone(
  hexOrId?: string | null,
  fallbackId: WorkspaceToneId = "cobalt",
): WorkspaceTone {
  if (typeof hexOrId === "string") {
    const normalized = hexOrId.trim().toLowerCase();
    const byHex = TONE_BY_HEX.get(normalized);
    if (byHex) return byHex;
    const byId = TONE_BY_ID.get(normalized);
    if (byId) return byId;
  }
  return TONE_BY_ID.get(fallbackId) ?? WORKSPACE_TONES[0]!;
}

export const WORKSPACE_SECTIONS: readonly WorkspaceSectionMeta[] = [
  {
    key: "overview",
    href: "/workspace",
    label: "Overview",
    shortLabel: "Overview",
    eyebrow: "Local-first · On this device",
    description: "Everything you star, save and open, kept in this browser.",
    toneId: "lime",
    tone: "#d3fa72",
    cssVar: "--ws-tone-lime",
    icon: "layout-grid",
  },
  {
    key: "favorites",
    href: "/workspace/favorites",
    label: "Favorites",
    shortLabel: "Favorites",
    eyebrow: "Local workspace",
    description: "Tools you starred on this device. No account needed.",
    toneId: "coral",
    tone: "#ff6937",
    cssVar: "--ws-tone-coral",
    icon: "star",
  },
  {
    key: "recent",
    href: "/workspace/recent",
    label: "Recent tools",
    shortLabel: "Recent",
    eyebrow: "Local workspace",
    description:
      "Tools you opened in this browser. Remove any of them, or pause the list in settings.",
    toneId: "cyan",
    tone: "#06a8dc",
    cssVar: "--ws-tone-cyan",
    icon: "clock",
  },
  {
    key: "saved",
    href: "/workspace/saved",
    label: "Saved calculations",
    shortLabel: "Saved",
    eyebrow: "Local workspace",
    description: "Results you chose to keep. They are stored in this browser.",
    toneId: "emerald",
    tone: "#0eac81",
    cssVar: "--ws-tone-emerald",
    icon: "calculator",
  },
  {
    key: "collections",
    href: "/workspace/collections",
    label: "Collections",
    shortLabel: "Collections",
    eyebrow: "Local workspace",
    description:
      "Your own groups of tools, for a client, a project or a routine.",
    toneId: "violet",
    tone: "#8656f5",
    cssVar: "--ws-tone-violet",
    icon: "layers",
  },
  {
    key: "files",
    href: "/workspace/files",
    label: "Saved files",
    shortLabel: "Files",
    eyebrow: "Local workspace",
    description:
      "Files you chose to keep in this browser, up to 1 MB each. They are never uploaded.",
    toneId: "cobalt",
    tone: "#425bff",
    cssVar: "--ws-tone-cobalt",
    icon: "files",
  },
  {
    key: "projects",
    href: "/workspace/projects",
    label: "Projects",
    shortLabel: "Projects",
    eyebrow: "Local workspace",
    description:
      "The tools for one piece of work, pinned together. Projects stay on this device and do not sync.",
    toneId: "magenta",
    tone: "#ec4799",
    cssVar: "--ws-tone-magenta",
    icon: "folder-kanban",
  },
  {
    key: "workflows",
    href: "/workspace/workflows",
    label: "Workflows",
    shortLabel: "Workflows",
    eyebrow: "Local workspace",
    description:
      "Saved workflows and when they ran. Your inputs are never kept in the history.",
    toneId: "electric-lime",
    tone: "#bafa45",
    cssVar: "--ws-tone-electric-lime",
    icon: "workflow",
  },
  {
    key: "downloads",
    href: "/workspace/downloads",
    label: "Downloads",
    shortLabel: "Downloads",
    eyebrow: "Local workspace",
    description:
      "A list of what you exported and when. The files themselves are in your downloads folder.",
    toneId: "rose",
    tone: "#da4b7d",
    cssVar: "--ws-tone-rose",
    icon: "download",
  },
  {
    key: "settings",
    href: "/workspace/settings",
    label: "Settings",
    shortLabel: "Settings",
    eyebrow: "Local workspace",
    description:
      "Appearance, privacy, local data and offline use. Changes apply to this device.",
    toneId: "slate",
    tone: "#565866",
    cssVar: "--ws-tone-slate",
    icon: "settings",
  },
] as const;

const SECTION_BY_KEY = new Map<WorkspaceSectionKey, WorkspaceSectionMeta>(
  WORKSPACE_SECTIONS.map((s) => [s.key, s]),
);

export function getWorkspaceSection(
  key: string,
): WorkspaceSectionMeta | undefined {
  return SECTION_BY_KEY.get(key as WorkspaceSectionKey);
}

export const WORKSPACE_LIMITS = {
  savedItems: 50,
  localFiles: 25,
  maxFileBytes: 1_000_000,
  maxTotalFileBytes: 25_000_000,
  collections: 50,
  projects: 50,
  workflows: 50,
  workflowRuns: 200,
  downloads: 100,
  recents: 50,
  nameMax: 100,
  fileNameMax: 120,
  noteMax: 500,
  descriptionMax: 280,
} as const;

export function formatWorkspaceBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  if (bytes < 1024 * 1024)
    return `${(bytes / 1024).toFixed(bytes < 10240 ? 1 : 0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
