"use client";

import { useCallback, useEffect, useState } from "react";

export type UtiloraSettings = {
  saveRecentTools: boolean;
  rememberSearches: boolean;
  reduceMotion: boolean;
};

export type Collection = {
  id: string;
  name: string;
  description?: string;
  tone?: string;
  toolIds: string[];
  createdAt: number;
  updatedAt: number;
};

export type Project = {
  id: string;
  name: string;
  description: string;
  tone?: string;
  status?: "active" | "paused" | "completed";
  toolIds: string[];
  createdAt: number;
  updatedAt: number;
};

export type DownloadRecord = {
  id: string;
  toolId: string;
  toolName: string;
  filename: string;
  createdAt: number;
};

export type WorkflowDefinition = {
  id: string;
  name: string;
  template: "json-checksum";
  createdAt: number;
};

export type WorkflowRun = {
  id: string;
  workflowId: string;
  workflowName: string;
  state: "completed" | "failed";
  durationMs: number;
  createdAt: number;
};

export const STORAGE_EVENT = "utilora:store";
export const WORKSPACE_EVENT = "utilora:workspace-change";
export const BUILT_IN_WORKFLOW_ID = "json-checksum";

export const defaultSettings: UtiloraSettings = {
  saveRecentTools: true,
  rememberSearches: true,
  reduceMotion: false,
};

const prefix = "utilora.";
const hasWindow = () => typeof window !== "undefined";

