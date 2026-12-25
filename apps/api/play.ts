// Utilora Play: optional player profiles, unverified leaderboards, reports,
// anonymous daily totals and the operator tools behind them.
import { Hono, type Context } from "hono";
import { deleteCookie, getCookie, setCookie } from "hono/cookie";
import { z } from "zod";
import type { Bindings } from "./index.ts";

type Env = { Bindings: Bindings };
const COOKIE = "utilora_play";
const DAY = 86_400_000;
const slug = z.string().regex(/^[a-z0-9-]{1,60}$/);
export const nickname = z
  .string()
  .trim()
  .regex(/^[\p{L}\p{N} _.-]{3,20}$/u);
export const fail = (
  c: Context,
  status: 400 | 401 | 404 | 409 | 429,
  code: string,
) => c.json({ error: { code } }, status);

export async function body<T>(c: Context, schema: z.ZodType<T>) {
  // A JSON content type cannot be sent cross-site without a preflight.
  if (!c.req.header("Content-Type")?.startsWith("application/json"))
    return null;
  const parsed = schema.safeParse(await c.req.json().catch(() => null));
  return parsed.success ? parsed.data : null;
}
export async function hash(value: string) {
  return Array.from(
    new Uint8Array(
      await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value)),
    ),
    (b) => b.toString(16).padStart(2, "0"),
  ).join("");
}
export async function player<E extends Env>(c: Context<E>) {
  const key = getCookie(c, COOKIE);
  if (!key) return null;
  return c.env.DB.prepare(
    "SELECT id,nickname,public,data,updated FROM play_players WHERE key_hash=?",
  )
    .bind(await hash(key))
    .first<{
      id: string;
      nickname: string;
      public: number;
      data: string;
      updated: number;
    }>();
}
const signIn = (c: Context, key: string) =>
  setCookie(c, COOKIE, key, {
    httpOnly: true,
    sameSite: "Strict",
    secure: new URL(c.req.url).protocol === "https:",
    path: "/",
    maxAge: 34_560_000,
  });
const profile = (p: {
  nickname: string;
  public: number;
  data: string;
  updated: number;
}) => ({
  nickname: p.nickname,
  public: Boolean(p.public),
  data: JSON.parse(p.data) as unknown,
  updated: p.updated,
});

export const play = new Hono<Env>();
play.use("*", async (c, next) => {
  c.header("Cache-Control", "no-store");
  await next();
});

// The key is the only credential: no email, password or other personal data.
export async function createPlayer<E extends Env>(c: Context<E>, name: string) {
  const key = btoa(
    String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32))),
  )
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
  const now = Date.now();
  await c.env.DB.prepare(
    "INSERT INTO play_players(id,key_hash,nickname,created,updated) VALUES (?,?,?,?,?)",
  )
    .bind(crypto.randomUUID(), await hash(key), name, now, now)
    .run();
  signIn(c, key);
  return key;
}
play.post("/players", async (c) => {
  const v = await body(c, z.object({ nickname }));
  if (!v) return fail(c, 400, "INVALID_INPUT");
  const key = await createPlayer(c, v.nickname);
  return c.json({ key, nickname: v.nickname }, 201);
});
play.post("/session", async (c) => {
  const v = await body(
    c,
    z.object({ key: z.string().regex(/^[\w-]{40,64}$/) }),
  );
  if (!v) return fail(c, 400, "INVALID_INPUT");
  const found = await c.env.DB.prepare(
    "SELECT nickname,public,data,updated FROM play_players WHERE key_hash=?",
  )
    .bind(await hash(v.key))
    .first<{
      nickname: string;
      public: number;
      data: string;
      updated: number;
    }>();
  if (!found) return fail(c, 401, "UNKNOWN_KEY");
  signIn(c, v.key);
  return c.json(profile(found));
});
play.post("/signout", (c) => {
  deleteCookie(c, COOKIE, { path: "/" });
  return c.json({ ok: true });
});
play.get("/me", async (c) => {
  const p = await player(c);
  return c.json(p ? { player: profile(p) } : { player: null });
});
play.post("/me", async (c) => {
  const p = await player(c);
  if (!p) return fail(c, 401, "SIGNED_OUT");
  const v = await body(
    c,
    z.object({
      nickname: nickname.optional(),
      public: z.boolean().optional(),
      data: z.record(z.string(), z.unknown()).optional(),
    }),
  );
  if (!v) return fail(c, 400, "INVALID_INPUT");
  const data = v.data ? JSON.stringify(v.data) : p.data;
  if (data.length > 100_000) return fail(c, 400, "SAVE_TOO_LARGE");
  await c.env.DB.prepare(
    "UPDATE play_players SET nickname=?,public=?,data=?,updated=? WHERE id=?",
  )
    .bind(
      v.nickname ?? p.nickname,
      v.public === undefined ? p.public : Number(v.public),
      data,
      Date.now(),
      p.id,
    )
    .run();
  return c.json({ ok: true });
});
play.post("/me/delete", async (c) => {
  const p = await player(c);
  if (!p) return fail(c, 401, "SIGNED_OUT");
  await c.env.DB.batch(
    [
      "DELETE FROM play_scores WHERE player_id=?",
      "DELETE FROM play_runs WHERE player_id=?",
      "DELETE FROM play_players WHERE id=?",
    ].map((sql) => c.env.DB.prepare(sql).bind(p.id)),
  );
  deleteCookie(c, COOKIE, { path: "/" });
  return c.json({ ok: true });
});

