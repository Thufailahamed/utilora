"use client";

import { useEffect, useState } from "react";
import {
  clearLocalWorkspaceData,
  clearWorkflowRuns,
  createCollection,
  createProject,
  deleteCollection,
  deleteProject,
  deleteWorkflow,
  deleteWorkflowRun,
  notifyStoreChanged,
  readCollections,
  readDownloads,
  readFavorites,
  readJSON,
  readProjects,
  readRecents,
  readWorkflowRuns,
  readWorkflows,
  recordDownload,
  removeDownload,
  removeStored,
  setCollectionTools,
  updateCollection,
  updateProject,
  writeJSON,
  type Collection,
  type DownloadRecord,
  type Project,
  type WorkflowDefinition,
  type WorkflowRun,
} from "./local-store";
import {
  DEFAULT_COLLECTION_TONE,
  DEFAULT_PROJECT_TONE,
  getWorkspaceTone,
  isSafeToneHex,
  WORKSPACE_LIMITS,
} from "./workspace-meta";

/* -------------------------------------------------------------------------- */
/*  Types                                                                     */
/* -------------------------------------------------------------------------- */

export type SavedItem = {
  id: string;
  toolId: string;
  name: string;
  createdAt: number;
  updatedAt?: number;
  note?: string;
  pinned?: boolean;
  value: unknown;
};

export type LocalFile = {
  id: string;
  name: string;
  mime: string;
  size: number;
  bytes: number[];
  toolId: string | null;
  createdAt: number;
  updatedAt?: number;
};

export type WorkspaceCollection = Collection & {
  description: string;
  color: string;
};

export type ProjectStatus = "active" | "paused" | "completed";

export type WorkspaceProject = Project & {
  color: string;
  status: ProjectStatus;
};

export type FileStorageSummary = {
  count: number;
  limit: number;
  bytesUsed: number;
  maxFileBytes: number;
  maxTotalBytes: number;
  percentUsed: number;
};

export type WorkspaceStats = {
  favorites: number;
  recents: number;
  savedItems: number;
  collections: number;
  files: number;
  projects: number;
  workflows: number;
  workflowRuns: number;
  downloads: number;
  fileBytes: number;
  savedItemsBytes: number;
  localStorageBytes: number;
  totalLocalBytes: number;
  fileLimit: number;
  itemLimit: number;
  maxFileBytes: number;
};

export type WorkspaceChangeScope =
  | "savedItems"
  | "localFiles"
  | "favorites"
  | "recent"
  | "collections"
  | "projects"
  | "workflows"
  | "workflowRuns"
  | "downloads"
  | "settings"
  | "*";

export type WorkspaceBackup = {
  version: 1;
  exportedAt: number;
  favorites: string[];
  recents: string[];
  collections: WorkspaceCollection[];
  projects: WorkspaceProject[];
  workflows: WorkflowDefinition[];
  workflowRuns: WorkflowRun[];
  downloads: DownloadRecord[];
  savedItemsMeta: Array<{
    id: string;
    toolId: string;
    name: string;
    note?: string;
    pinned?: boolean;
    createdAt: number;
    updatedAt?: number;
    value?: unknown;
  }>;
};

/* -------------------------------------------------------------------------- */
/*  Constants & Validation Helpers                                            */
/* -------------------------------------------------------------------------- */

const DB_NAME = "utilora.workspace";
const DB_VERSION = 2;
const ITEM_LIMIT = WORKSPACE_LIMITS.savedItems;
const FILE_LIMIT = WORKSPACE_LIMITS.localFiles;
const MAX_FILE_BYTES = WORKSPACE_LIMITS.maxFileBytes;