function makeId() {
  if (hasWindow() && typeof crypto !== "undefined" && "randomUUID" in crypto)
    return crypto.randomUUID();
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export function readJSON<T>(name: string, fallback: T): T {
  if (!hasWindow()) return fallback;
  try {
    const raw = window.localStorage.getItem(prefix + name);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function writeJSON(name: string, value: unknown): boolean {
  if (!hasWindow()) return false;
  try {
    window.localStorage.setItem(prefix + name, JSON.stringify(value));
    window.dispatchEvent(
      new CustomEvent(STORAGE_EVENT, { detail: { key: name } }),
    );
    window.dispatchEvent(
      new CustomEvent(WORKSPACE_EVENT, { detail: { scope: name, key: name } }),
    );
    return true;
  } catch {
    return false;
  }
}

export function removeStored(name: string): boolean {
  if (!hasWindow()) return false;
  try {
    window.localStorage.removeItem(prefix + name);
    window.dispatchEvent(
      new CustomEvent(STORAGE_EVENT, { detail: { key: name } }),
    );
    window.dispatchEvent(
      new CustomEvent(WORKSPACE_EVENT, { detail: { scope: name, key: name } }),
    );
    return true;
  } catch {
    return false;
  }
}

function readStringArray(name: string): string[] {
  const value = readJSON<unknown>(name, []);
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === "string");
}

export function readList(name: string): string[] {
  return readStringArray(name);
}

export function writeList(name: string, values: string[]) {
  return writeJSON(name, [...new Set(values)]);
}

/* Favorites */

export function readFavorites() {
  return readStringArray("favorites");
}

export function setFavorite(toolId: string, favorite: boolean) {
  const current = readFavorites();
  const next = favorite
    ? [toolId, ...current.filter((id) => id !== toolId)]
    : current.filter((id) => id !== toolId);
  writeList("favorites", next);
  return next;
}

export function toggleFavorite(toolId: string) {
  const current = readFavorites();
  const next = current.includes(toolId);
  setFavorite(toolId, !next);
  return !next;
}

/* Settings */

export function readSettings(): UtiloraSettings {
  const value = readJSON<Partial<UtiloraSettings>>("settings", {});
  return {
    ...defaultSettings,
    saveRecentTools:
      typeof value.saveRecentTools === "boolean"
        ? value.saveRecentTools
        : defaultSettings.saveRecentTools,
    rememberSearches:
      typeof value.rememberSearches === "boolean"
        ? value.rememberSearches
        : defaultSettings.rememberSearches,
    reduceMotion:
      typeof value.reduceMotion === "boolean"
        ? value.reduceMotion
        : defaultSettings.reduceMotion,
  };
}

export function updateSettings(partial: Partial<UtiloraSettings>) {
  const next = { ...readSettings(), ...partial };
  writeJSON("settings", next);
  if (hasWindow()) {
    document.documentElement.dataset.reduceMotion = next.reduceMotion
      ? "true"
      : "false";
  }
  return next;
}

/* Recent tools */

export function readRecents() {
  return readStringArray("recent");
}

export function recordRecent(toolId: string) {
  if (!readSettings().saveRecentTools) return readRecents();
  const next = [toolId, ...readRecents().filter((id) => id !== toolId)].slice(
    0,
    50,
  );
  writeList("recent", next);
  return next;
}

export function removeRecent(toolId: string) {
  const next = readRecents().filter((id) => id !== toolId);
  writeList("recent", next);
  return next;
}

export function clearRecents() {
  writeJSON("recent", []);
}

/* Recent searches */

export function readRecentSearches() {
  return readStringArray("recentSearches");
}

export function recordRecentSearch(query: string) {
  const trimmed = query.trim().slice(0, 120);
  if (!trimmed || !readSettings().rememberSearches) return;
  const next = [
    trimmed,
    ...readRecentSearches().filter(
      (item) => item.toLowerCase() !== trimmed.toLowerCase(),
    ),
  ].slice(0, 8);
  writeList("recentSearches", next);
}

export function clearRecentSearches() {
  writeJSON("recentSearches", []);
}

/* Recent categories */

export function readRecentCategories() {
  return readStringArray("recentCategories");
}

export function recordCategoryVisit(categoryId: string) {
  const next = [
    categoryId,
    ...readRecentCategories().filter((id) => id !== categoryId),
  ].slice(0, 8);
  writeList("recentCategories", next);
}

/* Collections */

export function readCollections(): Collection[] {
  const value = readJSON<unknown>("collections", []);
  if (!Array.isArray(value)) return [];
  return value
    .filter(
      (item): item is Collection =>
        Boolean(item) &&
        typeof item === "object" &&
        typeof (item as Collection).id === "string" &&
        typeof (item as Collection).name === "string" &&
        Array.isArray((item as Collection).toolIds),
    )
    .map((item) => ({
      ...item,
      description:
        typeof item.description === "string" ? item.description : undefined,
      tone: typeof item.tone === "string" ? item.tone : undefined,
      toolIds: item.toolIds.filter((id) => typeof id === "string"),
    }))
    .sort((a, b) => b.updatedAt - a.updatedAt);
}

function saveCollections(collections: Collection[]) {
  writeJSON("collections", collections);
}

export function createCollection(name: string, toolIds: string[] = []) {
  const trimmed = name.trim().slice(0, 80);
  if (!trimmed) throw new Error("Give the collection a name.");
  const now = Date.now();
  const collection: Collection = {
    id: makeId(),
    name: trimmed,
    toolIds: [...new Set(toolIds)],
    createdAt: now,
    updatedAt: now,
  };
  const all = readCollections();
  if (all.length >= 50) throw new Error("You have reached 50 collections.");
  saveCollections([collection, ...all]);
  return collection;
}

export function renameCollection(id: string, name: string) {
  const trimmed = name.trim().slice(0, 80);
  if (!trimmed) throw new Error("Give the collection a name.");
  const all = readCollections().map((collection) =>
    collection.id === id
      ? { ...collection, name: trimmed, updatedAt: Date.now() }
      : collection,
  );
  saveCollections(all);
  return all.find((collection) => collection.id === id);
}

export function setCollectionTools(id: string, toolIds: string[]) {
  const all = readCollections().map((collection) =>
    collection.id === id
      ? {
          ...collection,
          toolIds: [...new Set(toolIds)],
          updatedAt: Date.now(),
        }
      : collection,
  );
  saveCollections(all);
  return all.find((collection) => collection.id === id);
}

export function toggleCollectionTool(collectionId: string, toolId: string) {
  const collection = readCollections().find((item) => item.id === collectionId);
  if (!collection) return null;
  const exists = collection.toolIds.includes(toolId);
  return setCollectionTools(
    collectionId,
    exists
      ? collection.toolIds.filter((id) => id !== toolId)
      : [...collection.toolIds, toolId],
  );
}

export function updateCollection(
  id: string,
  changes: {
    name?: string;
    description?: string;
    tone?: string;
    toolIds?: string[];
  },
) {
  const all = readCollections().map((collection) =>
    collection.id === id
      ? {
          ...collection,
          name:
            changes.name !== undefined
              ? changes.name.trim().slice(0, 80) || collection.name
              : collection.name,
          description:
            changes.description !== undefined
              ? changes.description.trim().slice(0, 280)
              : collection.description,
          tone: changes.tone !== undefined ? changes.tone : collection.tone,
          toolIds: changes.toolIds
            ? [...new Set(changes.toolIds)]
            : collection.toolIds,
          updatedAt: Date.now(),
        }
      : collection,
  );
  saveCollections(all);
  return all.find((collection) => collection.id === id);
}

export function deleteCollection(id: string) {
  saveCollections(
    readCollections().filter((collection) => collection.id !== id),
  );
}

/* Projects */

export function readProjects(): Project[] {
  const value = readJSON<unknown>("projects", []);
  if (!Array.isArray(value)) return [];
  return value
    .filter(
      (item): item is Project =>
        Boolean(item) &&
        typeof item === "object" &&
        typeof (item as Project).id === "string" &&
        typeof (item as Project).name === "string" &&
        Array.isArray((item as Project).toolIds),
    )
    .map((item) => ({
      ...item,
      description: typeof item.description === "string" ? item.description : "",
      tone: typeof item.tone === "string" ? item.tone : undefined,
      status:
        item.status === "active" ||
        item.status === "paused" ||
        item.status === "completed"
          ? item.status
          : undefined,
      toolIds: item.toolIds.filter((id) => typeof id === "string"),
    }))
    .sort((a, b) => b.updatedAt - a.updatedAt);
}

function saveProjects(projects: Project[]) {
  writeJSON("projects", projects);
}

export function createProject(
  name: string,
  description = "",
  toolIds: string[] = [],
) {
  const trimmed = name.trim().slice(0, 80);
  if (!trimmed) throw new Error("Give the project a name.");
  const now = Date.now();
  const project: Project = {
    id: makeId(),
    name: trimmed,
    description: description.trim().slice(0, 280),
    toolIds: [...new Set(toolIds)],
    createdAt: now,
    updatedAt: now,
  };
  const all = readProjects();
  if (all.length >= 50) throw new Error("You have reached 50 projects.");
  saveProjects([project, ...all]);
  return project;
}

export function updateProject(
  id: string,
  changes: {
    name?: string;
    description?: string;
    tone?: string;
    status?: "active" | "paused" | "completed";
    toolIds?: string[];
  },
) {
  const all = readProjects().map((project) =>
    project.id === id
      ? {
          ...project,
          name:
            changes.name !== undefined
              ? changes.name.trim().slice(0, 80) || project.name
              : project.name,
          description:
            changes.description !== undefined
              ? changes.description.trim().slice(0, 280)
              : project.description,
          tone: changes.tone !== undefined ? changes.tone : project.tone,
          status:
            changes.status !== undefined ? changes.status : project.status,
          toolIds: changes.toolIds
            ? [...new Set(changes.toolIds)]
            : project.toolIds,
          updatedAt: Date.now(),
        }
      : project,
  );
  saveProjects(all);
  return all.find((project) => project.id === id);
}

export function deleteProject(id: string) {
  saveProjects(readProjects().filter((project) => project.id !== id));
}

/* Download history (metadata only; files are not retained) */

export function readDownloads(): DownloadRecord[] {
  const value = readJSON<unknown>("downloads", []);
  if (!Array.isArray(value)) return [];
  return (value as DownloadRecord[])
    .filter(
      (item) =>
        item &&
        typeof item.id === "string" &&
        typeof item.filename === "string" &&
        typeof item.toolId === "string",
    )
    .sort((a, b) => b.createdAt - a.createdAt)
    .slice(0, 100);
}

export function recordDownload(input: {
  toolId: string;
  toolName: string;
  filename: string;
}) {
  const record: DownloadRecord = {
    id: makeId(),
    ...input,
    createdAt: Date.now(),
  };
  const next = [record, ...readDownloads()].slice(0, 100);
  writeJSON("downloads", next);
  return record;
}

export function removeDownload(id: string) {
  writeJSON(
    "downloads",
    readDownloads().filter((record) => record.id !== id),
  );
}

export function clearDownloads() {
  writeJSON("downloads", []);
}

/* Workflows and local execution metadata */

export function readWorkflows(): WorkflowDefinition[] {
  const value = readJSON<unknown>("workflows", []);
  if (!Array.isArray(value)) return [];
  return (value as WorkflowDefinition[])
    .filter(
      (item) =>
        item &&
        typeof item.id === "string" &&
        typeof item.name === "string" &&
        item.template === "json-checksum",
    )
    .sort((a, b) => b.createdAt - a.createdAt);
}

export function createWorkflow(name: string) {
  const trimmed = name.trim().slice(0, 80);
  if (!trimmed) throw new Error("Give the workflow a name.");
  const workflow: WorkflowDefinition = {
    id: makeId(),
    name: trimmed,
    template: "json-checksum",
    createdAt: Date.now(),
  };
  const all = readWorkflows();
  if (all.length >= 50) throw new Error("You have reached 50 saved workflows.");
  writeJSON("workflows", [workflow, ...all]);
  return workflow;
}

export function deleteWorkflow(id: string) {
  writeJSON(
    "workflows",
    readWorkflows().filter((workflow) => workflow.id !== id),
  );
  writeJSON(
    "workflowRuns",
    readWorkflowRuns().filter((run) => run.workflowId !== id),
  );
}

export function readWorkflowRuns(workflowId?: string): WorkflowRun[] {
  const value = readJSON<unknown>("workflowRuns", []);
  if (!Array.isArray(value)) return [];
  return (value as WorkflowRun[])
    .filter(
      (run) =>
        run &&
        typeof run.id === "string" &&
        typeof run.workflowId === "string" &&
        (!workflowId || run.workflowId === workflowId),
    )
    .sort((a, b) => b.createdAt - a.createdAt)
    .slice(0, 200);
}

export function recordWorkflowRun(
  input: Omit<WorkflowRun, "id" | "createdAt">,
) {
  const run: WorkflowRun = {
    ...input,
    id: makeId(),
    createdAt: Date.now(),
  };
  writeJSON("workflowRuns", [run, ...readWorkflowRuns()].slice(0, 200));
  return run;
}

export function deleteWorkflowRun(id: string) {
  writeJSON(
    "workflowRuns",
    readWorkflowRuns().filter((run) => run.id !== id),
  );
}

export function clearWorkflowRuns(workflowId?: string) {
  writeJSON(
    "workflowRuns",
    workflowId
      ? readWorkflowRuns().filter((run) => run.workflowId !== workflowId)
      : [],
  );
}

/* Hooks */

export function clearLocalWorkspaceData() {
  try {
    for (const key of Object.keys(window.localStorage))
      if (
        key.startsWith(prefix + "template-") ||
        key.startsWith(prefix + "discover.") ||
        key.startsWith(prefix + "opensource.")
      )
        window.localStorage.removeItem(key);
  } catch {
    // Storage may be unavailable.
  }
  const keys = [
    "favorites",
    "recent",
    "recentSearches",
    "recentCategories",
    "collections",
    "projects",
    "downloads",
    "workflows",
    "workflowRuns",
  ];
  for (const key of keys) {
    try {
      window.localStorage.removeItem(prefix + key);
    } catch {
      // Ignore unavailable storage; IndexedDB cleanup still proceeds.
    }
  }
  notifyStoreChanged("*");
}

export function notifyStoreChanged(key = "*") {
  if (!hasWindow()) return;
  window.dispatchEvent(new CustomEvent(STORAGE_EVENT, { detail: { key } }));
  window.dispatchEvent(
    new CustomEvent(WORKSPACE_EVENT, { detail: { scope: key, key } }),
  );
}

export function useStoreVersion() {
  const [version, setVersion] = useState(0);
  useEffect(() => {
    const bump = () => setVersion((value) => value + 1);
    window.addEventListener(STORAGE_EVENT, bump);
    window.addEventListener("storage", bump);
    return () => {
      window.removeEventListener(STORAGE_EVENT, bump);
      window.removeEventListener("storage", bump);
    };
  }, []);
  return version;
}

export function useHydrated() {
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => setHydrated(true), []);
  return hydrated;
}

export function useLocalValue<T>(reader: () => T, fallback: T): T {
  const version = useStoreVersion();
  const hydrated = useHydrated();
  const [value, setValue] = useState<T>(fallback);
  const refresh = useCallback(() => {
    if (hydrated) setValue(reader());
    // The version is the explicit invalidation signal for localStorage reads.
  }, [hydrated, version]);
  useEffect(() => {
    refresh();
  }, [refresh]);
  return hydrated ? value : fallback;
}
