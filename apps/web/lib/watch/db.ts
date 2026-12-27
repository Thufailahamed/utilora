import path from "node:path";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import {
  D1DbAdapter,
  getLocalDb,
  runMigrations,
  type D1DatabaseLike,
  type DbAdapter,
} from "@utilora/watch-db";
import { seedDatabase } from "@utilora/watch-ingestion";

let initPromise: Promise<DbAdapter> | null = null;

async function getWorkerD1(): Promise<D1DatabaseLike | undefined> {
  try {
    const ctx = await getCloudflareContext({ async: true });
    return (ctx.env as { WATCH_DB?: D1DatabaseLike }).WATCH_DB;
  } catch {
    // Not running inside Cloudflare Workers / OpenNext context.
    return undefined;
  }
}

export async function getWatchDb(): Promise<DbAdapter> {
  const d1 = await getWorkerD1();
  if (d1) {
    return new D1DbAdapter(d1);
  }

  if (!initPromise) {
    initPromise = (async () => {
      const dbPath =
        process.env.UTILORA_DB_PATH ??
        path.resolve(process.cwd(), "../../.data/utilora-watch.db");
      const db = getLocalDb(dbPath);
      await runMigrations(db);
      const count = await db.get<{ cnt: number }>(
        `SELECT COUNT(*) as cnt FROM titles`,
      );
      if (!count || count.cnt === 0) {
        await seedDatabase(db);
      }
      return db;
    })().catch((err) => {
      initPromise = null;
      throw err;
    });
  }
  return initPromise;
}