const COLLECTION_META_KEY = "collectionMeta";
const PROJECT_META_KEY = "projectMeta";
const SAFE_MIME_RE = /^[a-z0-9!#$&^_.+-]+\/[a-z0-9!#$&^_.+-]+$/i;
const FORBIDDEN_KEYS = new Set(["__proto__", "constructor", "prototype"]);

export const WORKSPACE_CHANGE_EVENT = "utilora:workspace-change";

const hasWindow = () => typeof window !== "undefined";

function makeId(): string {
  if (hasWindow() && typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export function sanitizeFileName(
  raw: string,
  fallback = "Untitled file",
): string {
  const cleaned = raw
    .replaceAll("\\", "/")
    .split("/")
    .pop()
    ?.replace(/[\u0000-\u001f\u007f<>:"|?*]/g, "")
    .replace(/^\.+/, "")
    .trim()
    .slice(0, WORKSPACE_LIMITS.fileNameMax);
  return cleaned || fallback;
}

function normalizeMime(raw: string | undefined): string {
  if (!raw) return "application/octet-stream";
  const base = raw.split(";")[0]?.trim().toLowerCase() ?? "";
  return SAFE_MIME_RE.test(base) ? base : "application/octet-stream";
}

function formatIdbError(
  error: DOMException | null | undefined,
  fallback: string,
): Error {
  if (error?.name === "QuotaExceededError") {
    return new Error(
      "Browser storage is full. Delete some saved files or results and try again.",
    );
  }
  if (error?.name === "VersionError") {
    return new Error(
      "Workspace storage was updated in another tab. Refresh this page to continue.",
    );
  }
  return new Error(error?.message || fallback);
}

function estimateJsonBytes(value: unknown): number {
  try {
    const serialized = JSON.stringify(value);
    if (!serialized) return 0;
    return typeof TextEncoder !== "undefined"
      ? new TextEncoder().encode(serialized).byteLength
      : serialized.length;
  } catch {
    return 0;
  }
}

function estimateLocalStorageBytes(): number {
  if (!hasWindow()) return 0;
  try {
    let total = 0;
    for (let i = 0; i < window.localStorage.length; i += 1) {
      const key = window.localStorage.key(i);
      if (!key || !key.startsWith("utilora.")) continue;
      const val = window.localStorage.getItem(key) ?? "";
      total += (key.length + val.length) * 2;
    }
    return total;
  } catch {
    return 0;
  }
}

function isValidProjectStatus(value: unknown): value is ProjectStatus {
  return value === "active" || value === "paused" || value === "completed";
}

function stripForbiddenKeys<T>(input: Record<string, T>): Record<string, T> {
  const out: Record<string, T> = {};
  for (const [key, val] of Object.entries(input)) {
    if (!FORBIDDEN_KEYS.has(key)) out[key] = val;
  }
  return out;
}

/* -------------------------------------------------------------------------- */
/*  Reactive Event Bus & Subscriptions                                        */
/* -------------------------------------------------------------------------- */

const listeners = new Set<(scope: WorkspaceChangeScope) => void>();
let bridgeAttached = false;

function dispatchScopeOnly(scope: WorkspaceChangeScope) {
  for (const listener of listeners) {
    try {
      listener(scope);
    } catch {
      // Never let one subscriber break others.
    }
  }
  if (hasWindow()) {
    window.dispatchEvent(
      new CustomEvent(WORKSPACE_CHANGE_EVENT, {
        detail: { scope, timestamp: Date.now() },
      }),
    );
  }
}

function mapStorageKeyToScope(key: string): WorkspaceChangeScope {
  const stripped = key.startsWith("utilora.") ? key.slice(8) : key;
  switch (stripped) {
    case "savedItems":
    case "localFiles":
    case "favorites":
    case "recent":
    case "collections":
    case "projects":
    case "workflows":
    case "workflowRuns":
    case "downloads":
    case "settings":
      return stripped;
    case "collectionMeta":
      return "collections";
    case "projectMeta":
      return "projects";
    default:
      return "*";
  }
}

function ensureBridge() {
  if (!hasWindow() || bridgeAttached) return;
  bridgeAttached = true;

  window.addEventListener(WORKSPACE_CHANGE_EVENT, (event) => {
    const detail = (event as CustomEvent<{ scope?: string; key?: string }>)
      .detail;
    const rawKey =
      typeof detail?.scope === "string"
        ? detail.scope
        : typeof detail?.key === "string"
          ? detail.key
          : "*";
    const scope = mapStorageKeyToScope(rawKey);
    for (const listener of listeners) {
      try {
        listener(scope);
      } catch {
        // Ignore subscriber error.
      }
    }
  });

  window.addEventListener("storage", (event) => {
    if (event.key && !event.key.startsWith("utilora.")) return;
    const scope = event.key ? mapStorageKeyToScope(event.key) : "*";
    dispatchScopeOnly(scope);
  });
}

export function emitWorkspaceChange(scope: WorkspaceChangeScope = "*") {
  if (!hasWindow()) return;
  // notifyStoreChanged triggers STORAGE_EVENT, which our bridge fans out to
  // both in-process listeners and WORKSPACE_CHANGE_EVENT. If bridge isn't
  // attached yet, attach first.
  ensureBridge();
  notifyStoreChanged(scope);
}

export function subscribeWorkspace(
  listener: (scope: WorkspaceChangeScope) => void,
): () => void {
  ensureBridge();
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useWorkspaceVersion(scopes?: WorkspaceChangeScope[]): number {
  const [version, setVersion] = useState(0);
  const scopeKey = scopes ? scopes.slice().sort().join(",") : "*";

  useEffect(() => {
    const allowed =
      scopeKey === "*" ? null : new Set<string>(scopeKey.split(","));
    return subscribeWorkspace((scope) => {
      if (!allowed || scope === "*" || allowed.has(scope)) {
        setVersion((v) => v + 1);
      }
    });
  }, [scopeKey]);

  return version;
}

/* -------------------------------------------------------------------------- */
/*  IndexedDB Core                                                            */
/* -------------------------------------------------------------------------- */

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("IndexedDB is unavailable in this browser context."));
      return;
    }
    let request: IDBOpenDBRequest;
    try {
      request = indexedDB.open(DB_NAME, DB_VERSION);
    } catch (error) {
      reject(
        error instanceof Error
          ? error
          : new Error("Unable to open local workspace database."),
      );
      return;
    }
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains("items")) {
        db.createObjectStore("items", { keyPath: "id" });
      }
      if (!db.objectStoreNames.contains("files")) {
        db.createObjectStore("files", { keyPath: "id" });
      }
    };
    request.onblocked = () => {
      reject(
        new Error(
          "Workspace storage is blocked by another open tab. Close duplicate tabs and try again.",
        ),
      );
    };
    request.onsuccess = () => {
      const db = request.result;
      db.onversionchange = () => {
        db.close();
      };
      resolve(db);
    };
    request.onerror = () => {
      reject(
        formatIdbError(request.error, "Could not open workspace database."),
      );
    };
  });
}

