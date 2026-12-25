import {
  createDownloadManager,
  createFileReference,
  createMemoryTempStore,
  detectFileFormat,
  randomId,
  sanitizeFilename,
  startCleanupTimer,
  toUint8Array,
  type TempFileRecord,
  type TempStorageAdapter,
  type TempStoreOptions,
  type UniversalFileReference,
} from "./index.ts";

export type BrowserCapability = {
  workers: boolean;
  wasm: boolean;
  offscreenCanvas: boolean;
  webCodecs: boolean;
  sharedArrayBuffer: boolean;
  crossOriginIsolated: boolean;
  indexedDB: boolean;
  opfs: boolean;
  fileSystemAccess: boolean;
  clipboard: boolean;
  streams: boolean;
  compressionStreams: boolean;
  createImageBitmap: boolean;
};

export function detectBrowserCapabilities(
  scope: Record<string, unknown> = globalThis as unknown as Record<
    string,
    unknown
  >,
): BrowserCapability {
  const nav = (scope.navigator ?? {}) as Record<string, unknown>;
  const storage = (nav.storage ?? {}) as Record<string, unknown>;
  const has = (name: string) => typeof scope[name] !== "undefined";
  return {
    workers: has("Worker"),
    wasm: has("WebAssembly"),
    offscreenCanvas: has("OffscreenCanvas"),
    webCodecs: has("VideoEncoder") && has("VideoDecoder"),
    sharedArrayBuffer: has("SharedArrayBuffer"),
    crossOriginIsolated: scope.crossOriginIsolated === true,
    indexedDB: has("indexedDB"),
    opfs:
      typeof (storage.getDirectory === "function") &&
      Boolean(navigator?.storage),
    fileSystemAccess:
      typeof (scope as { showOpenFilePicker?: unknown }).showOpenFilePicker ===
      "function",
    clipboard: Boolean(
      (nav.clipboard as { writeText?: unknown } | undefined)?.writeText,
    ),
    streams: has("ReadableStream") && has("WritableStream"),
    compressionStreams: has("CompressionStream") && has("DecompressionStream"),
    createImageBitmap: has("createImageBitmap"),
  };
}

export type BrowserFileInputOptions = {
  maxBytes?: number;
  ownerId?: string;
  id?: string;
  verifySignature?: boolean;
};

/** Read a browser File into a universal file reference without uploading it. */
export async function fileToReference(
  file: File,
  options: BrowserFileInputOptions = {},
): Promise<UniversalFileReference> {
  const maxBytes = options.maxBytes ?? 16 * 1024 * 1024;
  if (file.size > maxBytes)
    throw new Error(`File exceeds the ${maxBytes} byte limit.`);
  const bytes = new Uint8Array(await file.arrayBuffer());
  return createFileReference({
    id: options.id ?? randomId("file"),
    name: file.name || "file",
    mime: file.type || "application/octet-stream",
    bytes,
    source: "browser",
    storage: "memory",
    ownerId: options.ownerId,
    temporary: true,
    lastModified: file.lastModified,
    checksum: false,
  });
}

export function selectBrowserFiles(options: {
  accept?: string;
  multiple?: boolean;
}): Promise<File[]> {
  return new Promise((resolve) => {
    if (typeof document === "undefined") {
      resolve([]);
      return;
    }
    const input = document.createElement("input");
    input.type = "file";
    input.accept = options.accept ?? "";
    input.multiple = options.multiple ?? false;
    input.style.position = "fixed";
    input.style.opacity = "0";
    input.style.pointerEvents = "none";
    input.addEventListener("change", () => {
      const files = Array.from(input.files ?? []);
      input.remove();
      resolve(files);
    });
    input.addEventListener("cancel", () => {
      input.remove();
      resolve([]);
    });
    document.body.append(input);
    input.click();
  });
}

function openDb(
  name = "utilora.temp-files",
  version = 1,
): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("IndexedDB is unavailable."));
      return;
    }
    const request = indexedDB.open(name, version);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains("files"))
        db.createObjectStore("files", { keyPath: "id" });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () =>
      reject(request.error ?? new Error("IndexedDB failed."));
  });
}

