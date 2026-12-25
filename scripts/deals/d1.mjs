// A small D1 look-alike on node:sqlite, so scripts use the same code as the API.
import { DatabaseSync } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";

export function openD1(file = ":memory:") {
  const db = new DatabaseSync(file);
  const root = new URL("../../apps/api/migrations/", import.meta.url);
  db.exec("PRAGMA foreign_keys=ON");
  // A kept file already has its tables.
  const made = db
    .prepare("SELECT 1 FROM sqlite_master WHERE name='deals'")
    .get();
  for (const name of made
    ? []
    : readdirSync(root)
        .filter((f) => f.endsWith(".sql"))
        .sort())
    db.exec(readFileSync(new URL(name, root), "utf8"));
  const prepare = (sql) => {
    const statement = db.prepare(sql);
    const bind = (...values) => ({
      now: () => ({
        meta: { changes: Number(statement.run(...values).changes) },
      }),
      first: async () => statement.get(...values) ?? null,
      run: async () => ({
        meta: { changes: Number(statement.run(...values).changes) },
      }),
      all: async () => ({ results: statement.all(...values) }),
      bind,
    });
    return bind();
  };
  const batch = async (list) => {
    db.exec("BEGIN");
    try {
      const out = [];
      // No pause inside the transaction, so parallel sources cannot mix.
      for (const s of list) out.push(s.now());
      db.exec("COMMIT");
      return out;
    } catch (error) {
      db.exec("ROLLBACK");
      throw error;
    }
  };
  return { sqlite: db, d1: { prepare, batch } };
}
export const literal = (v) =>
  v === null || v === undefined
    ? "NULL"
    : typeof v === "number" || typeof v === "bigint"
      ? String(v)
      : `'${String(v).replaceAll("'", "''")}'`;
