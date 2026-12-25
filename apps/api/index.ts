import {
  liveTrends,
  scheduleRepositories,
  processRepository,
} from "./repositories.ts";
import { operations, discover } from "@utilora/tool-registry/opensource";
import {
  searchTemplates,
  templateSchema,
} from "@utilora/tool-registry/templates";
import {
  findGradients,
  getGradient,
  gradientSearch,
} from "@utilora/tool-registry/gradients/server";
import {
  designSearch,
  findDesign,
  getDesign,
  httpReader,
} from "@utilora/tool-registry/design/server";
import {
  findHome,
  getHome,
  homeReader,
  homeSearch,
} from "@utilora/tool-registry/home/server";
import { discovery } from "./discovery.ts";
import admin from "./admin.ts";
import { play } from "./play.ts";
import { deals } from "./deals/index.ts";
import { queueStep, runDeals } from "./deals/jobs.ts";
import { notify } from "./deals/notify.ts";
import { tech } from "./tech/index.ts";
import { runTech } from "./tech/jobs.ts";
import {
  collectAnalyticsResponse,
  loadManagedMonetizationConfig,
  publicMonetizationConfigResponse,
} from "./monetization.ts";
import { drizzle } from "drizzle-orm/d1";
import { eq } from "drizzle-orm";
import { featureFlags } from "./schema.ts";
import { Hono, type Context } from "hono";
import { cors } from "hono/cors";
import { secureHeaders } from "hono/secure-headers";
import { bodyLimit } from "hono/body-limit";
import { z } from "zod";
import {
  categories,
  registry,
  metadata,
  getTool,
  searchTools,
} from "@utilora/tool-registry";
import { execute } from "@utilora/tool-runtime";
import { detectFileFormat, sanitizeFilename } from "@utilora/file-core";
export type Bindings = {
  DB: D1Database;
  OS_ENABLED?: string;
  GITHUB_TOKEN?: string;
  OS_CACHE?: KVNamespace;
  OS_ARTIFACTS?: R2Bucket;
  FILES?: R2Bucket;
  WEB_ORIGIN?: string;
  ADMIN_ACCESS_TOKEN?: string;
  PUBLIC_RATE_LIMIT?: {
    limit(options: { key: string }): Promise<{ success: boolean }>;
  };
  FEEDBACK_RATE_LIMIT?: {
    limit(options: { key: string }): Promise<{ success: boolean }>;
  };
  MONETIZATION_ENVIRONMENT?: string;
  ADSENSE_PUBLISHER_ID?: string;
  ADSENSE_OAUTH_CLIENT_ID?: string;
  ADSENSE_OAUTH_CLIENT_SECRET?: string;
  ADSENSE_REFRESH_TOKEN?: string;
  /** Optional R2 storage for approved template sources, definitions and previews. */
  TEMPLATE_FILES?: {
    list(options?: { limit?: number; cursor?: string }): Promise<{
      objects?: { key: string; size?: number }[];
      truncated?: boolean;
      cursor?: string;
    }>;
    delete(key: string | string[]): Promise<void>;
  };
  /** Optional Cloudflare Queue producer for source checks and import orchestration. */
  TEMPLATE_IMPORT_QUEUE?: { send(message: unknown): Promise<void> };
  /** Optional queue for deal sources. Without it the timer does the work. */
  DEALS_QUEUE?: {
    send(message: unknown, options?: { delaySeconds?: number }): Promise<void>;
  };
  /** Optional R2 bucket for images uploaded by merchants. */
  DEAL_IMAGES?: R2Bucket;
  /** Optional Cloudflare email binding. Without it no email is ever offered. */
  EMAIL?: {
    send(message: {
      from: string;
      to: string;
      subject: string;
      text: string;
      html: string;
      headers?: Record<string, string>;
    }): Promise<unknown>;
  };
  DEALS_EMAIL_FROM?: string;
  TURNSTILE_SECRET?: string;
  TURNSTILE_SITE_KEY?: string;
};
type Key = {
  id: string;
  account_id: string;
  scopes: string;
  daily_limit: number;
};
type Env = { Bindings: Bindings; Variables: { key: Key } };
export const app = new Hono<Env>();
app.use("*", secureHeaders());
app.use("/api/*", async (c, next) => {
  const isFeedback = c.req.path === "/api/v1/feedback";
  const limiter = isFeedback
    ? c.env.FEEDBACK_RATE_LIMIT
    : c.env.PUBLIC_RATE_LIMIT;
  // The website reads public deal pages for all its visitors through a private
  // binding. That host name cannot be reached from outside. Requests it passes
  // on for a browser carry that browser's address and count as usual, except
  // pictures: one page shows dozens of them.
  const internal =
    c.req.method === "GET" &&
    (!c.req.header("CF-Connecting-IP") ||
      c.req.path.startsWith("/api/v1/deals/img/")) &&
    /^\/api\/v1\/(?:deals\/(?!member|merchant-portal|staff)|tech\/(?!member))/.test(
      c.req.path,
    ) &&
    new URL(c.req.url).hostname === "utilora-api.internal";
  if (limiter && !internal) {
    const ip = c.req.header("CF-Connecting-IP") ?? "local";
    const hash = Array.from(
      new Uint8Array(
        await crypto.subtle.digest("SHA-256", new TextEncoder().encode(ip)),
      ),
      (v) => v.toString(16).padStart(2, "0"),
    ).join("");
    if (!(await limiter.limit({ key: hash })).success)
      return c.json({ error: { code: "RATE_LIMITED" } }, 429);
  }
  await next();
});
app.use("*", async (c, next) => {
  c.header("X-Request-ID", crypto.randomUUID());
  await next();
});
app.use("/api/*", async (c, next) =>
  cors({
    origin: c.env.WEB_ORIGIN ?? "http://localhost:3000",
    allowHeaders: ["Content-Type", "Authorization", "Idempotency-Key"],
    allowMethods: ["GET", "POST", "OPTIONS"],
  })(c, next),
);
app.use("*", async (c, next) => {
  const limit = c.req.path.startsWith("/api/v1/files") ? 16_500_000 : 4_000_000;
  return bodyLimit({
    maxSize: limit,
    onError: (ctx) =>
      ctx.json(
        { error: { code: "INPUT_LIMIT", message: "Request too large" } },
        413,
      ),
  })(c, next);
});
app.onError((_e, c) =>
  c.json({ error: { code: "INTERNAL_ERROR", message: "Request failed" } }, 500),
);
app.route("/api/v1/admin", admin);
app.route("/api/v1/discover", discovery);
app.route("/api/v1/play", play);
app.route("/api/v1/deals", deals);
app.route("/api/v1/tech", tech);
app.get("/health", (c) => c.json({ status: "ok" }));
app.get("/api/v1/status", (c) => c.json({ version: "1", status: "available" }));
app.get("/api/v1/categories", (c) =>
  c.json(categories.filter((x) => x.published)),
);
for (const op of operations)
  app.post("/api/v1/repositories/" + op, async (c) => {
    const body: unknown = await c.req.json().catch(() => null);
    if (op === "get_trending_repositories" && c.env.OS_ENABLED === "1") {
      const query = z
        .object({
          days: z.union([z.literal(1), z.literal(7), z.literal(30)]).default(7),
        })
        .strict()
        .safeParse(body);
      if (query.success)
        return c.json(await liveTrends(c.env, query.data.days));
    }
    const result = discover(op, body);
    return result === undefined
      ? c.json({ error: { code: "INVALID_INPUT_OR_NOT_FOUND" } }, 400)
      : c.json(result);
  });
