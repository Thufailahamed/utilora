"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { readDailySetting, writeDailySetting } from "@/lib/daily-store";

/** A ticking “now” that recomputes from the clock, so throttled tabs cannot drift. */
export function useNow(active: boolean, intervalMs = 250): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return;
    const id = window.setInterval(() => setNow(Date.now()), intervalMs);
    const onVisible = () => setNow(Date.now());
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [active, intervalMs]);
  return now;
}

export function useSound() {
  const [soundOn, setSoundOn] = useState(() =>
    readDailySetting("timer.sound", true),
  );
  const beep = useCallback(
    (count = 2) => {
      if (!soundOn) return;
      try {
        const Ctx =
          window.AudioContext ??
          (window as unknown as { webkitAudioContext?: typeof AudioContext })
            .webkitAudioContext;
        if (!Ctx) return;
        const context = new Ctx();
        for (let index = 0; index < count; index += 1) {
          const oscillator = context.createOscillator();
          const gain = context.createGain();
          oscillator.frequency.value = index % 2 === 0 ? 880 : 660;
          gain.gain.value = 0.08;
          oscillator.connect(gain);
          gain.connect(context.destination);
          oscillator.start(context.currentTime + index * 0.22);
          oscillator.stop(context.currentTime + index * 0.22 + 0.16);
        }
        window.setTimeout(() => void context.close(), count * 250 + 300);
      } catch {
        /* Audio is optional; never block the timer. */
      }
    },
    [soundOn],
  );
  const toggleSound = () => {
    setSoundOn((current) => {
      writeDailySetting("timer.sound", !current);
      return !current;
    });
  };
  return { soundOn, beep, toggleSound };
}

export function useNotifications() {
  const [permission, setPermission] = useState<
    NotificationPermission | "unsupported"
  >("default");
  useEffect(() => {
    setPermission(
      typeof Notification === "undefined"
        ? "unsupported"
        : Notification.permission,
    );
  }, []);
  const request = async () => {
    if (typeof Notification === "undefined") return;
    // Permission is only requested from this explicit click.
    const result = await Notification.requestPermission();
    setPermission(result);
  };
  const notify = useCallback((title: string) => {
    if (
      typeof Notification === "undefined" ||
      Notification.permission !== "granted"
    )
      return;
    try {
      new Notification(title, { silent: false });
    } catch {
      /* Some browsers require a service worker; ignore. */
    }
  }, []);
  return { permission, request, notify };
}

export function useFullscreen<T extends HTMLElement>() {
  const ref = useRef<T | null>(null);
  const [fullscreen, setFullscreen] = useState(false);
  useEffect(() => {
    const onChange = () => setFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);
  const toggle = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await ref.current?.requestFullscreen();
    } catch {
      /* Fullscreen can be blocked; the large display still works. */
    }
  };
  return { ref, fullscreen, toggle };
}

/** Panel-scoped keyboard shortcuts; ignores typing inside form controls. */
export function useKeys(handlers: Record<string, () => void>, deps: unknown[]) {
  const onKeyDown = (event: React.KeyboardEvent) => {
    const target = event.target as HTMLElement;
    if (["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName)) return;
    const handler =
      handlers[event.key === " " ? "space" : event.key.toLowerCase()];
    if (handler) {
      event.preventDefault();
      handler();
    }
  };
  // The handlers object is recreated each render; deps describe what it closes over.
  return useMemo(() => onKeyDown, deps);
}
