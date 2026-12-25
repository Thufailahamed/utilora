import { Hono } from "hono";
import { z } from "zod";
import type { Bindings } from "./index.ts";
import { templateSources } from "@utilora/template-acquisition/sources";
import {
  LIFECYCLE_ORDER,
  assertTransition,
  canTransition,
  type LifecycleState,
} from "@utilora/template-acquisition/lifecycle";

const statuses = [
  "discovered",
  "license_review",
  "approved_for_import",
  "downloaded",
  "converted",
  "quality_review",
  "approved_for_publication",
  "published",
  "rejected",
  "quarantined",
  "takedown",
] as const;
const lifecycleSchema = z.enum(statuses);
const jobStates = [
  "queued",
  "processing",
  "converted",
  "failed",
  "cancelled",
] as const;
const jobStateSchema = z.enum(jobStates);

export const adminTemplates = new Hono<{ Bindings: Bindings }>();

async function audit(
  c: { env: Bindings },
  candidateId: string,
  action: string,
  detail: string,
) {
  await c.env.DB.batch([
    c.env.DB.prepare(
      "INSERT INTO template_license_events(id,candidate_id,action,actor,detail,created_at) VALUES (?,?,?,?,?,?)",
    ).bind(
      crypto.randomUUID(),
      candidateId,
      action,
      "operator",
      detail,
      Date.now(),
    ),
    c.env.DB.prepare(
      "INSERT INTO audit_log(id,actor,action,target,created_at) VALUES (?,?,?,?,?)",
    ).bind(
      crypto.randomUUID(),
      "operator",
      `template.${action}`,
      candidateId,
      Date.now(),
    ),
  ]);
}

adminTemplates.post("/sources/sync", async (c) => {
  const now = Date.now();
  const statements = templateSources.map((source) =>
    c.env.DB.prepare(
      `INSERT INTO template_sources(id,name,homepage,terms_url,discovery_url,status,region,languages_json,methods_json,license_policy,rate_limit,robots_policy,commercial_use,modification,redistribution,competing_use,embedded_asset_policy,reason,notes_json,verification_date,metadata_json,updated_at)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
       ON CONFLICT(id) DO UPDATE SET name=excluded.name,homepage=excluded.homepage,terms_url=excluded.terms_url,discovery_url=excluded.discovery_url,status=excluded.status,region=excluded.region,languages_json=excluded.languages_json,methods_json=excluded.methods_json,license_policy=excluded.license_policy,rate_limit=excluded.rate_limit,robots_policy=excluded.robots_policy,commercial_use=excluded.commercial_use,modification=excluded.modification,redistribution=excluded.redistribution,competing_use=excluded.competing_use,embedded_asset_policy=excluded.embedded_asset_policy,reason=excluded.reason,notes_json=excluded.notes_json,verification_date=excluded.verification_date,metadata_json=excluded.metadata_json,updated_at=excluded.updated_at`,
    ).bind(
      source.id,
      source.name,
      source.homepage,
      source.termsUrl,
      source.discoveryUrl ?? null,
      source.status,
      source.region,
      JSON.stringify(source.languages),
      JSON.stringify(source.methods),
      source.licensePolicy,
      source.rateLimit,
      source.robotsPolicy,
      source.commercialUse,
      source.modification,
      source.redistribution,
      source.competingUse,
      source.embeddedAssetPolicy,
      source.reason,
      JSON.stringify(source.notes),
      source.verificationDate,
      JSON.stringify({}),
      now,
    ),
  );
  statements.push(
    c.env.DB.prepare(
      "INSERT INTO audit_log(id,actor,action,target,created_at) VALUES (?,?,?,?,?)",
    ).bind(
      crypto.randomUUID(),
      "operator",
      "template.sources.sync",
      "canonical-registry",
      now,
    ),
  );
  await c.env.DB.batch(statements);
  return c.json({
    synced: templateSources.length,
    approved: templateSources.filter((source) => source.status === "approved")
      .length,
  });
});

