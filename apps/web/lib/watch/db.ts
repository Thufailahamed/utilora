import path from "node:path";
import { getLocalDb, runMigrations, type DbAdapter } from "@utilora/watch-db";
import { seedDatabase } from "@utilora/watch-ingestion";

let initPromise: Promise<DbAdapter> | null = null;

export async function getWatchDb(): Promise<DbAdapter> {
  if (!initPromise) {
    initPromise = (async () => {
      const dbPath =
        process.env.UTILORA_DB_PATH ??
        path.resolve(process.cwd(), "../../.data/utilora-watch.db");
      const db = getLocalDb(dbPath);
      await runMigrations(db);
      const count = await db.get<{ cnt: number }>(`SELECT COUNT(*) as cnt FROM titles`);
      if (!count || count.cnt === 0) {
        await seedDatabase(db);
      }
      return db;
    })();
  }
  return initPromise;
}