async function idbRequest<T>(
  mode: IDBTransactionMode,
  action: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  const db = await openDb();
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction("files", mode);
      const request = action(tx.objectStore("files"));
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
      tx.onabort = () => reject(tx.error ?? new Error("IndexedDB aborted."));
    });
  } finally {
    db.close();
  }
}

type StoredBrowserRecord = Omit<TempFileRecord, "bytes"> & {
  bytes?: Uint8Array;
  opfsPath?: string;
};

async function opfsRoot(): Promise<FileSystemDirectoryHandle | null> {
  try {
    const storage = navigator?.storage as
      | (StorageManager & {
          getDirectory?: () => Promise<FileSystemDirectoryHandle>;
        })
      | undefined;
    if (!storage?.getDirectory) return null;
    const root = await storage.getDirectory();
    return await root.getDirectoryHandle("utilora-temp", { create: true });
  } catch {
    return null;
  }
}

async function opfsWrite(id: string, bytes: Uint8Array) {
  const root = await opfsRoot();
  if (!root) return null;
  try {
    const handle = await root.getFileHandle(`${id}.bin`, { create: true });
    const writable = await handle.createWritable();
    await writable.write(bytes as unknown as BlobPart);
    await writable.close();
    return `utilora-temp/${id}.bin`;
  } catch {
    return null;
  }
}

async function opfsRead(id: string): Promise<Uint8Array | null> {
  const root = await opfsRoot();
  if (!root) return null;
  try {
    const handle = await root.getFileHandle(`${id}.bin`);
    const file = await handle.getFile();
    return new Uint8Array(await file.arrayBuffer());
  } catch {
    return null;
  }
}

async function opfsDelete(id: string) {
  const root = await opfsRoot();
  if (!root) return;
  try {
    await root.removeEntry(`${id}.bin`);
  } catch {
    // Ignore missing entries.
  }
}

/**
 * Browser temporary store: IndexedDB holds metadata (and bytes fallback);
 * OPFS holds bytes when supported. Files are owner-scoped and expire.
 */
