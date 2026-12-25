"use client";
// Lists that stay in this browser: comparison, saved products, recent views.
import { useSyncExternalStore } from "react";

export type Item = { s: string; n: string; c: string };
export type ListName = "compare" | "saved" | "recent" | "owned";
const LIMIT: Record<ListName, number> = {
  compare: 6,
  saved: 300,
  recent: 12,
  owned: 60,
};
const EMPTY: Item[] = [];
const cache = new Map<string, Item[]>();
const listeners = new Set<() => void>();
const key = (name: ListName) => `utilora.tech.${name}`;
const valid = (x: unknown): x is Item => {
  const i = x as Item;
  return (
    typeof i?.s === "string" &&
    /^[a-z0-9-]{2,140}$/.test(i.s) &&
    typeof i.n === "string" &&
    typeof i.c === "string"
  );
};
export function readList(name: ListName): Item[] {
  const old = cache.get(name);
  if (old) return old;
  let list = EMPTY;
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(key(name)) ?? "[]");
    if (Array.isArray(raw)) list = raw.filter(valid).slice(0, LIMIT[name]);
  } catch {}
  cache.set(name, list);
  return list;
}
export function writeList(name: ListName, list: Item[]) {
  const next = list.slice(0, LIMIT[name]);
  cache.set(name, next);
  try {
    localStorage.setItem(key(name), JSON.stringify(next));
  } catch {}
  listeners.forEach((f) => f());
}
/** Adds or removes. Returns "full" when the list has no room. */
export function toggle(
  name: ListName,
  item: Item,
): "added" | "removed" | "full" {
  const list = readList(name);
  if (list.some((x) => x.s === item.s)) {
    writeList(
      name,
      list.filter((x) => x.s !== item.s),
    );
    return "removed";
  }
  if (list.length >= LIMIT[name]) return "full";
  writeList(name, [...list, { s: item.s, n: item.n, c: item.c }]);
  return "added";
}
const subscribe = (f: () => void) => {
  const other = (e: StorageEvent) => {
    if (!e.key?.startsWith("utilora.tech.")) return;
    cache.clear();
    f();
  };
  listeners.add(f);
  addEventListener("storage", other);
  return () => {
    listeners.delete(f);
    removeEventListener("storage", other);
  };
};
export const useList = (name: ListName) =>
  useSyncExternalStore(
    subscribe,
    () => readList(name),
    () => EMPTY,
  );

export async function techApi<T>(path: string, body?: unknown): Promise<T> {
  const r = await fetch(`/tech-api${path}`, {
    method: body === undefined ? "GET" : "POST",
    ...(body !== undefined && {
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }),
  }).catch(() => null);
  const data = (await r?.json().catch(() => null)) as {
    error?: { code?: string };
  } | null;
  if (!r?.ok) throw new Error(data?.error?.code ?? "UNREACHABLE");
  return data as T;
}
const MESSAGES: Record<string, string> = {
  UNREACHABLE: "The service did not answer. Try again in a moment.",
  SIGNED_OUT: "Create a profile or sign in first.",
  LIMIT_REACHED: "You have reached the limit. Remove something first.",
  RATE_LIMITED: "That is the limit for now. Try again later.",
  BUSY: "Too many requests at once. Try again later.",
  INVALID_INPUT: "Check the fields and try again.",
  HUMAN_CHECK_FAILED: "The human check did not pass. Try it again.",
};
export const techMessage = (e: unknown) =>
  MESSAGES[(e as Error)?.message] ?? "That did not work. Try again.";
/** Anonymous daily total. No visitor is identified, and a failure is ignored. */
export const count = (kind: string, target: string) => {
  if (/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(target))
    void techApi("/count", { kind, target: target.slice(0, 140) }).catch(
      () => {},
    );
};