adminTemplates.get("/sources", async (c) => {
  const rows = await c.env.DB.prepare(
    "SELECT * FROM template_sources ORDER BY CASE status WHEN 'approved' THEN 0 WHEN 'research-only' THEN 1 ELSE 2 END, name LIMIT 100",
  ).all();
  return c.json(rows.results ?? []);
});

const candidateSchema = z
  .object({
    id: z.string().regex(/^cand-[a-z0-9-]{2,90}$/),
    sourceId: z.string().regex(/^[a-z0-9-]{2,60}$/),
    sourceUrl: z.string().url().max(500),
    sourceFileUrl: z.string().url().max(500),
    title: z.string().trim().min(1).max(160),
    author: z.string().max(160).nullable().optional(),
    format: z.string().max(20),
    license: z.string().max(40),
    licenseUrl: z.string().url().max(300).nullable().optional(),
    lifecycle: lifecycleSchema.optional(),
    statusReason: z.string().max(1000).nullable().optional(),
    duplicateOf: z.string().max(120).nullable().optional(),
    qualityScore: z.number().min(0).max(100).nullable().optional(),
    quality: z.record(z.string(), z.unknown()).optional(),
    licenseEvidence: z.record(z.string(), z.unknown()).optional(),
    attribution: z.string().max(800).nullable().optional(),
    previewKey: z.string().max(300).nullable().optional(),
    sourceObjectKey: z.string().max(300).nullable().optional(),
    definitionKey: z.string().max(300).nullable().optional(),
    sourceSha256: z.string().max(64).nullable().optional(),
    sourceBytes: z.number().int().nonnegative().max(20_000_000).optional(),
    metadata: z.record(z.string(), z.unknown()).optional(),
    discoveredAt: z.string().max(40).optional(),
  })
  .strict();

adminTemplates.post("/candidates", async (c) => {
  const parsed = candidateSchema.safeParse(
    await c.req.json().catch(() => null),
  );
  if (!parsed.success) return c.json({ error: { code: "INVALID_INPUT" } }, 400);
  const candidate = parsed.data;
  const existing = await c.env.DB.prepare(
    "SELECT lifecycle FROM template_candidates WHERE id=?",
  )
    .bind(candidate.id)
    .first<{ lifecycle: string }>();
  const source = await c.env.DB.prepare(
    "SELECT id FROM template_sources WHERE id=?",
  )
    .bind(candidate.sourceId)
    .first<{ id: string }>();
  if (!source)
    return c.json(
      {
        error: {
          code: "SOURCE_NOT_SYNCED",
          message: "Sync the source registry before recording candidates.",
        },
      },
      409,
    );
  const lifecycle = candidate.lifecycle ?? "discovered";
  if (
    existing &&
    !canTransition(existing.lifecycle as LifecycleState, lifecycle)
  )
    return c.json({ error: { code: "INVALID_TRANSITION" } }, 409);
  const now = Date.now();
  await c.env.DB.prepare(
    `INSERT INTO template_candidates(id,source_id,source_url,source_file_url,title,author,format,license,license_url,lifecycle,status_reason,rejection_reason,duplicate_of,quality_score,quality_json,license_evidence_json,attribution,preview_key,source_object_key,definition_key,source_sha256,source_bytes,metadata_json,discovered_at,updated_at,published_at,rejected_at,takedown_at)
     VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
     ON CONFLICT(id) DO UPDATE SET source_id=excluded.source_id,source_url=excluded.source_url,source_file_url=excluded.source_file_url,title=excluded.title,author=excluded.author,format=excluded.format,license=excluded.license,license_url=excluded.license_url,lifecycle=excluded.lifecycle,status_reason=excluded.status_reason,rejection_reason=excluded.rejection_reason,duplicate_of=excluded.duplicate_of,quality_score=excluded.quality_score,quality_json=excluded.quality_json,license_evidence_json=excluded.license_evidence_json,attribution=excluded.attribution,preview_key=excluded.preview_key,source_object_key=excluded.source_object_key,definition_key=excluded.definition_key,source_sha256=excluded.source_sha256,source_bytes=excluded.source_bytes,metadata_json=excluded.metadata_json,updated_at=excluded.updated_at,published_at=excluded.published_at,rejected_at=excluded.rejected_at,takedown_at=excluded.takedown_at`,
  )
    .bind(
      candidate.id,
      candidate.sourceId,
      candidate.sourceUrl,
      candidate.sourceFileUrl,
      candidate.title,
      candidate.author ?? null,
      candidate.format,
      candidate.license,
      candidate.licenseUrl ?? null,
      lifecycle,
      candidate.statusReason ?? null,
      lifecycle === "rejected" ? (candidate.statusReason ?? null) : null,
      candidate.duplicateOf ?? null,
      candidate.qualityScore ?? null,
      JSON.stringify(candidate.quality ?? {}),
      JSON.stringify(candidate.licenseEvidence ?? {}),
      candidate.attribution ?? null,
      candidate.previewKey ?? null,
      candidate.sourceObjectKey ?? null,
      candidate.definitionKey ?? null,
      candidate.sourceSha256 ?? null,
      candidate.sourceBytes ?? 0,
      JSON.stringify(candidate.metadata ?? {}),
      candidate.discoveredAt ?? new Date().toISOString(),
      now,
      lifecycle === "published" ? now : null,
      lifecycle === "rejected" ? now : null,
      lifecycle === "takedown" ? now : null,
    )
    .run();
  await audit(c, candidate.id, "candidate.record", `lifecycle=${lifecycle}`);
  return c.json({ id: candidate.id, lifecycle }, existing ? 200 : 201);
});