app.get("/api/v1/gradients", (c) => {
  const parsed = gradientSearch.safeParse(c.req.query());
  return parsed.success
    ? c.json(findGradients(parsed.data))
    : c.json({ error: { code: "INVALID_INPUT" } }, 400);
});
app.get("/api/v1/gradients/:id", (c) => {
  const gradient = getGradient(c.req.param("id"));
  return gradient
    ? c.json(gradient)
    : c.json({ error: { code: "NOT_FOUND" } }, 404);
});
app.get("/api/v1/design", async (c) => {
  const parsed = designSearch.safeParse(c.req.query());
  if (!parsed.success) return c.json({ error: { code: "INVALID_INPUT" } }, 400);
  if (!c.env.WEB_ORIGIN)
    return c.json({ error: { code: "DESIGN_LIBRARY_NOT_CONFIGURED" } }, 503);
  try {
    return c.json(await findDesign(parsed.data, httpReader(c.env.WEB_ORIGIN)));
  } catch {
    return c.json({ error: { code: "DESIGN_LIBRARY_UNAVAILABLE" } }, 503);
  }
});
app.get("/api/v1/design/:category/:id{.+}", async (c) => {
  if (!c.env.WEB_ORIGIN)
    return c.json({ error: { code: "DESIGN_LIBRARY_NOT_CONFIGURED" } }, 503);
  try {
    const found = await getDesign(
      c.req.param("category"),
      c.req.param("id"),
      httpReader(c.env.WEB_ORIGIN),
    );
    return found
      ? c.json(found)
      : c.json({ error: { code: "NOT_FOUND" } }, 404);
  } catch {
    return c.json({ error: { code: "DESIGN_LIBRARY_UNAVAILABLE" } }, 503);
  }
});
app.get("/api/v1/home", async (c) => {
  const parsed = homeSearch.safeParse(c.req.query());
  if (!parsed.success) return c.json({ error: { code: "INVALID_INPUT" } }, 400);
  if (!c.env.WEB_ORIGIN)
    return c.json({ error: { code: "HOME_LIBRARY_NOT_CONFIGURED" } }, 503);
  try {
    return c.json(await findHome(parsed.data, homeReader(c.env.WEB_ORIGIN)));
  } catch {
    return c.json({ error: { code: "HOME_LIBRARY_UNAVAILABLE" } }, 503);
  }
});
app.get("/api/v1/home/:category/:id", async (c) => {
  if (!c.env.WEB_ORIGIN)
    return c.json({ error: { code: "HOME_LIBRARY_NOT_CONFIGURED" } }, 503);
  try {
    const found = await getHome(
      c.req.param("category"),
      c.req.param("id"),
      homeReader(c.env.WEB_ORIGIN),
    );
    return found
      ? c.json(found)
      : c.json({ error: { code: "NOT_FOUND" } }, 404);
  } catch {
    return c.json({ error: { code: "HOME_LIBRARY_UNAVAILABLE" } }, 503);
  }
});
app.get("/api/v1/templates", (c) => c.json(searchTemplates("")));
app.post("/api/v1/templates/search", async (c) => {
  const parsed = z
    .object({ query: z.string().max(200) })
    .strict()
    .safeParse(await c.req.json().catch(() => null));
  return parsed.success
    ? c.json(searchTemplates(parsed.data.query))
    : c.json({ error: { code: "INVALID_INPUT" } }, 400);
});
app.get("/api/v1/templates/:id", (c) => {
  const schema = templateSchema(c.req.param("id"));
  return schema
    ? c.json(schema)
    : c.json({ error: { code: "NOT_FOUND" } }, 404);
});
const apiTools = registry.filter((t) => t.platforms.includes("api"));
app.get("/api/v1/tools", (c) => c.json(apiTools.map(metadata)));
app.get("/api/v1/tools/:id", (c) => {
  const t = getTool(c.req.param("id"));
  return t && t.platforms.includes("api")
    ? c.json(metadata(t))
    : c.json({ error: { code: "NOT_FOUND" } }, 404);
});
app.post("/api/v1/tools/search", async (c) => {
  const p = z
    .object({ query: z.string().max(200) })
    .safeParse(await c.req.json().catch(() => null));
  return p.success
    ? c.json(searchTools(p.data.query, "api").map(metadata))
    : c.json({ error: { code: "INVALID_INPUT" } }, 400);
});
app.get("/api/v1/openapi.json", (c) =>
  c.json({
    openapi: "3.1.0",
    info: { title: "Utilora API", version: "1.0.0" },
    components: {
      securitySchemes: { bearer: { type: "http", scheme: "bearer" } },
      schemas: Object.fromEntries(
        apiTools.map((t) => [t.id, metadata(t).inputSchema]),
      ),
    },
    paths: Object.fromEntries(
      apiTools.map((t) => [
        `/api/v1/tools/${t.id}/execute`,
        {
          post: {
            operationId: t.id,
            description: t.description,
            security: [{ bearer: [] }],
            requestBody: {
              required: true,
              content: {
                "application/json": { schema: metadata(t).inputSchema },
              },
            },
            responses: { 200: { description: "Execution result" } },
          },
        },
      ]),
    ),
  }),
);
async function auth(c: Context<Env>, next: () => Promise<void>) {
  const token = c.req
    .header("Authorization")
    ?.match(/^Bearer (ut_[A-Za-z0-9_-]{40,128})$/)?.[1];
  if (!token || !c.env.DB)
    return c.json({ error: { code: "UNAUTHORIZED" } }, 401);
  const digest = Array.from(
    new Uint8Array(
      await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token)),
    ),
    (b) => b.toString(16).padStart(2, "0"),
  ).join("");
  const key = await c.env.DB.prepare(
    "SELECT id,account_id,scopes,daily_limit FROM api_keys WHERE digest=? AND revoked_at IS NULL AND (expires_at IS NULL OR expires_at>?)",
  )
    .bind(digest, Date.now())
    .first<Key>();
  if (!key) return c.json({ error: { code: "UNAUTHORIZED" } }, 401);
  await c.env.DB.prepare(
    "UPDATE api_keys SET last_used_at=? WHERE id=? AND (last_used_at IS NULL OR last_used_at<?)",
  )
    .bind(Date.now(), key.id, Date.now() - 3600000)
    .run();
  c.set("key", key);
  await next();
}
app.use("/api/v1/tools/:id/execute", auth);
app.use("/api/v1/usage", auth);
app.use("/api/v1/auth/status", auth);
app.get("/api/v1/auth/status", (c) =>
  c.get("key").scopes.split(" ").includes("tools:execute")
    ? c.json({ authorized: true })
    : c.json({ error: { code: "FORBIDDEN" } }, 403),
);
app.use("/api/v1/executions/:id", auth);
app.post("/api/v1/tools/:id/execute", async (c) => {
  const key = c.get("key");
  if (!key.scopes.split(" ").includes("tools:execute"))
    return c.json({ error: { code: "FORBIDDEN" } }, 403);
  const t = getTool(c.req.param("id"));
  if (!t || !t.platforms.includes("api"))
    return c.json({ error: { code: "NOT_FOUND" } }, 404);
  const flag = await drizzle(c.env.DB)
    .select({ enabled: featureFlags.enabled })
    .from(featureFlags)
    .where(eq(featureFlags.id, `tool_${t.id}`))
    .get();
  if (flag?.enabled === 0)
    return c.json({ error: { code: "UNAVAILABLE" } }, 503);
  const idempotency = c.req.header("Idempotency-Key") ?? null;
  if (idempotency && !/^[A-Za-z0-9_-]{1,100}$/.test(idempotency))
    return c.json({ error: { code: "INVALID_IDEMPOTENCY_KEY" } }, 400);
  const prior = async () =>
    idempotency
      ? c.env.DB.prepare(
          "SELECT id,state FROM reservations WHERE account_id=? AND idempotency_key=?",
        )
          .bind(key.account_id, idempotency)
          .first()
      : null;
  const previous = await prior();
  if (previous)
    return c.json(
      { error: { code: "DUPLICATE_EXECUTION" }, execution: previous },
      409,
    );
  const input = await c.req.json().catch(() => null);
  if (!t.input.safeParse(input).success)
    return c.json({ error: { code: "INVALID_INPUT" } }, 400);
  const now = new Date().toISOString(),
    day = now.slice(0, 10),
    reservationId = crypto.randomUUID();
  try {
    await c.env.DB.prepare(
      "INSERT INTO reservations(id,account_id,tool_id,day,month,minute,state,created_at,idempotency_key) VALUES (?,?,?,?,?,?,?,?,?)",
    )
      .bind(
        reservationId,
        key.account_id,
        t.id,
        day,
        now.slice(0, 7),
        now.slice(0, 16),
        "reserved",
        Date.now(),
        idempotency,
      )
      .run();
  } catch (error) {
    const duplicate = await prior();
    if (duplicate)
      return c.json(
        { error: { code: "DUPLICATE_EXECUTION" }, execution: duplicate },
        409,
      );
    if (
      error instanceof Error &&
      /DAILY_LIMIT|MONTHLY_LIMIT|RATE_LIMIT|INSUFFICIENT_CREDITS/.test(
        error.message,
      )
    )
      return c.json({ error: { code: "QUOTA_EXCEEDED" } }, 429);
    throw error;
  }
  const result = await execute(t.id, input, {
    environment: "worker",
    randomUUID: () => reservationId,
    files: c.env.FILES
      ? {
          preferReferences: true,
          readFile: async (fileId: string) => {
            const row = await c
              .env!.DB.prepare(
                "SELECT id,account_id,name,mime,format,size,r2_key,created_at,expires_at FROM temporary_files WHERE id=? AND account_id=? AND expires_at>?",
              )
              .bind(fileId, key.account_id, Date.now())
              .first<FileRow>();
            if (!row)
              throw Object.assign(new Error("File not found or expired."), {
                code: "FILE_UNAVAILABLE",
              });
            const object = await c.env!.FILES!.get(row.r2_key);
            if (!object)
              throw Object.assign(new Error("File content is unavailable."), {
                code: "FILE_UNAVAILABLE",
              });
            return new Uint8Array(await object.arrayBuffer());
          },
          writeFile: async (bytes, meta) => {
            const stored = await storeOwnedFile(c, {
              bytes,
              name: meta.name,
              mime: meta.mime,
            });
            if (!stored)
              throw Object.assign(new Error("Result could not be stored."), {
                code: "STORAGE_NOT_CONFIGURED",
              });
            return {
              fileId: stored.fileId,
              name: stored.name,
              mime: stored.mime,
              size: stored.size,
              format: stored.format,
            };
          },
        }
      : undefined,
  });
  await c.env.DB.batch([
    c.env.DB.prepare(
      "UPDATE reservations SET state=? WHERE id=? AND state=?",
    ).bind(
      result.state === "completed" ? "succeeded" : "failed",
      reservationId,
      "reserved",
    ),
    c.env.DB.prepare(
      "INSERT INTO executions(id,account_id,tool_id,interface,state,duration_ms,created_at) VALUES (?,?,?,?,?,?,?)",
    ).bind(
      result.id,
      key.account_id,
      t.id,
      "api",
      result.state,
      result.durationMs,
      Date.now(),
    ),
  ]);
  return c.json(result, result.state === "completed" ? 200 : 422);
});
app.get("/api/v1/executions/:id", async (c) => {
  if (!c.get("key").scopes.split(" ").includes("executions:read"))
    return c.json({ error: { code: "FORBIDDEN" } }, 403);
  const record = await c.env.DB.prepare(
    "SELECT id,tool_id,state,duration_ms,created_at FROM executions WHERE id=? AND account_id=?",
  )
    .bind(c.req.param("id"), c.get("key").account_id)
    .first();
  return record
    ? c.json(record)
    : c.json({ error: { code: "NOT_FOUND" } }, 404);
});
app.get("/api/v1/usage", async (c) => {
  if (!c.get("key").scopes.split(" ").includes("usage:read"))
    return c.json({ error: { code: "FORBIDDEN" } }, 403);
  return c.json(
    (
      await c.env.DB.prepare(
        "SELECT day,COUNT(*) AS used FROM reservations WHERE account_id=? GROUP BY day ORDER BY day DESC LIMIT 31",
      )
        .bind(c.get("key").account_id)
        .all()
    ).results,
  );
});
/* ---------------------------------------------------------------------------
 * Phase 2 secure file uploads and lightweight remote processing jobs
 * ------------------------------------------------------------------------- */

