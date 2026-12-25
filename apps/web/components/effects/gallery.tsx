"use client";

import { useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { Heart, Pause, Play, Search } from "lucide-react";
import {
  EFFECT_FORMATS,
  EFFECT_SUBJECTS,
  EFFECT_TRIGGERS,
  searchEffects,
  type EffectBrief,
  type EffectFormat,
  type EffectSubject,
  type EffectTrigger,
} from "@utilora/tool-registry/effects";
import { readDesignList, toggleFavorite } from "@/lib/design-browser";
import { loadEffects, previewsOn, setPreviews } from "@/lib/effect-browser";
import { EffectCard } from "./card";

const PAGE = 24;
type Filter = {
  q: string;
  trigger?: EffectTrigger;
  subject?: EffectSubject;
  format?: EffectFormat;
};

/** Ids of the cards that play: the four nearest to the middle. */
function useOnScreen(on: boolean, key: string) {
  const [ids, setIds] = useState<string[]>([]);
  const root = useRef<HTMLUListElement>(null);
  useEffect(() => {
    if (!on) {
      setIds((old) => (old.length ? [] : old));
      return;
    }
    let timer: ReturnType<typeof setTimeout>;
    const measure = () => {
      const most = innerWidth < 700 ? 1 : 4;
      const cards = [
        ...(root.current?.querySelectorAll<HTMLElement>("[data-id]") ?? []),
      ].flatMap((el) => {
        const b = el.getBoundingClientRect();
        const seen = Math.min(b.bottom, innerHeight) - Math.max(b.top, 0);
        return seen > b.height * 0.25
          ? [
              {
                id: el.dataset.id!,
                off: Math.abs((b.top + b.bottom) / 2 - innerHeight / 2),
              },
            ]
          : [];
      });
      const next = cards
        .sort((a, b) => a.off - b.off)
        .slice(0, most)
        .map((c) => c.id);
      // Same cards: keep the array, so nothing renders again.
      setIds((old) => (old.join() === next.join() ? old : next));
    };
    // Wait until scrolling has settled before starting anything.
    const later = () => {
      clearTimeout(timer);
      timer = setTimeout(measure, 220);
    };
    later();
    addEventListener("scroll", later, { passive: true });
    addEventListener("resize", later);
    return () => {
      clearTimeout(timer);
      removeEventListener("scroll", later);
      removeEventListener("resize", later);
    };
  }, [on, key]);
  return [root, ids] as const;
}

export function EffectGallery({
  initial,
  counts,
}: {
  initial: EffectBrief[];
  counts: Record<EffectTrigger, number>;
}) {
  const [all, setAll] = useState<EffectBrief[]>();
  const [failed, setFailed] = useState(false);
  const [filter, setFilter] = useState<Filter>({ q: "" });
  const [savedOnly, setSavedOnly] = useState(false);
  const [saved, setSaved] = useState<string[]>([]);
  const [playing, setPlaying] = useState(false);
  const [limit, setLimit] = useState(PAGE);

  useEffect(() => {
    loadEffects().then(setAll, () => setFailed(true));
    setSaved(readDesignList("favorites"));
    setPlaying(previewsOn());
    const p = new URLSearchParams(location.search);
    const known = <T extends string>(
      list: readonly { slug: T }[],
      value: string | null,
    ) => list.find((x) => x.slug === value)?.slug;
    setFilter({
      q: p.get("q") ?? "",
      trigger: known(EFFECT_TRIGGERS, p.get("on")),
      subject: known(EFFECT_SUBJECTS, p.get("kind")),
      format: known(EFFECT_FORMATS, p.get("code")),
    });
  }, []);

  const change = (next: Partial<Filter>) => {
    const now = { ...filter, ...next };
    setFilter(now);
    setLimit(PAGE);
    const p = new URLSearchParams();
    if (now.q) p.set("q", now.q);
    if (now.trigger) p.set("on", now.trigger);
    if (now.subject) p.set("kind", now.subject);
    if (now.format) p.set("code", now.format);
    history.replaceState(
      history.state,
      "",
      p.size ? `?${p}` : location.pathname,
    );
  };
  const query = useDeferredValue(filter);
  const results = useMemo(() => {
    const pool = all ?? initial;
    return searchEffects(
      savedOnly ? pool.filter((e) => saved.includes(`effects/${e.id}`)) : pool,
      query,
    );
  }, [all, initial, query, savedOnly, saved]);
  const plain =
    !query.q && !query.trigger && !query.subject && !query.format && !savedOnly;
  const total = Object.values(counts).length && all ? results.length : 0;
  const shown = results.slice(0, limit);
  const [grid, live] = useOnScreen(playing, shown.map((e) => e.id).join());

  return (
    <section aria-label="Effects gallery">
      <div className="fx-bar">
        <div className="grad-chips" role="group" aria-label="Interaction">
          <button
            aria-pressed={!filter.trigger}
            onClick={() => change({ trigger: undefined })}
          >
            All
          </button>
          {EFFECT_TRIGGERS.map((t) => (
            <button
              key={t.slug}
              aria-pressed={filter.trigger === t.slug}
              onClick={() => change({ trigger: t.slug })}
            >
              {t.title}
              <small>{counts[t.slug]}</small>
            </button>
          ))}
        </div>
        <div className="fx-tools">
          <label className="grad-search">
            <span className="sr-only">Search effects</span>
            <Search size={18} aria-hidden="true" />
            <input
              type="search"
              value={filter.q}
              onChange={(e) => change({ q: e.target.value })}
              placeholder="Search"
            />
          </label>
          <label>
            <select
              aria-label="Kind"
              value={filter.subject ?? ""}
              onChange={(e) =>
                change({
                  subject: (e.target.value || undefined) as
                    EffectSubject | undefined,
                })
              }
            >
              <option value="">Every kind</option>
              {EFFECT_SUBJECTS.map((s) => (
                <option key={s.slug} value={s.slug}>
                  {s.title}
                </option>
              ))}
            </select>
          </label>
          <label>
            <select
              aria-label="Code"
              value={filter.format ?? ""}
              onChange={(e) =>
                change({
                  format: (e.target.value || undefined) as
                    EffectFormat | undefined,
                })
              }
            >
              <option value="">Any code</option>
              {EFFECT_FORMATS.map((f) => (
                <option key={f.slug} value={f.slug}>
                  {f.title}
                </option>
              ))}
            </select>
          </label>
          <button
            className="grad-round"
            aria-pressed={savedOnly}
            aria-label="Saved effects only"
            onClick={() => {
              setSavedOnly(!savedOnly);
              setLimit(PAGE);
            }}
          >
            <Heart size={18} aria-hidden="true" />
          </button>
          <button
            className="grad-round"
            aria-label={
              playing
                ? "Pause previews and background"
                : "Play previews and background"
            }
            data-paused={playing ? undefined : true}
            onClick={() => {
              setPreviews(!playing);
              setPlaying(!playing);
            }}
          >
            {playing ? (
              <Pause size={18} aria-hidden="true" />
            ) : (
              <Play size={18} aria-hidden="true" />
            )}
          </button>
        </div>
      </div>
      <p role="status" className={plain ? "sr-only" : "fx-count"}>
        {failed
          ? "The full list did not load. Check your connection."
          : all
            ? `${total} ${total === 1 ? "effect" : "effects"}`
            : ""}
      </p>
      {all && !results.length && (
        <p className="grad-empty">
          {savedOnly
            ? "Nothing saved yet. Use the heart on any effect."
            : "No effect matches. Try a shorter word or another kind."}
        </p>
      )}
      <ul className="fx-grid" ref={grid}>
        {shown.map((e, i) => (
          <li key={e.id}>
            <EffectCard
              effect={e}
              eager={i < 2}
              live={live.includes(e.id)}
              saved={saved.includes(`effects/${e.id}`)}
              onSave={() => setSaved(toggleFavorite(`effects/${e.id}`))}
            />
          </li>
        ))}
      </ul>
      {all && results.length > limit && (
        <div className="fx-more">
          <button className="grad-cta" onClick={() => setLimit(limit + PAGE)}>
            Show more
          </button>
          <p>
            {shown.length} of {results.length}
          </p>
        </div>
      )}
    </section>
  );
}
