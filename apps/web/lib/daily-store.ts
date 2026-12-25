"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  DAILY_STORAGE_PREFIX,
  createEnvelope,
  mergeEnvelopes,
  parseEnvelope,
  safeLocalRead,
  serializeEnvelope,
  type DailyRecord,
} from "@utilora/calculator-engine/daily";

const HISTORY_LIMIT = 50;

function storageKey(toolId: string) {
  return `${DAILY_STORAGE_PREFIX}${toolId}`;
}

export function newDailyId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto)
    return crypto.randomUUID();
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export type DailyCollectionApi = {
  items: DailyRecord[];
  ready: boolean;
  recovered: boolean;
  canUndo: boolean;
  canRedo: boolean;
  add: (item: Record<string, unknown>) => void;
  addMany: (items: Record<string, unknown>[]) => void;
  update: (id: string, patch: Record<string, unknown>) => void;
  remove: (id: string) => void;
  replaceAll: (items: DailyRecord[]) => void;
  reorder: (from: number, to: number) => void;
  toggleDone: (id: string) => void;
  undo: () => void;
  redo: () => void;
  clear: () => void;
  importJson: (raw: string, mode?: "merge" | "replace") => number;
  exportJson: () => string;
  dismissRecovered: () => void;
};

/**
 * Local-first collection storage for one daily utility.
 * Data lives in localStorage on this device only, inside a versioned envelope
 * with import validation, bounded history for undo/redo and explicit deletion.
 */
export function useDailyCollection(toolId: string): DailyCollectionApi {
  const [items, setItems] = useState<DailyRecord[]>([]);
  const [ready, setReady] = useState(false);
  const [recovered, setRecovered] = useState(false);
  const past = useRef<DailyRecord[][]>([]);
  const future = useRef<DailyRecord[][]>([]);
  const [history, setHistory] = useState({ canUndo: false, canRedo: false });

  const syncHistory = useCallback(() => {
    setHistory({
      canUndo: past.current.length > 0,
      canRedo: future.current.length > 0,
    });
  }, []);

  useEffect(() => {
    const { items: loaded, recovered: wasRecovered } = safeLocalRead(
      window.localStorage.getItem(storageKey(toolId)),
    );
    setItems(loaded);
    setRecovered(wasRecovered);
    setReady(true);
  }, [toolId]);

  const persist = useCallback(
    (next: DailyRecord[]) => {
      try {
        window.localStorage.setItem(
          storageKey(toolId),
          serializeEnvelope(
            createEnvelope(toolId, next, { savedAt: new Date().toISOString() }),
          ),
        );
      } catch {
        // Quota or privacy mode: the in-memory session still works.
      }
    },
    [toolId],
  );

  const commit = useCallback(
    (next: DailyRecord[]) => {
      setItems((current) => {
        past.current = [...past.current.slice(-(HISTORY_LIMIT - 1)), current];
        future.current = [];
        persist(next);
        return next;
      });
      syncHistory();
    },
    [persist, syncHistory],
  );

  const add = useCallback(
    (item: Record<string, unknown>) => {
      commit([
        ...items,
        { ...item, id: newDailyId(), createdAt: Date.now() } as DailyRecord,
      ]);
    },
    [commit, items],
  );

  const addMany = useCallback(
    (entries: Record<string, unknown>[]) => {
      if (entries.length === 0) return;
      const stamp = Date.now();
      commit([
        ...items,
        ...(entries.map((entry, index) => ({
          ...entry,
          id: newDailyId(),
          createdAt: stamp + index,
        })) as DailyRecord[]),
      ]);
    },
    [commit, items],
  );

  const update = useCallback(
    (id: string, patch: Record<string, unknown>) => {
      commit(
        items.map((item) =>
          item.id === id
            ? ({ ...item, ...patch, updatedAt: Date.now() } as DailyRecord)
            : item,
        ),
      );
    },
    [commit, items],
  );

  const remove = useCallback(
    (id: string) => {
      commit(items.filter((item) => item.id !== id));
    },
    [commit, items],
  );

  const replaceAll = useCallback(
    (next: DailyRecord[]) => {
      commit(next);
    },
    [commit],
  );

  const reorder = useCallback(
    (from: number, to: number) => {
      if (
        from === to ||
        from < 0 ||
        to < 0 ||
        from >= items.length ||
        to >= items.length
      )
        return;
      const next = [...items];
      const [moved] = next.splice(from, 1);
      next.splice(to, 0, moved!);
      commit(next);
    },
    [commit, items],
  );

  const toggleDone = useCallback(
    (id: string) => {
      commit(
        items.map((item) =>
          item.id === id
            ? ({
                ...item,
                done: !item.done,
                updatedAt: Date.now(),
              } as DailyRecord)
            : item,
        ),
      );
    },
    [commit, items],
  );

  const undo = useCallback(() => {
    const previous = past.current.pop();
    if (!previous) return;
    setItems((current) => {
      future.current = [current, ...future.current].slice(0, HISTORY_LIMIT);
      persist(previous);
      return previous;
    });
    syncHistory();
  }, [persist, syncHistory]);

  const redo = useCallback(() => {
    const next = future.current.shift();
    if (!next) return;
    setItems((current) => {
      past.current = [...past.current, current];
      persist(next);
      return next;
    });
    syncHistory();
  }, [persist, syncHistory]);

  const clear = useCallback(() => {
    window.localStorage.removeItem(storageKey(toolId));
    past.current = [];
    future.current = [];
    setItems([]);
    setRecovered(false);
    syncHistory();
  }, [syncHistory, toolId]);

  const importJson = useCallback(
    (raw: string, mode: "merge" | "replace" = "merge") => {
      const envelope = parseEnvelope(raw);
      const next = mergeEnvelopes(items, envelope.items, mode);
      commit(next);
      return next.length;
    },
    [commit, items],
  );

  const exportJson = useCallback(
    () =>
      serializeEnvelope(
        createEnvelope(toolId, items, { savedAt: new Date().toISOString() }),
      ),
    [items, toolId],
  );

  return {
    items,
    ready,
    recovered,
    canUndo: history.canUndo,
    canRedo: history.canRedo,
    add,
    addMany,
    update,
    remove,
    replaceAll,
    reorder,
    toggleDone,
    undo,
    redo,
    clear,
    importJson,
    exportJson,
    dismissRecovered: () => setRecovered(false),
  };
}

/* ------------------------------ small settings ----------------------------- */

export function readDailySetting<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(
      `${DAILY_STORAGE_PREFIX}setting.${key}`,
    );
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export function writeDailySetting(key: string, value: unknown): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      `${DAILY_STORAGE_PREFIX}setting.${key}`,
      JSON.stringify(value),
    );
  } catch {
    /* ignore quota errors */
  }
}

/** Download a blob locally (never uploads). */
export function downloadText(
  filename: string,
  data: string,
  mime: string,
): void {
  const blob = new Blob([data], { type: `${mime};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}

export function printHtml(html: string, title: string): void {
  const frame = document.createElement("iframe");
  frame.style.position = "fixed";
  frame.style.right = "0";
  frame.style.bottom = "0";
  frame.style.width = "0";
  frame.style.height = "0";
  frame.style.border = "0";
  frame.title = title;
  document.body.appendChild(frame);
  const doc = frame.contentDocument;
  if (!doc) {
    frame.remove();
    return;
  }
  doc.open();
  doc.write(html);
  doc.close();
  frame.onload = () => {
    frame.contentWindow?.focus();
    frame.contentWindow?.print();
    window.setTimeout(() => frame.remove(), 1500);
  };
}