const MAX_TEMP_FILE_BYTES = 16 * 1024 * 1024;
const TEMP_FILE_TTL_MS = 30 * 60 * 1000;
const JOB_TTL_MS = 60 * 60 * 1000;
const MAX_JOB_INPUT_BYTES = 1_000_000;
const ALLOWED_UPLOAD_FORMATS = new Set([
  "pdf",
  "png",
  "jpeg",
  "webp",
  "gif",
  "bmp",
  "tiff",
  "avif",
  "txt",
  "csv",
  "tsv",
  "json",
  "xml",
  "zip",
  "wav",
  "mp3",
  "ogg",
  "flac",
  "mp4",
  "m4a",
  "mov",
  "avi",
]);

type FileRow = {
  id: string;
  account_id: string;
  name: string;
  mime: string;
  format: string;
  size: number;
  r2_key: string;
  created_at: number;
  expires_at: number;
};

type JobRow = {
  id: string;
  account_id: string;
  tool_id: string;
  state: string;
  progress: number | null;
  result_key: string | null;
  error_code: string | null;
  error_message: string | null;
  created_at: number;
  started_at: number | null;
  finished_at: number | null;
  expires_at: number;
  idempotency_key: string | null;
};

function scopesOf(c: Context<Env>) {
  return new Set(c.get("key").scopes.split(" ").filter(Boolean));
}
function hasScope(c: Context<Env>, scope: string) {
  return scopesOf(c).has(scope);
}
function storageUnavailable(c: Context<Env>) {
  return c.json(
    {
      error: {
        code: "STORAGE_NOT_CONFIGURED",
        message:
          "Remote file storage is not configured on this deployment. Process files locally in the browser or configure the FILES R2 binding.",
      },
    },
    503,
  );
}
function publicJob(row: JobRow) {
  return {
    id: row.id,
    toolId: row.tool_id,
    state: row.state,
    progress: row.progress,
    error: row.error_code
      ? { code: row.error_code, message: row.error_message }
      : null,
    createdAt: row.created_at,
    startedAt: row.started_at,
    finishedAt: row.finished_at,
    expiresAt: row.expires_at,
    resultAvailable: Boolean(row.result_key),
  };
}