// A run is opened when play starts, so the server knows the elapsed time.
play.post("/runs", async (c) => {
  const p = await player(c);
  if (!p) return fail(c, 401, "SIGNED_OUT");
  const v = await body(c, z.object({ slug }));
  if (!v) return fail(c, 400, "INVALID_INPUT");
  const now = Date.now();
  const recent = await c.env.DB.prepare(
    "SELECT COUNT(*) AS n FROM play_runs WHERE player_id=? AND started>?",
  )
    .bind(p.id, now - 60_000)
    .first<{ n: number }>();
  if ((recent?.n ?? 0) >= 20) return fail(c, 429, "RATE_LIMITED");
  const id = crypto.randomUUID();
  await c.env.DB.prepare("INSERT INTO play_runs VALUES (?,?,?,?)")
    .bind(id, p.id, v.slug, now)
    .run();
  return c.json({ run: id }, 201);
});
play.post("/scores", async (c) => {
  const p = await player(c);
  if (!p) return fail(c, 401, "SIGNED_OUT");
  const v = await body(
    c,
    z.object({
      run: z.string().uuid(),
      score: z.number().int().positive().max(100_000_000),
    }),
  );
  if (!v) return fail(c, 400, "INVALID_INPUT");
  const run = await c.env.DB.prepare(
    "SELECT slug,started FROM play_runs WHERE id=? AND player_id=?",
  )
    .bind(v.run, p.id)
    .first<{ slug: string; started: number }>();
  const now = Date.now();
  if (!run || now - run.started > DAY) return fail(c, 404, "UNKNOWN_RUN");
  const seconds = (now - run.started) / 1000;
  if (seconds < 5) return fail(c, 409, "TOO_FAST");
  // Flagged scores stay off the boards until an operator looks at them.
  const flagged = Number(v.score / seconds > 5_000);
  // One row per run; a later, higher score in the same run replaces it.
  await c.env.DB.prepare(
    "INSERT INTO play_scores(run_id,player_id,slug,score,created,flagged) VALUES (?,?,?,?,?,?) ON CONFLICT(run_id) DO UPDATE SET score=MAX(score,excluded.score),flagged=MAX(flagged,excluded.flagged),created=excluded.created",
  )
    .bind(v.run, p.id, run.slug, v.score, now, flagged)
    .run();
  return c.json({ ok: true, verified: false }, 201);
});
play.get("/leaderboards/:slug", async (c) => {
  const id = slug.safeParse(c.req.param("slug"));
  const period = z
    .enum(["day", "week", "month", "all"])
    .safeParse(c.req.query("period") ?? "week");
  if (!id.success || !period.success) return fail(c, 400, "INVALID_INPUT");
  const since = {
    day: Date.now() - DAY,
    week: Date.now() - 7 * DAY,
    month: Date.now() - 30 * DAY,
    all: 0,
  }[period.data];
  const rows = await c.env.DB.prepare(
    "SELECT p.nickname, MAX(s.score) AS score FROM play_scores s JOIN play_players p ON p.id=s.player_id WHERE s.slug=? AND s.created>=? AND s.removed=0 AND s.flagged=0 AND p.public=1 GROUP BY p.id ORDER BY score DESC LIMIT 20",
  )
    .bind(id.data, since)
    .all();
  return c.json({ verified: false, entries: rows.results });
});