adminTemplates.get("/candidates", async (c) => {
  const limit = Math.max(
    1,
    Math.min(100, Number(c.req.query("limit") ?? 50) || 50),
  );
  const offset = Math.max(0, Number(c.req.query("offset") ?? 0) || 0);
  const lifecycle = c.req.query("lifecycle");
  const sourceId = c.req.query("source");
  const conditions: string[] = [];
  const values: (string | number)[] = [];
  if (lifecycle && lifecycleSchema.safeParse(lifecycle).success) {
    conditions.push("lifecycle=?");
    values.push(lifecycle);
  }
  if (sourceId && /^[a-z0-9-]{2,60}$/.test(sourceId)) {
    conditions.push("source_id=?");
    values.push(sourceId);
  }
  const where = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";
  const rows = await c.env.DB.prepare(
    `SELECT id,source_id,title,author,format,license,lifecycle,status_reason,quality_score,duplicate_of,updated_at FROM template_candidates ${where} ORDER BY updated_at DESC LIMIT ? OFFSET ?`,
  )
    .bind(...values, limit, offset)
    .all();
  const total = await c.env.DB.prepare(
    `SELECT COUNT(*) AS count FROM template_candidates ${where}`,
  )
    .bind(...values)
    .first<{ count: number }>();
  return c.json({
    rows: rows.results ?? [],
    total: total?.count ?? 0,
    limit,
    offset,
  });
});

adminTemplates.get("/candidates/:id", async (c) => {
  const id = c.req.param("id");
  if (!/^cand-[a-z0-9-]{2,90}$/.test(id))
    return c.json({ error: { code: "INVALID_ID" } }, 400);
  const row = await c.env.DB.prepare(
    "SELECT * FROM template_candidates WHERE id=?",
  )
    .bind(id)
    .first();
  return row ? c.json(row) : c.json({ error: { code: "NOT_FOUND" } }, 404);
});