async function readOwnedFile(
  c: Context<Env>,
  fileId: string,
): Promise<{ row: FileRow; bytes: Uint8Array } | null> {
  if (!c.env.FILES) return null;
  if (!/^[A-Za-z0-9_-]{8,80}$/.test(fileId)) return null;
  const row = await c.env.DB.prepare(
    "SELECT id,account_id,name,mime,format,size,r2_key,created_at,expires_at FROM temporary_files WHERE id=? AND account_id=? AND expires_at>?",
  )
    .bind(fileId, c.get("key").account_id, Date.now())
    .first<FileRow>();
  if (!row) return null;
  const object = await c.env.FILES.get(row.r2_key);
  if (!object) return null;
  return { row, bytes: new Uint8Array(await object.arrayBuffer()) };
}

async function storeOwnedFile(
  c: Context<Env>,
  input: {
    bytes: Uint8Array;
    name: string;
    mime?: string;
    id?: string;
    ttlMs?: number;
  },
) {
  if (!c.env.FILES) return null;
  const bytes = input.bytes;
  if (bytes.length === 0 || bytes.length > MAX_TEMP_FILE_BYTES) return null;
  const name = sanitizeFilename(input.name || "upload.bin");
  const detected = detectFileFormat({ bytes, name, mime: input.mime });
  const id = input.id ?? crypto.randomUUID();
  const key = `files/${c.get("key").account_id}/${id}`;
  const now = Date.now();
  const expiresAt = now + (input.ttlMs ?? TEMP_FILE_TTL_MS);
  await c.env.FILES.put(key, bytes, {
    httpMetadata: { contentType: detected.mime },
    customMetadata: { owner: c.get("key").account_id, name },
  });
  try {
    await c.env.DB.prepare(
      "INSERT INTO temporary_files(id,account_id,name,mime,format,size,r2_key,created_at,expires_at) VALUES (?,?,?,?,?,?,?,?,?)",
    )
      .bind(
        id,
        c.get("key").account_id,
        name,
        detected.mime,
        detected.format,
        bytes.length,
        key,
        now,
        expiresAt,
      )
      .run();
  } catch (error) {
    await c.env.FILES.delete(key).catch(() => undefined);
    throw error;
  }
  return {
    fileId: id,
    name,
    mime: detected.mime,
    format: detected.format,
    size: bytes.length,
    expiresAt,
  };
}

