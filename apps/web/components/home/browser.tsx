"use client";

import Link from "next/link";
import { Heart, Search, SlidersHorizontal } from "lucide-react";
import { useDeferredValue, useEffect, useMemo, useState } from "react";
import {
  colorDistance,
  HOME_LICENSES,
  homeHref,
  searchHome,
  type HomeBrief,
  type HomeCategory,
} from "@utilora/tool-registry/home";
import { HOME_COLLECTIONS } from "@utilora/tool-registry/home/collections";
import {
  COMPARE_MAX,
  homeKey,
  loadHomeList,
  readCompare,
  readSaved,
  toggleCompare,
  toggleSaved,
} from "@/lib/home-browser";
import { HomeArt } from "./art";

const PAGE = 36;
const COLORS: [string, string][] = [
  ["Red", "#b8483b"],
  ["Orange", "#d98a4a"],
  ["Yellow", "#e0c25a"],
  ["Green", "#5f8350"],
  ["Blue", "#4a74a8"],
  ["Brown", "#7a573c"],
  ["Beige", "#d6c3a5"],
  ["Grey", "#8d8f91"],
  ["White", "#efefec"],
  ["Black", "#1b1b1d"],
];
const PLACEHOLDER: Record<HomeCategory, string> = {
  houses: "Search timber house, Japan, two-storey",
  "floor-plans": "Search bungalow, apartment, villa",
  interiors: "Search modern kitchen, loft, fireplace",
  gardens: "Search fern, courtyard, low water",
  furniture: "Search oak table, armchair, desk",
  materials: "Search marble, parquet, brick",
  organization: "Search pantry, wardrobe, shelves",
  renovation: "Search window repair, insulation",
  exteriors: "Search front door, balcony, fence",
};
const tally = (values: (string | undefined)[]) => {
  const count = new Map<string, number>();
  for (const v of values) if (v) count.set(v, (count.get(v) ?? 0) + 1);
  return [...count].sort((a, b) => b[1] - a[1]).map(([v]) => v);
};

function Pick({
  label,
  value,
  options,
  onChange,
  any = "Any",
}: {
  label: string;
  value: string;
  options: [value: string, label: string][];
  onChange: (v: string) => void;
  any?: string;
}) {
  if (options.length < 2 && !value) return null;
  return (
    <label>
      {label}
      <select value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">{any}</option>
        {options.map(([v, l]) => (
          <option key={v} value={v}>
            {l}
          </option>
        ))}
      </select>
    </label>
  );
}