async function transact<T>(
  storeName: "items" | "files",
  mode: IDBTransactionMode,
  action: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  const db = await openDatabase();
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction(storeName, mode);
      const request = action(tx.objectStore(storeName));
      tx.oncomplete = () => resolve(request.result);
      tx.onerror = () =>
        reject(
          formatIdbError(tx.error ?? request.error, "Storage request failed."),
        );
      tx.onabort = () =>
        reject(
          formatIdbError(tx.error ?? request.error, "Storage request aborted."),
        );
    });
  } finally {
    db.close();
  }
}

/* -------------------------------------------------------------------------- */
/*  Saved Calculations (IndexedDB: "items")                                   */
/* -------------------------------------------------------------------------- */

function sortSavedItems(items: SavedItem[]): SavedItem[] {
  return [...items].sort((a, b) => {
    const pinnedDiff = Number(Boolean(b.pinned)) - Number(Boolean(a.pinned));
    if (pinnedDiff !== 0) return pinnedDiff;
    return (b.updatedAt ?? b.createdAt) - (a.updatedAt ?? a.createdAt);
  });
}

export async function listSavedItems(): Promise<SavedItem[]> {
  const items = await transact<SavedItem[]>("items", "readonly", (store) =>
    store.getAll(),
  );
  return sortSavedItems(
    items.filter((item) => item && typeof item.id === "string"),
  );
}

export async function getSavedItem(id: string): Promise<SavedItem | undefined> {
  if (!id) return undefined;
  const item = await transact<SavedItem | undefined>(
    "items",
    "readonly",
    (store) => store.get(id),
  );
  return item;
}

export async function saveItem(
  toolId: string,
  name: string,
  value: unknown,
  options?: { note?: string; pinned?: boolean },
): Promise<SavedItem> {
  const trimmedName =
    name.trim().slice(0, WORKSPACE_LIMITS.nameMax) || "Saved result";
  const now = Date.now();
  const item: SavedItem = {
    id: makeId(),
    toolId: String(toolId || "unknown"),
    name: trimmedName,
    createdAt: now,
    updatedAt: now,
    note: options?.note?.trim().slice(0, WORKSPACE_LIMITS.noteMax) || undefined,
    pinned: Boolean(options?.pinned),
    value,
  };

  const db = await openDatabase();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction("items", "readwrite");
      const store = tx.objectStore("items");
      const countReq = store.count();
      countReq.onsuccess = () => {
        if (countReq.result >= ITEM_LIMIT) {
          tx.abort();
          reject(
            new Error(
              `Workspace is full (${ITEM_LIMIT} saved results). Delete one first.`,
            ),
          );
          return;
        }
        store.add(item);
      };
      tx.oncomplete = () => resolve();
      tx.onerror = () =>
        reject(formatIdbError(tx.error, "Could not save calculation."));
      tx.onabort = () => {
        if (tx.error) {
          reject(formatIdbError(tx.error, "Could not save calculation."));
        }
      };
    });
  } finally {
    db.close();
  }
  emitWorkspaceChange("savedItems");
  return item;
}

export async function updateSavedItem(
  id: string,
  changes: { name?: string; note?: string; pinned?: boolean },
): Promise<SavedItem> {
  if (!id) throw new Error("Missing saved result ID.");
  const db = await openDatabase();
  let updated: SavedItem | undefined;
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction("items", "readwrite");
      const store = tx.objectStore("items");
      const request = store.get(id);
      request.onsuccess = () => {
        const existing = request.result as SavedItem | undefined;
        if (!existing) {
          tx.abort();
          reject(new Error("Saved result was not found."));
          return;
        }
        let nextName = existing.name;
        if (changes.name !== undefined) {
          const trimmed = changes.name
            .trim()
            .slice(0, WORKSPACE_LIMITS.nameMax);
          if (!trimmed) {
            tx.abort();
            reject(new Error("Give the saved result a name."));
            return;
          }
          nextName = trimmed;
        }
        const nextNote =
          changes.note !== undefined
            ? changes.note.trim().slice(0, WORKSPACE_LIMITS.noteMax) ||
              undefined
            : existing.note;
        updated = {
          ...existing,
          name: nextName,
          note: nextNote,
          pinned:
            changes.pinned !== undefined ? changes.pinned : existing.pinned,
          updatedAt: Date.now(),
        };
        store.put(updated);
      };
      tx.oncomplete = () => resolve();
      tx.onerror = () =>
        reject(formatIdbError(tx.error, "Could not update saved result."));
      tx.onabort = () => {
        if (tx.error) {
          reject(formatIdbError(tx.error, "Could not update saved result."));
        }
      };
    });
  } finally {
    db.close();
  }
  emitWorkspaceChange("savedItems");
  return updated!;
}

export async function renameSavedItem(id: string, name: string): Promise<void> {
  await updateSavedItem(id, { name });
}

export async function togglePinSavedItem(id: string): Promise<SavedItem> {
  const existing = await getSavedItem(id);
  if (!existing) throw new Error("Saved result was not found.");
  return updateSavedItem(id, { pinned: !existing.pinned });
}

export async function deleteSavedItem(id: string): Promise<void> {
  await transact("items", "readwrite", (store) => store.delete(id));
  emitWorkspaceChange("savedItems");
}

export async function clearSavedItems(): Promise<void> {
  await transact("items", "readwrite", (store) => store.clear());
  emitWorkspaceChange("savedItems");
}

