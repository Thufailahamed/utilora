"use client";
// Account sync, operator switches and the announcement, when a service exists.
import { useEffect, useSyncExternalStore } from "react";
import { hasPlayApi, playApi } from "@/lib/play/api";
import { merge, sanitize } from "@/lib/play/progress";
import { getList, getProgress, onStoreChange, write } from "@/lib/play/store";

export interface PlayConfig {
  hidden: string[];
  featured: string[];
  announcement: string;
}
export interface Profile {
  nickname: string;
  public: boolean;
  data: { favorites?: string[]; recent?: string[]; progress?: unknown };
}
const none: PlayConfig = { hidden: [], featured: [], announcement: "" };

function shared<T>(initial: T) {
  let value = initial;
  const listeners = new Set<() => void>();
  return {
    set(next: T) {
      value = next;
      listeners.forEach((l) => l());
    },
    use: () =>
      useSyncExternalStore(
        (l) => (listeners.add(l), () => listeners.delete(l)),
        () => value,
        () => initial,
      ),
    get: () => value,
  };
}
const config = shared(none);
const account = shared<Profile | null>(null);
export const useConfig = config.use;
export const useAccount = account.use;

const slugs = (value: unknown) =>
  Array.isArray(value)
    ? value.filter((s): s is string => /^[a-z0-9-]{1,60}$/.test(String(s)))
    : [];
const snapshot = () => ({
  favorites: getList("play.favorites"),
  recent: getList("play.recent"),
  progress: getProgress(),
});

/** Merge the saved copy into this device, then remember who is signed in. */
export function adopt(profile: Profile | null) {
  if (profile) {
    const remote = profile.data ?? {};
    const join = (key: "favorites" | "recent", keep: number) =>
      write(
        `play.${key}`,
        [...new Set([...getList(`play.${key}`), ...slugs(remote[key])])].slice(
          0,
          keep,
        ),
      );
    join("favorites", 500);
    join("recent", 24);
    write("play.progress", merge(getProgress(), sanitize(remote.progress)));
  }
  account.set(profile);
}

export function PlayService() {
  const { announcement } = useConfig();
  useEffect(() => {
    if (!hasPlayApi) return;
    void playApi<PlayConfig>("/config")
      .then((c) => config.set(c))
      .catch(() => {});
    void playApi<{ player: Profile | null }>("/me")
      .then((r) => adopt(r.player))
      .catch(() => {});
    let timer = 0;
    let last = "";
    const off = onStoreChange(() => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        if (!account.get()) return;
        const data = snapshot();
        const text = JSON.stringify(data);
        if (text === last) return;
        last = text;
        void playApi("/me", { data }).catch(() => (last = ""));
      }, 2500);
    });
    return () => {
      off();
      window.clearTimeout(timer);
    };
  }, []);
  return announcement ? (
    <p className="pl-announce" role="status">
      {announcement}
    </p>
  ) : null;
}