adminTemplates.post("/candidates/:id/transition", async (c) => {
  const id = c.req.param("id");
  if (!/^cand-[a-z0-9-]{2,90}$/.test(id))
    return c.json({ error: { code: "INVALID_ID" } }, 400);
  const parsed = z
    .object({
      to: lifecycleSchema,
      reason: z.string().trim().max(800).optional(),
    })
    .strict()
    .safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) return c.json({ error: { code: "INVALID_INPUT" } }, 400);
  const current = await c.env.DB.prepare(
    "SELECT lifecycle FROM template_candidates WHERE id=?",
  )
    .bind(id)
    .first<{ lifecycle: LifecycleState }>();
  if (!current) return c.json({ error: { code: "NOT_FOUND" } }, 404);
  try {
    assertTransition(current.lifecycle, parsed.data.to);
  } catch (error) {
    return c.json(
      {
        error: {
          code: "INVALID_TRANSITION",
          message:
            error instanceof Error ? error.message : "Invalid transition.",
        },
      },
      409,
    );
  }
  const now = Date.now();
  await c.env.DB.prepare(
    "UPDATE template_candidates SET lifecycle=?, status_reason=?, updated_at=?, published_at=CASE WHEN ?='published' THEN ? ELSE published_at END, rejected_at=CASE WHEN ?='rejected' THEN ? ELSE rejected_at END, takedown_at=CASE WHEN ?='takedown' THEN ? ELSE takedown_at END WHERE id=?",
  )
    .bind(
      parsed.data.to,
      parsed.data.reason ?? null,
      now,
      parsed.data.to,
      now,
      parsed.data.to,
      now,
      parsed.data.to,
      now,
      id,
    )
    .run();
  await audit(
    c,
    id,
    "candidate.transition",
    `${current.lifecycle} → ${parsed.data.to}: ${parsed.data.reason ?? ""}`.slice(
      0,
      800,
    ),
  );
  return c.json({
    id,
    from: current.lifecycle,
    lifecycle: parsed.data.to,
    updatedAt: now,
  });
});

adminTemplates.post("/candidates/:id/metadata", async (c) => {
  const id = c.req.param("id");
  if (!/^cand-[a-z0-9-]{2,90}$/.test(id))
    return c.json({ error: { code: "INVALID_ID" } }, 400);
  const parsed = z
    .object({
      author: z.string().trim().min(1).max(160).optional(),
      attribution: z.string().trim().min(1).max(800).optional(),
      license: z.string().trim().min(1).max(40).optional(),
      licenseUrl: z.string().url().max(300).nullable().optional(),
      statusReason: z.string().trim().max(800).optional(),
      licenseEvidence: z.record(z.string(), z.unknown()).optional(),
    })
    .strict()
    .refine((value) => Object.keys(value).length > 0)
    .safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) return c.json({ error: { code: "INVALID_INPUT" } }, 400);
  const current = await c.env.DB.prepare(
    "SELECT lifecycle,license,author,attribution,license_url,status_reason,license_evidence_json FROM template_candidates WHERE id=?",
  )
    .bind(id)
    .first<{
      lifecycle: string;
      license: string;
      author: string | null;
      attribution: string | null;
      license_url: string | null;
      status_reason: string | null;
      license_evidence_json: string;
    }>();
  if (!current) return c.json({ error: { code: "NOT_FOUND" } }, 404);
  const nextLicense = parsed.data.license ?? current.license;
  const licenseChanged =
    nextLicense !== current.license || parsed.data.licenseUrl !== undefined;
  const nextLifecycle = licenseChanged ? "license_review" : current.lifecycle;
  const nextStatusReason = licenseChanged
    ? "License metadata changed by operator; re-enter license review before publication."
    : (parsed.data.statusReason ?? current.status_reason);
  const nextEvidence = parsed.data.licenseEvidence
    ? JSON.stringify(parsed.data.licenseEvidence)
    : current.license_evidence_json;
  const now = Date.now();
  await c.env.DB.prepare(
    "UPDATE template_candidates SET author=?, attribution=?, license=?, license_url=?, license_evidence_json=?, lifecycle=?, status_reason=?, updated_at=? WHERE id=?",
  )
    .bind(
      parsed.data.author ?? current.author,
      parsed.data.attribution ?? current.attribution,
      nextLicense,
      parsed.data.licenseUrl !== undefined
        ? parsed.data.licenseUrl
        : current.license_url,
      nextEvidence,
      nextLifecycle,
      nextStatusReason,
      now,
      id,
    )
    .run();
  await audit(
    c,
    id,
    "candidate.metadata.update",
    `author=${parsed.data.author ? "updated" : "unchanged"} license=${licenseChanged ? `${current.license} → ${nextLicense}` : "unchanged"} attribution=${parsed.data.attribution ? "updated" : "unchanged"}`,
  );
  return c.json({
    id,
    lifecycle: nextLifecycle,
    license: nextLicense,
    updatedAt: now,
    licenseChanged,
  });
});

