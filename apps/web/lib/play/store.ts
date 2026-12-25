"use client";
// Guest data stays on this device.
import { useCallback, useSyncExternalStore } from "react";
import {
  apply,
  emptyProgress,
  sanitize,
  type Happening,
  type Progress,
} from "./progress";

const EVENT = "utilora-play-store";
const EMPTY: string[] = [];
const cache = new Map<string, { raw: string | null; value: unknown }>();

function read<T>(key: string, fallback: T): T {
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(key);
  } catch {
    return fallback;
  }
  const hit = cache.get(key);
  if (hit && hit.raw === raw) return hit.value as T;
  let value = fallback;
  try {
    if (raw) value = JSON.parse(raw) as T;
  } catch {
    /* keep fallback */
  }
  cache.set(key, { raw, value });
  return value;
}

export function write(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    return;
  }
  window.dispatchEvent(new Event(EVENT));
}

function subscribe(change: () => void) {
  window.addEventListener(EVENT, change);
  window.addEventListener("storage", change);
  return () => {
    window.removeEventListener(EVENT, change);
    window.removeEventListener("storage", change);
  };
}

const list = (key: string) => {
  const v = read<unknown>(key, EMPTY);
  return Array.isArray(v) ? (v as string[]) : EMPTY;
};

export function useList(key: "play.favorites" | "play.recent" | "play.nav") {
  return useSyncExternalStore(
    subscribe,
    () => list(key),
    () => EMPTY,
  );
}

export function useBest(slug: string) {
  return useSyncExternalStore(
    subscribe,
    () => read<number>(`play.best.${slug}`, 0),
    () => 0,
  );
}

export function useFavorite(slug: string) {
  const favorites = useList("play.favorites");
  const toggle = useCallback(() => {
    const now = list("play.favorites");
    write(
      "play.favorites",
      now.includes(slug) ? now.filter((s) => s !== slug) : [slug, ...now],
    );
  }, [slug]);
  return [favorites.includes(slug), toggle] as const;
}

export const remember = (slug: string) =>
  write(
    "play.recent",
    [slug, ...list("play.recent").filter((s) => s !== slug)].slice(0, 24),
  );

export function useProgress() {
  return useSyncExternalStore(
    subscribe,
    () => read<Progress>("play.progress", emptyProgress),
    () => emptyProgress,
  );
}
export const getProgress = () =>
  sanitize(read<unknown>("play.progress", emptyProgress));
export const track = (slug: string, event: Happening) =>
  write("play.progress", apply(getProgress(), slug, event));
export const getList = list;
export const onStoreChange = subscribe;
