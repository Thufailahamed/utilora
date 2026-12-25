import catalog from "./catalog.json" with { type: "json" };
import { growth, slug, type Repo } from "./model.ts";
import { guide } from "./guides.ts";
import { z } from "../zod-setup.ts";
export { growth, guide, type Repo };
export const repos: Repo[] = catalog as Repo[];
export const pages: Record<string, string> = {
  home: "Open source",
  explore: "Explore",
  trending: "Utilora Trending",
  new: "New projects",
  categories: "Categories",
  languages: "Languages",
  ai: "AI",
  "self-hosted": "Self-hosted",
  alternatives: "Alternatives",
  releases: "Releases",
  compare: "Compare",
  collections: "Collections",
  favorites: "Favorites",
};
export const pathFor = (r: Repo) => "/opensource/repo/" + r.name;
export const repository = (name: string) =>
  repos.find((r) => r.name.toLowerCase() === name.toLowerCase());
export const collections: Record<string, string> = {
  "Photoshop alternatives": "image-editor",
  "Jira alternatives": "project-management",
  "Python for beginners": "python beginner",
  "Rust web frameworks": "rust web-framework",
  "Local model runners": "local llm",
  "Database MCP servers": "mcp database",
};
const terms = (q: string) =>
  q
    .toLowerCase()
    .replace(
      /open[- ]source|alternatives? to |software|projects?\b(?![ -]management)|repositories|github|\bfor\b/g,
      " ",
    )
    .replace(/photoshop/g, "image-editor")
    .replace(/jira/g, "project-management")
    .replace(/self hosted/g, "self-hosted")
    .replace(/project management/g, "project-management")
    .replace(/mcp servers?/g, "mcp")
    .replace(/database management/g, "database")
    .replace(/frameworks/g, "framework")
    .replace(/beginners/g, "beginner")
    .replace(/models/g, "model")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 12);
export const modes = [
  "popular",
  "new",
  "active",
  "trending",
  "fastest",
  "emerging",
  "guides",
  "releases",
] as const;
export const filters = z.object({
  query: z.string().max(200).optional(),
  language: z.string().max(50).optional(),
  license: z.string().max(50).optional(),
  category: z.string().max(80).optional(),
  method: z.string().max(30).optional(),
  os: z.string().max(30).optional(),
  difficulty: z.string().max(30).optional(),
  stars: z.coerce.number().int().min(0).max(1e8).optional(),
  gain: z.coerce.number().int().nonnegative().optional(),
  active: z.coerce.number().int().min(1).max(3650).optional(),
  days: z.coerce
    .number()
    .pipe(z.union([z.literal(1), z.literal(7), z.literal(30)]))
    .optional(),
  sort: z.enum(modes).optional(),
  page: z.coerce.number().int().min(1).max(10000).optional(),
});
export type Filters = z.infer<typeof filters>;
export function search(f: Filters, data = repos, now = Date.now()) {
  const words = terms(f.query ?? ""),
    mode = f.sort ?? "popular",
    ranked = ["trending", "fastest", "emerging"].includes(mode);
  return data
    .flatMap((r) => {
      const g = guide(r);
      if (
        (f.language && f.language !== r.language) ||
        (f.license && f.license !== r.license) ||
        (f.category && !r.categories.includes(f.category)) ||
        (f.stars && r.stars < f.stars) ||
        (f.active && Date.parse(r.pushed) < now - f.active * 86400000) ||
        (f.method && g?.method !== f.method) ||
        (f.os && !g?.os.includes(f.os)) ||
        (f.difficulty && g?.difficulty !== f.difficulty) ||
        (mode === "guides" && !g) ||
        (mode === "releases" && !r.details?.releases.length)
      )
        return [];
      const text = [
        r.name,
        r.description,
        r.language,
        ...r.categories,
        ...r.topics,
        g?.difficulty,
        g?.summary,
      ]
        .join(" ")
        .toLowerCase();
      if (!words.every((w) => text.includes(w))) return [];
      const delta = growth(r, f.days ?? 7, now);
      if (
        (ranked && !delta?.score) ||
        (mode === "emerging" && r.stars >= 1000) ||
        (f.gain && (!delta || delta.stars < f.gain))
      )
        return [];
      const score =
        mode === "new"
          ? Date.parse(r.created)
          : mode === "active"
            ? Date.parse(r.pushed)
            : mode === "releases"
              ? Date.parse(r.details!.releases[0]!.date)
              : ranked
                ? mode === "fastest"
                  ? delta!.stars
                  : delta!.score
                : r.stars;
      return [{ r, score, delta }];
    })
    .sort((a, b) => b.score - a.score);
}
export function related(r: Repo) {
  const topics = new Set([...r.categories, ...r.topics]);
  return repos
    .filter((x) => x.id !== r.id)
    .map((x) => ({
      x,
      n:
        [...new Set([...x.categories, ...x.topics])].filter((t) =>
          topics.has(t),
        ).length *
          2 +
        Number(x.language === r.language),
    }))
    .filter((a) => a.n > 1)
    .sort((a, b) => b.n - a.n)
    .slice(0, 8)
    .map((a) => a.x);
}
export const operations = [
  "search_repositories",
  "get_trending_repositories",
  "get_repository_details",
  "get_repository_setup_guide",
  "find_repository_alternatives",
  "compare_repositories",
  "get_repository_releases",
] as const;
export const input = filters
  .extend({
    name: z.string().regex(slug).optional(),
    names: z.array(z.string().regex(slug)).min(2).max(4).optional(),
  })
  .strict();
export function discover(op: string, args: unknown) {
  const parsed = input.safeParse(args);
  if (!parsed.success) return;
  const f = parsed.data;
  if (op === operations[0] || op === operations[1]) {
    const sort = op === operations[1] ? "trending" : f.sort;
    const list = search({ ...f, sort }),
      start = ((f.page ?? 1) - 1) * 20;
    return {
      total: list.length,
      items: list
        .slice(start, start + 20)
        .map(({ r, delta }) => ({ ...r, delta })),
      insufficientHistory:
        !list.length &&
        ["trending", "fastest", "emerging"].includes(sort ?? "") &&
        !repos.some((r) => growth(r, f.days ?? 7)),
    };
  }
  if (op === operations[5]) {
    const items = f.names?.map(repository);
    if (items?.every((r) => !!r) && new Set(items).size === items.length)
      return items.map((r) => ({
        ...r,
        guide: guide(r!),
        growth: growth(r!, f.days ?? 7),
      }));
    return;
  }
  const r = f.name && repository(f.name);
  if (!r) return;
  switch (op) {
    case operations[2]:
      return { ...r, guide: guide(r) };
    case operations[3]:
      return { guide: guide(r) ?? null };
    case operations[4]:
      return related(r);
    case operations[6]:
      return { releases: r.details?.releases ?? null };
  }
}