/* -------------------------------------------------------------------------- */
/*  Saved Local Files (IndexedDB: "files")                                    */
/* -------------------------------------------------------------------------- */

export async function listLocalFiles(): Promise<LocalFile[]> {
  const files = await transact<LocalFile[]>("files", "readonly", (store) =>
    store.getAll(),
  );
  return files
    .filter((file) => file && typeof file.id === "string")
    .sort(
      (a, b) => (b.updatedAt ?? b.createdAt) - (a.updatedAt ?? a.createdAt),
    );
}

export async function getLocalFile(id: string): Promise<LocalFile | undefined> {
  if (!id) return undefined;
  return transact<LocalFile | undefined>("files", "readonly", (store) =>
    store.get(id),
  );
}

export async function saveLocalFile(input: {
  name: string;
  mime: string;
  bytes: number[];
  toolId?: string | null;
}): Promise<LocalFile> {
  if (!Array.isArray(input.bytes)) {
    throw new Error("Invalid file data.");
  }
  if (input.bytes.length > MAX_FILE_BYTES) {
    throw new Error("Local files are limited to 1 MB each.");
  }

  const now = Date.now();
  const safeBytes = input.bytes.map((b) => (Number(b) & 0xff) >>> 0);
  const file: LocalFile = {
    id: makeId(),
    name: sanitizeFileName(input.name),
    mime: normalizeMime(input.mime),
    size: safeBytes.length,
    bytes: safeBytes,
    toolId: input.toolId ?? null,
    createdAt: now,
    updatedAt: now,
  };

  const db = await openDatabase();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction("files", "readwrite");
      const store = tx.objectStore("files");
      const countReq = store.count();
      countReq.onsuccess = () => {
        if (countReq.result >= FILE_LIMIT) {
          tx.abort();
          reject(
            new Error(
              `Local file library is full (${FILE_LIMIT} files). Delete a file first.`,
            ),
          );
          return;
        }
        store.add(file);
      };
      tx.oncomplete = () => resolve();
      tx.onerror = () =>
        reject(formatIdbError(tx.error, "Could not save local file."));
      tx.onabort = () => {
        if (tx.error) {
          reject(formatIdbError(tx.error, "Could not save local file."));
        }
      };
    });
  } finally {
    db.close();
  }
  emitWorkspaceChange("localFiles");
  return file;
}

export async function saveLocalFileFromBlob(
  file: File,
  toolId?: string | null,
): Promise<LocalFile> {
  if (file.size > MAX_FILE_BYTES) {
    throw new Error("Local files are limited to 1 MB each.");
  }
  const buffer = await file.arrayBuffer();
  const bytes = Array.from(new Uint8Array(buffer));
  return saveLocalFile({
    name: file.name,
    mime: file.type || "application/octet-stream",
    bytes,
    toolId: toolId ?? null,
  });
}

export async function readLocalFileBlob(
  id: string,
): Promise<{ file: LocalFile; blob: Blob } | null> {
  const file = await getLocalFile(id);
  if (!file) return null;
  const blob = new Blob([new Uint8Array(file.bytes)], {
    type: normalizeMime(file.mime),
  });
  return { file, blob };
}

export async function renameLocalFile(id: string, name: string): Promise<void> {
  const trimmed = sanitizeFileName(name, "");
  if (!trimmed) throw new Error("Give the file a name.");
  const db = await openDatabase();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction("files", "readwrite");
      const store = tx.objectStore("files");
      const request = store.get(id);
      request.onsuccess = () => {
        const file = request.result as LocalFile | undefined;
        if (!file) {
          tx.abort();
          reject(new Error("File was not found."));
          return;
        }
        store.put({ ...file, name: trimmed, updatedAt: Date.now() });
      };
      tx.oncomplete = () => resolve();
      tx.onerror = () =>
        reject(formatIdbError(tx.error, "Could not rename file."));
      tx.onabort = () => {
        if (tx.error) {
          reject(formatIdbError(tx.error, "Could not rename file."));
        }
      };
    });
  } finally {
    db.close();
  }
  emitWorkspaceChange("localFiles");
}

export async function deleteLocalFile(id: string): Promise<void> {
  await transact("files", "readwrite", (store) => store.delete(id));
  emitWorkspaceChange("localFiles");
}

export async function clearLocalFiles(): Promise<void> {
  await transact("files", "readwrite", (store) => store.clear());
  emitWorkspaceChange("localFiles");
}

export function downloadLocalFile(
  file: Pick<LocalFile, "name" | "mime" | "bytes">,
): void {
  const blob = new Blob([new Uint8Array(file.bytes)], {
    type: normalizeMime(file.mime),
  });
  const href = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = href;
  anchor.download = sanitizeFileName(file.name, "download");
  anchor.rel = "noopener";
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(href), 1000);
}

export async function getLocalFileStorageSummary(): Promise<FileStorageSummary> {
  const files = await listLocalFiles();
  const bytesUsed = files.reduce(
    (sum, f) => sum + (Number.isFinite(f.size) ? f.size : f.bytes.length),
    0,
  );
  return {
    count: files.length,
    limit: FILE_LIMIT,
    bytesUsed,
    maxFileBytes: MAX_FILE_BYTES,
    maxTotalBytes: WORKSPACE_LIMITS.maxTotalFileBytes,
    percentUsed: Math.min(
      100,
      Math.round((bytesUsed / WORKSPACE_LIMITS.maxTotalFileBytes) * 100),
    ),
  };
}

