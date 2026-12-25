"use client";

import { useCallback, useRef, useState } from "react";

/** State with undo. `keep()` marks the point a gesture can return to. */
export function useHistory<T>(initial: T) {
  const [state, setState] = useState({
    now: initial,
    past: [] as T[],
    next: [] as T[],
  });
  const latest = useRef(state);
  latest.current = state;

  const write = useCallback((value: typeof state) => {
    latest.current = value;
    setState(value);
  }, []);

  /** One undoable step. */
  const commit = useCallback(
    (now: T) => {
      const { now: before, past } = latest.current;
      write({ now, past: [...past.slice(-49), before], next: [] });
    },
    [write],
  );
  /** A change that belongs to the current step. */
  const adjust = useCallback(
    (now: T) => write({ ...latest.current, now }),
    [write],
  );
  const reset = useCallback(
    (now: T) => write({ now, past: [], next: [] }),
    [write],
  );
  const undo = useCallback(() => {
    const { now, past, next } = latest.current;
    if (!past.length) return;
    write({ now: past.at(-1)!, past: past.slice(0, -1), next: [now, ...next] });
  }, [write]);
  const redo = useCallback(() => {
    const { now, past, next } = latest.current;
    if (!next.length) return;
    write({ now: next[0]!, past: [...past, now], next: next.slice(1) });
  }, [write]);

  return {
    now: state.now,
    current: () => latest.current.now,
    canUndo: state.past.length > 0,
    canRedo: state.next.length > 0,
    commit,
    adjust,
    keep: () => commit(latest.current.now),
    reset,
    undo,
    redo,
  };
}
