import { constants, createReadStream } from "node:fs";
import {
  mkdir,
  open,
  readdir,
  readFile,
  realpath,
  rm,
  stat,
  writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, isAbsolute, join, relative, resolve } from "node:path";
import { randomUUID } from "node:crypto";
import {
  checksumSha256,
  createFileReference,
  detectFileFormat,
  randomId,
  sanitizeFilename,
  toUint8Array,
  type TempFileRecord,
  type TempStorageAdapter,
  type TempStoreOptions,
  type UniversalFileReference,
} from "./index.ts";

/** Resolve and read a file strictly inside an allowed directory. */
export async function readAllowedFile(
  root: string,
  requested: string,
  options: { limit?: number } = {},
): Promise<UniversalFileReference> {
  const limit = options.limit ?? 16 * 1024 * 1024;
  const canonicalRoot = await realpath(root);
  const candidate = resolve(canonicalRoot, requested);
  const canonicalFile = await realpath(candidate);
  const rel = relative(canonicalRoot, canonicalFile);
  if (!rel || rel.startsWith("..") || isAbsolute(rel))
    throw new Error("File outside permitted directory.");
  const handle = await open(
    canonicalFile,
    constants.O_RDONLY | constants.O_NOFOLLOW,
  );
  try {
    const info = await handle.stat();
    if (!info.isFile()) throw new Error("Not a regular file.");
    if (info.size > limit)
      throw new Error(`File exceeds the ${limit} byte limit.`);
    const bytes = new Uint8Array(info.size);
    const { bytesRead } = await handle.read(bytes, 0, bytes.length, 0);
    const actual = bytes.subarray(0, bytesRead);
    return createFileReference({
      id: randomUUID(),
      name: basename(canonicalFile),
      bytes: actual,
      source: "node",
      storage: "local-filesystem",
      temporary: false,
      lastModified: info.mtimeMs,
      checksum: true,
      metadata: { path: rel },
    });
  } finally {
    await handle.close();
  }
}

/** Stream a file from an allowed root without loading it into a base64 string. */
export function streamAllowedFile(root: string, requested: string) {
  return (async () => {
    const canonicalRoot = await realpath(root);
    const canonicalFile = await realpath(resolve(canonicalRoot, requested));
    const rel = relative(canonicalRoot, canonicalFile);
    if (!rel || rel.startsWith("..") || isAbsolute(rel))
      throw new Error("File outside permitted directory.");
    return createReadStream(canonicalFile);
  })();
}

export type NodeTempStore = TempStorageAdapter & {
  directory: string;
  dispose(): Promise<void>;
};

/**
 * Local Node temporary directory adapter. Each file gets its own random
 * directory with owner-only permissions; expiration removes files from disk.
 */
export async function createNodeTempStore(
  options: TempStoreOptions & { directory?: string; prefix?: string } = {},
): Promise<NodeTempStore> {
  const base =
    options.directory ??
    join(tmpdir(), `utilora-temp-${options.prefix ?? "local"}`);
  const directory = join(base, randomUUID());
  await mkdir(directory, { recursive: true, mode: 0o700 });
  const maxTotalBytes = options.maxTotalBytes ?? 128 * 1024 * 1024;
  const maxEntryBytes = options.maxEntryBytes ?? 16 * 1024 * 1024;
  const maxEntries = options.maxEntries ?? 200;
  const defaultTtlMs = options.defaultTtlMs ?? 30 * 60 * 1000;
  const clock = options.now ?? (() => Date.now());
  const meta = new Map<string, Omit<TempFileRecord, "bytes">>();

  const fileOf = (id: string) => join(directory, `${id}.bin`);
  const readBytes = async (id: string) => {
    try {
      return new Uint8Array(await readFile(fileOf(id)));
    } catch {
      return null;
    }
  };

  async function cleanup(now = clock()) {
    let removed = 0;
    let freedBytes = 0;
    for (const [id, record] of meta) {
      if (record.expiresAt <= now) {
        await rm(fileOf(id), { force: true });
        meta.delete(id);
        removed++;
        freedBytes += record.size;
      }
    }
    return { removed, freedBytes };
  }

  return {
    directory,
    async put(input) {
      await cleanup();
      const bytes = toUint8Array(input.bytes);
      if (bytes.length > maxEntryBytes)
        throw new Error(`Temporary file exceeds ${maxEntryBytes} bytes.`);
      if (meta.size >= maxEntries)
        throw new Error("Temporary storage is full.");
      const current = [...meta.values()].reduce((sum, r) => sum + r.size, 0);
      if (current + bytes.length > maxTotalBytes)
        throw new Error("Temporary storage quota exceeded.");
      const detected = detectFileFormat({
        bytes,
        name: input.name,
        mime: input.mime,
      });
      const now = clock();
      const id = randomId("tmp");
      await writeFile(fileOf(id), bytes, { mode: 0o600 });
      const record: TempFileRecord = {
        id,
        name: input.name,
        safeName: sanitizeFilename(input.name),
        mime: detected.mime,
        format: detected.format,
        size: bytes.length,
        ownerId: input.ownerId,
        createdAt: now,
        expiresAt: now + (input.ttlMs ?? defaultTtlMs),
        metadata: input.metadata,
        bytes,
      };
      const stored = { ...record } as Partial<TempFileRecord>;
      delete stored.bytes;
      meta.set(id, stored as Omit<TempFileRecord, "bytes">);
      return record;
    },
    async get(id, ownerId) {
      await cleanup();
      const record = meta.get(id);
      if (!record || record.ownerId !== ownerId) return null;
      const bytes = await readBytes(id);
      if (!bytes) return null;
      return { ...record, bytes };
    },
    async delete(id, ownerId) {
      const record = meta.get(id);
      if (!record || record.ownerId !== ownerId) return false;
      meta.delete(id);
      await rm(fileOf(id), { force: true });
      return true;
    },
    async list(ownerId) {
      await cleanup();
      return [...meta.values()]
        .filter((record) => record.ownerId === ownerId)
        .sort((a, b) => b.createdAt - a.createdAt);
    },
    cleanup: async (now = clock()) => cleanup(now),
    async stats(ownerId) {
      await cleanup();
      const owned = [...meta.values()].filter(
        (record) => !ownerId || record.ownerId === ownerId,
      );
      return {
        count: owned.length,
        bytes: owned.reduce((sum, record) => sum + record.size, 0),
        maxBytes: maxTotalBytes,
        maxEntries,
      };
    },
    async clearOwner(ownerId) {
      let removed = 0;
      for (const [id, record] of meta) {
        if (record.ownerId === ownerId) {
          meta.delete(id);
          await rm(fileOf(id), { force: true });
          removed++;
        }
      }
      return removed;
    },
    async dispose() {
      meta.clear();
      await rm(directory, { recursive: true, force: true });
    },
  };
}

/** Compute checksums for a directory listing without reading arbitrary paths. */
export async function checksumNodeFile(
  root: string,
  requested: string,
  options: { limit?: number } = {},
) {
  const file = await readAllowedFile(root, requested, options);
  return {
    name: file.name,
    size: file.size,
    format: file.format,
    checksum: file.bytes ? checksumSha256(file.bytes) : "",
  };
}

/** List safe files in a temp directory (metadata only). */
export async function listNodeTempDirectory(directory: string) {
  const names = await readdir(directory);
  const entries: { name: string; size: number; modifiedAt: number }[] = [];
  for (const name of names) {
    const info = await stat(join(directory, name));
    if (info.isFile())
      entries.push({ name, size: info.size, modifiedAt: info.mtimeMs });
  }
  return entries;
}