/* -------------------------------------------------------------------------- */
/*  Collections (with description + canonical tone sidecar)                   */
/* -------------------------------------------------------------------------- */

type CollectionMeta = {
  description?: string;
  color?: string;
};

function readCollectionMetaMap(): Record<string, CollectionMeta> {
  const raw = readJSON<unknown>(COLLECTION_META_KEY, {});
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  return stripForbiddenKeys(raw as Record<string, CollectionMeta>);
}

function writeCollectionMetaMap(map: Record<string, CollectionMeta>) {
  writeJSON(COLLECTION_META_KEY, stripForbiddenKeys(map));
}

function enrichCollection(
  collection: Collection,
  metaMap: Record<string, CollectionMeta>,
): WorkspaceCollection {
  const meta = metaMap[collection.id];
  const rawDesc =
    typeof collection.description === "string"
      ? collection.description
      : typeof meta?.description === "string"
        ? meta.description
        : "";
  const rawColor = isSafeToneHex(collection.tone)
    ? collection.tone
    : isSafeToneHex(meta?.color)
      ? meta.color
      : DEFAULT_COLLECTION_TONE;
  return {
    ...collection,
    description: rawDesc.slice(0, WORKSPACE_LIMITS.descriptionMax),
    color: getWorkspaceTone(rawColor).hex,
    tone: getWorkspaceTone(rawColor).hex,
  };
}

export function listWorkspaceCollections(): WorkspaceCollection[] {
  const metaMap = readCollectionMetaMap();
  return readCollections().map((c) => enrichCollection(c, metaMap));
}

export function createWorkspaceCollection(input: {
  name: string;
  description?: string;
  color?: string;
  toolIds?: string[];
}): WorkspaceCollection {
  const collection = createCollection(input.name, input.toolIds ?? []);
  const color = isSafeToneHex(input.color)
    ? getWorkspaceTone(input.color).hex
    : DEFAULT_COLLECTION_TONE;
  const description = (input.description ?? "")
    .trim()
    .slice(0, WORKSPACE_LIMITS.descriptionMax);
  const updated =
    updateCollection(collection.id, { description, tone: color }) ?? collection;
  const metaMap = readCollectionMetaMap();
  metaMap[collection.id] = { description, color };
  writeCollectionMetaMap(metaMap);
  return enrichCollection(updated, metaMap);
}

export function updateWorkspaceCollection(
  id: string,
  changes: {
    name?: string;
    description?: string;
    color?: string;
    toolIds?: string[];
  },
): WorkspaceCollection | undefined {
  const nextColor =
    changes.color !== undefined
      ? isSafeToneHex(changes.color)
        ? getWorkspaceTone(changes.color).hex
        : DEFAULT_COLLECTION_TONE
      : undefined;
  const nextDesc =
    changes.description !== undefined
      ? changes.description.trim().slice(0, WORKSPACE_LIMITS.descriptionMax)
      : undefined;

  const updated = updateCollection(id, {
    name: changes.name,
    description: nextDesc,
    tone: nextColor,
    toolIds: changes.toolIds,
  });
  if (!updated) return undefined;

  const metaMap = readCollectionMetaMap();
  const prev = metaMap[id] ?? {};
  metaMap[id] = {
    description: nextDesc ?? prev.description ?? updated.description ?? "",
    color: nextColor ?? prev.color ?? updated.tone ?? DEFAULT_COLLECTION_TONE,
  };
  writeCollectionMetaMap(metaMap);
  return enrichCollection(updated, metaMap);
}

export function addToolToWorkspaceCollection(
  collectionId: string,
  toolId: string,
): WorkspaceCollection | undefined {
  const collection = readCollections().find((c) => c.id === collectionId);
  if (!collection) return undefined;
  const next = setCollectionTools(collectionId, [
    ...collection.toolIds,
    toolId,
  ]);
  if (!next) return undefined;
  return enrichCollection(next, readCollectionMetaMap());
}

export function removeToolFromWorkspaceCollection(
  collectionId: string,
  toolId: string,
): WorkspaceCollection | undefined {
  const collection = readCollections().find((c) => c.id === collectionId);
  if (!collection) return undefined;
  const next = setCollectionTools(
    collectionId,
    collection.toolIds.filter((id) => id !== toolId),
  );
  if (!next) return undefined;
  return enrichCollection(next, readCollectionMetaMap());
}

export function reorderWorkspaceCollectionTools(
  collectionId: string,
  orderedToolIds: string[],
): WorkspaceCollection | undefined {
  const collection = readCollections().find((c) => c.id === collectionId);
  if (!collection) return undefined;
  const next = setCollectionTools(collectionId, orderedToolIds);
  if (!next) return undefined;
  return enrichCollection(next, readCollectionMetaMap());
}

export function deleteWorkspaceCollection(id: string): void {
  deleteCollection(id);
  const metaMap = readCollectionMetaMap();
  if (id in metaMap) {
    delete metaMap[id];
    writeCollectionMetaMap(metaMap);
  }
}

/* -------------------------------------------------------------------------- */
/*  Projects (with canonical tone + status sidecar)                           */
/* -------------------------------------------------------------------------- */

type ProjectMeta = {
  color?: string;
  status?: ProjectStatus;
};

