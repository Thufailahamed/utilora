"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  Heart,
  Pause,
  Play,
  Search,
  Shuffle,
  SlidersHorizontal,
} from "lucide-react";
import {
  cssText,
  searchGradients,
  type Gradient,
  type GradientQuery,
} from "@utilora/tool-registry/gradients";
import {
  countUse,
  loadGradients,
  readList,
  saveFile,
  toggleList,
  type ListName,
} from "@/lib/gradient-browser";
import { Dialog } from "@/components/ui/dialog";
import { GradientArt } from "./art";
import { HoverLive } from "./hover-live";
import { LiveGradient } from "./live";

const PAGE = 36;
const views = [
  ["all", "All designs"],
  ["used", "Most used here"],
  ["favorites", "Favorites"],
  ["collection", "My collection"],
  ["recent", "Recently viewed"],
] as const;
const chips = [
  ["", "Everything"],
  ["original", "Studio originals"],
  ["dark", "Dark"],
  ["light", "Light"],
  ["pastel", "Pastel"],
  ["neon", "Neon"],
  ["mesh", "Mesh"],
  ["grainy", "Grainy"],
  ["aurora", "Aurora"],
  ["sunset", "Sunset"],
  ["ocean", "Ocean"],
  ["monochrome", "Monochrome"],
] as const;
const swatches = [
  ["Red", "#e5383b"],
  ["Orange", "#f77f1a"],
  ["Yellow", "#fcd34d"],
  ["Green", "#22a06b"],
  ["Teal", "#17b3a8"],
  ["Sky", "#4cb3f0"],
  ["Blue", "#2f5bff"],
  ["Violet", "#7c3aed"],
  ["Pink", "#ec4f9a"],
  ["White", "#ffffff"],
  ["Black", "#050505"],
] as const;