adminTemplates.post("/candidates/:id/takedown", async (c) => {
  const id = c.req.param("id");
  if (!/^cand-[a-z0-9-]{2,90}$/.test(id))
    return c.json({ error: { code: "INVALID_ID" } }, 400);
  const parsed = z
    .object({ reason: z.string().trim().min(3).max(800) })
    .strict()
    .safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) return c.json({ error: { code: "INVALID_INPUT" } }, 400);
  const row = await c.env.DB.prepare(
    "SELECT lifecycle,preview_key,source_object_key,definition_key FROM template_candidates WHERE id=?",
  )
    .bind(id)
    .first<{
      lifecycle: string;
      preview_key: string | null;
      source_object_key: string | null;
      definition_key: string | null;
    }>();
  if (!row) return c.json({ error: { code: "NOT_FOUND" } }, 404);
  const now = Date.now();
  const deletedKeys: string[] = [];
  let storageError: string | null = null;
  if (c.env.TEMPLATE_FILES) {
    for (const key of [
      row.preview_key,
      row.source_object_key,
      row.definition_key,
    ]) {
      if (!key) continue;
      try {
        await c.env.TEMPLATE_FILES.delete(key);
        deletedKeys.push(key);
      } catch {
        storageError = "One or more object-storage keys could not be deleted.";
      }
    }
  }
  await c.env.DB.prepare(
    "UPDATE template_candidates SET lifecycle='takedown', status_reason=?, updated_at=?, takedown_at=? WHERE id=?",
  )
    .bind(`Takedown: ${parsed.data.reason}`, now, now, id)
    .run();
  await audit(c, id, "candidate.takedown", parsed.data.reason);
  return c.json({
    id,
    lifecycle: "takedown",
    deletedKeys,
    storageConfigured: Boolean(c.env.TEMPLATE_FILES),
    storageError,
    websiteRemovalRequiresBuild: true,
    note: "The static website registry is rebuilt from the reviewed repository; run the takedown script and redeploy to remove a published page.",
  });
});

adminTemplates.post("/import-jobs", async (c) => {
  const parsed = z
    .object({ candidateId: z.string().regex(/^cand-[a-z0-9-]{2,90}$/) })
    .strict()
    .safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) return c.json({ error: { code: "INVALID_INPUT" } }, 400);
  const id = crypto.randomUUID();
  const now = Date.now();
  await c.env.DB.prepare(
    "INSERT INTO template_import_jobs(id,candidate_id,state,attempts,requested_by,created_at) VALUES (?,?,?,?,?,?)",
  )
    .bind(id, parsed.data.candidateId, "queued", 0, "operator", now)
    .run();
  let enqueued = false;
  let queueError: string | null = null;
  if (c.env.TEMPLATE_IMPORT_QUEUE) {
    try {
      await c.env.TEMPLATE_IMPORT_QUEUE.send({
        type: "template_import",
        jobId: id,
        candidateId: parsed.data.candidateId,
      });
      enqueued = true;
    } catch {
      queueError =
        "The queue binding rejected the message; the job remains queued in D1.";
    }
  }
  await audit(
    c,
    parsed.data.candidateId,
    "import_job.create",
    `job=${id} enqueued=${enqueued}`,
  );
  return c.json(
    {
      id,
      state: "queued",
      enqueued,
      queueError,
      queueConfigured: Boolean(c.env.TEMPLATE_IMPORT_QUEUE),
    },
    201,
  );
});

adminTemplates.get("/import-jobs", async (c) => {
  const state = c.req.query("state");
  const rows =
    state && jobStateSchema.safeParse(state).success
      ? await c.env.DB.prepare(
          "SELECT * FROM template_import_jobs WHERE state=? ORDER BY created_at DESC LIMIT 100",
        )
          .bind(state)
          .all()
      : await c.env.DB.prepare(
          "SELECT * FROM template_import_jobs ORDER BY created_at DESC LIMIT 100",
        ).all();
  return c.json(rows.results ?? []);
});

