import { Hono } from "hono";
import { z } from "zod";
import type { Bindings } from "./index.ts";
import {
  bySlug,
  comparison,
  compare,
  discover,
  filters,
  submission,
} from "@utilora/tool-registry/discover";

export const discovery = new Hono<{ Bindings: Bindings }>();
export const discoveryAdmin = new Hono<{ Bindings: Bindings }>();
const day = () => Math.floor(Date.now() / 86400000);
const invalid = { error: "Invalid request or unknown site" };
discovery.get("/", (c) => {
  const f = filters.safeParse(c.req.query());
  if (!f.success) return c.json(invalid, 400);
  c.header("Cache-Control", "public, max-age=120");
  return c.json(discover(f.data));
});
discovery.get("/site/:slug", (c) => {
  const s = bySlug.get(c.req.param("slug"));
  return s ? c.json(s) : c.json(invalid, 404);
});
discovery.post("/compare", async (c) => {
  const input = comparison.safeParse(await c.req.json().catch(() => null));
  const result = input.success && compare(input.data.slugs);
  return result ? c.json(result) : c.json(invalid, 400);
});
discovery.post("/submit", async (c) => {
  if (!c.env.DB || !c.env.PUBLIC_RATE_LIMIT)
    return c.json({ error: "Submissions unavailable" }, 503);
  const request = submission.safeParse(await c.req.json().catch(() => null));
  if (!request.success) return c.json(invalid, 400);
  const { url, type, note } = request.data;
  const normalized = new URL(url);
  if (
    normalized.hostname.endsWith(".local") ||
    normalized.hostname.endsWith(".internal")
  )
    return c.json(invalid, 400);
  const key = normalized.href.replace(/\/$/, "");
  const id = crypto.randomUUID();
  const result = await c.env.DB.prepare(
    "INSERT INTO discover_requests(id,url,kind,note,created) VALUES(?,?,?,?,?) ON CONFLICT DO NOTHING",
  )
    .bind(id, key, type, note, Date.now())
    .run();
  return result.meta.changes
    ? c.json({ id, status: "pending" }, 202)
    : c.json({ error: "Already awaiting review" }, 409);
});
discovery.post("/engagement", async (c) => {
  if (!c.env.DB || !c.env.PUBLIC_RATE_LIMIT)
    return c.json({ error: "Unavailable" }, 503);
  const event = z
    .object({ slug: z.string().max(80), action: z.enum(["visit", "save"]) })
    .strict()
    .safeParse(await c.req.json().catch(() => null));
  if (!event.success || !bySlug.has(event.data.slug))
    return c.json(invalid, 400);
  const save = Number(event.data.action === "save");
  await c.env.DB.prepare(
    "INSERT INTO discover_engagement(day,slug,saves,visits) VALUES(?,?,?,?) ON CONFLICT(day,slug) DO UPDATE SET saves=saves+excluded.saves,visits=visits+excluded.visits",
  )
    .bind(day(), event.data.slug, save, 1 - save)
    .run();
  return c.json({ recorded: true });
});
discovery.get("/trending", async (c) => {
  const days = Number(c.req.query("days") ?? 7);
  if (![1, 7, 30].includes(days)) return c.json(invalid, 400);
  if (!c.env.DB) return c.json({ error: "Unavailable" }, 503);
  const rows = await c.env.DB.prepare(
    "SELECT slug,SUM(saves)*2+SUM(visits) AS score FROM discover_engagement WHERE day>=? GROUP BY slug ORDER BY score DESC, slug LIMIT 100",
  )
    .bind(day() - days + 1)
    .all<{ slug: string; score: number }>();
  c.header("Cache-Control", "public, max-age=120");
  return c.json(rows.results.filter((row) => bySlug.has(row.slug)));
});
discoveryAdmin.get("/", async (c) => {
  const requests = await c.env.DB.prepare(
    "SELECT * FROM discover_requests ORDER BY status='pending' DESC,created DESC LIMIT 100",
  ).all();
  const decisions = await c.env.DB.prepare(
    "SELECT slug,status FROM discover_decisions",
  ).all();
  return c.json({ requests: requests.results, decisions: decisions.results });
});
discoveryAdmin.post("/", async (c) => {
  const review = z
    .discriminatedUnion("kind", [
      z.object({
        kind: z.literal("request"),
        id: z.string().uuid(),
        status: z.enum(["accepted", "rejected"]),
      }),
      z.object({
        kind: z.literal("site"),
        id: z.string().max(80),
        status: z.enum(["approved", "hold"]),
      }),
    ])
    .safeParse(await c.req.json().catch(() => null));
  if (!review.success) return c.json(invalid, 400);
  const { kind, id, status } = review.data;
  if (kind === "site" && !bySlug.has(id)) return c.json(invalid, 404);
  const statement =
    kind === "site"
      ? c.env.DB.prepare(
          "INSERT INTO discover_decisions VALUES(?,?,?) ON CONFLICT(slug) DO UPDATE SET status=excluded.status,updated=excluded.updated",
        ).bind(id, status, Date.now())
      : c.env.DB.prepare(
          "UPDATE discover_requests SET status=? WHERE id=? AND status='pending'",
        ).bind(status, id);
  const [result] = await c.env.DB.batch([
    statement,
    c.env.DB.prepare("INSERT INTO audit_log VALUES (?,?,?,?,?)").bind(
      crypto.randomUUID(),
      "operator",
      "discover." + status,
      id,
      Date.now(),
    ),
  ]);
  return result?.meta.changes ? c.json({ status }) : c.json(invalid, 409);
});
