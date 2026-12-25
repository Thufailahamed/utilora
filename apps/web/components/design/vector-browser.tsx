"use client";

import { Heart, Search } from "lucide-react";
import Link from "next/link";
import {
  useCallback,
  useDeferredValue,
  useEffect,
  useMemo,
  useState,
} from "react";
import {
  creditLine,
  DESIGN_LICENSES,
  searchNames,
  svgUri,
  titleCase,
  vectorSvg,
  type Vector,
  type VectorIndex,
  type VectorSet,
} from "@utilora/tool-registry/design";
import { CopyButton } from "@/components/ui/copy-button";
import { Dialog } from "@/components/ui/dialog";
import {
  loadIndex,
  loadVector,
  rasterise,
  readDesignList,
  rememberDesign,
  selectForEditor,
  toggleFavorite,
} from "@/lib/design-browser";
import { canvasBlob, saveFile } from "@/lib/gradient-browser";
import { VectorArt } from "./art";

type Hit = { set: string; name: string; at: number };
type Look = { color: string; stroke: number; size: number; dark: boolean };

function Cell({
  hit,
  set,
  look,
  open,
}: {
  hit: Hit;
  set: VectorSet;
  look: Look;
  open: () => void;
}) {
  const [vector, setVector] = useState<Vector>();
  useEffect(() => {
    let live = true;
    loadVector(set, hit.name, hit.at).then(
      (v) => live && setVector(v),
      () => {},
    );
    return () => {
      live = false;
    };
  }, [hit, set]);
  return (
    <button
      className="dsn-cell"
      onClick={open}
      title={`${hit.name}, ${set.name}`}
      aria-label={`${hit.name}, ${set.name}`}
    >
      {vector && (
        <VectorArt
          vector={vector}
          size={look.size}
          color={set.mono ? look.color : undefined}
          stroke={set.stroke ? look.stroke || undefined : undefined}
        />
      )}
    </button>
  );
}

/** JSX needs camel-cased attributes. */
const jsx = (svg: string, name: string) =>
  `export function ${
    titleCase(name)
      .replace(/[^a-zA-Z0-9]+(.)?/g, (_, c?: string) => c?.toUpperCase() ?? "")
      .replace(/^\d/, "Icon$&") || "Icon"
  }(props) {\n  return (\n    ${svg
    .replace(/\s(xlink:href|[a-z]+-[a-z-]+)=/g, (_, a: string) =>
      a === "xlink:href"
        ? " xlinkHref="
        : ` ${a.replace(/-([a-z])/g, (_m, c: string) => c.toUpperCase())}=`,
    )
    .replace(' xmlns:xlink="http://www.w3.org/1999/xlink"', "")
    .replace(/ style="[^"]*"/g, "")
    .replace(">", " {...props}>")}\n  );\n}`;