export function createBrowserTempStore(
  options: TempStoreOptions = {},
): TempStorageAdapter {
  const maxTotalBytes = options.maxTotalBytes ?? 64 * 1024 * 1024;
  const maxEntryBytes = options.maxEntryBytes ?? 16 * 1024 * 1024;
  const maxEntries = options.maxEntries ?? 200;
  const defaultTtlMs = options.defaultTtlMs ?? 30 * 60 * 1000;
  const clock = options.now ?? (() => Date.now());

  const all = () =>
    idbRequest<StoredBrowserRecord[]>("readonly", (store) => store.getAll());
  const getRaw = (id: string) =>
    idbRequest<StoredBrowserRecord | undefined>("readonly", (store) =>
      store.get(id),
    );
  const putRaw = (record: StoredBrowserRecord) =>
    idbRequest<IDBValidKey>("readwrite", (store) => store.put(record));
  const deleteRaw = (id: string) =>
    idbRequest<undefined>("readwrite", (store) => store.delete(id));
  const metaOf = (record: StoredBrowserRecord) => {
    const meta = { ...record } as Partial<StoredBrowserRecord>;
    delete meta.bytes;
    delete meta.opfsPath;
    return meta as Omit<TempFileRecord, "bytes">;
  };

  async function cleanup(now = clock()) {
    let removed = 0;
    let freedBytes = 0;
    const records = await all();
    for (const record of records) {
      if (record.expiresAt <= now) {
        await deleteRaw(record.id);
        await opfsDelete(record.id);
        freedBytes += record.size;
        removed++;
      }
    }
    return { removed, freedBytes };
  }

  return {
    async put(input) {
      await cleanup();
      const bytes = toUint8Array(input.bytes);
      if (bytes.length > maxEntryBytes)
        throw new Error(`Temporary file exceeds ${maxEntryBytes} bytes.`);
      const existing = await all();
      if (existing.length >= maxEntries)
        throw new Error("Temporary browser storage is full.");
      if (
        existing.reduce((sum, record) => sum + record.size, 0) + bytes.length >
        maxTotalBytes
      )
        throw new Error("Temporary browser storage quota exceeded.");
      const detected = detectFileFormat({
        bytes,
        name: input.name,
        mime: input.mime,
      });
      const now = clock();
      const id = randomId("tmp");
      const opfsPath = await opfsWrite(id, bytes);
      const record: StoredBrowserRecord = {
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
        bytes: opfsPath ? undefined : bytes,
        opfsPath: opfsPath ?? undefined,
      };
      await putRaw(record);
      return { ...record, bytes } as TempFileRecord;
    },
    async get(id, ownerId) {
      await cleanup();
      const record = await getRaw(id);
      if (!record || record.ownerId !== ownerId) return null;
      const bytes = record.opfsPath
        ? ((await opfsRead(record.id)) ?? record.bytes)
        : record.bytes;
      if (!bytes) return null;
      return { ...record, bytes } as TempFileRecord;
    },
    async delete(id, ownerId) {
      const record = await getRaw(id);
      if (!record || record.ownerId !== ownerId) return false;
      await deleteRaw(id);
      await opfsDelete(id);
      return true;
    },
    async list(ownerId) {
      await cleanup();
      return (await all())
        .filter((record) => record.ownerId === ownerId)
        .sort((a, b) => b.createdAt - a.createdAt)
        .map(metaOf);
    },
    async cleanup(now = clock()) {
      return cleanup(now);
    },
    async stats(ownerId) {
      await cleanup();
      const owned = (await all()).filter(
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
      for (const record of await all()) {
        if (record.ownerId === ownerId) {
          await deleteRaw(record.id);
          await opfsDelete(record.id);
          removed++;
        }
      }
      return removed;
    },
  };
}

/** Memory store used by the browser workbench for active execution files. */
export function createActiveFileStore(ownerId = "local-browser") {
  const store = createMemoryTempStore({
    maxTotalBytes: 192 * 1024 * 1024,
    maxEntries: 400,
    defaultTtlMs: 30 * 60 * 1000,
  });
  const timer = startCleanupTimer(store);
  return {
    store,
    ownerId,
    dispose() {
      timer();
      void store.clearOwner(ownerId);
    },
  };
}

export function createBrowserDownloadManager(
  packageFiles?: (
    files: { name: string; bytes: Uint8Array }[],
  ) => Promise<Uint8Array>,
) {
  return createDownloadManager({
    createObjectUrl: (blob) => URL.createObjectURL(blob),
    revokeObjectUrl: (url) => URL.revokeObjectURL(url),
    triggerDownload: (url, filename) => {
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = filename;
      anchor.rel = "noopener";
      document.body.append(anchor);
      anchor.click();
      anchor.remove();
    },
    packageFiles,
  });
}

/** Revocable object URL registry for previews. */
export function createObjectUrlRegistry() {
  const urls = new Map<string, string>();
  return {
    create(id: string, blob: Blob) {
      this.revoke(id);
      const url = URL.createObjectURL(blob);
      urls.set(id, url);
      return url;
    },
    revoke(id: string) {
      const url = urls.get(id);
      if (url) {
        URL.revokeObjectURL(url);
        urls.delete(id);
      }
    },
    clear() {
      for (const url of urls.values()) URL.revokeObjectURL(url);
      urls.clear();
    },
  };
}

export function readClipboardImage(): Promise<File | null> {
  if (typeof navigator === "undefined" || !navigator.clipboard?.read)
    return Promise.resolve(null);
  return navigator.clipboard
    .read()
    .then((items) => {
      for (const item of items) {
        const type = item.types.find((value) => value.startsWith("image/"));
        if (type) {
          return item.getType(type).then(
            (blob) =>
              new File([blob], `clipboard.${type.split("/")[1] ?? "png"}`, {
                type,
              }),
          );
        }
      }
      return null;
    })
    .catch(() => null);
}

export function supportsDirectorySelection() {
  return typeof window !== "undefined" && "showDirectoryPicker" in window;
}
