"use client";

import Link from "next/link";
import { Heart, Search, SlidersHorizontal } from "lucide-react";
import {
  useDeferredValue,
  useEffect,
  useMemo,
  useState,
  type CSSProperties,
} from "react";
import {
  DESIGN_LICENSES,
  searchListed,
  type ImageBrief,
  type ListedBrief,
  type ListedCategory,
} from "@utilora/tool-registry/design";
import { loadList, readDesignList, toggleFavorite } from "@/lib/design-browser";
import { DESIGN_COLLECTIONS } from "@/lib/design-collections";
import { ListedArt } from "./art";

const PAGE = 36;
const COLORS: [string, string][] = [
  ["Red", "#d9483b"],
  ["Orange", "#e08a3c"],
  ["Yellow", "#e3c34a"],
  ["Green", "#5a8f4e"],
  ["Teal", "#3f9a98"],
  ["Blue", "#3f6fc0"],
  ["Purple", "#7d5bb5"],
  ["Brown", "#7a573c"],
  ["White", "#efefec"],
  ["Black", "#17171a"],
];
const RATIOS: Record<string, [string, number]> = {
  wide: ["Desktop 16:9", 16 / 9],
  laptop: ["Laptop 16:10", 1.6],
  ultra: ["Ultrawide 21:9", 21 / 9],
  phone: ["Phone 9:19.5", 9 / 19.5],
  tablet: ["Tablet 4:3", 4 / 3],
};
const rgb = (hex: string) =>
  [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
/** Hue-aware distance that keeps greys apart from colours. */
function apart(a: string, b: string) {
  const [x, y] = [rgb(a), rgb(b)];
  const mean = (v: number[]) => (v[0]! + v[1]! + v[2]!) / 3;
  const [mx, my] = [mean(x), mean(y)];
  const chroma = Math.hypot(...x.map((v, i) => v - mx - (y[i]! - my)));
  return chroma * 1.6 + Math.abs(mx - my) * 0.6;
}

/** The strongest colour of a design. */
const vivid = (colors: string[]) => {
  const spread = (hex: string) => Math.max(...rgb(hex)) - Math.min(...rgb(hex));
  return [...colors].sort((a, b) => spread(b) - spread(a))[0];
};

const PLACEHOLDER: Record<ListedCategory, string> = {
  fonts: "Search 2,000 families, designers or styles",
  textures: "Search wood, concrete, fabric",
  patterns: "Search waves, dots, silk",
  mockups: "Search phone, tablet, watch",
  wallpapers: "Search nebula, lake, castle",
};

export function ListedBrowser({
  category,
  initial,
  total,
  collection,
}: {
  category: ListedCategory;
  initial: ListedBrief[];
  total: number;
  collection?: string;
}) {
  const [all, setAll] = useState<ListedBrief[]>();
  const [q, setQ] = useState("");
  const [kind, setKind] = useState("");
  const [license, setLicense] = useState("");
  const [color, setColor] = useState("");
  const [ratio, setRatio] = useState("");
  const [minimum, setMinimum] = useState(0);
  const [script, setScript] = useState("");
  const [variable, setVariable] = useState(false);
  const [sample, setSample] = useState("");
  const [shown, setShown] = useState(PAGE);
  const [favorites, setFavorites] = useState<string[]>([]);
  const [error, setError] = useState("");
  const [compare, setCompare] = useState<string[]>([]);
  const query = useDeferredValue(q);

  useEffect(() => {
    setFavorites(readDesignList("favorites"));
    const rule = DESIGN_COLLECTIONS.find((c) => c.slug === collection);
    loadList(category).then(
      (list) => setAll(rule ? list.filter(rule.match) : list),
      () => setError("The full library did not load. Check your connection."),
    );
    const start = new URLSearchParams(location.search).get("q");
    if (start) setQ(start);
  }, [category, collection]);

  const source = all ?? initial;
  const kinds = useMemo(() => {
    const count = new Map<string, number>();
    for (const r of source) count.set(r.kind, (count.get(r.kind) ?? 0) + 1);
    return [...count]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 14)
      .map(([k]) => k);
  }, [source]);
  const licenses = useMemo(
    () => [...new Set(source.map((r) => r.license))],
    [source],
  );
  const scripts = useMemo(
    () =>
      [
        ...new Set(source.flatMap((r) => ("subsets" in r ? r.subsets : []))),
      ].sort(),
    [source],
  );

  const results = useMemo(() => {
    let list = searchListed(source, query).filter((r) => {
      if (kind && r.kind !== kind) return false;
      if (license && r.license !== license) return false;
      if ("weights" in r)
        return (
          (!script || r.subsets.includes(script)) && (!variable || r.variable)
        );
      if ("body" in r) return true;
      const long = Math.max(r.width, r.height);
      if (minimum && long < minimum) return false;
      if (ratio) {
        const wanted = RATIOS[ratio]![1];
        if (Math.abs(Math.log(r.width / r.height / wanted)) > 0.16)
          return false;
      }
      return true;
    });
    if (color)
      list = list
        .flatMap((r) => {
          const near = Math.min(
            ...("colors" in r ? r.colors.slice(0, 3) : []).map((c) =>
              apart(c, color),
            ),
          );
          return near < 62 ? [{ r, near }] : [];
        })
        .sort((a, b) => a.near - b.near)
        .map((x) => x.r);
    return list;
  }, [source, query, kind, license, script, variable, minimum, ratio, color]);
  const count =
    all || q || kind || license || color || ratio || minimum
      ? results.length
      : total;
  const change =
    <T,>(set: (v: T) => void) =>
    (value: T) => {
      set(value);
      setShown(PAGE);
    };
  // Category pages keep search and filters together in one panel.
  const rich = !collection;
  const isImage = category !== "fonts";

  return (
    <section aria-label="Library" id="library">
      <div className={rich ? "grad-dock" : undefined}>
        <div className="grad-tools">
          <label className="grad-search">
            <span className="sr-only">Search {category}</span>
            <Search size={20} aria-hidden />
            <input
              type="search"
              value={q}
              placeholder={PLACEHOLDER[category]}
              onChange={(e) => change(setQ)(e.target.value)}
            />
          </label>
        </div>
        {category === "fonts" && (
          <label className="dsn-sample">
            Preview text
            <input
              value={sample}
              maxLength={80}
              placeholder="Type anything to see it in every font"
              onChange={(e) => setSample(e.target.value)}
            />
          </label>
        )}
        {kinds.length > 1 && (
          <div className="grad-chips" role="group" aria-label="Type">
            <button aria-pressed={!kind} onClick={() => change(setKind)("")}>
              All
            </button>
            {kinds.map((k) => (
              <button
                key={k}
                aria-pressed={kind === k}
                onClick={() => change(setKind)(kind === k ? "" : k)}
              >
                {k}
              </button>
            ))}
          </div>
        )}
        {(category === "wallpapers" || category === "textures") && (
          <div className="grad-swatches" role="group" aria-label="Main colour">
            {COLORS.map(([name, hex]) => (
              <button
                key={hex}
                aria-pressed={color === hex}
                aria-label={name}
                title={name}
                onClick={() => change(setColor)(color === hex ? "" : hex)}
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
            <label>
              Licence
              <select
                value={license}
                onChange={(e) => change(setLicense)(e.target.value)}
              >
                <option value="">Any</option>
                {licenses.map((l) => (
                  <option key={l} value={l}>
                    {DESIGN_LICENSES[l].label}
                  </option>
                ))}
              </select>
            </label>
            {category === "wallpapers" && (
              <label>
                Fits
                <select
                  value={ratio}
                  onChange={(e) => change(setRatio)(e.target.value)}
                >
                  <option value="">Any screen</option>
                  {Object.entries(RATIOS).map(([k, [label]]) => (
                    <option key={k} value={k}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
            )}
            {isImage && category !== "patterns" && (
              <label>
                Original size
                <select
                  value={minimum}
                  onChange={(e) => change(setMinimum)(Number(e.target.value))}
                >
                  <option value={0}>Any</option>
                  <option value={2560}>2560 px or more</option>
                  <option value={3840}>4K, 3840 px or more</option>
                  <option value={7680}>8K, 7680 px or more</option>
                </select>
              </label>
            )}
            {category === "fonts" && (
              <>
                <label>
                  Writing system
                  <select
                    value={script}
                    onChange={(e) => change(setScript)(e.target.value)}
                  >
                    <option value="">Any</option>
                    {scripts.map((s) => (
                      <option key={s}>{s}</option>
                    ))}
                  </select>
                </label>
                <label className="grad-check">
                  <input
                    type="checkbox"
                    checked={variable}
                    onChange={(e) => change(setVariable)(e.target.checked)}
                  />
                  Variable only
                </label>
              </>
            )}
          </div>
        </details>
      </div>
      <p role="status" className="dsn-count">
        {error || `${count.toLocaleString("en")} results`}
      </p>
      {results.length ? (
        <ul
          className={`grad-grid dsn-grid is-${category}${category === "wallpapers" ? " is-masonry" : ""}`}
        >
          {results.slice(0, shown).map((r, i) => {
            const key = `${category}/${r.id}`;
            const saved = favorites.includes(key);
            return (
              <li
                key={r.id}
                style={
                  "colors" in r
                    ? ({ "--tone": vivid(r.colors) } as CSSProperties)
                    : undefined
                }
              >
                <div className="grad-card">
                  <Link
                    href={`/design/${key}`}
                    className="dsn-open"
                    aria-label={`${r.name} by ${r.author}`}
                    prefetch={false}
                  >
                    <ListedArt
                      category={category}
                      item={r}
                      text={sample}
                      eager={i < 6}
                    />
                  </Link>
                  <button
                    className="grad-round"
                    aria-pressed={saved}
                    aria-label={`${saved ? "Remove" : "Save"} ${r.name}`}
                    onClick={() => setFavorites(toggleFavorite(key))}
                  >
                    <Heart size={18} aria-hidden />
                  </button>
                </div>
                <div className="grad-meta">
                  <Link href={`/design/${key}`} prefetch={false}>
                    {r.name}
                  </Link>
                  <span>
                    {"weights" in r
                      ? `${r.styles} ${r.styles === 1 ? "file" : "files"}${r.variable ? ", variable" : ""}`
                      : "body" in r || category === "mockups"
                        ? r.author
                        : `${(r as ImageBrief).width}×${(r as ImageBrief).height}`}
                  </span>
                  {"weights" in r && (
                    <label className="dsn-compare">
                      <input
                        type="checkbox"
                        checked={compare.includes(r.id)}
                        disabled={
                          compare.length === 4 && !compare.includes(r.id)
                        }
                        onChange={() =>
                          setCompare(
                            compare.includes(r.id)
                              ? compare.filter((c) => c !== r.id)
                              : [...compare, r.id],
                          )
                        }
                      />
                      Compare
                    </label>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="grad-empty">
          Nothing matches. Remove a filter or try a broader word.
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
      {compare.length > 1 && (
        <section className="dsn-compare-panel" aria-label="Font comparison">
          <button onClick={() => setCompare([])}>Clear comparison</button>
          {compare.map((id) => {
            const font = source.find((r) => r.id === id);
            return (
              font &&
              "weights" in font && (
                <p key={id}>
                  <small>{font.name}</small>
                  <ListedArt
                    category="fonts"
                    item={font}
                    text={sample || "Quick zephyrs blow, vexing daft Jim"}
                  />
                </p>
              )
            );
          })}
        </section>
      )}
    </section>
  );
}