app.use("/api/v1/files", auth);
app.use("/api/v1/files/*", auth);
app.use("/api/v1/jobs", auth);
app.use("/api/v1/jobs/*", auth);

app.post("/api/v1/files", async (c) => {
  const key = c.get("key");
  if (!hasScope(c, "files:write"))
    return c.json({ error: { code: "FORBIDDEN" } }, 403);
  if (!c.env.FILES) return storageUnavailable(c);
  const declaredLength = Number(c.req.header("content-length") ?? "0");
  if (declaredLength > MAX_TEMP_FILE_BYTES)
    return c.json({ error: { code: "FILE_TOO_LARGE" } }, 413);
  const contentType = (
    c.req.header("content-type") ?? "application/octet-stream"
  )
    .split(";")[0]!
    .trim();
  const rawName =
    c.req.query("name") ?? c.req.header("x-file-name") ?? "upload.bin";
  let name = rawName;
  try {
    name = decodeURIComponent(rawName);
  } catch {
    // Keep the raw header value when it is not URI encoded.
  }
  const bytes = new Uint8Array(await c.req.arrayBuffer());
  if (bytes.length === 0) return c.json({ error: { code: "EMPTY_FILE" } }, 400);
  if (bytes.length > MAX_TEMP_FILE_BYTES)
    return c.json({ error: { code: "FILE_TOO_LARGE" } }, 413);
  const detected = detectFileFormat({ bytes, name, mime: contentType });
  if (!ALLOWED_UPLOAD_FORMATS.has(detected.format))
    return c.json(
      {
        error: {
          code: "UNSUPPORTED_FORMAT",
          message: "This file format is not accepted for processing uploads.",
        },
      },
      415,
    );
  if (detected.declaredMismatch)
    return c.json(
      {
        error: {
          code: "MIME_MISMATCH",
          message:
            "The declared content type does not match the file signature.",
        },
      },
      400,
    );
  const stored = await storeOwnedFile(c, {
    bytes,
    name,
    mime: detected.mime,
  });
  if (!stored) return storageUnavailable(c);
  await c.env.DB.prepare("INSERT INTO audit_log VALUES (?,?,?,?,?)")
    .bind(
      crypto.randomUUID(),
      `key:${key.id}`,
      "file.upload",
      stored.fileId,
      Date.now(),
    )
    .run();
  return c.json(stored, 201);
});

