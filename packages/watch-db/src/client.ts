import type { DatabaseSync as DatabaseSyncType } from "node:sqlite";
import path from "node:path";
import fs from "node:fs";

const sqliteMod = process.getBuiltinModule("node:sqlite") as {
  DatabaseSync: new (path: string) => DatabaseSyncType;
};

export interface DbQueryResult<T = Record<string, unknown>> {
  results: T[];
  changes?: number;
}

export interface DbAdapter {
  all<T = Record<string, unknown>>(
    sql: string,
    params?: unknown[],
  ): Promise<T[]>;
  get<T = Record<string, unknown>>(
    sql: string,
    params?: unknown[],
  ): Promise<T | undefined>;
  run(sql: string, params?: unknown[]): Promise<{ changes: number }>;
  exec(sql: string): Promise<void>;
}

/**
 * Local SQLite adapter using Node.js built-in node:sqlite (DatabaseSync)
 * for zero-native-build local development, Next.js SSR, and Vitest.
 */
export class SqliteDbAdapter implements DbAdapter {
  private db: DatabaseSyncType;

  constructor(dbPath?: string) {
    const resolvedPath =
      dbPath ??
      process.env.UTILORA_DB_PATH ??
      path.resolve(process.cwd(), ".data", "utilora-watch.db");

    if (resolvedPath !== ":memory:") {
      fs.mkdirSync(path.dirname(resolvedPath), { recursive: true });
    }
    this.db = new sqliteMod.DatabaseSync(resolvedPath);
    this.db.exec("PRAGMA journal_mode = WAL;");
    this.db.exec("PRAGMA foreign_keys = ON;");
  }

  async all<T = Record<string, unknown>>(
    sql: string,
    params: unknown[] = [],
  ): Promise<T[]> {
    const stmt = this.db.prepare(sql);
    const rows = stmt.all(
      ...(params as Array<string | number | bigint | Uint8Array | null>),
    ) as T[];
    return rows.map((r) => (r && typeof r === "object" ? { ...r } : r));
  }

  async get<T = Record<string, unknown>>(
    sql: string,
    params: unknown[] = [],
  ): Promise<T | undefined> {
    const stmt = this.db.prepare(sql);
    const row = stmt.get(
      ...(params as Array<string | number | bigint | Uint8Array | null>),
    ) as T | undefined;
    return row && typeof row === "object" ? { ...row } : row;
  }

  async run(sql: string, params: unknown[] = []): Promise<{ changes: number }> {
    const stmt = this.db.prepare(sql);
    const info = stmt.run(
      ...(params as Array<string | number | bigint | Uint8Array | null>),
    );
    return { changes: Number(info.changes ?? 0) };
  }

  async exec(sql: string): Promise<void> {
    this.db.exec(sql);
  }

  close(): void {
    this.db.close();
  }
}

/**
 * Cloudflare D1 compatible wrapper implementing the same DbAdapter interface.
 */
export interface D1DatabaseLike {
  prepare(query: string): {
    bind(...values: unknown[]): {
      all<T = Record<string, unknown>>(): Promise<{ results: T[] }>;
      first<T = Record<string, unknown>>(): Promise<T | null>;
      run(): Promise<{ meta: { changes: number } }>;
    };
  };
  exec(query: string): Promise<unknown>;
}

export class D1DbAdapter implements DbAdapter {
  constructor(private readonly d1: D1DatabaseLike) {}

  async all<T = Record<string, unknown>>(
    sql: string,
    params: unknown[] = [],
  ): Promise<T[]> {
    const res = await this.d1
      .prepare(sql)
      .bind(...params)
      .all<T>();
    return res.results;
  }

  async get<T = Record<string, unknown>>(
    sql: string,
    params: unknown[] = [],
  ): Promise<T | undefined> {
    const res = await this.d1
      .prepare(sql)
      .bind(...params)
      .first<T>();
    return res ?? undefined;
  }

  async run(sql: string, params: unknown[] = []): Promise<{ changes: number }> {
    const res = await this.d1
      .prepare(sql)
      .bind(...params)
      .run();
    return { changes: res.meta?.changes ?? 0 };
  }

  async exec(sql: string): Promise<void> {
    await this.d1.exec(sql);
  }
}

let singletonDb: SqliteDbAdapter | null = null;

export function getLocalDb(dbPath?: string): SqliteDbAdapter {
  if (dbPath) {
    return new SqliteDbAdapter(dbPath);
  }
  if (!singletonDb) {
    singletonDb = new SqliteDbAdapter();
  }
  return singletonDb;
}
