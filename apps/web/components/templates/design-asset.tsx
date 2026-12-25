"use client";

import { useEffect, useRef, useState } from "react";
import {
  DESIGN_LICENSES,
  LISTED,
  PACKED,
  searchListed,
  searchNames,
  patternSvg,
  readableUrl,
  svgUri,
  vectorSvg,
  type PatternResource,
} from "@utilora/tool-registry/design";
import { ListedArt, VectorArt } from "@/components/design/art";
import {
  loadIndex,
  loadList,
  rasterise,
  readDesignList,
  resolveKeys,
  type Resolved,
} from "@/lib/design-browser";
import { readJSON, removeStored } from "@/lib/local-store";

const KINDS = {
  icons: "Icons",
  illustrations: "Illustrations",
  patterns: "Patterns",
  textures: "Textures",
  wallpapers: "Wallpapers",
} as const;
type Kind = keyof typeof KINDS;

export function DesignAsset({
  width,
  height,
  insert,
}: {
  width: number;
  height: number;
  /** Size is in page units; `fill` items belong behind the text. */
  insert: (asset: {
    png: string;
    label: string;
    width: number;
    height: number;
    fill: boolean;
  }) => boolean;
}) {
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState<Kind>("icons");
  const [q, setQ] = useState("");
  const [color, setColor] = useState("#181818");
  const [items, setItems] = useState<Resolved[]>([]);
  const [status, say] = useState("");
  const box = useRef<HTMLDetailsElement>(null);

  // A resource picked on /design opens this panel with the item first.
  useEffect(() => {
    const key = readJSON<unknown>("design-selected", "");
    const picked = typeof key === "string" ? key.split("/")[0]! : "";
    if (Object.hasOwn(KINDS, picked)) {
      setKind(picked as Kind);
      if (box.current) box.current.open = true;
    }
  }, []);

  useEffect(() => {
    if (!open) return;
    let live = true;
    const run = async () => {
      let keys: string[];
      if ((PACKED as readonly string[]).includes(kind)) {
        const index = await loadIndex(kind as (typeof PACKED)[number]);
        keys = searchNames(index, q || "star")
          .slice(0, 18)
          .map((h) => `${kind}/${h.set}/${h.name}`);
      } else {
        const list = await loadList(kind as (typeof LISTED)[number]);
        keys = searchListed(list, q)
          .slice(0, 12)
          .map((r) => `${kind}/${r.id}`);
      }
      const picked = readJSON<unknown>("design-selected", "");
      const own = [picked, ...readDesignList("favorites")].filter(
        (k): k is string => typeof k === "string" && k.startsWith(`${kind}/`),
      );
      const found = await resolveKeys([
        ...new Set(q ? keys : [...own.slice(0, 12), ...keys]),
      ]);
      if (!live) return;
      setItems(found);
      say(found.length ? "" : "Nothing found.");
    };
    const timer = setTimeout(
      () => run().catch(() => live && say("Design library unavailable.")),
      200,
    );
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [open, kind, q]);

  async function use(r: Resolved) {
    say("Adding…");
    try {
      const fill = !r.vector;
      let canvas: HTMLCanvasElement;
      let size: { width: number; height: number };
      if (r.vector) {
        const { w, h } = r.vector;
        const long = Math.min(width, height) * 0.3;
        const k = long / Math.max(w, h);
        size = { width: w * k, height: h * k };
        const px = 480 / Math.max(w, h);
        canvas = await rasterise(
          svgUri(vectorSvg(r.vector, { color, size: 480 })),
          Math.round(w * px),
          Math.round(h * px),
        );
      } else {
        // Bounded to keep the saved project under its 4 MB limit.
        const k = Math.min(1, 800 / Math.max(width, height));
        size = { width, height };
        canvas = await cover(r, Math.round(width * k), Math.round(height * k));
      }
      const credit = DESIGN_LICENSES[r.license].credit
        ? ` by ${r.author} (${DESIGN_LICENSES[r.license].label})`
        : ` (${DESIGN_LICENSES[r.license].label})`;
      const label = `${fill ? "Backdrop: " : ""}${r.name}${credit}`;
      // Projects accept PNG only.
      const png = canvas.toDataURL("image/png");
      if (insert({ png, label: label.slice(0, 80), ...size, fill })) {
        removeStored("design-selected");
        say(`Added ${r.name}.`);
      }
    } catch {
      say("That file did not load. Try another.");
    }
  }

  return (
    <details ref={box} onToggle={(e) => setOpen(e.currentTarget.open)}>
      <summary>Icons, art and backdrops</summary>
      <label>
        Type
        <select
          value={kind}
          onChange={(e) => {
            // Results of the previous type must not stay clickable.
            setItems([]);
            say("Loading…");
            setKind(e.target.value as Kind);
          }}
        >
          {Object.entries(KINDS).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </label>
      <label>
        Search design library
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} />
      </label>
      {kind === "icons" && (
        <label>
          Icon colour
          <input
            type="color"
            value={color}
            onChange={(e) => setColor(e.target.value)}
          />
        </label>
      )}
      <ul className="tpl-gradients">
        {items.map((r) => (
          <li key={r.key}>
            <button onClick={() => use(r)} aria-label={`Insert ${r.name}`}>
              {r.vector ? (
                <VectorArt vector={r.vector} size={56} />
              ) : (
                r.item && (
                  <ListedArt category={kind as "patterns"} item={r.item} />
                )
              )}
            </button>
          </li>
        ))}
      </ul>
      <p role="status">{status}</p>
      <a href="/design" target="_blank">
        Browse the design library
      </a>
    </details>
  );
}

/** Fill a canvas: patterns and seamless textures repeat, pictures are cropped. */
async function cover(r: Resolved, w: number, h: number) {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const c = canvas.getContext("2d")!;
  const item = r.item!;
  if ("body" in item) {
    const tile = item as unknown as PatternResource;
    const k = Math.max(1, w / 12 / tile.width);
    const source = await rasterise(
      svgUri(patternSvg(tile, undefined, k)),
      Math.ceil(tile.width * k),
      Math.ceil(tile.height * k),
    );
    c.fillStyle = c.createPattern(source, "repeat")!;
    c.fillRect(0, 0, w, h);
    return canvas;
  }
  const image = new Image();
  image.crossOrigin = "anonymous";
  image.src = readableUrl(r.key.split("/")[0]!, item);
  await image.decode();
  const k = Math.max(w / image.naturalWidth, h / image.naturalHeight);
  const iw = image.naturalWidth * k;
  const ih = image.naturalHeight * k;
  c.drawImage(image, (w - iw) / 2, (h - ih) / 2, iw, ih);
  return canvas;
}
