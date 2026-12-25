import { z } from "../zod-setup.ts";
export const slug = /^[a-z\d][a-z\d-]{0,38}\/(?!\.{1,2}$)[\w.-]{1,100}$/i;
export const sources = [
  "llm",
  "mcp-server",
  "web-framework",
  "project-management",
  "image-editor",
  "machine-learning",
  "cli",
  "devops",
  "database",
  "robotics",
  "game-engine",
  "desktop",
  "android",
  "productivity",
  "education",
  "scientific-computing",
  "cloud-native",
  "cybersecurity",
  "3d",
  "business",
  "web-development",
  "ai-agent",
  "developer-tools",
  "open-source-alternatives",
  "python",
  "self-hosted",
  "graphics",
  "ios",
  "kubernetes",
  "artificial-intelligence",
];
export const licenses = new Set(
  "MIT Apache-2.0 BSD-2-Clause BSD-3-Clause ISC GPL-2.0 GPL-3.0 LGPL-2.1 LGPL-3.0 AGPL-3.0 MPL-2.0 Unlicense CC0-1.0 Zlib BSL-1.0 EPL-2.0 0BSD".split(
    " ",
  ),
);
const count = z.number().int().nonnegative();
const github = z.object({
  id: count,
  full_name: z.string().regex(slug),
  private: z.literal(false),
  description: z.string().nullable(),
  homepage: z.string().nullable(),
  topics: z.array(z.string().max(80)),
  stargazers_count: count,
  forks_count: count,
  subscribers_count: count.optional(),
  open_issues_count: count,
  language: z.string().nullable(),
  license: z.object({ spdx_id: z.string() }),
  created_at: z.iso.datetime(),
  updated_at: z.iso.datetime(),
  pushed_at: z.iso.datetime(),
  default_branch: z.string(),
  archived: z.boolean(),
  fork: z.boolean(),
});
export type Observation = { at: number; stars: number; forks: number };
export type Details = {
  sha: string;
  commit?: string;
  languages: Record<string, number>;
  tags: string[];
  contributors: string[];
  files: string[];
  releases: { tag: string; date: string; url: string }[];
  dependencies: string[];
  readme: string;
};
export type Repo = {
  id: number;
  name: string;
  description: string;
  site?: string;
  topics: string[];
  categories: string[];
  stars: number;
  forks: number;
  subscribers?: number;
  openItems: number;
  language: string;
  license: string;
  created: string;
  updated: string;
  pushed: string;
  branch: string;
  archived: boolean;
  fork: boolean;
  history: Observation[];
  details?: Details;
};
export function normalize(
  raw: unknown,
  category: string,
  at: number,
): Repo | undefined {
  const result = github.safeParse(raw);
  if (!result.success) return;
  const r = result.data;
  if (!licenses.has(r.license.spdx_id)) return;
  let site: string | undefined;
  if (r.homepage && URL.canParse(r.homepage)) {
    const u = new URL(r.homepage);
    if (u.protocol === "https:" && !u.username && !u.password && !u.search)
      site = u.href;
  }
  return {
    id: r.id,
    name: r.full_name,
    description: (r.description ?? "").slice(0, 400),
    site,
    topics: r.topics,
    categories: Array.from(
      new Set([
        ...sources.filter((t) => r.topics.includes(t)),
        ...(category ? [category] : []),
      ]),
    ),
    stars: r.stargazers_count,
    forks: r.forks_count,
    subscribers: r.subscribers_count,
    openItems: r.open_issues_count,
    language: r.language ?? "Unknown",
    license: r.license.spdx_id,
    created: r.created_at,
    updated: r.updated_at,
    pushed: r.pushed_at,
    branch: r.default_branch,
    archived: r.archived,
    fork: r.fork,
    history: [{ at, stars: r.stargazers_count, forks: r.forks_count }],
  };
}
const day = 86400000;
export function growth(r: Repo, days: number, now = Date.now()) {
  const end = r.history.at(-1);
  if (!end || now - end.at > day * 1.5 || end.at > now) return;
  const start = [...r.history]
    .reverse()
    .find((p) => end.at - p.at >= days * day);
  if (!start || end.at - start.at > (days + 0.5) * day) return;
  const stars = end.stars - start.stars,
    forks = end.forks - start.forks;
  const eligible =
    !r.archived &&
    !r.fork &&
    start.stars >= 25 &&
    stars >= 5 &&
    Date.parse(r.pushed) >= now - 90 * day;
  const score = eligible
    ? Math.log1p(Math.min(stars, 5000)) *
      (1 + Math.min(1, stars / (start.stars + 100))) *
      (1 + Math.min(0.25, Math.max(0, forks) / stars)) *
      (Date.parse(r.created) > now - 180 * day ? 1.1 : 1) *
      (Date.parse(r.pushed) > now - 7 * day ? 1.2 : 1)
    : 0;
  return { stars, forks, score, from: start.at, to: end.at };
}