const START = {
  q: "",
  kind: "",
  style: "",
  country: "",
  license: "",
  color: "",
  type: "",
  bedrooms: "",
  floors: "",
  model: "",
};
export function HomeBrowser({
  categories,
  initial,
  total,
  collection,
}: {
  /** Lists to load. More than one only in collections and search. */
  categories: HomeCategory[];
  initial: HomeBrief[];
  total: number;
  collection?: string;
}) {
  const [all, setAll] = useState<HomeBrief[]>();
  const [f, setF] = useState(START);
  const [shown, setShown] = useState(PAGE);
  const [saved, setSaved] = useState<string[]>([]);
  const [compare, setCompare] = useState<string[]>([]);
  const [error, setError] = useState("");
  const query = useDeferredValue(f.q);
  const list = categories.join();

  useEffect(() => {
    setSaved(readSaved());
    setCompare(readCompare());
    const rule = HOME_COLLECTIONS.find((c) => c.slug === collection);
    Promise.all(list.split(",").map((c) => loadHomeList(c as HomeCategory)))
      .then((lists) => {
        const every = lists.flat();
        setAll(
          rule
            ? every.filter((r) => r.type === "hosted" && rule.match(r))
            : every,
        );
      })
      .catch(() =>
        setError("The full library did not load. Check your connection."),
      );
    const params = new URLSearchParams(location.search);
    setF((old) => {
      const next = { ...old };
      for (const key of Object.keys(START) as (keyof typeof START)[])
        next[key] = (params.get(key) ?? old[key]).slice(0, 160);
      if (next.color && !/^#[0-9a-f]{6}$/i.test(next.color)) next.color = "";
      return next;
    });
  }, [list, collection]);

  const set = (change: Partial<typeof START>) => {
    setF({ ...f, ...change });
    setShown(PAGE);
  };
  const source = all ?? initial;
  const options = useMemo(
    () => ({
      kinds: tally(source.map((r) => r.kind)).slice(0, 16),
      styles: tally(source.flatMap((r) => r.styles)).slice(0, 30),
      countries: tally(source.map((r) => r.country))
        .slice(0, 80)
        .sort(),
      licenses: tally(source.map((r) => r.license)),
      bedrooms: tally(source.map((r) => r.bedrooms?.toString())).sort(),
      floors: tally(source.map((r) => r.floors?.toString())).sort(),
      types: tally(source.map((r) => r.type)),
      models: source.some((r) => r.model),
      colors: source.some((r) => r.colors.length),
    }),
    [source],
  );
  const results = useMemo(() => {
    const found = searchHome(source, query).filter(
      (r) =>
        (!f.kind || r.kind === f.kind) &&
        (!f.style || r.styles.includes(f.style)) &&
        (!f.country || r.country === f.country) &&
        (!f.license || r.license === f.license) &&
        (!f.type || r.type === f.type) &&
        (!f.bedrooms || String(r.bedrooms) === f.bedrooms) &&
        (!f.floors || String(r.floors) === f.floors) &&
        (!f.model || r.model),
    );
    if (!f.color) return found;
    return found
      .flatMap((r) => {
        const near = Math.min(
          ...r.colors.slice(0, 3).map((c) => colorDistance(c, f.color)),
        );
        return near < 55 ? [{ r, near }] : [];
      })
      .sort((a, b) => a.near - b.near)
      .map((x) => x.r);
  }, [source, query, f]);
  const active = Object.values(f).some(Boolean);
  const count = all || active ? results.length : total;
  const pairs = (v: string[]): [string, string][] => v.map((x) => [x, x]);

  return (
    <section aria-label="Library">
      <div className="grad-tools">
        <label className="grad-search">
          <span className="sr-only">Search this library</span>
          <Search size={20} aria-hidden />
          <input
            type="search"
            value={f.q}
            placeholder={
              collection
                ? "Search this collection"
                : PLACEHOLDER[categories[0]!]
            }
            onChange={(e) => set({ q: e.target.value })}
          />
        </label>
      </div>
      {options.kinds.length > 1 && (
        <div className="grad-chips" role="group" aria-label="Type">
          <button aria-pressed={!f.kind} onClick={() => set({ kind: "" })}>
            All
          </button>
          {options.kinds.map((k) => (
            <button
              key={k}
              aria-pressed={f.kind === k}
              onClick={() => set({ kind: f.kind === k ? "" : k })}
            >
              {k}
            </button>
          ))}
        </div>
      )}
      {options.colors && (
        <div className="grad-swatches" role="group" aria-label="Main colour">
          {COLORS.map(([name, hex]) => (
            <button
              key={hex}
              aria-pressed={f.color === hex}
              aria-label={name}
              title={name}
              onClick={() => set({ color: f.color === hex ? "" : hex })}
            >
              <span style={{ background: hex }} />
            </button>
          ))}
        </div>
      )}
      <details className="grad-more-filters">
        <summary>
          <SlidersHorizontal size={16} aria-hidden /> Filters
        </summary>
        <div className="grad-filters">
          <Pick
            label="Style"
            value={f.style}
            options={pairs(options.styles)}
            onChange={(style) => set({ style })}
          />
          <Pick
            label="Country"
            value={f.country}
            options={pairs(options.countries)}
            onChange={(country) => set({ country })}
          />
          <Pick
            label="Bedrooms"
            value={f.bedrooms}
            options={pairs(options.bedrooms)}
            onChange={(bedrooms) => set({ bedrooms })}
          />
          <Pick
            label="Storeys"
            value={f.floors}
            options={pairs(options.floors)}
            onChange={(floors) => set({ floors })}
          />
          <Pick
            label="Licence"
            value={f.license}
            options={options.licenses.map((l) => [
              l,
              HOME_LICENSES[l as keyof typeof HOME_LICENSES].label,
            ])}
            onChange={(license) => set({ license })}
          />
          <Pick
            label="Show"
            value={f.type}
            any="Everything"
            options={
              options.types.length > 1
                ? [
                    ["hosted", "Pictures and models"],
                    ["external", "Links to other sites"],
                  ]
                : []
            }
            onChange={(type) => set({ type })}
          />
          {options.models && (
            <label className="grad-check">
              <input
                type="checkbox"
                checked={Boolean(f.model)}
                onChange={(e) => set({ model: e.target.checked ? "1" : "" })}
              />
              Has a 3D model
            </label>
          )}
          {active && (
            <button type="button" onClick={() => set(START)}>
              Clear all
            </button>
          )}
        </div>
      </details>
      <div className="grad-bar">
        <p role="status" className="dsn-count">
          {error || `${count.toLocaleString("en")} results`}
        </p>
        {compare.length > 0 && (
          <Link href="/home/compare">Compare {compare.length}</Link>
        )}
      </div>
      {results.length ? (
        <ul
          className={`grad-grid${categories[0] === "materials" ? " hom-small" : " is-masonry"}`}
        >
          {results.slice(0, shown).map((r, i) => {
            const key = homeKey(r);
            const on = saved.includes(key);
            const picked = compare.includes(key);
            return (
              <li key={key}>
                <div className="grad-card">
                  <Link
                    href={homeHref(r)}
                    className="dsn-open"
                    aria-label={
                      r.type === "hosted"
                        ? `${r.name}, ${r.kind}, by ${r.author}`
                        : undefined
                    }
                    prefetch={false}
                  >
                    <HomeArt item={r} eager={i < 4} alt="" />
                  </Link>
                  <button
                    className="grad-round"
                    aria-pressed={on}
                    aria-label={`${on ? "Remove" : "Save"} ${r.name}`}
                    onClick={() => setSaved(toggleSaved(key))}
                  >
                    <Heart size={18} aria-hidden />
                  </button>
                </div>
                <div className="grad-meta">
                  <Link href={homeHref(r)} prefetch={false} tabIndex={-1}>
                    {r.type === "external" ? r.kind : r.name}
                  </Link>
                  {r.type === "hosted" && (
                    <label className="dsn-compare">
                      <input
                        type="checkbox"
                        checked={picked}
                        disabled={!picked && compare.length === COMPARE_MAX}
                        onChange={() => setCompare(toggleCompare(key))}
                      />
                      Compare<span className="sr-only"> {r.name}</span>
                    </label>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="grad-empty">
          Nothing matches. Remove a filter or try a broader word. Bedrooms,
          storeys and floor area only match entries whose source states them.
        </p>
      )}
      {(results.length > shown || (!all && total > initial.length)) && (
        <button
          className="grad-more"
          disabled={!all}
          onClick={() => setShown(shown + PAGE)}
        >
          {all ? "Show more" : error ? "Unavailable" : "Loading library…"}
        </button>
      )}
    </section>
  );
}
