// Runs sources page by page, retries with growing pauses and keeps offers fresh.
import {
  lifecycle,
  type SafeFetchInit,
  type SourceRow,
} from "@utilora/deals-engine";
import {
  adapters,
  backoffSeconds,
  FetchError,
  safeFetch,
} from "@utilora/deals-engine/server";
import type { Bindings } from "../index.ts";
import {
  all,
  bulk,
  DAY,
  first,
  HOUR,
  run,
  saveSetting,
  setting,
  touch,
} from "./db.ts";
import { AUTO, bestOffer, ingest, inUsd, rescore } from "./pipeline.ts";

const MAX_ATTEMPTS = 5;
export interface JobRow {
  id: string;
  source_id: string;
  trigger: string;
  state: string;
  cursor: string | null;
  page: number;
  attempts: number;
  fetched: number;
  created_count: number;
  updated_count: number;
  duplicate_count: number;
  review_count: number;
  rejected_count: number;
  error: string | null;
  created: number;
  finished: number | null;
}
type Fetcher = (
  url: string,
  init?: SafeFetchInit,
) => ReturnType<typeof safeFetch>;
export interface StepOptions {
  fetcher?: Fetcher;
  now?: number;
}

/** One open job per source: a second request returns the one that is running. */
export async function startJob(
  db: D1Database,
  sourceId: string,
  trigger: string,
  now = Date.now(),
) {
  const open = await first<{ id: string }>(
    db,
    "SELECT id FROM deal_jobs WHERE source_id=? AND state IN ('queued','running')",
    sourceId,
  );
  if (open) return { id: open.id, started: false };
  const id = crypto.randomUUID();
  const resume = await first<{ cursor: string | null }>(
    db,
    "SELECT cursor FROM deal_sources WHERE id=?",
    sourceId,
  );
  await db.batch([
    db
      .prepare(
        "INSERT INTO deal_jobs(id,source_id,trigger,state,cursor,created) VALUES (?,?,?,'queued',?,?)",
      )
      .bind(id, sourceId, trigger, resume?.cursor ?? null, now),
    db
      .prepare("UPDATE deal_sources SET last_started=? WHERE id=?")
      .bind(now, sourceId),
  ]);
  return { id, started: true };
}
const secretsOf = (env: Bindings) =>
  Object.fromEntries(
    Object.entries(env as unknown as Record<string, unknown>).filter(
      (e): e is [string, string] =>
        e[0].startsWith("DEALS_") && typeof e[1] === "string",
    ),
  );

/** Reads and stores one page. Returns the seconds to wait, or null when finished. */
export async function stepJob(
  env: Bindings,
  jobId: string,
  options: StepOptions = {},
): Promise<number | null> {
  const db = env.DB;
  const now = options.now ?? Date.now();
  const job = await first<JobRow>(
    db,
    "SELECT * FROM deal_jobs WHERE id=? AND state IN ('queued','running')",
    jobId,
  );
  if (!job) return null;
  const source = await first<
    SourceRow & { every_minutes: number; permission: string }
  >(db, "SELECT * FROM deal_sources WHERE id=?", job.source_id);
  const adapter = source && adapters[source.adapter];
  const stop = (state: string, error: string | null) =>
    db.batch([
      db
        .prepare(
          "UPDATE deal_jobs SET state=?,error=?,finished=?,attempts=attempts+? WHERE id=?",
        )
        .bind(state, error, now, error ? 1 : 0, jobId),
      error
        ? db
            .prepare(
              "UPDATE deal_sources SET failures=failures+1,last_error=?,next_run=? WHERE id=?",
            )
            .bind(
              error,
              now + Math.max((source?.every_minutes ?? 60) * 60_000, HOUR),
              job.source_id,
            )
        : db
            .prepare(
              "UPDATE deal_sources SET failures=0,last_error=NULL,last_success=?,next_run=? WHERE id=?",
            )
            .bind(
              now,
              now + (source?.every_minutes ?? 1440) * 60_000,
              job.source_id,
            ),
    ]);
  if (!source || !adapter || source.permission !== "approved") {
    await stop("failed", "This source cannot be read automatically.");
    return null;
  }
  await run(db, "UPDATE deal_jobs SET state='running' WHERE id=?", jobId);
  try {
    const page = await adapter({
      fetch: options.fetcher ?? ((url, init) => safeFetch(url, init)),
      config: JSON.parse(source.config) as Record<string, unknown>,
      secrets: secretsOf(env),
      cursor: job.cursor,
      now,
    });
    const r = await ingest(db, source, page.offers, now);
    const skipped = page.skipped ?? [];
    const lost = skipped.filter((s) => s.review);
    if (lost.length)
      await db
        .prepare(
          `UPDATE deals SET state='review',state_reason=? WHERE source_id=? AND state='published' AND locked=0 AND external_id IN (SELECT value FROM json_each(?))`,
        )
        .bind(
          `${AUTO}the wording this offer rests on is no longer on the page.`,
          source.id,
          JSON.stringify(lost.map((s) => s.externalId)),
        )
        .run();
    const records = [
      ...r.records,
      ...skipped.map((s) => ({
        external_id: s.externalId,
        outcome: s.review ? "review" : "skipped",
        detail: s.reason,
      })),
    ];
    const statements = [
      db
        .prepare(
          "UPDATE deal_jobs SET cursor=?,page=page+1,attempts=0,error=NULL,fetched=fetched+?,created_count=created_count+?,updated_count=updated_count+?,duplicate_count=duplicate_count+?,review_count=review_count+?,rejected_count=rejected_count+? WHERE id=?",
        )
        .bind(
          page.cursor,
          page.offers.length + skipped.length,
          r.created,
          r.updated,
          r.duplicates,
          r.review + lost.length,
          r.rejected,
          jobId,
        ),
    ];
    if (records.length)
      statements.push(
        bulk(
          db,
          "deal_records",
          ["id", "job_id", "external_id", "outcome", "detail", "created"],
          records.map((x) => ({
            ...x,
            id: crypto.randomUUID(),
            job_id: jobId,
            created: now,
          })),
        ),
      );
    // A source with an open end keeps its place, so the next job goes on from there.
    const finished = page.cursor === null || job.page + 1 >= source.max_pages;
    statements.push(
      db
        .prepare("UPDATE deal_sources SET cursor=? WHERE id=?")
        .bind(
          finished && resumes(source.adapter) ? page.cursor : null,
          source.id,
        ),
    );
    await db.batch(statements);
    if (r.created || r.updated || lost.length) await touch(db);
    if (!finished) return Math.ceil(source.pause_ms / 1000);
    await stop("done", null);
    return null;
  } catch (error) {
    const attempt = job.attempts + 1;
    // Database text can hold values, so only messages written here are stored.
    const message =
      error instanceof FetchError
        ? `${error.code}: ${error.message}`
        : "The page could not be processed.";
    const final =
      attempt >= MAX_ATTEMPTS ||
      (error instanceof FetchError &&
        ["NOT_CONFIGURED", "BLOCKED_ADDRESS"].includes(error.code));
    if (final) {
      await stop("failed", message);
      return null;
    }
    await run(
      db,
      "UPDATE deal_jobs SET attempts=?,error=? WHERE id=?",
      attempt,
      message,
      jobId,
    );
    return backoffSeconds(
      attempt,
      error instanceof FetchError ? error.retryAfter : null,
    );
  }
}
/** Catalogues that are read a little at a time instead of from the start. */
const resumes = (adapter: string) =>
  ["opentextbooks", "gutendex", "openlist"].includes(adapter);

