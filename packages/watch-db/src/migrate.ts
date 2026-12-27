import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { DbAdapter } from "./client.js";
import { getLocalDb } from "./client.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const MIGRATIONS_DIR = path.resolve(__dirname, "../migrations");

export async function runMigrations(db: DbAdapter): Promise<string[]> {
  await db.exec(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version TEXT PRIMARY KEY,
      applied_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  const files = fs
    .readdirSync(MIGRATIONS_DIR)
    .filter((f) => f.endsWith(".sql"))
    .sort();

  const applied = new Set(
    (
      await db.all<{ version: string }>("SELECT version FROM schema_migrations")
    ).map((r) => r.version),
  );

  const newlyApplied: string[] = [];
  for (const file of files) {
    if (applied.has(file)) continue;
    const sql = fs.readFileSync(path.join(MIGRATIONS_DIR, file), "utf8");
    await db.exec(sql);
    await db.run("INSERT INTO schema_migrations (version) VALUES (?)", [file]);
    newlyApplied.push(file);
  }
  return newlyApplied;
}

if (
  import.meta.url === `file://${process.argv[1]}` ||
  process.argv[1]?.endsWith("migrate.ts")
) {
  const db = getLocalDb();
  runMigrations(db)
    .then((applied) => {
      console.log(
        applied.length > 0
          ? `Applied migrations: ${applied.join(", ")}`
          : "Database schema is already up to date.",
      );
      process.exit(0);
    })
    .catch((err) => {
      console.error("Migration failed:", err);
      process.exit(1);
    });
}
