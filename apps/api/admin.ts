import { discoveryAdmin } from "./discovery.ts";
import { repositoryAdmin } from "./repositories.ts";
import { Hono } from "hono";
import { z } from "zod";
import type { Bindings } from "./index.ts";
import { adminMonetization } from "./monetization.ts";
import { adminTemplates } from "./admin-templates.ts";
import { playAdmin } from "./play.ts";
import { dealsAdmin } from "./deals/admin.ts";
import { techAdmin } from "./tech/admin.ts";
const admin = new Hono<{ Bindings: Bindings }>();
async function digest(token: string) {
  return Array.from(
    new Uint8Array(
      await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token)),
    ),
    (b) => b.toString(16).padStart(2, "0"),
  ).join("");
}
admin.use("*", async (c, next) => {
  const expected = c.env.ADMIN_ACCESS_TOKEN;
  const token = c.req.header("Authorization")?.match(/^Bearer (.+)$/)?.[1];
  if (!expected || !token)
    return c.json({ error: { code: "UNAUTHORIZED" } }, 401);
  const [a, b] = await Promise.all([digest(expected), digest(token)]);
  let mismatch = 0;
  for (let i = 0; i < a.length; i++)
    mismatch |= a.charCodeAt(i) ^ b.charCodeAt(i);
  if (mismatch) return c.json({ error: { code: "UNAUTHORIZED" } }, 401);
  await next();
});
admin.route("/monetization", adminMonetization);
admin.route("/repositories", repositoryAdmin);
admin.route("/discover", discoveryAdmin);
admin.route("/templates", adminTemplates);
admin.route("/play", playAdmin);
admin.route("/deals", dealsAdmin);
admin.route("/tech", techAdmin);
admin.post("/accounts", async (c) => {
  const v = z
    .object({
      id: z.string().uuid(),
      dailyLimit: z.number().int().positive().max(100000),
      monthlyLimit: z.number().int().positive().max(1000000),
      minuteLimit: z.number().int().positive().max(1000),
      credits: z.number().int().nonnegative().max(1000000),
    })
    .safeParse(await c.req.json().catch(() => null));
  if (!v.success) return c.json({ error: { code: "INVALID_INPUT" } }, 400);
  const a = v.data;
  await c.env.DB.batch([
    c.env.DB.prepare("INSERT INTO accounts VALUES (?,?,?,?,?)").bind(
      a.id,
      a.dailyLimit,
      a.monthlyLimit,
      a.minuteLimit,
      a.credits,
    ),
    c.env.DB.prepare("INSERT INTO audit_log VALUES (?,?,?,?,?)").bind(
      crypto.randomUUID(),
      "operator",
      "account.create",
      a.id,
      Date.now(),
    ),
  ]);
  return c.json({ id: a.id }, 201);
});
admin.post("/api-keys", async (c) => {
  const v = z
    .object({
      accountId: z.string().uuid(),
      name: z.string().min(1).max(100),
      expiresAt: z.number().int().positive().nullable(),
      scopes: z
        .array(
          z.enum([
            "tools:execute",
            "usage:read",
            "executions:read",
            "files:write",
            "files:read",
            "jobs:write",
            "jobs:read",
          ]),
        )
        .min(1)
        .max(7)
        .default([
          "tools:execute",
          "usage:read",
          "executions:read",
          "files:write",
          "files:read",
          "jobs:write",
          "jobs:read",
        ]),
    })
    .safeParse(await c.req.json().catch(() => null));
  if (!v.success) return c.json({ error: { code: "INVALID_INPUT" } }, 400);
  const a = v.data;
  const account = await c.env.DB.prepare(
    "SELECT daily_limit FROM accounts WHERE id=?",
  )
    .bind(a.accountId)
    .first<{ daily_limit: number }>();
  if (!account) return c.json({ error: { code: "NOT_FOUND" } }, 404);
  const id = crypto.randomUUID(),
    token =
      "ut_" +
      Array.from(crypto.getRandomValues(new Uint8Array(32)), (b) =>
        b.toString(16).padStart(2, "0"),
      ).join("");
  await c.env.DB.batch([
    c.env.DB.prepare(
      "INSERT INTO api_keys(id,account_id,digest,name,scopes,expires_at,revoked_at,daily_limit) VALUES (?,?,?,?,?,?,NULL,?)",
    ).bind(
      id,
      a.accountId,
      await digest(token),
      a.name,
      [...new Set(a.scopes)].join(" "),
      a.expiresAt,
      account.daily_limit,
    ),
    c.env.DB.prepare("INSERT INTO audit_log VALUES (?,?,?,?,?)").bind(
      crypto.randomUUID(),
      "operator",
      "key.create",
      id,
      Date.now(),
    ),
  ]);
  return c.json({ id, token }, 201);
});
admin.get("/api-keys", async (c) =>
  c.json(
    (
      await c.env.DB.prepare(
        "SELECT id,account_id,name,scopes,expires_at,revoked_at,last_used_at FROM api_keys ORDER BY id LIMIT 100",
      ).all()
    ).results,
  ),
);
admin.post("/api-keys/:id/rotate", async (c) => {
  const id = c.req.param("id"),
    nextId = crypto.randomUUID(),
    token =
      "ut_" +
      Array.from(crypto.getRandomValues(new Uint8Array(32)), (b) =>
        b.toString(16).padStart(2, "0"),
      ).join("");
  const now = Date.now();
  const result = await c.env.DB.batch([
    c.env.DB.prepare(
      "INSERT INTO api_keys(id,account_id,digest,name,scopes,expires_at,revoked_at,daily_limit) SELECT ?,account_id,?,name,scopes,expires_at,NULL,daily_limit FROM api_keys WHERE id=? AND revoked_at IS NULL AND (expires_at IS NULL OR expires_at>?)",
    ).bind(nextId, await digest(token), id, now),
    c.env.DB.prepare(
      "UPDATE api_keys SET revoked_at=? WHERE id=? AND revoked_at IS NULL AND EXISTS(SELECT 1 FROM api_keys WHERE id=?)",
    ).bind(now, id, nextId),
    c.env.DB.prepare(
      "INSERT INTO audit_log SELECT ?,?,?,?,? WHERE EXISTS(SELECT 1 FROM api_keys WHERE id=?)",
    ).bind(crypto.randomUUID(), "operator", "key.rotate", id, now, nextId),
  ]);
  if (!result[0]?.meta.changes)
    return c.json({ error: { code: "NOT_FOUND" } }, 404);
  return c.json({ id: nextId, token }, 201);
});
admin.post("/api-keys/:id/revoke", async (c) => {
  const id = c.req.param("id");
  await c.env.DB.batch([
    c.env.DB.prepare(
      "UPDATE api_keys SET revoked_at=? WHERE id=? AND revoked_at IS NULL",
    ).bind(Date.now(), id),
    c.env.DB.prepare("INSERT INTO audit_log VALUES (?,?,?,?,?)").bind(
      crypto.randomUUID(),
      "operator",
      "key.revoke",
      id,
      Date.now(),
    ),
  ]);
  return c.json({ id, revoked: true });
});
admin.get("/feedback", async (c) =>
  c.json(
    (
      await c.env.DB.prepare(
        "SELECT id,message,created_at,reviewed_at FROM feedback ORDER BY created_at DESC LIMIT 100",
      ).all()
    ).results,
  ),
);
admin.post("/feedback/:id/review", async (c) => {
  await c.env.DB.prepare(
    "UPDATE feedback SET reviewed_at=? WHERE id=? AND reviewed_at IS NULL",
  )
    .bind(Date.now(), c.req.param("id"))
    .run();
  return c.json({ reviewed: true });
});
admin.get("/feature-flags", async (c) =>
  c.json(
    (await c.env.DB.prepare("SELECT id,enabled FROM feature_flags").all())
      .results,
  ),
);
admin.post("/feature-flags/:id", async (c) => {
  const id = c.req.param("id");
  const v = z
    .object({ enabled: z.boolean() })
    .safeParse(await c.req.json().catch(() => null));
  if (!v.success || !/^[a-z0-9_-]{1,80}$/.test(id))
    return c.json({ error: { code: "INVALID_INPUT" } }, 400);
  await c.env.DB.batch([
    c.env.DB.prepare(
      "INSERT INTO feature_flags VALUES (?,?) ON CONFLICT(id) DO UPDATE SET enabled=excluded.enabled",
    ).bind(id, v.data.enabled ? 1 : 0),
    c.env.DB.prepare("INSERT INTO audit_log VALUES (?,?,?,?,?)").bind(
      crypto.randomUUID(),
      "operator",
      "flag.update",
      id,
      Date.now(),
    ),
  ]);
  return c.json({ id, enabled: v.data.enabled });
});
admin.get("/processing", async (c) => {
  const files = await c.env.DB.prepare(
    "SELECT COUNT(*) AS count FROM temporary_files WHERE expires_at>?",
  )
    .bind(Date.now())
    .first<{ count: number }>();
  const jobs = await c.env.DB.prepare(
    "SELECT state, COUNT(*) AS count FROM processing_jobs GROUP BY state",
  ).all<{ state: string; count: number }>();
  return c.json({
    files: { active: files?.count ?? 0 },
    jobs: (jobs.results ?? []).map((row) => ({
      state: row.state,
      count: row.count,
    })),
    storageConfigured: Boolean(c.env.FILES),
  });
});
export default admin;