adminTemplates.post("/import-jobs/:id/status", async (c) => {
  const id = c.req.param("id");
  if (!/^[0-9a-f-]{36}$/.test(id))
    return c.json({ error: { code: "INVALID_ID" } }, 400);
  const parsed = z
    .object({
      state: jobStateSchema,
      stage: z.string().max(80).optional(),
      errorCode: z.string().max(80).optional(),
      errorMessage: z.string().max(800).optional(),
    })
    .strict()
    .safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) return c.json({ error: { code: "INVALID_INPUT" } }, 400);
  const job = await c.env.DB.prepare(
    "SELECT state,candidate_id FROM template_import_jobs WHERE id=?",
  )
    .bind(id)
    .first<{ state: string; candidate_id: string }>();
  if (!job) return c.json({ error: { code: "NOT_FOUND" } }, 404);
  const allowed: Record<string, string[]> = {
    queued: ["processing", "cancelled", "failed"],
    processing: ["converted", "failed", "cancelled"],
    converted: [],
    failed: ["queued"],
    cancelled: [],
  };
  if (!(allowed[job.state] ?? []).includes(parsed.data.state))
    return c.json({ error: { code: "INVALID_TRANSITION" } }, 409);
  const now = Date.now();
  await c.env.DB.prepare(
    "UPDATE template_import_jobs SET state=?, stage=?, error_code=?, error_message=?, attempts=attempts + CASE WHEN ?='processing' THEN 1 ELSE 0 END, started_at=CASE WHEN ?='processing' THEN COALESCE(started_at,?) ELSE started_at END, finished_at=CASE WHEN ? IN ('converted','failed','cancelled') THEN ? ELSE finished_at END WHERE id=?",
  )
    .bind(
      parsed.data.state,
      parsed.data.stage ?? null,
      parsed.data.errorCode ?? null,
      parsed.data.errorMessage ?? null,
      parsed.data.state,
      parsed.data.state,
      now,
      parsed.data.state,
      now,
      id,
    )
    .run();
  await audit(
    c,
    job.candidate_id,
    "import_job.status",
    `job=${id} state=${parsed.data.state}`,
  );
  return c.json({ id, state: parsed.data.state, updatedAt: now });
});

adminTemplates.get("/storage", async (c) => {
  const sources = await c.env.DB.prepare(
    "SELECT COUNT(*) AS count FROM template_sources",
  ).first<{ count: number }>();
  const candidates = await c.env.DB.prepare(
    "SELECT lifecycle, COUNT(*) AS count FROM template_candidates GROUP BY lifecycle",
  ).all<{ lifecycle: string; count: number }>();
  const jobs = await c.env.DB.prepare(
    "SELECT state, COUNT(*) AS count FROM template_import_jobs GROUP BY state",
  ).all<{ state: string; count: number }>();
  const base = {
    sources: sources?.count ?? 0,
    candidatesByLifecycle: candidates.results ?? [],
    jobsByState: jobs.results ?? [],
    r2Configured: Boolean(c.env.TEMPLATE_FILES),
    queueConfigured: Boolean(c.env.TEMPLATE_IMPORT_QUEUE),
  };
  if (!c.env.TEMPLATE_FILES)
    return c.json({
      ...base,
      storage: null,
      boundary: "STORAGE_NOT_CONFIGURED",
      message:
        "Bind the TEMPLATE_FILES R2 bucket to inspect template object storage.",
    });
  let bytes = 0;
  let objects = 0;
  let cursor: string | undefined;
  let pages = 0;
  let truncated = false;
  do {
    const listed = await c.env.TEMPLATE_FILES.list({ limit: 1000, cursor });
    for (const object of listed.objects ?? []) {
      objects += 1;
      bytes += object.size ?? 0;
    }
    cursor = listed.truncated ? listed.cursor : undefined;
    pages += 1;
    if (pages >= 10 && cursor) {
      truncated = true;
      cursor = undefined;
    }
  } while (cursor);
  return c.json({ ...base, storage: { objects, bytes, truncated } });
});

adminTemplates.get("/lifecycle", (c) =>
  c.json({ order: LIFECYCLE_ORDER, states: statuses }),
);

export { adminTemplates as default };