function readProjectMetaMap(): Record<string, ProjectMeta> {
  const raw = readJSON<unknown>(PROJECT_META_KEY, {});
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  return stripForbiddenKeys(raw as Record<string, ProjectMeta>);
}

function writeProjectMetaMap(map: Record<string, ProjectMeta>) {
  writeJSON(PROJECT_META_KEY, stripForbiddenKeys(map));
}

function enrichProject(
  project: Project,
  metaMap: Record<string, ProjectMeta>,
): WorkspaceProject {
  const meta = metaMap[project.id];
  const rawColor = isSafeToneHex(project.tone)
    ? project.tone
    : isSafeToneHex(meta?.color)
      ? meta.color
      : DEFAULT_PROJECT_TONE;
  const rawStatus = isValidProjectStatus(project.status)
    ? project.status
    : isValidProjectStatus(meta?.status)
      ? meta.status
      : "active";
  return {
    ...project,
    color: getWorkspaceTone(rawColor).hex,
    tone: getWorkspaceTone(rawColor).hex,
    status: rawStatus,
  };
}

export function listWorkspaceProjects(): WorkspaceProject[] {
  const metaMap = readProjectMetaMap();
  return readProjects().map((p) => enrichProject(p, metaMap));
}

export function createWorkspaceProject(input: {
  name: string;
  description?: string;
  color?: string;
  status?: ProjectStatus;
  toolIds?: string[];
}): WorkspaceProject {
  const project = createProject(
    input.name,
    input.description ?? "",
    input.toolIds ?? [],
  );
  const color = isSafeToneHex(input.color)
    ? getWorkspaceTone(input.color).hex
    : DEFAULT_PROJECT_TONE;
  const status: ProjectStatus = isValidProjectStatus(input.status)
    ? input.status
    : "active";
  const updated = updateProject(project.id, { tone: color, status }) ?? project;
  const metaMap = readProjectMetaMap();
  metaMap[project.id] = { color, status };
  writeProjectMetaMap(metaMap);
  return enrichProject(updated, metaMap);
}

export function updateWorkspaceProject(
  id: string,
  changes: {
    name?: string;
    description?: string;
    color?: string;
    status?: ProjectStatus;
    toolIds?: string[];
  },
): WorkspaceProject | undefined {
  const nextColor =
    changes.color !== undefined
      ? isSafeToneHex(changes.color)
        ? getWorkspaceTone(changes.color).hex
        : DEFAULT_PROJECT_TONE
      : undefined;
  const nextStatus =
    changes.status !== undefined && isValidProjectStatus(changes.status)
      ? changes.status
      : undefined;

  const updated = updateProject(id, {
    name: changes.name,
    description: changes.description,
    tone: nextColor,
    status: nextStatus,
    toolIds: changes.toolIds,
  });
  if (!updated) return undefined;

  if (nextColor !== undefined || nextStatus !== undefined) {
    const metaMap = readProjectMetaMap();
    const prev = metaMap[id] ?? {};
    metaMap[id] = {
      color: nextColor ?? prev.color ?? updated.tone ?? DEFAULT_PROJECT_TONE,
      status: nextStatus ?? prev.status ?? updated.status ?? "active",
    };
    writeProjectMetaMap(metaMap);
    return enrichProject(updated, metaMap);
  }

  return enrichProject(updated, readProjectMetaMap());
}

export function pinToolToProject(
  projectId: string,
  toolId: string,
): WorkspaceProject | undefined {
  const project = readProjects().find((p) => p.id === projectId);
  if (!project) return undefined;
  return updateWorkspaceProject(projectId, {
    toolIds: [...project.toolIds, toolId],
  });
}

export function unpinToolFromProject(
  projectId: string,
  toolId: string,
): WorkspaceProject | undefined {
  const project = readProjects().find((p) => p.id === projectId);
  if (!project) return undefined;
  return updateWorkspaceProject(projectId, {
    toolIds: project.toolIds.filter((id) => id !== toolId),
  });
}

export function deleteWorkspaceProject(id: string): void {
  deleteProject(id);
  const metaMap = readProjectMetaMap();
  if (id in metaMap) {
    delete metaMap[id];
    writeProjectMetaMap(metaMap);
  }
}

/* -------------------------------------------------------------------------- */
/*  Workflows & Runs                                                          */
/* -------------------------------------------------------------------------- */

export function listWorkspaceWorkflows(): WorkflowDefinition[] {
  return readWorkflows();
}

export function listWorkspaceWorkflowRuns(workflowId?: string): WorkflowRun[] {
  return readWorkflowRuns(workflowId);
}

export function deleteWorkspaceWorkflow(id: string): void {
  deleteWorkflow(id);
}

export function deleteWorkspaceWorkflowRun(runId: string): void {
  deleteWorkflowRun(runId);
}

export function clearWorkspaceWorkflowRuns(workflowId?: string): void {
  clearWorkflowRuns(workflowId);
}

/* -------------------------------------------------------------------------- */
/*  Downloads History                                                         */
/* -------------------------------------------------------------------------- */

export function listWorkspaceDownloads(): DownloadRecord[] {
  return readDownloads();
}

export function recordWorkspaceDownload(input: {
  toolId: string;
  toolName: string;
  filename: string;
}): DownloadRecord {
  return recordDownload({
    toolId: String(input.toolId || "workspace"),
    toolName: String(input.toolName || "Workspace").slice(0, 80),
    filename: sanitizeFileName(input.filename, "export"),
  });
}