function Detail({
  hit,
  set,
  look,
  close,
}: {
  hit: Hit;
  set: VectorSet;
  look: Look;
  close: () => void;
}) {
  const key = `${set.category}/${set.id}/${hit.name}`;
  const [vector, setVector] = useState<Vector>();
  const [saved, setSaved] = useState(false);
  const [status, say] = useState("");
  useEffect(() => {
    loadVector(set, hit.name, hit.at).then(setVector, () =>
      say("This drawing did not load."),
    );
    setSaved(readDesignList("favorites").includes(key));
    rememberDesign(key);
  }, [hit, set, key]);
  if (!vector)
    return (
      <Dialog open onClose={close} title={hit.name}>
        <p role="status">{status || "Loading…"}</p>
      </Dialog>
    );
  const license = vector.l ?? set.license;
  const author = vector.by ?? set.author;
  const rule = DESIGN_LICENSES[license];
  const styled = {
    color: set.mono ? look.color : undefined,
    stroke: set.stroke ? look.stroke || undefined : undefined,
  };
  const svg = vectorSvg(vector, styled);
  const plain = vectorSvg(vector, { stroke: styled.stroke });
  const credit = creditLine({
    name: hit.name,
    author,
    sourceUrl: set.sourceUrl,
    license,
  });
  const file = `${set.id}-${hit.name}`;
  async function image(size: number, type: "png" | "webp") {
    try {
      const scale = size / Math.max(vector!.w, vector!.h);
      const canvas = await rasterise(
        svgUri(vectorSvg(vector!, { ...styled, size })),
        Math.round(vector!.w * scale),
        Math.round(vector!.h * scale),
      );
      saveFile(await canvasBlob(canvas, `image/${type}`), `${file}.${type}`);
      say(`Downloaded ${file}.${type}.`);
    } catch {
      say("This browser could not draw the file. Download SVG instead.");
    }
  }
  return (
    <Dialog
      open
      onClose={close}
      title={titleCase(hit.name)}
      size="large"
      className="dsn-dialog"
    >
      <div className={`dsn-stage${look.dark ? " is-dark" : ""}`}>
        <VectorArt
          vector={vector}
          size={200}
          {...styled}
          alt={titleCase(hit.name)}
        />
      </div>
      <div className="grad-bar">
        <button
          className="grad-cta"
          onClick={() => {
            saveFile(new Blob([svg], { type: "image/svg+xml" }), `${file}.svg`);
            say(`Downloaded ${file}.svg.`);
          }}
        >
          Download SVG
        </button>
        <button onClick={() => image(1024, "png")}>PNG 1024</button>
        <button onClick={() => image(1024, "webp")}>WebP</button>
        <button
          aria-pressed={saved}
          onClick={() => setSaved(toggleFavorite(key).includes(key))}
        >
          <Heart size={16} aria-hidden /> {saved ? "Saved" : "Save"}
        </button>
        <Link
          href="/templates"
          className="dsn-button"
          onClick={() => selectForEditor(key)}
        >
          Use in Templates
        </Link>
      </div>
      <div className="grad-bar">
        <CopyButton text={svg} label="Copy SVG" />
        <CopyButton text={jsx(plain, hit.name)} label="Copy React" />
        <CopyButton
          text={`<template>\n  ${plain}\n</template>`}
          label="Copy Vue"
        />
        <CopyButton
          text={`background-image: url("${svgUri(svg)}");`}
          label="Copy CSS"
        />
        <CopyButton text={credit} label="Copy credit" />
      </div>
      <p role="status">{status}</p>
      <dl className="dsn-facts">
        <div>
          <dt>Set</dt>
          <dd>
            <Link href={`/design/${set.category}/${set.id}`}>{set.name}</Link>
          </dd>
        </div>
        <div>
          <dt>Author</dt>
          <dd>
            {vector.u || set.authorUrl ? (
              <a href={vector.u ?? set.authorUrl} rel="noopener noreferrer">
                {author}
              </a>
            ) : (
              author
            )}
          </dd>
        </div>
        <div>
          <dt>Licence</dt>
          <dd>
            <a href={rule.url} rel="noopener noreferrer">
              {rule.label}
            </a>
            . {rule.terms}
          </dd>
        </div>
      </dl>
      {set.trademark && (
        <p className="dsn-note">
          This is a brand mark. The drawing is free to copy, but the brand
          owner&apos;s trademark rules still apply.
        </p>
      )}
    </Dialog>
  );
}

