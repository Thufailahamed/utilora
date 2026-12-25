import type { SQLiteDatabase } from "expo-sqlite";
import { registry } from "@utilora/tool-registry";

/** Tools whose canonical contract declares iOS support (Phase 2 registry additions are web/agent-only). */
export const mobileRegistry = registry.filter((tool) =>
  tool.platforms.includes("ios"),
);

export type SavedResultRow = {
  id: string;
  tool_id: string;
  name: string;
  value: string;
  created_at: number;
};

export type CollectionRow = {
  id: string;
  name: string;
  created_at: number;
  tool_ids: string[];
};

export type LocalCounts = {
  favorites: number;
  recents: number;
  saved: number;
  collections: number;
  searches: number;
};

export async function getLocalTools(db: SQLiteDatabase) {
  const rows = await db.getAllAsync<{
    id: string;
    favorite: number;
    recent: number;
  }>("SELECT id, favorite, recent FROM local_tools");
  const favorites = rows
    .filter((row) => row.favorite === 1)
    .map((row) => row.id);
  const recents = rows
    .filter((row) => row.recent > 0)
    .sort((a, b) => b.recent - a.recent)
    .map((row) => row.id);
  return { favorites, recents };
}

export async function setFavoriteState(
  db: SQLiteDatabase,
  toolId: string,
  favorite: boolean,
) {
  await db.runAsync(
    "INSERT INTO local_tools(id, favorite, recent) VALUES (?,?,0) ON CONFLICT(id) DO UPDATE SET favorite=excluded.favorite",
    toolId,
    favorite ? 1 : 0,
  );
}

export async function toggleFavoriteState(db: SQLiteDatabase, toolId: string) {
  const row = await db.getFirstAsync<{ favorite: number }>(
    "SELECT favorite FROM local_tools WHERE id=?",
    toolId,
  );
  const next = row?.favorite !== 1;
  await setFavoriteState(db, toolId, next);
  return next;
}

export async function recordRecentTool(db: SQLiteDatabase, toolId: string) {
  await db.runAsync(
    "INSERT INTO local_tools(id, favorite, recent) VALUES (?,0,?) ON CONFLICT(id) DO UPDATE SET recent=excluded.recent",
    toolId,
    Date.now(),
  );
}

export async function removeRecentTool(db: SQLiteDatabase, toolId: string) {
  await db.runAsync(
    "INSERT INTO local_tools(id, favorite, recent) VALUES (?,0,0) ON CONFLICT(id) DO UPDATE SET recent=0",
    toolId,
  );
}

export async function clearRecentTools(db: SQLiteDatabase) {
  await db.runAsync("UPDATE local_tools SET recent=0");
}

export async function getSavedResults(db: SQLiteDatabase) {
  return db.getAllAsync<SavedResultRow>(
    "SELECT id, tool_id, name, value, created_at FROM saved_results ORDER BY created_at DESC",
  );
}

export async function addSavedResult(
  db: SQLiteDatabase,
  input: { id: string; toolId: string; name: string; value: string },
) {
  await db.runAsync(
    "INSERT INTO saved_results(id, tool_id, name, value, created_at) VALUES (?,?,?,?,?)",
    input.id,
    input.toolId,
    input.name,
    input.value,
    Date.now(),
  );
}

export async function deleteSavedResult(db: SQLiteDatabase, id: string) {
  await db.runAsync("DELETE FROM saved_results WHERE id=?", id);
}

export async function getCollections(
  db: SQLiteDatabase,
): Promise<CollectionRow[]> {
  const collections = await db.getAllAsync<{
    id: string;
    name: string;
    created_at: number;
  }>("SELECT id, name, created_at FROM collections ORDER BY created_at DESC");
  const links = await db.getAllAsync<{
    collection_id: string;
    tool_id: string;
  }>(
    "SELECT collection_id, tool_id FROM collection_tools ORDER BY added_at ASC",
  );
  return collections.map((collection) => ({
    ...collection,
    tool_ids: links
      .filter((link) => link.collection_id === collection.id)
      .map((link) => link.tool_id),
  }));
}

export async function createCollectionRecord(
  db: SQLiteDatabase,
  input: { id: string; name: string },
) {
  await db.runAsync(
    "INSERT INTO collections(id, name, created_at) VALUES (?,?,?)",
    input.id,
    input.name,
    Date.now(),
  );
}

export async function deleteCollectionRecord(db: SQLiteDatabase, id: string) {
  await db.runAsync("DELETE FROM collection_tools WHERE collection_id=?", id);
  await db.runAsync("DELETE FROM collections WHERE id=?", id);
}

export async function setCollectionTool(
  db: SQLiteDatabase,
  collectionId: string,
  toolId: string,
  selected: boolean,
) {
  if (selected) {
    await db.runAsync(
      "INSERT OR IGNORE INTO collection_tools(collection_id, tool_id, added_at) VALUES (?,?,?)",
      collectionId,
      toolId,
      Date.now(),
    );
  } else {
    await db.runAsync(
      "DELETE FROM collection_tools WHERE collection_id=? AND tool_id=?",
      collectionId,
      toolId,
    );
  }
}

export async function getRecentSearches(db: SQLiteDatabase): Promise<string[]> {
  const row = await db.getFirstAsync<{ value: string }>(
    "SELECT value FROM preferences WHERE key='recent_searches'",
  );
  if (!row) return [];
  try {
    const value: unknown = JSON.parse(row.value);
    return Array.isArray(value)
      ? value.filter((item): item is string => typeof item === "string")
      : [];
  } catch {
    return [];
  }
}

export async function saveRecentSearches(
  db: SQLiteDatabase,
  searches: string[],
) {
  await db.runAsync(
    "INSERT INTO preferences(key, value) VALUES ('recent_searches', ?) ON CONFLICT(key) DO UPDATE SET value=excluded.value",
    JSON.stringify(searches.slice(0, 8)),
  );
}

export async function getLocalCounts(db: SQLiteDatabase): Promise<LocalCounts> {
  const tools = await getLocalTools(db);
  const saved = await db.getFirstAsync<{ count: number }>(
    "SELECT COUNT(*) AS count FROM saved_results",
  );
  const collections = await db.getFirstAsync<{ count: number }>(
    "SELECT COUNT(*) AS count FROM collections",
  );
  const searches = await getRecentSearches(db);
  return {
    favorites: tools.favorites.length,
    recents: tools.recents.length,
    saved: saved?.count ?? 0,
    collections: collections?.count ?? 0,
    searches: searches.length,
  };
}

export async function clearWorkspaceData(
  db: SQLiteDatabase,
  scope: "favorites" | "recents" | "saved" | "collections" | "all",
) {
  if (scope === "favorites") {
    await db.runAsync("UPDATE local_tools SET favorite=0");
    return;
  }
  if (scope === "recents") {
    await db.runAsync("UPDATE local_tools SET recent=0");
    return;
  }
  if (scope === "saved") {
    await db.runAsync("DELETE FROM saved_results");
    return;
  }
  if (scope === "collections") {
    await db.runAsync("DELETE FROM collection_tools");
    await db.runAsync("DELETE FROM collections");
    return;
  }
  await db.runAsync("DELETE FROM local_tools");
  await db.runAsync("DELETE FROM saved_results");
  await db.runAsync("DELETE FROM collection_tools");
  await db.runAsync("DELETE FROM collections");
  await db.runAsync(
    "INSERT INTO preferences(key, value) VALUES ('recent_searches','[]') ON CONFLICT(key) DO UPDATE SET value='[]'",
  );
}