export function removeWorkspaceDownload(id: string): void {
  removeDownload(id);
}

export function clearWorkspaceDownloads(): void {
  writeJSON("downloads", []);
}

/* -------------------------------------------------------------------------- */
/*  Stats & Clearing                                                          */
/* -------------------------------------------------------------------------- */

export function getSyncWorkspaceCounts() {
  return {
    favorites: readFavorites().length,
    recents: readRecents().length,
    collections: readCollections().length,
    projects: readProjects().length,
    workflows: readWorkflows().length,
    workflowRuns: readWorkflowRuns().length,
    downloads: readDownloads().length,
  };
}

export async function getWorkspaceStats(): Promise<WorkspaceStats> {
  const sync = getSyncWorkspaceCounts();
  let savedItems: SavedItem[] = [];
  let localFiles: LocalFile[] = [];

  try {
    [savedItems, localFiles] = await Promise.all([
      listSavedItems(),
      listLocalFiles(),
    ]);
  } catch {
    // Return truthful localStorage stats even if IndexedDB is unavailable.
  }

  const fileBytes = localFiles.reduce(
    (sum, file) =>
      sum + (Number.isFinite(file.size) ? file.size : file.bytes.length),
    0,
  );
  const savedItemsBytes = estimateJsonBytes(savedItems);
  const localStorageBytes = estimateLocalStorageBytes();

  return {
    ...sync,
    savedItems: savedItems.length,
    files: localFiles.length,
    fileBytes,
    savedItemsBytes,
    localStorageBytes,
    totalLocalBytes: fileBytes + savedItemsBytes + localStorageBytes,
    fileLimit: FILE_LIMIT,
    itemLimit: ITEM_LIMIT,
    maxFileBytes: MAX_FILE_BYTES,
  };
}

export async function clearWorkspaceData(): Promise<void> {
  await Promise.all([clearSavedItems(), clearLocalFiles()]);
  emitWorkspaceChange("*");
}

export async function clearAllWorkspaceData(): Promise<void> {
  await Promise.all([clearSavedItems(), clearLocalFiles()]);
  clearLocalWorkspaceData();
  removeStored(COLLECTION_META_KEY);
  removeStored(PROJECT_META_KEY);
  emitWorkspaceChange("*");
}

/* -------------------------------------------------------------------------- */
/*  JSON Metadata Backup Export / Import (no secrets, no raw file blobs)      */
/* -------------------------------------------------------------------------- */

export async function exportWorkspaceBackup(options?: {
  includeSavedValues?: boolean;
}): Promise<WorkspaceBackup> {
  const includeValues = Boolean(options?.includeSavedValues);
  let savedItems: SavedItem[] = [];
  try {
    savedItems = await listSavedItems();
  } catch {
    savedItems = [];
  }

  return {
    version: 1,
    exportedAt: Date.now(),
    favorites: readFavorites(),
    recents: readRecents(),
    collections: listWorkspaceCollections(),
    projects: listWorkspaceProjects(),
    workflows: readWorkflows(),
    workflowRuns: readWorkflowRuns(),
    downloads: readDownloads(),
    savedItemsMeta: savedItems.map((item) => ({
      id: item.id,
      toolId: item.toolId,
      name: item.name,
      note: item.note,
      pinned: item.pinned,
      createdAt: item.createdAt,
      updatedAt: item.updatedAt,
      ...(includeValues ? { value: item.value } : {}),
    })),
  };
}