const PAGE = 120;
const IDEAS: Record<VectorSet["category"], string[]> = {
  icons: [
    "arrow",
    "heart",
    "calendar",
    "home",
    "user",
    "cloud",
    "camera",
    "lock",
    "star",
    "chart",
  ],
  illustrations: [
    "cat",
    "rocket",
    "flower",
    "pizza",
    "robot",
    "moon",
    "guitar",
    "fish",
    "car",
    "brain",
  ],
};
export function VectorBrowser({
  category,
  sets,
  only,
}: {
  category: VectorSet["category"];
  sets: VectorSet[];
  /** Show one set and list it before anything is typed. */
  only?: string;
}) {
  const [index, setIndex] = useState<VectorIndex>();
  const [error, setError] = useState(false);
  const [q, setQ] = useState("");
  const [style, setStyle] = useState("");
  const [shown, setShown] = useState(PAGE);
  const [open, setOpen] = useState<Hit>();
  const [look, setLook] = useState<Look>({
    color: "",
    stroke: 0,
    size: category === "icons" ? 32 : 96,
    dark: false,
  });
  const query = useDeferredValue(q);
  const close = useCallback(() => setOpen(undefined), []);
  const byId = useMemo(() => new Map(sets.map((s) => [s.id, s])), [sets]);
  const styles = [...new Set(sets.map((s) => s.style))];
  const active = Boolean(only || q);

  const request = useCallback(() => {
    loadIndex(category).then(setIndex, () => setError(true));
  }, [category]);
  useEffect(() => {
    // Icons follow the theme until the visitor picks a background.
    if (
      category === "icons" &&
      document.documentElement.dataset.theme === "dark"
    )
      setLook((l) => ({ ...l, dark: true }));
    const params = new URLSearchParams(location.search);
    const start = params.get("q");
    if (start) setQ(start);
    if (only || start) request();
    const name = params.get("i");
    if (only && name)
      loadIndex(category).then(
        (all) => {
          const at = all[only]?.split("\n").indexOf(name) ?? -1;
          if (at >= 0) setOpen({ set: only, name, at });
        },
        () => {},
      );
  }, [category, only, request]);

  const hits = useMemo(() => {
    if (!index || !(only || query)) return [];
    const allowed = new Set(
      sets
        .filter(
          (s) => (!only || s.id === only) && (!style || s.style === style),
        )
        .map((s) => s.id),
    );
    return searchNames(index, query, allowed);
  }, [index, query, only, style, sets]);
  // Black on light, white on dark, until a colour is chosen.
  const drawn = {
    ...look,
    color: look.color || (look.dark ? "#ffffff" : "#181818"),
  };
  const update = (part: Partial<Look>) => setLook({ ...look, ...part });

  return (
    <section
      aria-label="Search"
      className="dsn-vectors"
      id={only ? undefined : "library"}
    >
      <div className={only ? undefined : "grad-dock"}>
        <div className="grad-tools">
          <label className="grad-search">
            <span className="sr-only">Search {category}</span>
            <Search size={20} aria-hidden />
            <input
              type="search"
              value={q}
              placeholder={
                category === "icons"
                  ? "Search arrow, calendar, github"
                  : "Search cat, rocket, neuron"
              }
              onFocus={request}
              onChange={(e) => {
                setQ(e.target.value);
                setShown(PAGE);
                request();
              }}
            />
          </label>
        </div>
        {!only && (
          <div
            className="grad-chips"
            role="group"
            aria-label="Popular searches"
          >
            {IDEAS[category].map((word) => (
              <button
                key={word}
                aria-pressed={q === word}
                onClick={() => {
                  setQ(q === word ? "" : word);
                  setShown(PAGE);
                  request();
                }}
              >
                {word}
              </button>
            ))}
          </div>
        )}
      </div>
      {active && (
        <>
          <div className="grad-bar dsn-look">
            <label>
              Size
              <input
                type="range"
                min={16}
                max={160}
                step={8}
                value={look.size}
                onChange={(e) => update({ size: Number(e.target.value) })}
              />
              <output>{look.size} px</output>
            </label>
            {category === "icons" && (
              <>
                <label>
                  Colour
                  <input
                    type="color"
                    value={drawn.color}
                    onChange={(e) => update({ color: e.target.value })}
                  />
                </label>
                <label>
                  Line width
                  <select
                    value={look.stroke}
                    onChange={(e) => update({ stroke: Number(e.target.value) })}
                  >
                    <option value={0}>As drawn</option>
                    {[0.75, 1, 1.25, 1.5, 2, 2.5].map((n) => (
                      <option key={n}>{n}</option>
                    ))}
                  </select>
                </label>
              </>
            )}
            <button
              aria-pressed={look.dark}
              onClick={() => update({ dark: !look.dark })}
            >
              Dark background
            </button>
            {!only && styles.length > 1 && (
              <label>
                Style
                <select
                  value={style}
                  onChange={(e) => {
                    setStyle(e.target.value);
                    setShown(PAGE);
                  }}
                >
                  <option value="">All</option>
                  {styles.map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
              </label>
            )}
          </div>
          <p role="status" className="dsn-count">
            {error
              ? "The index did not load. Check your connection."
              : index
                ? `${hits.length.toLocaleString("en")} results`
                : "Loading index…"}
          </p>
          <div
            className={`dsn-cells${look.dark ? " is-dark" : ""}`}
            style={{ "--cell": `${look.size + 36}px` } as React.CSSProperties}
          >
            {hits.slice(0, shown).map((hit) => (
              <Cell
                key={`${hit.set}/${hit.name}`}
                hit={hit}
                set={byId.get(hit.set)!}
                look={drawn}
                open={() => setOpen(hit)}
              />
            ))}
          </div>
          {hits.length > shown && (
            <button
              className="grad-more"
              onClick={() => setShown(shown + PAGE * 2)}
            >
              Show more
            </button>
          )}
        </>
      )}
      {open && byId.get(open.set) && (
        <Detail
          hit={open}
          set={byId.get(open.set)!}
          look={drawn}
          close={close}
        />
      )}
    </section>
  );
}
