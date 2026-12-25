import { DEFAULT_WEIGHTS, type ScoreWeights } from "@utilora/deals-engine";

export const HOUR = 3_600_000;
export const DAY = 86_400_000;
export const all = async <T>(
  db: D1Database,
  sql: string,
  ...values: unknown[]
) =>
  (
    await db
      .prepare(sql)
      .bind(...values)
      .all<T>()
  ).results;
export const first = <T>(db: D1Database, sql: string, ...values: unknown[]) =>
  db
    .prepare(sql)
    .bind(...values)
    .first<T>();
export const run = (db: D1Database, sql: string, ...values: unknown[]) =>
  db
    .prepare(sql)
    .bind(...values)
    .run();

/**
 * Writes many rows with one statement and one parameter. A page of offers then
 * costs about twenty queries instead of several per offer.
 */
export function bulk(
  db: D1Database,
  table: string,
  columns: string[],
  rows: object[],
  conflict = "",
) {
  const picks = columns.map((c) => `json_extract(value,'$.${c}')`).join(",");
  return db
    .prepare(
      `INSERT INTO ${table}(${columns.join(",")}) SELECT ${picks} FROM json_each(?) WHERE 1 ${conflict}`,
    )
    .bind(JSON.stringify(rows));
}
/** Later rows replace earlier ones with the same key. */
export const unique = <T>(rows: T[], key: (row: T) => string) => [
  ...new Map(rows.map((row) => [key(row), row])).values(),
];

export async function setting<T>(
  db: D1Database,
  key: string,
  fallback: T,
): Promise<T> {
  const row = await first<{ value: string }>(
    db,
    "SELECT value FROM deal_settings WHERE key=?",
    key,
  );
  if (!row) return fallback;
  try {
    return JSON.parse(row.value) as T;
  } catch {
    return fallback;
  }
}
export const saveSetting = (db: D1Database, key: string, value: unknown) =>
  run(
    db,
    "INSERT INTO deal_settings VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value",
    key,
    JSON.stringify(value),
  );
export const weights = async (db: D1Database): Promise<ScoreWeights> => ({
  ...DEFAULT_WEIGHTS,
  ...(await setting<Partial<ScoreWeights>>(db, "weights", {})),
});
/** Cached answers carry this number, so one write makes all of them stale. */
export const touch = (db: D1Database) =>
  run(
    db,
    "INSERT INTO deal_settings VALUES ('version','1') ON CONFLICT(key) DO UPDATE SET value=CAST(value AS INTEGER)+1",
  );
export const audit = (
  db: D1Database,
  actor: string,
  action: string,
  target: string,
) =>
  run(
    db,
    "INSERT INTO audit_log(id,actor,action,target,created_at) VALUES (?,?,?,?,?)",
    crypto.randomUUID(),
    actor,
    `deals.${action}`,
    target,
    Date.now(),
  );