export function Gallery({
  initial,
  total,
  categories,
  sources,
}: {
  initial: Gradient[];
  total: number;
  categories: string[];
  sources: { id: string; name: string }[];
}) {
  const [all, setAll] = useState<Gradient[] | null>(null);
  const [error, setError] = useState("");
  const [query, setQuery] = useState<GradientQuery>({});
  const [color, setColor] = useState("");
  const [colors, setColors] = useState<string[]>([]);
  const [view, setView] = useState<(typeof views)[number][0]>("all");
  const [plain, setPlain] = useState(false);
  const [masonry, setMasonry] = useState(false);
  const [limit, setLimit] = useState(PAGE);
  const [full, setFull] = useState<number | null>(null);
  const [motion, setMotion] = useState(false);
  const [note, setNote] = useState("");
  const [picked, setPicked] = useState<string[]>([]);
  const [lists, setLists] = useState<Record<ListName, string[]>>({
    favorites: [],
    recent: [],
    collection: [],
    used: [],
  });

  useEffect(() => {
    loadGradients().then(setAll, (e: Error) => setError(e.message));
    setLists({
      favorites: readList("favorites"),
      recent: readList("recent"),
      collection: readList("collection"),
      used: readList("used"),
    });
  }, []);

  const results = useMemo(() => {
    let pool = all ?? initial;
    if (view === "used") {
      const tally = new Map<string, number>();
      for (const id of lists.used) tally.set(id, (tally.get(id) ?? 0) + 1);
      pool = pool
        .filter((g) => tally.has(g.id))
        .sort((a, b) => tally.get(b.id)! - tally.get(a.id)!);
    } else if (view !== "all")
      pool = lists[view].flatMap((id) => pool.filter((g) => g.id === id));
    else if (!plain) pool = pool.filter((g) => g.rich);
    return searchGradients(pool, { ...query, colors });
  }, [all, initial, view, lists, plain, query, colors]);

  const change = (next: Partial<GradientQuery>) => {
    setQuery((q) => ({ ...q, ...next }));
    setLimit(PAGE);
  };
  const toggle = (name: ListName, id: string) => {
    const next = toggleList(name, id);
    setLists((l) => ({ ...l, [name]: next }));
  };
  const swap = (hex: string) => {
    setColors((c) =>
      c.includes(hex) ? c.filter((x) => x !== hex) : [...c, hex].slice(-4),
    );
    setLimit(PAGE);
  };
  const close = useCallback(() => {
    setFull(null);
    setMotion(false);
  }, []);
  /** Copies CSS, or saves the original file for image designs. */
  const grab = async (g: Gradient) => {
    try {
      if (g.css) {
        await navigator.clipboard.writeText(cssText(g)!);
        setNote(`Copied CSS for ${g.name}.`);
      } else {
        const response = await fetch(g.file!.path);
        if (!response.ok) throw Error();
        const name = g.file!.path.split("/").pop()!;
        saveFile(await response.blob(), name);
        setNote(`Downloaded ${name}.`);
      }
      countUse(g.id);
    } catch {
      setNote(`${g.name} could not be ${g.css ? "copied" : "downloaded"}.`);
    }
  };
  const current = full === null ? undefined : results[full];
  const move = (step: number) =>
    setFull((i) => (i! + step + results.length) % results.length);

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (
        /INPUT|SELECT|TEXTAREA/.test(target.tagName) ||
        e.metaKey ||
        e.ctrlKey
      )
        return;
      if (full !== null) {
        if (e.key === "ArrowRight") move(1);
        if (e.key === "ArrowLeft") move(-1);
        if (e.key === "f" && current) toggle("favorites", current.id);
      } else if (e.key === "r" && results.length)
        setFull(Math.floor(Math.random() * results.length));
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });

  const bulk = (format: "css" | "json") => {
    const items = (all ?? initial).filter(
      (g) => picked.includes(g.id) && g.css,
    );
    const body =
      format === "json"
        ? JSON.stringify(
            {
              licenses: "/gradients/licenses/<source>.txt",
              gradients: items.map(
                ({ id, name, creator, license, source, sourceUrl, css }) => ({
                  id,
                  name,
                  creator,
                  license,
                  source,
                  sourceUrl,
                  css,
                }),
              ),
            },
            null,
            2,
          )
        : items
            .map((g) =>
              cssText(g)!.replaceAll(".gradient", `.gradient-${g.id}`),
            )
            .join("\n");
    saveFile(new Blob([body]), `zappykit-gradients.${format}`);
  };

  const select = (
    label: string,
    value: string | undefined,
    set: (v: string) => void,
    options: [string, string][],
  ) => (
    <label>
      {label}
      <select value={value ?? ""} onChange={(e) => set(e.target.value)}>
        <option value="">Any</option>
        {options.map(([v, text]) => (
          <option key={v} value={v}>
            {text}
          </option>
        ))}
      </select>
    </label>
  );

  const heart = (g: Gradient) => (
    <button
      className="grad-round"
      aria-pressed={lists.favorites.includes(g.id)}
      aria-label={`Favorite ${g.name}`}
      onClick={() => toggle("favorites", g.id)}
    >
      <Heart size={18} aria-hidden="true" />
    </button>
  );

  return (
    <section aria-label="Gradient gallery">
      <div className="grad-dock">
        <div className="grad-tools">
          <label className="grad-search">
            <span className="sr-only">Search name, mood, style or #hex</span>
            <Search size={20} aria-hidden="true" />
            <input
              type="search"
              value={query.q ?? ""}
              onChange={(e) => change({ q: e.target.value })}
              placeholder="Try silk, aurora or #7c3aed"
            />
          </label>
          <button
            disabled={!results.length}
            onClick={() => setFull(Math.floor(Math.random() * results.length))}
          >
            <Shuffle size={17} aria-hidden="true" />
            Surprise me
          </button>
        </div>
        <div className="grad-chips" role="group" aria-label="Style">
          {chips.map(([id, label]) => (
            <button
              key={id}
              aria-pressed={(query.category ?? "") === id}
              onClick={() => change({ category: id || undefined })}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="grad-swatches" role="group" aria-label="Colour">
          {swatches.map(([name, hex]) => (
            <button
              key={hex}
              aria-pressed={colors.includes(hex)}
              aria-label={name}
              title={name}
              onClick={() => swap(hex)}
            >
              <span style={{ background: hex }} />
            </button>
          ))}
          {colors
            .filter((c) => !swatches.some(([, hex]) => hex === c))
            .map((c) => (
              <button
                key={c}
                aria-pressed="true"
                aria-label={`Remove colour ${c}`}
                onClick={() => swap(c)}
              >
                <span style={{ background: c }} />
              </button>
            ))}
        </div>
        <details className="grad-more-filters">
          <summary>
            <SlidersHorizontal size={17} aria-hidden="true" />
            More filters
          </summary>
          <div className="grad-filters">
            {select(
              "Category",
              query.category,
              (v) => change({ category: v || undefined }),
              categories.map((c) => [c, c]),
            )}
            {select(
              "Type",
              query.type,
              (v) => change({ type: v || undefined }),
              ["linear", "radial", "conic", "layered", "raster"].map((c) => [
                c,
                c,
              ]),
            )}
            {select(
              "Source",
              query.source,
              (v) => change({ source: v || undefined }),
              sources.map((s) => [s.id, s.name]),
            )}
            {select(
              "Format",
              query.format,
              (v) => change({ format: v || undefined }),
              ["css", "json", "svg", "png", "webp"].map((c) => [c, c]),
            )}
            {select(
              "Resolution",
              query.minSize?.toString(),
              (v) => change({ minSize: v ? Number(v) : undefined }),
              [
                ["1920", "HD or larger"],
                ["2560", "2K (2560px) or larger"],
                ["3840", "4K or larger"],
              ],
            )}
            {select(
              "Aspect",
              query.aspect,
              (v) =>
                change({ aspect: (v || undefined) as GradientQuery["aspect"] }),
              [
                ["square", "Square"],
                ["landscape", "Landscape"],
                ["portrait", "Portrait"],
              ],
            )}
            <label>
              Exact colour
              <input
                type="color"
                value={color || "#7c3aed"}
                onChange={(e) => setColor(e.target.value)}
              />
            </label>
            <button
              onClick={() => {
                const hex = color || "#7c3aed";
                if (!colors.includes(hex)) swap(hex);
              }}
            >
              Add colour
            </button>
            <label className="grad-check">
              <input
                type="checkbox"
                checked={plain}
                onChange={(e) => setPlain(e.target.checked)}
              />
              Include plain linear fades
            </label>
            <label className="grad-check">
              <input
                type="checkbox"
                checked={masonry}
                onChange={(e) => setMasonry(e.target.checked)}
              />
              Masonry layout
            </label>
          </div>
        </details>
      </div>
      <div className="grad-bar">
        <div className="grad-tabs" role="group" aria-label="Your lists">
          {views.map(([id, label]) => (
            <button
              key={id}
              aria-pressed={view === id}
              onClick={() => {
                setView(id);
                setLimit(PAGE);
              }}
            >
              {label}
            </button>
          ))}
        </div>
        <p role="status">
          {all
            ? `${results.length.toLocaleString("en")} of ${total.toLocaleString("en")} designs`
            : error || "Loading all designs…"}
        </p>
      </div>
      <p className="sr-only" role="status">
        {note}
      </p>
      {picked.length > 0 && (
        <div className="grad-picked">
          <button onClick={() => bulk("css")}>
            Download {picked.length} as CSS
          </button>
          <button onClick={() => bulk("json")}>as JSON</button>
          <button onClick={() => setPicked([])}>Clear selection</button>
        </div>
      )}
      {results.length === 0 && (
        <p className="grad-empty">
          {view === "all"
            ? "No design matches. Clear a filter or include plain linear fades."
            : "Nothing here yet. Designs you save or open will show up in this list."}
        </p>
      )}
      <ul className={masonry ? "grad-grid is-masonry" : "grad-grid"}>
        {results.slice(0, limit).map((g, i) => (
          <li key={g.id}>
            <div className="grad-card">
              <button
                className="grad-open"
                onClick={() => setFull(i)}
                aria-label={`Preview ${g.name} fullscreen`}
              >
                <HoverLive id={g.source === "utilora" ? g.id : undefined}>
                  <GradientArt
                    gradient={g}
                    alt=""
                    height={masonry ? [260, 360, 460][i % 3] : 300}
                  />
                </HoverLive>
              </button>
              {heart(g)}
              <button
                className="grad-round grad-grab"
                aria-label={
                  g.css ? `Copy CSS for ${g.name}` : `Download ${g.name}`
                }
                onClick={() => grab(g)}
              >
                {note.includes(` ${g.name}.`) ||
                (g.file && note.includes(` ${g.id}.`)) ? (
                  <Check size={18} aria-hidden="true" />
                ) : g.css ? (
                  <Copy size={18} aria-hidden="true" />
                ) : (
                  <Download size={18} aria-hidden="true" />
                )}
              </button>
              {g.css && (
                <label className="grad-round grad-pick">
                  <input
                    type="checkbox"
                    aria-label={`Select ${g.name} for bulk download`}
                    checked={picked.includes(g.id)}
                    onChange={() =>
                      setPicked((p) =>
                        p.includes(g.id)
                          ? p.filter((x) => x !== g.id)
                          : [...p, g.id],
                      )
                    }
                  />
                </label>
              )}
            </div>
            <div className="grad-meta">
              <Link href={`/gradients/${g.id}`}>{g.name}</Link>
              <span>{g.creator}</span>
            </div>
          </li>
        ))}
      </ul>
      {results.length > limit && (
        <button className="grad-more" onClick={() => setLimit(limit + PAGE)}>
          Show more
        </button>
      )}
      {current && (
        <Dialog
          open
          onClose={close}
          title={current.name}
          description={`By ${current.creator}, ${current.license}`}
          className="grad-viewer"
        >
          <div className="grad-frame">
            <GradientArt
              gradient={current}
              alt={`${current.name} fullscreen preview`}
              width={1600}
              height={900}
              full
            />
            {motion && current.source === "utilora" && (
              <LiveGradient key={current.id} id={current.id} />
            )}
          </div>
          <div className="grad-viewer-bar">
            <button
              className="grad-round"
              aria-label="Previous"
              onClick={() => move(-1)}
            >
              <ChevronLeft size={20} aria-hidden="true" />
            </button>
            <button
              className="grad-round"
              aria-label="Next"
              onClick={() => move(1)}
            >
              <ChevronRight size={20} aria-hidden="true" />
            </button>
            {heart(current)}
            {current.source === "utilora" && (
              <button onClick={() => setMotion(!motion)}>
                {motion ? (
                  <Pause size={16} aria-hidden="true" />
                ) : (
                  <Play size={16} aria-hidden="true" />
                )}
                {motion ? "Pause motion" : "Play motion"}
              </button>
            )}
            <button onClick={() => grab(current)}>
              {current.css ? "Copy CSS" : "Download"}
            </button>
            <Link className="grad-cta" href={`/gradients/${current.id}`}>
              All sizes and formats
            </Link>
          </div>
        </Dialog>
      )}
    </section>
  );
}