/** Queue message: one step, then a delayed message for the next one. */
export async function queueStep(env: Bindings, jobId: string) {
  const wait = await stepJob(env, jobId);
  if (wait !== null)
    await env.DEALS_QUEUE?.send(
      { type: "deal_job", jobId },
      { delaySeconds: Math.min(wait, 43_200) },
    );
}
export async function dispatch(env: Bindings, jobId: string) {
  await env.DEALS_QUEUE?.send({ type: "deal_job", jobId });
}

export async function expireDue(db: D1Database, now = Date.now()) {
  const rows = await all<{
    id: string;
    state: "published";
    expires: number | null;
    last_seen: number;
    ttl_hours: number | null;
    product_id: string | null;
  }>(
    db,
    `SELECT d.id,d.state,d.expires,d.last_seen,s.ttl_hours,d.product_id FROM deals d JOIN deal_sources s ON s.id=d.source_id WHERE d.state='published' AND (d.expires<=?1 OR
     (d.locked=0 AND s.enabled=1 AND s.ttl_hours IS NOT NULL AND s.last_success>d.last_seen AND d.last_seen<?1-s.ttl_hours*3600000)) LIMIT 500`,
    now,
  );
  const ended = rows
    .map((r) => ({
      id: r.id,
      product: r.product_id,
      ...lifecycle(r, r.ttl_hours, now),
    }))
    .filter((r) => r.state === "expired");
  if (!ended.length) return 0;
  await db.batch([
    db
      .prepare(
        "UPDATE deals SET state='expired',verification='expired',updated=?,state_reason=j.reason FROM (SELECT json_extract(value,'$.id') AS id,json_extract(value,'$.reason') AS reason FROM json_each(?)) j WHERE deals.id=j.id",
      )
      .bind(now, JSON.stringify(ended)),
    db
      .prepare(
        "DELETE FROM deal_offers WHERE deal_id IN (SELECT json_extract(value,'$.id') FROM json_each(?))",
      )
      .bind(JSON.stringify(ended)),
    bestOffer(
      db,
      ended.flatMap((e) => e.product ?? []),
    ),
  ]);
  await touch(db);
  return ended.length;
}
export async function refreshRates(
  db: D1Database,
  fetcher: Fetcher = (u, i) => safeFetch(u, i),
) {
  const response = await fetcher(
    "https://api.frankfurter.dev/v1/latest?base=USD",
  );
  if (response.status !== 200) return false;
  const data = JSON.parse(response.text) as {
    date?: unknown;
    rates?: Record<string, unknown>;
  };
  const rates = Object.entries(data.rates ?? {}).filter(
    (e): e is [string, number] =>
      /^[A-Z]{3}$/.test(e[0]) && typeof e[1] === "number" && e[1] > 0,
  );
  if (typeof data.date !== "string" || rates.length < 10) return false;
  await bulk(
    db,
    "deal_rates",
    ["currency", "per_usd", "as_of", "provider"],
    [["USD", 1] as const, ...rates].map(([currency, per_usd]) => ({
      currency,
      per_usd,
      as_of: data.date,
      provider: "Frankfurter (European Central Bank)",
    })),
    "ON CONFLICT(currency) DO UPDATE SET per_usd=excluded.per_usd,as_of=excluded.as_of,provider=excluded.provider",
  ).run();
  const map = new Map(rates);
  map.set("USD", 1);
  const stale = await all<{
    id: string;
    price_minor: number;
    currency: string;
  }>(
    db,
    "SELECT id,price_minor,currency FROM deals WHERE state='published' AND currency!='USD' AND price_minor>0 LIMIT 5000",
  );
  if (stale.length)
    await run(
      db,
      "UPDATE deals SET price_usd=j.usd FROM (SELECT json_extract(value,'$.id') AS id,json_extract(value,'$.usd') AS usd FROM json_each(?)) j WHERE deals.id=j.id",
      JSON.stringify(
        stale.map((s) => ({
          id: s.id,
          usd: inUsd(s.price_minor, s.currency, map),
        })),
      ),
    );
  return true;
}
/** Offers are scored in turns, those with recent activity every time. */
async function rescoreSome(db: D1Database, now: number) {
  const active = await all<{ id: string }>(
    db,
    "SELECT DISTINCT deal_id AS id FROM deal_clicks WHERE created>? LIMIT 300",
    now - HOUR,
  );
  const after = await setting(db, "score_cursor", "");
  const next = await all<{ id: string }>(
    db,
    "SELECT id FROM deals WHERE state='published' AND id>? ORDER BY id LIMIT 700",
    after,
  );
  await rescore(db, [...new Set([...active, ...next].map((r) => r.id))], now);
  await saveSetting(
    db,
    "score_cursor",
    next.length < 700 ? "" : next.at(-1)!.id,
  );
}
export async function runDeals(
  env: Bindings,
  now = Date.now(),
  fetcher?: Fetcher,
) {
  const db = env.DB;
  // Without the tables (migration not applied yet) there is nothing to do.
  if (
    !(await first(db, "SELECT 1 FROM sqlite_master WHERE name='deal_sources'"))
  )
    return;
  await expireDue(db, now);
  const due = await all<{ id: string }>(
    db,
    "SELECT id FROM deal_sources WHERE enabled=1 AND permission='approved' AND adapter!='none' AND next_run<=? ORDER BY next_run LIMIT 3",
    now,
  );
  for (const s of due) {
    const job = await startJob(db, s.id, "schedule", now);
    if (job.started) await dispatch(env, job.id);
  }
  if (!env.DEALS_QUEUE) {
    // No queue: every run of the timer moves each open job forward by a few pages.
    const open = await all<{ id: string }>(
      db,
      "SELECT id FROM deal_jobs WHERE state IN ('queued','running') ORDER BY created LIMIT 3",
    );
    for (const job of open)
      for (let i = 0; i < 4; i++) {
        const wait = await stepJob(env, job.id, { fetcher });
        if (wait === null || wait > 3) break;
        await new Promise((done) =>
          setTimeout(done, fetcher ? 0 : wait * 1000),
        );
      }
  } else {
    const stuck = await all<{ id: string }>(
      db,
      "SELECT j.id FROM deal_jobs j WHERE j.state IN ('queued','running') AND j.created<? LIMIT 5",
      now - 12 * HOUR,
    );
    for (const job of stuck)
      await run(
        db,
        "UPDATE deal_jobs SET state='failed',error='The job did not finish in 12 hours.',finished=? WHERE id=?",
        now,
        job.id,
      );
  }
  await rescoreSome(db, now);
  if (now - (await setting(db, "rates_at", 0)) > DAY / 2) {
    if (await refreshRates(db, fetcher).catch(() => false))
      await saveSetting(db, "rates_at", now);
  }
  if (now - (await setting(db, "cleaned_at", 0)) > DAY) {
    await db.batch([
      db.prepare("DELETE FROM deal_jobs WHERE finished<?").bind(now - 30 * DAY),
      db
        .prepare("DELETE FROM deal_clicks WHERE created<?")
        .bind(now - 400 * DAY),
      db
        .prepare("DELETE FROM deal_searches WHERE day<?")
        .bind(Math.floor(now / DAY) - 60),
      db.prepare("DELETE FROM deal_views WHERE seen<?").bind(now - 90 * DAY),
      db
        .prepare("DELETE FROM deal_notifications WHERE created<?")
        .bind(now - 90 * DAY),
      db
        .prepare(
          "DELETE FROM deal_newsletter WHERE confirmed IS NULL AND created<?",
        )
        .bind(now - 7 * DAY),
    ]);
    await saveSetting(db, "cleaned_at", now);
  }
}
