import { search, guide, repository } from "@utilora/tool-registry/opensource";
import type { Bindings } from "./index.ts";
import { Hono } from "hono";
import { z } from "zod";
import {
  normalize,
  slug,
  sources,
  type Repo,
} from "@utilora/tool-registry/opensource/model";
const day = 86400000;
export function publicName(url: string) {
  const match = /^https:\/\/github\.com\/([^?#%]+?)\/?$/i.exec(url);
  return match && slug.test(match[1]!) ? match[1] : undefined;
}
export const repositoryAdmin = new Hono<{ Bindings: Bindings }>();
repositoryAdmin.get("/", async (c) => {
  const db = c.env.DB;
  const jobs = await db
    .prepare("SELECT * FROM os_jobs ORDER BY due DESC LIMIT 30")
    .all();
  const rows = await db
    .prepare(
      "SELECT id,name,status,stars,stale FROM os_repositories ORDER BY stale DESC,status='review' DESC,refreshed DESC LIMIT 50",
    )
    .all();
  const stats = await db
    .prepare(
      "SELECT count(*) total,sum(stale) stale,(SELECT SUM(calls) FROM os_jobs) calls,(SELECT count(*) FROM os_snapshots) snapshots FROM os_repositories",
    )
    .first();
  return c.json({
    jobs: jobs.results,
    rows: rows.results,
    stats,
    configured: !!c.env.TEMPLATE_IMPORT_QUEUE && c.env.OS_ENABLED === "1",
  });
});
repositoryAdmin.post("/", async (c) => {
  const parsed = z
    .union([
      z.object({ url: z.string().max(180) }),
      z.object({
        id: z.number().int().positive(),
        status: z.enum(["published", "hidden", "review"]),
      }),
    ])
    .safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) return c.json({ error: "Invalid request" }, 400);
  const v = parsed.data,
    db = c.env.DB;
  if ("url" in v) {
    const name = publicName(v.url);
    if (!name) return c.json({ error: "Use a GitHub repository URL" }, 400);
    if (!c.env.TEMPLATE_IMPORT_QUEUE || c.env.OS_ENABLED !== "1")
      return c.json({ error: "Queue disabled" }, 503);
    const id = crypto.randomUUID();
    await db
      .prepare("INSERT INTO os_jobs(id,target,due) VALUES(?,?,?)")
      .bind(id, name, Date.now())
      .run();
    await c.env.TEMPLATE_IMPORT_QUEUE.send({ type: "os", id });
    return c.json({ id }, 202);
  }
  await db.batch([
    db
      .prepare("UPDATE os_repositories SET status=? WHERE id=?")
      .bind(v.status, v.id),
    db
      .prepare(
        "INSERT INTO audit_log(id,actor,action,target,created_at) VALUES (?,?,?,?,?)",
      )
      .bind(
        crypto.randomUUID(),
        "operator",
        "repository." + v.status,
        String(v.id),
        Date.now(),
      ),
  ]);
  return c.json({ ok: true });
});
export async function scheduleRepositories(env: Bindings) {
  if (!env.TEMPLATE_IMPORT_QUEUE || env.OS_ENABLED !== "1") return;
  const db = env.DB,
    now = Date.now(),
    tick = Math.floor(now / 900000);
  const topic = sources[tick % sources.length]!;
  const band = [
    "stars:10..499",
    "stars:500..5000",
    "stars:>5000",
    "created:>" + new Date(now - 90 * day).toISOString().slice(0, 10),
  ][Math.floor(tick / sources.length) % 4];
  const job = "topic:" + topic + " " + band;
  await db.batch([
    db
      .prepare("DELETE FROM os_snapshots WHERE day<?")
      .bind(Math.floor(now / day) - 400),
    db
      .prepare(
        "UPDATE os_jobs SET state='pending' WHERE state='running' AND due<?",
      )
      .bind(now),
    db
      .prepare(
        "INSERT INTO os_jobs(id,target,due) VALUES(?,?,?) ON CONFLICT(id) DO UPDATE SET target=excluded.target,due=excluded.due,state='pending',page=1,attempts=0 WHERE state IN ('done','failed')",
      )
      .bind("discover:" + (tick % (sources.length * 4)), job, now),
    db
      .prepare(
        "INSERT INTO os_jobs(id,target,due) SELECT 'refresh:'||id,'id:'||id,? FROM os_repositories WHERE status='published' AND due<=? ORDER BY due LIMIT 6 ON CONFLICT(id) DO UPDATE SET due=excluded.due,state='pending',attempts=0 WHERE state='done'",
      )
      .bind(now, now),
  ]);
  const pending = await db
    .prepare(
      "SELECT id FROM os_jobs WHERE state='pending' AND due<=? ORDER BY due LIMIT 10",
    )
    .bind(now)
    .all<{ id: string }>();
  for (const { id } of pending.results)
    await env.TEMPLATE_IMPORT_QUEUE.send({ type: "os", id });
}
export async function processRepository(env: Bindings, id: string) {
  if (env.OS_ENABLED !== "1") return;
  const db = env.DB,
    now = Date.now();
  const job = await db
    .prepare(
      "UPDATE os_jobs SET state='running',due=?,attempts=attempts+1 WHERE id=? AND state='pending' AND due<=? RETURNING target,page,attempts",
    )
    .bind(now + 300000, id, now)
    .first<{ target: string; page: number; attempts: number }>();
  if (!job) return;
  const { target, page } = job;
  const topic = /^topic:([a-z0-9-]+) /.exec(target)?.[1];
  const repoId = /^id:(\d+)$/.exec(target)?.[1];
  const old = repoId
    ? await db
        .prepare("SELECT etag,metadata FROM os_repositories WHERE id=?")
        .bind(Number(repoId))
        .first<{ metadata: string; etag: string | null }>()
    : null;
  const path = topic
    ? "/search/repositories?per_page=20&page=" +
      page +
      "&q=" +
      encodeURIComponent(target + " is:public archived:false")
    : repoId
      ? "/repositories/" + repoId
      : slug.test(target)
        ? "/repos/" + target
        : null;
  if (!path) throw Error("Invalid job");
  const headers = new Headers({
    "User-Agent": "Utilora-discovery",
    Accept: "application/vnd.github+json",
  });
  if (env.GITHUB_TOKEN)
    headers.set("Authorization", "Bearer " + env.GITHUB_TOKEN);
  if (old?.etag) headers.set("If-None-Match", old.etag);
  const res = await fetch("https://api.github.com" + path, {
    headers,
    redirect: "manual",
    signal: AbortSignal.timeout(15000),
  }).catch(() => null);
  if (!res) {
    await db
      .prepare(
        "UPDATE os_jobs SET state=?,due=?,calls=calls+1,last_http=NULL WHERE id=?",
      )
      .bind(
        job.attempts >= 6 ? "failed" : "pending",
        now + 60000 * 2 ** Math.min(6, job.attempts),
        id,
      )
      .run();
    return;
  }
  const remaining = res.headers.get("x-ratelimit-remaining");
  const statements: D1PreparedStatement[] = [];
  let state = "done",
    next = now,
    advance = 0;
  if (res.ok || (res.status === 304 && old)) {
    const body = res.ok ? await res.json() : null;
    const items = topic
      ? z.object({ items: z.array(z.unknown()).max(20) }).parse(body).items
      : [body];
    const rows: Repo[] = items.flatMap((item) => {
      const r = normalize(item, topic ?? "", now);
      return r ? [r] : [];
    });
    if (res.status === 304 && old) rows.push(JSON.parse(old.metadata));
    if (!topic && !rows.length) state = "failed";
    for (const r of rows) {
      const existing = repository(r.name);
      if (
        existing?.id === r.id &&
        existing.pushed === r.pushed &&
        existing.details
      ) {
        r.details = existing.details;
        const artifact = guide(r);
        if (artifact && env.OS_ARTIFACTS && res.status !== 304) {
          const key =
            "opensource/" +
            r.id +
            "/" +
            artifact.sha +
            "/v" +
            artifact.version +
            ".json";
          if (!(await env.OS_ARTIFACTS.head(key)))
            await env.OS_ARTIFACTS.put(key, JSON.stringify(artifact), {
              httpMetadata: { contentType: "application/json" },
            });
        }
      }
      const current = JSON.stringify({
        ...r,
        history: [{ at: now, stars: r.stars, forks: r.forks }],
      });
      const due = now + (r.stars >= 1000 ? day / 2 : day * 3);
      statements.push(
        db
          .prepare(
            `INSERT INTO os_repositories(id,name,metadata,stars,refreshed,due,etag) VALUES(?,?,?,?,?,?,?)
ON CONFLICT(id) DO UPDATE SET name=excluded.name,stars=excluded.stars,refreshed=excluded.refreshed,due=excluded.due,etag=excluded.etag,
stale=CASE WHEN json_extract(os_repositories.metadata,'$.pushed')!=json_extract(excluded.metadata,'$.pushed') THEN 1 ELSE stale END,metadata=excluded.metadata WHERE excluded.refreshed>=os_repositories.refreshed`,
          )
          .bind(
            r.id,
            r.name,
            current,
            r.stars,
            now,
            due,
            topic ? null : (res.headers.get("etag") ?? old?.etag ?? null),
          ),
        db
          .prepare("INSERT OR IGNORE INTO os_snapshots VALUES(?,?,?,?,?)")
          .bind(r.id, Math.floor(now / day), now, r.stars, r.forks),
        db
          .prepare(
            "INSERT OR IGNORE INTO os_categories SELECT ?,value FROM json_each(?)",
          )
          .bind(r.id, JSON.stringify(r.categories)),
      );
    }
    if (
      topic &&
      items.length === 20 &&
      page < 50 &&
      res.headers.get("link")?.includes('rel="next"')
    ) {
      advance = 1;
      state = "pending";
    }
  } else {
    state =
      job.attempts < 6 && [403, 429, 500, 502, 503, 504].includes(res.status)
        ? "pending"
        : "failed";
    next = Math.max(
      now + 60000 * 2 ** Math.min(6, job.attempts),
      now + Number(res.headers.get("retry-after")) * 1000,
      Number(res.headers.get("x-ratelimit-reset")) * 1000,
    );
  }
  statements.push(
    db
      .prepare(
        "UPDATE os_jobs SET state=?,due=?,last_http=?,remaining=?,calls=calls+1,page=page+?,attempts=CASE WHEN ?=1 THEN 0 ELSE attempts END WHERE id=?",
      )
      .bind(state, next, res.status, remaining, advance, advance, id),
  );
  await db.batch(statements);
}

// Read-through cache for the first page of the three public windows only.
// Recheck publication state on hits. Arbitrary search text is never a cache key.
export async function liveTrends(env: Bindings, days: 1 | 7 | 30) {
  const key = "os:trend:v1:" + days;
  const ids = await env.OS_CACHE?.get<number[]>(key, "json");
  const now = Date.now();
  const candidates =
    Array.isArray(ids) && ids.length > 0
      ? "AND r.id IN (SELECT value FROM json_each(?))"
      : "AND ? IS NOT NULL";
  const rows = await env.DB.prepare(
    `SELECT r.metadata,b.at AS beforeAt,b.stars AS beforeStars,b.forks AS beforeForks,e.at AS endAt,e.stars AS endStars,e.forks AS endForks
FROM os_repositories r JOIN os_snapshots e ON e.repo=r.id
AND e.day=(SELECT max(day) FROM os_snapshots WHERE repo=r.id)
JOIN os_snapshots b ON b.repo=r.id AND b.day BETWEEN e.day-?-1 AND e.day-?
WHERE r.status='published' AND e.at>=? AND (e.at-b.at) BETWEEN ? AND ? ${candidates}
ORDER BY (e.stars-b.stars) DESC LIMIT 500`,
  )
    .bind(
      days,
      days,
      now - day * 1.5,
      days * day,
      (days + 0.5) * day,
      JSON.stringify(ids ?? []),
    )
    .all<{
      metadata: string;
      beforeAt: number;
      beforeStars: number;
      beforeForks: number;
      endAt: number;
      endStars: number;
      endForks: number;
    }>();
  const list = rows.results.map((x) => {
    const r: Repo = JSON.parse(x.metadata);
    r.history = [
      { at: x.beforeAt, stars: x.beforeStars, forks: x.beforeForks },
      { at: x.endAt, stars: x.endStars, forks: x.endForks },
    ];
    return r;
  });
  const ranked = search({ sort: "trending", days }, list, now);
  if (!ids && ranked.length)
    await env.OS_CACHE?.put(key, JSON.stringify(list.map((r) => r.id)), {
      expirationTtl: 900,
    });
  return {
    total: ranked.length,
    items: ranked.slice(0, 20).map(({ r, delta }) => ({ ...r, delta })),
    insufficientHistory: !list.length,
    candidateLimit: 500,
  };
}
repositoryAdmin.get("/export", async (c) => {
  const cursor = z.coerce
    .number()
    .int()
    .nonnegative()
    .safeParse(c.req.query("after") ?? 0);
  if (!cursor.success) return c.json({ error: "Invalid cursor" }, 400);
  const rows = await c.env.DB.prepare(
    `SELECT id,metadata,stale,
(SELECT json_group_array(json_object('at',at,'stars',stars,'forks',forks)) FROM os_snapshots WHERE repo=r.id) AS history
FROM os_repositories r WHERE status='published' AND id>? ORDER BY id LIMIT 50`,
  )
    .bind(cursor.data)
    .all<{ id: number; metadata: string; stale: number; history: string }>();
  const items = rows.results.map((x) => {
    const r: Repo = JSON.parse(x.metadata);
    r.history = (JSON.parse(x.history) as Repo["history"]).sort(
      (a, b) => a.at - b.at,
    );
    if (x.stale) delete r.details;
    return r;
  });
  c.header("Cache-Control", "private, no-store");
  return c.json({ items, next: items.length === 50 ? items.at(-1)?.id : null });
});