export async function importWorkspaceBackup(
  raw: string | WorkspaceBackup,
  mode: "merge" | "replace" = "merge",
): Promise<{ imported: Record<string, number>; warnings: string[] }> {
  const warnings: string[] = [];
  let parsed: unknown = raw;
  if (typeof raw === "string") {
    try {
      parsed = JSON.parse(raw);
    } catch {
      throw new Error("Backup file is not valid JSON.");
    }
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Error("Invalid workspace backup format.");
  }
  const backup = parsed as Partial<WorkspaceBackup>;
  if (backup.version !== 1) {
    throw new Error("Unsupported workspace backup version.");
  }

  const imported: Record<string, number> = {
    favorites: 0,
    recents: 0,
    collections: 0,
    projects: 0,
    workflows: 0,
    workflowRuns: 0,
    downloads: 0,
  };

  if (mode === "replace") {
    clearLocalWorkspaceData();
    removeStored(COLLECTION_META_KEY);
    removeStored(PROJECT_META_KEY);
  }

  if (Array.isArray(backup.favorites)) {
    const valid = backup.favorites.filter(
      (id): id is string => typeof id === "string",
    );
    const next =
      mode === "replace"
        ? [...new Set(valid)]
        : [...new Set([...readFavorites(), ...valid])];
    writeJSON("favorites", next);
    imported.favorites = valid.length;
  }

  if (Array.isArray(backup.recents)) {
    const valid = backup.recents.filter(
      (id): id is string => typeof id === "string",
    );
    const next = (
      mode === "replace"
        ? [...new Set(valid)]
        : [...new Set([...readRecents(), ...valid])]
    ).slice(0, WORKSPACE_LIMITS.recents);
    writeJSON("recent", next);
    imported.recents = valid.length;
  }

  if (Array.isArray(backup.collections)) {
    const existing = mode === "replace" ? [] : readCollections();
    const existingIds = new Set(existing.map((c) => c.id));
    const metaMap = mode === "replace" ? {} : readCollectionMetaMap();
    const additions: Collection[] = [];
    for (const c of backup.collections) {
      if (!c || typeof c.id !== "string" || typeof c.name !== "string")
        continue;
      if (FORBIDDEN_KEYS.has(c.id)) continue;
      if (existingIds.has(c.id)) continue;
      if (existing.length + additions.length >= WORKSPACE_LIMITS.collections) {
        warnings.push(
          "Collection limit reached; some collections were skipped.",
        );
        break;
      }
      additions.push({
        id: c.id,
        name: c.name.trim().slice(0, 80) || "Collection",
        toolIds: Array.isArray(c.toolIds)
          ? [
              ...new Set(
                c.toolIds.filter((t): t is string => typeof t === "string"),
              ),
            ]
          : [],
        createdAt: Number(c.createdAt) || Date.now(),
        updatedAt: Number(c.updatedAt) || Date.now(),
      });
      metaMap[c.id] = {
        description:
          typeof c.description === "string"
            ? c.description.trim().slice(0, WORKSPACE_LIMITS.descriptionMax)
            : "",
        color: isSafeToneHex(c.color)
          ? getWorkspaceTone(c.color).hex
          : DEFAULT_COLLECTION_TONE,
      };
    }
    writeJSON("collections", [...additions, ...existing]);
    writeCollectionMetaMap(metaMap);
    imported.collections = additions.length;
  }

  if (Array.isArray(backup.projects)) {
    const existing = mode === "replace" ? [] : readProjects();
    const existingIds = new Set(existing.map((p) => p.id));
    const metaMap = mode === "replace" ? {} : readProjectMetaMap();
    const additions: Project[] = [];
    for (const p of backup.projects) {
      if (!p || typeof p.id !== "string" || typeof p.name !== "string")
        continue;
      if (FORBIDDEN_KEYS.has(p.id)) continue;
      if (existingIds.has(p.id)) continue;
      if (existing.length + additions.length >= WORKSPACE_LIMITS.projects) {
        warnings.push("Project limit reached; some projects were skipped.");
        break;
      }
      additions.push({
        id: p.id,
        name: p.name.trim().slice(0, 80) || "Project",
        description:
          typeof p.description === "string"
            ? p.description.trim().slice(0, WORKSPACE_LIMITS.descriptionMax)
            : "",
        toolIds: Array.isArray(p.toolIds)
          ? [
              ...new Set(
                p.toolIds.filter((t): t is string => typeof t === "string"),
              ),
            ]
          : [],
        createdAt: Number(p.createdAt) || Date.now(),
        updatedAt: Number(p.updatedAt) || Date.now(),
      });
      metaMap[p.id] = {
        color: isSafeToneHex(p.color)
          ? getWorkspaceTone(p.color).hex
          : DEFAULT_PROJECT_TONE,
        status: isValidProjectStatus(p.status) ? p.status : "active",
      };
    }
    writeJSON("projects", [...additions, ...existing]);
    writeProjectMetaMap(metaMap);
    imported.projects = additions.length;
  }

  if (Array.isArray(backup.workflows)) {
    const existing = mode === "replace" ? [] : readWorkflows();
    const existingIds = new Set(existing.map((w) => w.id));
    const additions = backup.workflows
      .filter(
        (w): w is WorkflowDefinition =>
          Boolean(w) &&
          typeof w.id === "string" &&
          typeof w.name === "string" &&
          w.template === "json-checksum" &&
          !existingIds.has(w.id),
      )
      .slice(0, Math.max(0, WORKSPACE_LIMITS.workflows - existing.length));
    writeJSON("workflows", [...additions, ...existing]);
    imported.workflows = additions.length;
  }

  if (Array.isArray(backup.workflowRuns)) {
    const existing = mode === "replace" ? [] : readWorkflowRuns();
    const existingIds = new Set(existing.map((r) => r.id));
    const additions = backup.workflowRuns.filter(
      (r): r is WorkflowRun =>
        Boolean(r) &&
        typeof r.id === "string" &&
        typeof r.workflowId === "string" &&
        (r.state === "completed" || r.state === "failed") &&
        !existingIds.has(r.id),
    );
    writeJSON(
      "workflowRuns",
      [...additions, ...existing].slice(0, WORKSPACE_LIMITS.workflowRuns),
    );
    imported.workflowRuns = additions.length;
  }

  if (Array.isArray(backup.downloads)) {
    const existing = mode === "replace" ? [] : readDownloads();
    const existingIds = new Set(existing.map((d) => d.id));
    const additions = backup.downloads
      .filter(
        (d): d is DownloadRecord =>
          Boolean(d) &&
          typeof d.id === "string" &&
          typeof d.toolId === "string" &&
          typeof d.filename === "string" &&
          !existingIds.has(d.id),
      )
      .map((d) => ({ ...d, filename: sanitizeFileName(d.filename, "export") }));
    writeJSON(
      "downloads",
      [...additions, ...existing].slice(0, WORKSPACE_LIMITS.downloads),
    );
    imported.downloads = additions.length;
  }

  if (
    Array.isArray(backup.savedItemsMeta) &&
    backup.savedItemsMeta.length > 0
  ) {
    warnings.push(
      "Saved calculation bodies are only restored when imported via individual tools; metadata backup does not overwrite IndexedDB files.",
    );
  }

  emitWorkspaceChange("*");
  return { imported, warnings };
}
