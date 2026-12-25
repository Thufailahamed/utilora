/**
 * Versioned local-data envelopes for daily utilities.
 *
 * The website stores personal data on the device only. These helpers give every
 * workspace the same envelope, validation, migration and merge behaviour, so an
 * imported file can never smuggle in unexpected keys or unbounded payloads.
 */
import { DAILY_LIMITS } from "./types.ts";

export const DAILY_STORAGE_PREFIX = "utilora.daily.";
export const DAILY_SCHEMA_VERSION = 1;
export const DAILY_APP_ID = "utilora-daily";

export type DailyRecord = Record<string, string | number | boolean | null>;

export type DailyEnvelope = {
  app: typeof DAILY_APP_ID;
  version: number;
  toolId: string;
  savedAt: string;
  items: DailyRecord[];
};

const FORBIDDEN_KEYS = new Set(["__proto__", "constructor", "prototype"]);
const MAX_IMPORT_CHARS = 2_000_000;

/** Strip dangerous keys and non-primitive values from an item. */
export function sanitizeRecord(value: unknown): DailyRecord {
  if (typeof value !== "object" || value === null || Array.isArray(value))
    throw new Error("Every item must be an object.");
  const record: DailyRecord = {};
  for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
    if (FORBIDDEN_KEYS.has(key)) continue;
    if (key.length > 80)
      throw new Error("Item keys must be under 80 characters.");
    if (
      entry !== null &&
      typeof entry !== "string" &&
      typeof entry !== "number" &&
      typeof entry !== "boolean"
    )
      throw new Error(
        `Item field “${key}” must be a string, number, boolean or null.`,
      );
    if (typeof entry === "string" && entry.length > DAILY_LIMITS.textLength)
      throw new Error(`Item field “${key}” is too long.`);
    record[key] = entry;
  }
  return record;
}

export function createEnvelope(
  toolId: string,
  items: readonly unknown[],
  options: { savedAt?: string } = {},
): DailyEnvelope {
  if (!/^[a-z][a-z0-9_]{2,80}$/.test(toolId))
    throw new Error(`Invalid tool id “${toolId}”.`);
  if (items.length > DAILY_LIMITS.items)
    throw new Error(
      `At most ${DAILY_LIMITS.items} items can be stored per utility.`,
    );
  return {
    app: DAILY_APP_ID,
    version: DAILY_SCHEMA_VERSION,
    toolId,
    savedAt: options.savedAt ?? new Date(0).toISOString(),
    items: items.map(sanitizeRecord),
  };
}

/**
 * Parse an exported envelope. Accepts a bare item array as version 0 (the
 * earliest format) and migrates it forward instead of silently dropping data.
 */
export function parseEnvelope(raw: string): DailyEnvelope {
  if (typeof raw !== "string" || raw.trim() === "")
    throw new Error("Paste an exported JSON file first.");
  if (raw.length > MAX_IMPORT_CHARS)
    throw new Error("This file is too large to import.");
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new Error("This is not valid JSON.");
  }
  if (Array.isArray(parsed)) {
    // Version 0: a plain list of items.
    return {
      app: DAILY_APP_ID,
      version: DAILY_SCHEMA_VERSION,
      toolId: "unknown",
      savedAt: new Date(0).toISOString(),
      items: parsed.slice(0, DAILY_LIMITS.items).map(sanitizeRecord),
    };
  }
  if (typeof parsed !== "object" || parsed === null)
    throw new Error("Expected an exported Utilora Daily JSON object.");
  const record = parsed as Record<string, unknown>;
  if (record.app !== undefined && record.app !== DAILY_APP_ID)
    throw new Error("This file was not exported from Utilora Daily.");
  const items = record.items;
  if (!Array.isArray(items))
    throw new Error("The export is missing its items list.");
  if (items.length > DAILY_LIMITS.items)
    throw new Error(`At most ${DAILY_LIMITS.items} items can be imported.`);
  const version = typeof record.version === "number" ? record.version : 0;
  if (version > DAILY_SCHEMA_VERSION)
    throw new Error("This export comes from a newer version of Utilora Daily.");
  return {
    app: DAILY_APP_ID,
    version: DAILY_SCHEMA_VERSION,
    toolId: typeof record.toolId === "string" ? record.toolId : "unknown",
    savedAt:
      typeof record.savedAt === "string"
        ? record.savedAt
        : new Date(0).toISOString(),
    items: items.map(sanitizeRecord),
  };
}

/**
 * Merge an import into the current list.
 * `merge` keeps existing items and appends new ones by id; `replace` swaps.
 */
export function mergeEnvelopes(
  current: readonly DailyRecord[],
  imported: readonly DailyRecord[],
  mode: "merge" | "replace" = "merge",
): DailyRecord[] {
  if (mode === "replace") return imported.slice(0, DAILY_LIMITS.items);
  const byId = new Map<string, DailyRecord>();
  const withoutId: DailyRecord[] = [];
  for (const item of current) {
    if (typeof item.id === "string") byId.set(item.id, item);
    else withoutId.push(item);
  }
  for (const item of imported) {
    if (typeof item.id === "string") byId.set(item.id, item);
    else withoutId.push(item);
  }
  return [...byId.values(), ...withoutId].slice(0, DAILY_LIMITS.items);
}

export function serializeEnvelope(envelope: DailyEnvelope): string {
  return JSON.stringify(envelope, null, 2);
}

/** Recover items from a corrupted local value instead of throwing. */
export function safeLocalRead(
  raw: string | null,
  fallback: DailyRecord[] = [],
): { items: DailyRecord[]; recovered: boolean } {
  if (!raw) return { items: fallback, recovered: false };
  try {
    return { items: parseEnvelope(raw).items, recovered: false };
  } catch {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed))
        return { items: parsed.map(sanitizeRecord), recovered: true };
    } catch {
      /* fall through */
    }
    return { items: fallback, recovered: true };
  }
}