play.post("/reports", async (c) => {
  const v = await body(
    c,
    z.object({
      slug,
      reason: z.enum([
        "broken",
        "controls",
        "content",
        "copyright",
        "score",
        "other",
      ]),
      note: z.string().max(1000).default(""),
    }),
  );
  if (!v) return fail(c, 400, "INVALID_INPUT");
  const open = await c.env.DB.prepare(
    "SELECT COUNT(*) AS n FROM play_reports WHERE slug=? AND status='open'",
  )
    .bind(v.slug)
    .first<{ n: number }>();
  if ((open?.n ?? 0) >= 50) return fail(c, 429, "ALREADY_REPORTED");
  await c.env.DB.prepare(
    "INSERT INTO play_reports(id,slug,reason,note,created) VALUES (?,?,?,?,?)",
  )
    .bind(crypto.randomUUID(), v.slug, v.reason, v.note ?? "", Date.now())
    .run();
  return c.json({ ok: true }, 201);
});

play.post("/events", async (c) => {
  const v = await body(
    c,
    z.object({
      slug,
      type: z.enum(["starts", "completes", "failures"]),
      device: z.enum(["phone", "desktop"]),
    }),
  );
  if (!v) return fail(c, 400, "INVALID_INPUT");
  // The column name comes from the closed enum above.
  await c.env.DB.prepare(
    `INSERT INTO play_stats(day,slug,device,${v.type}) VALUES (?,?,?,1) ON CONFLICT(day,slug,device) DO UPDATE SET ${v.type}=${v.type}+1`,
  )
    .bind(Math.floor(Date.now() / DAY), v.slug, v.device)
    .run();
  return c.json({ ok: true });
});
// Real totals only; a game needs a few starts before it can be called popular.
play.get("/popular", async (c) => {
  const rows = await c.env.DB.prepare(
    "SELECT slug, SUM(starts) AS starts FROM play_stats WHERE day>? GROUP BY slug HAVING SUM(starts)>=5 ORDER BY starts DESC LIMIT 16",
  )
    .bind(Math.floor(Date.now() / DAY) - 7)
    .all();
  return c.json({ entries: rows.results });
});
play.get("/config", async (c) => {
  const flags = await c.env.DB.prepare(
    "SELECT slug,hidden,featured FROM play_overrides",
  ).all<{ slug: string; hidden: number; featured: number }>();
  const note = await c.env.DB.prepare(
    "SELECT value FROM play_settings WHERE key='announcement'",
  ).first<{ value: string }>();
  return c.json({
    hidden: flags.results.filter((f) => f.hidden).map((f) => f.slug),
    featured: flags.results.filter((f) => f.featured).map((f) => f.slug),
    announcement: note?.value ?? "",
  });
});

/** Mounted inside the operator router, which has already authenticated. */
export const playAdmin = new Hono<Env>();
const audit = (c: Context<Env>, action: string, target: string) =>
  c.env.DB.prepare("INSERT INTO audit_log VALUES (?,?,?,?,?)")
    .bind(crypto.randomUUID(), "operator", action, target, Date.now())
    .run();