app.get("/api/v1/files/:id", async (c) => {
  if (!hasScope(c, "files:read"))
    return c.json({ error: { code: "FORBIDDEN" } }, 403);
  if (!c.env.FILES) return storageUnavailable(c);
  const owned = await readOwnedFile(c, c.req.param("id"));
  if (!owned) return c.json({ error: { code: "NOT_FOUND" } }, 404);
  return new Response(owned.bytes as unknown as BodyInit, {
    status: 200,
    headers: {
      "Content-Type": owned.row.mime,
      "Content-Length": String(owned.bytes.length),
      "Content-Disposition": `attachment; filename="${owned.row.name.replace(/"/g, "")}"`,
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
});

app.delete("/api/v1/files/:id", async (c) => {
  if (!hasScope(c, "files:write"))
    return c.json({ error: { code: "FORBIDDEN" } }, 403);
  if (!c.env.FILES) return storageUnavailable(c);
  const id = c.req.param("id");
  const row = await c.env.DB.prepare(
    "SELECT id,account_id,name,mime,format,size,r2_key,created_at,expires_at FROM temporary_files WHERE id=? AND account_id=?",
  )
    .bind(id, c.get("key").account_id)
    .first<FileRow>();
  if (!row) return c.json({ error: { code: "NOT_FOUND" } }, 404);
  await c.env.FILES.delete(row.r2_key).catch(() => undefined);
  await c.env.DB.prepare(
    "DELETE FROM temporary_files WHERE id=? AND account_id=?",
  )
    .bind(id, c.get("key").account_id)
    .run();
  return c.json({ deleted: true, id });
});

type JobPayload = {
  toolId: string;
  input: Record<string, unknown>;
};

function validateJobInput(payload: unknown): JobPayload | null {
  if (!payload || typeof payload !== "object") return null;
  const record = payload as { toolId?: unknown; input?: unknown };
  if (
    typeof record.toolId !== "string" ||
    !/^[a-z0-9_]{1,80}$/.test(record.toolId)
  )
    return null;
  const input =
    record.input &&
    typeof record.input === "object" &&
    !Array.isArray(record.input)
      ? (record.input as Record<string, unknown>)
      : {};
  try {
    if (
      new TextEncoder().encode(JSON.stringify(input)).length >
      MAX_JOB_INPUT_BYTES
    )
      return null;
  } catch {
    return null;
  }
  return { toolId: record.toolId, input };
}

async function processJob(
  c: Context<Env>,
  job: JobRow,
  input: Record<string, unknown>,
) {
  const startedAt = Date.now();
  await c.env.DB.prepare(
    "UPDATE processing_jobs SET state='processing', started_at=?, progress=0 WHERE id=? AND state='queued'",
  )
    .bind(startedAt, job.id)
    .run();
  const tool = getTool(job.tool_id);
  if (!tool) {
    await c.env.DB.prepare(
      "UPDATE processing_jobs SET state='failed', error_code='NOT_FOUND', error_message='Tool not found.', finished_at=? WHERE id=?",
    )
      .bind(Date.now(), job.id)
      .run();
    return;
  }
  if (!c.env.FILES) {
    await c.env.DB.prepare(
      "UPDATE processing_jobs SET state='failed', error_code='STORAGE_NOT_CONFIGURED', error_message='Remote storage is not configured.', finished_at=? WHERE id=?",
    )
      .bind(Date.now(), job.id)
      .run();
    return;
  }
  const jobFlag = await drizzle(c.env.DB)
    .select({ enabled: featureFlags.enabled })
    .from(featureFlags)
    .where(eq(featureFlags.id, `tool_${tool.id}`))
    .get();
  if (jobFlag?.enabled === 0) {
    await c.env.DB.prepare(
      "UPDATE processing_jobs SET state='failed', error_code='UNAVAILABLE', error_message='Tool is temporarily unavailable.', finished_at=? WHERE id=?",
    )
      .bind(Date.now(), job.id)
      .run();
    return;
  }
  const accountId = job.account_id;
  const result = await execute(job.tool_id, input, {
    environment: "worker",
    randomUUID: () => crypto.randomUUID(),
    timeoutMs: Math.min(tool.timeoutMs, 15_000),
    files: {
      preferReferences: true,
      readFile: async (fileId: string) => {
        const row = await c
          .env!.DB.prepare(
            "SELECT id,account_id,name,mime,format,size,r2_key,created_at,expires_at FROM temporary_files WHERE id=? AND account_id=? AND expires_at>?",
          )
          .bind(fileId, accountId, Date.now())
          .first<FileRow>();
        if (!row)
          throw Object.assign(new Error("File not found or expired."), {
            code: "FILE_UNAVAILABLE",
          });
        const object = await c.env!.FILES!.get(row.r2_key);
        if (!object)
          throw Object.assign(new Error("File content is unavailable."), {
            code: "FILE_UNAVAILABLE",
          });
        return new Uint8Array(await object.arrayBuffer());
      },
      writeFile: async (bytes, meta) => {
        const id = crypto.randomUUID();
        const key = `jobs/${accountId}/${job.id}/${id}`;
        const name = sanitizeFilename(meta.name);
        const detected = detectFileFormat({ bytes, name, mime: meta.mime });
        await c.env!.FILES!.put(key, bytes, {
          httpMetadata: { contentType: detected.mime },
        });
        const now = Date.now();
        await c
          .env!.DB.prepare(
            "INSERT INTO temporary_files(id,account_id,name,mime,format,size,r2_key,created_at,expires_at) VALUES (?,?,?,?,?,?,?,?,?)",
          )
          .bind(
            id,
            accountId,
            name,
            detected.mime,
            detected.format,
            bytes.length,
            key,
            now,
            now + JOB_TTL_MS,
          )
          .run();
        return {
          fileId: id,
          name,
          mime: detected.mime,
          size: bytes.length,
          format: detected.format,
        };
      },
    },
  });
  const finishedAt = Date.now();
  if (result.state === "completed") {
    const resultKey = `jobs/${accountId}/${job.id}/result.json`;
    await c.env.FILES.put(resultKey, JSON.stringify(result.output), {
      httpMetadata: { contentType: "application/json" },
    });
    await c.env.DB.prepare(
      "UPDATE processing_jobs SET state='completed', progress=1, result_key=?, finished_at=? WHERE id=?",
    )
      .bind(resultKey, finishedAt, job.id)
      .run();
  } else {
    await c.env.DB.prepare(
      "UPDATE processing_jobs SET state=?, error_code=?, error_message=?, finished_at=? WHERE id=?",
    )
      .bind(
        result.state === "cancelled" ? "cancelled" : "failed",
        result.error.code,
        result.error.message,
        finishedAt,
        job.id,
      )
      .run();
  }
}

app.post("/api/v1/jobs", async (c) => {
  if (!hasScope(c, "jobs:write") || !hasScope(c, "tools:execute"))
    return c.json({ error: { code: "FORBIDDEN" } }, 403);
  if (!c.env.FILES) return storageUnavailable(c);
  const payload = validateJobInput(await c.req.json().catch(() => null));
  if (!payload) return c.json({ error: { code: "INVALID_INPUT" } }, 400);
  const tool = getTool(payload.toolId);
  if (
    !tool ||
    !tool.platforms.includes("api") ||
    !tool.environments.includes("worker")
  )
    return c.json({ error: { code: "NOT_FOUND" } }, 404);
  if (
    tool.processing?.complexity === "heavy" ||
    tool.processing?.workerCompatible === false
  ) {
    return c.json(
      {
        error: {
          code: "UNSUPPORTED_JOB",
          message:
            "This tool requires dedicated remote compute rather than a Worker job.",
        },
      },
      422,
    );
  }
  if (
    tool.processing?.maxFileBytes &&
    tool.processing.maxFileBytes > MAX_TEMP_FILE_BYTES
  )
    return c.json({ error: { code: "UNSUPPORTED_JOB" } }, 422);
  const jobFlag = await drizzle(c.env.DB)
    .select({ enabled: featureFlags.enabled })
    .from(featureFlags)
    .where(eq(featureFlags.id, `tool_${tool.id}`))
    .get();
  if (jobFlag?.enabled === 0)
    return c.json({ error: { code: "UNAVAILABLE" } }, 503);
  const inputCheck = tool.input.safeParse(payload.input);
  if (!inputCheck.success)
    return c.json({ error: { code: "INVALID_INPUT" } }, 400);
  const idempotencyKey = c.req.header("Idempotency-Key") ?? null;
  if (idempotencyKey && !/^[A-Za-z0-9_-]{1,100}$/.test(idempotencyKey))
    return c.json({ error: { code: "INVALID_IDEMPOTENCY_KEY" } }, 400);
  if (idempotencyKey) {
    const existing = await c.env.DB.prepare(
      "SELECT id,account_id,tool_id,state,progress,result_key,error_code,error_message,created_at,started_at,finished_at,expires_at,idempotency_key FROM processing_jobs WHERE account_id=? AND idempotency_key=?",
    )
      .bind(c.get("key").account_id, idempotencyKey)
      .first<JobRow>();
    if (existing)
      return c.json(
        { error: { code: "DUPLICATE_JOB" }, job: publicJob(existing) },
        409,
      );
  }
  // Reserve one execution credit using the existing atomic accounting.
  const now = new Date(),
    day = now.toISOString().slice(0, 10),
    month = now.toISOString().slice(0, 7),
    minute = now.toISOString().slice(0, 16),
    reservationId = crypto.randomUUID(),
    jobId = crypto.randomUUID(),
    expiresAt = Date.now() + JOB_TTL_MS;
  const key = c.get("key");
  try {
    await c.env.DB.prepare(
      "INSERT INTO reservations(id,account_id,tool_id,day,month,minute,state,created_at,idempotency_key) VALUES (?,?,?,?,?,?,?,?,?)",
    )
      .bind(
        reservationId,
        key.account_id,
        tool.id,
        day,
        month,
        minute,
        "reserved",
        Date.now(),
        idempotencyKey,
      )
      .run();
  } catch (error) {
    if (idempotencyKey) {
      const duplicate = await c.env.DB.prepare(
        "SELECT id,account_id,tool_id,state,progress,result_key,error_code,error_message,created_at,started_at,finished_at,expires_at,idempotency_key FROM processing_jobs WHERE account_id=? AND idempotency_key=?",
      )
        .bind(key.account_id, idempotencyKey)
        .first<JobRow>();
      if (duplicate)
        return c.json(
          { error: { code: "DUPLICATE_JOB" }, job: publicJob(duplicate) },
          409,
        );
    }
    if (
      error instanceof Error &&
      /DAILY_LIMIT|MONTHLY_LIMIT|RATE_LIMIT|INSUFFICIENT_CREDITS/.test(
        error.message,
      )
    )
      return c.json({ error: { code: "QUOTA_EXCEEDED" } }, 429);
    throw error;
  }
  const createdAt = Date.now();
  await c.env.DB.prepare(
    "INSERT INTO processing_jobs(id,account_id,tool_id,state,progress,created_at,expires_at,idempotency_key) VALUES (?,?,?,?,?,?,?,?)",
  )
    .bind(
      jobId,
      key.account_id,
      tool.id,
      "queued",
      0,
      createdAt,
      expiresAt,
      idempotencyKey,
    )
    .run();
  const job = (await c.env.DB.prepare(
    "SELECT id,account_id,tool_id,state,progress,result_key,error_code,error_message,created_at,started_at,finished_at,expires_at,idempotency_key FROM processing_jobs WHERE id=?",
  )
    .bind(jobId)
    .first<JobRow>())!;
  // Reference jobs execute in the Worker request path for reliability without
  // requiring Queues. Heavy workloads are rejected above and need isolated
  // remote compute in a later phase.
  await processJob(c, job, payload.input);
  const finished = await c.env.DB.prepare(
    "SELECT id,account_id,tool_id,state,progress,result_key,error_code,error_message,created_at,started_at,finished_at,expires_at,idempotency_key FROM processing_jobs WHERE id=?",
  )
    .bind(jobId)
    .first<JobRow>();
  await c.env.DB.prepare(
    "UPDATE reservations SET state=? WHERE id=? AND state='reserved'",
  )
    .bind(
      finished?.state === "completed" ? "succeeded" : "failed",
      reservationId,
    )
    .run();
  return c.json({ job: publicJob(finished ?? job) }, 202);
});

async function ownedJob(c: Context<Env>) {
  return c.env.DB.prepare(
    "SELECT id,account_id,tool_id,state,progress,result_key,error_code,error_message,created_at,started_at,finished_at,expires_at,idempotency_key FROM processing_jobs WHERE id=? AND account_id=?",
  )
    .bind(c.req.param("id"), c.get("key").account_id)
    .first<JobRow>();
}

app.get("/api/v1/jobs/:id", async (c) => {
  if (!hasScope(c, "jobs:read"))
    return c.json({ error: { code: "FORBIDDEN" } }, 403);
  const job = await ownedJob(c);
  return job
    ? c.json({ job: publicJob(job) })
    : c.json({ error: { code: "NOT_FOUND" } }, 404);
});

app.get("/api/v1/jobs/:id/result", async (c) => {
  if (!hasScope(c, "jobs:read"))
    return c.json({ error: { code: "FORBIDDEN" } }, 403);
  if (!c.env.FILES) return storageUnavailable(c);
  const job = await ownedJob(c);
  if (!job) return c.json({ error: { code: "NOT_FOUND" } }, 404);
  if (job.state !== "completed" || !job.result_key)
    return c.json(
      { error: { code: "JOB_NOT_COMPLETE" }, job: publicJob(job) },
      409,
    );
  if (job.expires_at <= Date.now()) {
    return c.json({ error: { code: "JOB_EXPIRED" } }, 410);
  }
  const object = await c.env.FILES.get(job.result_key);
  if (!object) return c.json({ error: { code: "NOT_FOUND" } }, 404);
  const output = await object.json();
  return c.json({ job: publicJob(job), output });
});

app.post("/api/v1/jobs/:id/cancel", async (c) => {
  if (!hasScope(c, "jobs:write"))
    return c.json({ error: { code: "FORBIDDEN" } }, 403);
  const job = await ownedJob(c);
  if (!job) return c.json({ error: { code: "NOT_FOUND" } }, 404);
  if (job.state === "completed" || job.state === "failed")
    return c.json(
      { error: { code: "JOB_FINISHED" }, job: publicJob(job) },
      409,
    );
  await c.env.DB.prepare(
    "UPDATE processing_jobs SET state='cancelled', finished_at=? WHERE id=? AND account_id=? AND state IN ('queued','processing')",
  )
    .bind(Date.now(), job.id, c.get("key").account_id)
    .run();
  return c.json({ job: { ...publicJob(job), state: "cancelled" } });
});

app.get("/api/v1/config", async (c) => {
  const config = await loadManagedMonetizationConfig(c.env.DB).catch(
    () => null,
  );
  return c.json({
    adsEnabled: Boolean(
      config?.enabled && config.provider.enabled && config.provider.publisherId,
    ),
    monetizationConfigured: Boolean(config),
    adsProvider: config?.provider.enabled ? "adsense" : null,
  });
});
app.get("/api/v1/monetization/config", (c) =>
  publicMonetizationConfigResponse(c.env, c.req.raw.headers),
);
app.post("/api/v1/analytics/collect", (c) =>
  collectAnalyticsResponse(c.env, c.req.raw),
);
app.get("/api/v1/feature-flags", async (c) =>
  c.json(
    (await c.env.DB.prepare("SELECT id,enabled FROM feature_flags").all())
      .results,
  ),
);
app.post("/api/v1/feedback", async (c) => {
  const v = z
    .object({ message: z.string().trim().min(1).max(2000) })
    .safeParse(await c.req.json().catch(() => null));
  if (!v.success) return c.json({ error: { code: "INVALID_INPUT" } }, 400);
  const id = crypto.randomUUID();
  await c.env.DB.prepare(
    "INSERT INTO feedback(id,message,created_at) VALUES (?,?,?)",
  )
    .bind(id, v.data.message, Date.now())
    .run();
  return c.json({ id }, 201);
});
type QueueMessage = { body: unknown; ack(): void; retry(): void };
type QueueBatch = { messages: QueueMessage[] };

async function handleQueueMessage(env: Bindings, raw: unknown): Promise<void> {
  if (!raw || typeof raw !== "object") return;
  const message = raw as {
    type?: unknown;
    jobId?: unknown;
    candidateId?: unknown;
    sourceId?: unknown;
  };
  if (
    message.type === "os" &&
    "id" in message &&
    typeof message.id === "string"
  )
    return processRepository(env, message.id);
  if (
    message.type === "deal_job" &&
    "jobId" in message &&
    typeof message.jobId === "string"
  )
    return queueStep(env, message.jobId);
  if (message.type === "template_import") {
    if (
      typeof message.jobId !== "string" ||
      !/^[0-9a-f-]{36}$/.test(message.jobId)
    )
      return;
    const job = await env.DB.prepare(
      "SELECT id,candidate_id FROM template_import_jobs WHERE id=? AND state='queued'",
    )
      .bind(message.jobId)
      .first<{ id: string; candidate_id: string }>();
    if (!job) return;
    await env.DB.batch([
      env.DB.prepare(
        "UPDATE template_import_jobs SET stage=? WHERE id=? AND state='queued'",
      ).bind("awaiting_isolated_converter", job.id),
      env.DB.prepare(
        "INSERT INTO audit_log(id,actor,action,target,created_at) VALUES (?,?,?,?,?)",
      ).bind(
        crypto.randomUUID(),
        "queue",
        "template.import.dispatched",
        job.candidate_id,
        Date.now(),
      ),
    ]);
    return;
  }
  if (message.type === "template_source_check") {
    if (
      typeof message.sourceId !== "string" ||
      !/^[a-z0-9-]{2,60}$/.test(message.sourceId)
    )
      return;
    const source = await env.DB.prepare(
      "SELECT id,discovery_url FROM template_sources WHERE id=? AND status='approved' AND discovery_url IS NOT NULL",
    )
      .bind(message.sourceId)
      .first<{ id: string; discovery_url: string }>();
    if (!source) return;
    const now = Date.now();
    let status = "ok";
    let httpStatus: number | null = null;
    let detail = "Discovery entry page reachable.";
    try {
      const response = await fetch(source.discovery_url, {
        method: "GET",
        headers: {
          "User-Agent": "UtiloraTemplateSourceCheck/1.0 (+https://utilora.com)",
        },
        signal: AbortSignal.timeout(6000),
      });
      httpStatus = response.status;
      if (!response.ok) {
        status = "http-error";
        detail = `Discovery page returned HTTP ${response.status}; no download attempted.`;
      }
      // Only read a bounded prefix to confirm the endpoint is alive.
      await response.body?.cancel();
    } catch {
      status = "network-error";
      detail =
        "Discovery entry page was unreachable; no retry within this queue message.";
    }
    await env.DB.batch([
      env.DB.prepare(
        "INSERT INTO template_source_checks(id,source_id,checked_at,method,status,http_status,detail) VALUES (?,?,?,?,?,?,?)",
      ).bind(
        crypto.randomUUID(),
        source.id,
        now,
        "GET",
        status,
        httpStatus,
        detail,
      ),
      env.DB.prepare(
        "UPDATE template_sources SET last_checked_at=? WHERE id=?",
      ).bind(now, source.id),
    ]);
  }
}

export default {
  fetch: app.fetch,
  async queue(batch: QueueBatch, env: Bindings) {
    for (const message of batch.messages) {
      try {
        await handleQueueMessage(env, message.body);
        message.ack();
      } catch {
        message.retry();
      }
    }
  },
  async scheduled(
    _controller: ScheduledController,
    env: Bindings,
    ctx: ExecutionContext,
  ) {
    if (env.OS_ENABLED === "1") ctx.waitUntil(scheduleRepositories(env));
    ctx.waitUntil(runDeals(env).then(() => notify(env)));
    ctx.waitUntil(runTech(env));
    ctx.waitUntil(
      env.DB.prepare(
        "UPDATE reservations SET state='failed' WHERE state='reserved' AND created_at<?",
      )
        .bind(Date.now() - 15 * 60 * 1000)
        .run()
        .then(async () => {
          // Cleanup expired files and jobs through a minimal context shim.
          const now = Date.now();
          if (env.FILES) {
            const files = await env.DB.prepare(
              "SELECT r2_key FROM temporary_files WHERE expires_at<=? LIMIT 100",
            )
              .bind(now)
              .all<{ r2_key: string }>();
            for (const file of files.results ?? [])
              await env.FILES.delete(file.r2_key).catch(() => undefined);
            const jobs = await env.DB.prepare(
              "SELECT result_key FROM processing_jobs WHERE expires_at<=? LIMIT 100",
            )
              .bind(now)
              .all<{ result_key: string | null }>();
            for (const job of jobs.results ?? [])
              if (job.result_key)
                await env.FILES.delete(job.result_key).catch(() => undefined);
          }
          await env.DB.prepare(
            "DELETE FROM temporary_files WHERE expires_at<=?",
          )
            .bind(now)
            .run();
          await env.DB.prepare(
            "DELETE FROM processing_jobs WHERE expires_at<=?",
          )
            .bind(now)
            .run();
          // Queue a lightweight source-health check at most once per day for
          // approved sources. Heavy conversion never runs inside the Worker.
          if (env.TEMPLATE_IMPORT_QUEUE) {
            const due = await env.DB.prepare(
              "SELECT id FROM template_sources WHERE status='approved' AND discovery_url IS NOT NULL AND (last_checked_at IS NULL OR last_checked_at<?) ORDER BY last_checked_at ASC LIMIT 10",
            )
              .bind(now - 24 * 60 * 60 * 1000)
              .all<{ id: string }>();
            for (const row of due.results ?? [])
              await env.TEMPLATE_IMPORT_QUEUE.send({
                type: "template_source_check",
                sourceId: row.id,
              }).catch(() => undefined);
          }
        }),
    );
  },
};
