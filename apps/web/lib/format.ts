// Pure display/format helpers safe for client and server bundles.
// This module must never import the full registry, schemas or tool executors.

export const TOOL_PAGE_SIZE = 24;

export const quickToolIds = [
  "percentage_calculator",
  "json_formatter",
  "qr_generator",
  "image_inspector",
  "word_counter",
  "unit_converter",
  "sha256_checksum",
  "text_diff",
] as const;

export const popularSearchSuggestions = [
  "Compress PDF to 200KB",
  "Convert HEIC to JPG",
  "Remove image background",
  "Convert 100 dollars to euros",
  "Generate Wi-Fi QR code",
  "Calculate monthly loan payment",
  "Percentage",
  "JSON formatter",
  "QR code",
  "Image size",
  "Word count",
  "Base64",
] as const;

export const platformLabels: Record<string, string> = {
  web: "Web",
  ios: "iOS",
  android: "Android",
  api: "API",
  "remote-mcp": "Remote MCP",
  "local-mcp": "Local MCP",
  cli: "CLI",
  sdk: "SDK",
};

const CATEGORY_COLORS: Record<string, string> = {
  pdf: "#565866",
  image: "#ec4799",
  video: "#8656f5",
  audio: "#da4b7d",
  text: "#ff6937",
  files: "#0eac81",
  calculators: "#242424",
  converters: "#425bff",
  developer: "#8656f5",
  generators: "#bafa45",
  studio: "#8656f5",
  finance: "#0eac81",
  learn: "#425bff",
  games: "#ff6937",
  quizzes: "#ec4799",
  templates: "#06a8dc",
  explore: "#242424",
  career: "#425bff",
  daily: "#0eac81",
  wellness: "#da4b7d",
  agents: "#242424",
  api: "#425bff",
  developers: "#8656f5",
  workflows: "#0eac81",
  workspace: "#242424",
};

export function toolHref(tool: { category: string; slug: string }) {
  return `/${tool.category}/${tool.slug}`;
}

export function categoryHref(category: { slug: string }) {
  return `/${category.slug}`;
}

export function subcategoryHref(category: { slug: string }, topic: string) {
  return `/topics/${category.slug}/${topic}`;
}

export function toolAvailability(tool: { platforms: readonly string[] }) {
  const labels: string[] = [];
  if (tool.platforms.includes("web")) labels.push("Web");
  if (tool.platforms.includes("ios") || tool.platforms.includes("android"))
    labels.push("Mobile");
  if (tool.platforms.includes("api") || tool.platforms.includes("remote-mcp"))
    labels.push("API");
  return labels;
}

export function toolRunsLocally(tool: { environments: readonly string[] }) {
  return (
    tool.environments.includes("browser") ||
    tool.environments.includes("native")
  );
}

export function categoryTone(category: { id: string }) {
  return CATEGORY_COLORS[category.id] ?? "var(--control)";
}

export function formatShortDate(timestamp: number) {
  return new Intl.DateTimeFormat("en", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(timestamp);
}

export function formatDateTime(timestamp: number) {
  return new Intl.DateTimeFormat("en", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(timestamp);
}

export function formatBytes(value: number) {
  if (value < 1024) return `${value} B`;
  if (value < 1024 * 1024) return `${(value / 1024).toFixed(1)} KB`;
  return `${(value / (1024 * 1024)).toFixed(2)} MB`;
}

export function highlightParts(text: string, query: string) {
  const q = query.trim();
  if (!q) return [{ text, match: false }];
  const lower = text.toLowerCase();
  const needle = q.toLowerCase();
  const parts: { text: string; match: boolean }[] = [];
  let index = 0;
  while (index < text.length) {
    const found = lower.indexOf(needle, index);
    if (found === -1) {
      parts.push({ text: text.slice(index), match: false });
      break;
    }
    if (found > index)
      parts.push({ text: text.slice(index, found), match: false });
    parts.push({ text: text.slice(found, found + q.length), match: true });
    index = found + q.length;
  }
  return parts.length ? parts : [{ text, match: false }];
}

export { CATEGORY_COLORS };

/** 75.32 seconds as 1:15.3. */
export const clock = (seconds: number) => {
  const tenths = Math.round(Math.max(0, seconds) * 10);
  const minutes = Math.floor(tenths / 600);
  const rest = ((tenths % 600) / 10).toFixed(1).padStart(4, "0");
  return `${minutes}:${rest}`;
};

/** Decimal megabytes, the way upload limits are written. */
export const megabytes = (bytes: number) => {
  const mb = bytes / 1e6;
  return mb >= 10 ? `${Math.round(mb)} MB` : `${mb.toFixed(mb < 1 ? 2 : 1)} MB`;
};