playAdmin.get("/", async (c) => {
  const since = Math.floor(Date.now() / DAY) - 30;
  const all = async (sql: string, ...values: number[]) =>
    (
      await c.env.DB.prepare(sql)
        .bind(...values)
        .all()
    ).results;
  return c.json({
    totals: (
      await all(
        "SELECT COALESCE(SUM(starts),0) AS starts, COALESCE(SUM(completes),0) AS completes, COALESCE(SUM(failures),0) AS failures, (SELECT COUNT(*) FROM play_players) AS players FROM play_stats WHERE day>?",
        since,
      )
    )[0],
    games: await all(
      "SELECT slug, SUM(starts) AS starts, SUM(completes) AS completes, SUM(failures) AS failures FROM play_stats WHERE day>? GROUP BY slug ORDER BY starts DESC LIMIT 25",
      since,
    ),
    devices: await all(
      "SELECT device, SUM(starts) AS starts FROM play_stats WHERE day>? GROUP BY device",
      since,
    ),
    reports: await all(
      "SELECT id,slug,reason,note,created FROM play_reports WHERE status='open' ORDER BY created DESC LIMIT 100",
    ),
    scores: await all(
      "SELECT s.run_id AS run, s.slug, s.score, s.flagged, p.nickname FROM play_scores s JOIN play_players p ON p.id=s.player_id WHERE s.removed=0 ORDER BY s.flagged DESC, s.created DESC LIMIT 50",
    ),
    overrides: await all(
      "SELECT slug,hidden,featured FROM play_overrides WHERE hidden=1 OR featured=1",
    ),
    candidates: await all(
      "SELECT repo,license,stars,status,report FROM play_candidates ORDER BY updated DESC LIMIT 100",
    ),
    announcement:
      (
        (await all(
          "SELECT value FROM play_settings WHERE key='announcement'",
        )) as { value: string }[]
      )[0]?.value ?? "",
  });
});
playAdmin.post("/reports/:id", async (c) => {
  const v = await body(
    c,
    z.object({ status: z.enum(["resolved", "dismissed"]) }),
  );
  if (!v) return fail(c, 400, "INVALID_INPUT");
  await c.env.DB.prepare("UPDATE play_reports SET status=? WHERE id=?")
    .bind(v.status, c.req.param("id"))
    .run();
  await audit(c, `play.report.${v.status}`, c.req.param("id"));
  return c.json({ ok: true });
});
playAdmin.post("/scores/:run", async (c) => {
  const v = await body(c, z.object({ action: z.enum(["remove", "approve"]) }));
  if (!v) return fail(c, 400, "INVALID_INPUT");
  await c.env.DB.prepare(
    v.action === "remove"
      ? "UPDATE play_scores SET removed=1 WHERE run_id=?"
      : "UPDATE play_scores SET flagged=0 WHERE run_id=?",
  )
    .bind(c.req.param("run"))
    .run();
  await audit(c, `play.score.${v.action}`, c.req.param("run"));
  return c.json({ ok: true });
});
playAdmin.post("/overrides", async (c) => {
  const v = await body(
    c,
    z.object({ slug, hidden: z.boolean(), featured: z.boolean() }),
  );
  if (!v) return fail(c, 400, "INVALID_INPUT");
  await c.env.DB.prepare(
    "INSERT INTO play_overrides VALUES (?,?,?,?) ON CONFLICT(slug) DO UPDATE SET hidden=excluded.hidden,featured=excluded.featured,updated=excluded.updated",
  )
    .bind(v.slug, Number(v.hidden), Number(v.featured), Date.now())
    .run();
  await audit(c, "play.override", v.slug);
  return c.json({ ok: true });
});
playAdmin.post("/announcement", async (c) => {
  const v = await body(c, z.object({ text: z.string().max(200) }));
  if (!v) return fail(c, 400, "INVALID_INPUT");
  await c.env.DB.prepare(
    "INSERT INTO play_settings VALUES ('announcement',?) ON CONFLICT(key) DO UPDATE SET value=excluded.value",
  )
    .bind(v.text)
    .run();
  await audit(c, "play.announcement", "announcement");
  return c.json({ ok: true });
});
const candidateStatus = z.enum([
  "discovered",
  "license_review",
  "security_review",
  "approved_for_build",
  "building",
  "build_failed",
  "testing",
  "manual_review",
  "approved",
  "published",
  "archived",
  "rejected",
]);
playAdmin.post("/candidates", async (c) => {
  const v = await body(
    c,
    z.object({
      repo: z.string().regex(/^[\w.-]+\/[\w.-]+$/),
      license: z.string().max(40),
      stars: z.number().int().nonnegative(),
      commit: z.string().regex(/^[0-9a-f]{40}$/),
      status: candidateStatus,
      report: z.record(z.string(), z.unknown()),
    }),
  );
  if (!v) return fail(c, 400, "INVALID_INPUT");
  // A rescan refreshes the report but never overrides an operator's decision.
  await c.env.DB.prepare(
    "INSERT INTO play_candidates VALUES (?,?,?,?,?,?,?) ON CONFLICT(repo) DO UPDATE SET license=excluded.license,stars=excluded.stars,commit_sha=excluded.commit_sha,report=excluded.report,updated=excluded.updated",
  )
    .bind(
      v.repo,
      v.license,
      v.stars,
      v.commit,
      JSON.stringify(v.report),
      v.status,
      Date.now(),
    )
    .run();
  return c.json({ ok: true }, 201);
});
playAdmin.post("/candidates/status", async (c) => {
  const v = await body(
    c,
    z.object({ repo: z.string(), status: candidateStatus }),
  );
  if (!v) return fail(c, 400, "INVALID_INPUT");
  await c.env.DB.prepare(
    "UPDATE play_candidates SET status=?,updated=? WHERE repo=?",
  )
    .bind(v.status, Date.now(), v.repo)
    .run();
  await audit(c, `play.candidate.${v.status}`, v.repo);
  return c.json({ ok: true });
});
