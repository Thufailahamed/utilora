"use client";

import {
  createMemoryTempStore,
  startCleanupTimer,
  type TempFileRecord,
} from "@utilora/file-core";
import type { ExecutionFiles, StoredFileHandle } from "@utilora/tool-registry";

const OWNER_KEY = "utilora.temporary.owner";
const TTL_MS = 30 * 60 * 1000;

function ownerId() {
  if (typeof window === "undefined") return "server";
  try {
    const existing = window.localStorage.getItem(OWNER_KEY);
    if (existing && /^[A-Za-z0-9_.:-]{8,100}$/.test(existing)) return existing;
    const created =
      typeof crypto !== "undefined" && "randomUUID" in crypto
        ? `owner_${crypto.randomUUID()}`
        : `owner_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 12)}`;
    window.localStorage.setItem(OWNER_KEY, created);
    return created;
  } catch {
    return "owner_memory";
  }
}

const store = createMemoryTempStore({
  maxTotalBytes: 192 * 1024 * 1024,
  maxEntryBytes: 16 * 1024 * 1024,
  maxEntries: 400,
  defaultTtlMs: TTL_MS,
});
let timerStarted = false;

function startTimer() {
  if (timerStarted || typeof window === "undefined") return;
  timerStarted = true;
  startCleanupTimer(store, 60_000);
}

function owner() {
  startTimer();
  return ownerId();
}

export const webFiles = {
  owner() {
    return owner();
  },
  async write(
    bytes: Uint8Array,
    name: string,
    mime?: string,
  ): Promise<TempFileRecord> {
    return store.put({ bytes, name, mime, ownerId: owner(), ttlMs: TTL_MS });
  },
  async get(id: string): Promise<TempFileRecord | null> {
    return store.get(id, owner());
  },
  async getMany(ids: string[]): Promise<Record<string, TempFileRecord>> {
    const entries = await Promise.all(
      ids.map(async (id) => [id, await store.get(id, owner())] as const),
    );
    return Object.fromEntries(
      entries.filter((entry): entry is readonly [string, TempFileRecord] =>
        Boolean(entry[1]),
      ),
    );
  },
  async readFile(id: string): Promise<Uint8Array> {
    const record = await store.get(id, owner());
    if (!record)
      throw Object.assign(
        new Error(
          "This temporary file reference has expired or is unavailable in this browser session.",
        ),
        { code: "FILE_UNAVAILABLE" },
      );
    return record.bytes;
  },
  async writeFile(
    bytes: Uint8Array,
    meta: { name: string; mime?: string },
  ): Promise<StoredFileHandle> {
    const record = await store.put({
      bytes,
      name: meta.name,
      mime: meta.mime,
      ownerId: owner(),
      ttlMs: TTL_MS,
    });
    return {
      fileId: record.id,
      name: record.safeName,
      mime: record.mime,
      size: record.size,
      format: record.format,
    };
  },
  async deleteMany(ids: string[]) {
    await Promise.all(ids.map((id) => store.delete(id, owner())));
  },
  async list() {
    return store.list(owner());
  },
  async stats() {
    return store.stats(owner());
  },
  async cleanup() {
    return store.cleanup();
  },
  async clear() {
    return store.clearOwner(owner());
  },
  executionFiles(): ExecutionFiles {
    return {
      readFile: (id) => webFiles.readFile(id),
      writeFile: (bytes, meta) => webFiles.writeFile(bytes, meta),
      preferReferences: true,
    };
  },
  executionFilesWithCleanup() {
    return {
      ...webFiles.executionFiles(),
      cleanupExecutionFiles: (ids: string[]) => webFiles.deleteMany(ids),
    };
  },
};
