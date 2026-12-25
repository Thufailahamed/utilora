"use client";

import Link from "next/link";
import { useMemo, useState, type CSSProperties } from "react";
import { Check, Download, Plus, Search, X } from "lucide-react";
import {
  folderDesigns,
  folderThumb,
  searchFolders,
  type FolderCollection,
} from "@utilora/tool-registry/folders";
import { useToast } from "@/components/ui/toast";
import { downloadPack, FORMATS, type Format } from "@/lib/folder-art";
import { countLabel, designLabel, FORMAT_NAMES } from "./format";

const PREVIEW = 12;
const PAGE = 60;
/** Keeps a pack inside what a browser tab can hold in memory. */
const MAX_PACK = 200;

export function FolderGallery({
  collections,
}: {
  collections: FolderCollection[];
}) {
  const [query, setQuery] = useState("");
  const [collection, setCollection] = useState("");
  const [shown, setShown] = useState(PAGE);
  const [picked, setPicked] = useState<string[]>([]);
  const [format, setFormat] = useState<Format>("icns");
  const [done, setDone] = useState<number | null>(null);
  const { notify } = useToast();
  const found = useMemo(
    () => folderDesigns(searchFolders(query, collection)),
    [query, collection],
  );
  const grouped = collections
    .map((c) => {
      const items = found.filter((d) => d.folder.collection === c.slug);
      return {
        ...c,
        total: items.length,
        items: items.slice(0, collection ? shown : PREVIEW),
      };
    })
    .filter((c) => c.total);
  const open = (slug: string) => {
    setCollection(slug);
    setShown(PAGE);
  };
  const openFromPreview = (slug: string) => {
    open(slug);
    requestAnimationFrame(() => {
      const heading = document.getElementById(`fold-${slug}`);
      heading?.focus({ preventScroll: true });
      heading?.scrollIntoView({ block: "center" });
    });
  };
  const full = `A pack holds up to ${MAX_PACK} folders.`;
  const toggle = (id: string) => {
    if (picked.includes(id)) return setPicked(picked.filter((x) => x !== id));
    if (picked.length >= MAX_PACK) return notify(full, "error");
    setPicked([...picked, id]);
  };
  const ids = found.map((d) => d.folder.id);
  const all = ids.length > 0 && ids.every((id) => picked.includes(id));
  const toggleAll = () => {
    if (all) return setPicked(picked.filter((id) => !ids.includes(id)));
    const next = [...new Set([...picked, ...ids])];
    if (next.length > MAX_PACK) return notify(full, "error");
    setPicked(next);
  };

  async function pack() {
    setDone(0);
    try {
      await downloadPack(picked, format, setDone);
      notify(`${countLabel(picked.length)} downloaded`);
    } catch {
      notify("The pack could not be built. Try fewer folders.", "error");
    } finally {
      setDone(null);
    }
  }

  return (
    <section id="folders" aria-label="Folder icons">
      <div className="fold-tools">
        <label className="fold-search">
          <Search size={18} aria-hidden="true" />
          <span className="sr-only">Search folders</span>
          <input
            type="search"
            value={query}
            placeholder="Search by name, colour or mood"
            onChange={(e) => {
              setQuery(e.target.value);
              setShown(PAGE);
            }}
          />
        </label>
        <div className="fold-chips" role="group" aria-label="Collection">
          {[{ slug: "", title: "All" }, ...collections].map((c) => (
            <button
              key={c.slug}
              type="button"
              aria-pressed={collection === c.slug}
              onClick={() => open(c.slug)}
            >
              {c.title}
            </button>
          ))}
        </div>
        <div className="fold-count">
          <p role="status">{designLabel(found.length)}</p>
          {found.length > 0 && found.length <= MAX_PACK && (
            <button type="button" onClick={toggleAll}>
              {all ? "Unselect all" : "Select all"}
            </button>
          )}
        </div>
      </div>

      {grouped.map((group) => (
        <section key={group.slug} aria-labelledby={`fold-${group.slug}`}>
          <div className="fold-head">
            <h2 id={`fold-${group.slug}`} tabIndex={-1}>
              {group.title}
            </h2>
            <p>{group.blurb}</p>
          </div>
          <ul className="fold-grid">
            {group.items.map(({ folder, versions }) => {
              const on = picked.includes(folder.id);
              return (
                <li key={folder.id} data-picked={on || undefined}>
                  <Link
                    href={`/folders/${folder.id}`}
                    className="fold-card"
                    style={
                      {
                        "--art": `url(${folderThumb(folder.id)})`,
                      } as CSSProperties
                    }
                  >
                    <img
                      src={folderThumb(folder.id)}
                      alt=""
                      width={400}
                      height={400}
                      loading="lazy"
                      decoding="async"
                    />
                    <span>{folder.name}</span>
                    {versions > 1 && <small>{versions} versions</small>}
                  </Link>
                  <button
                    type="button"
                    className="fold-pick"
                    aria-pressed={on}
                    aria-label={`Select ${folder.name}`}
                    onClick={() => toggle(folder.id)}
                  >
                    {on ? (
                      <Check size={18} aria-hidden="true" />
                    ) : (
                      <Plus size={18} aria-hidden="true" />
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
          {group.items.length < group.total && (
            <button
              type="button"
              className="fold-more"
              onClick={() =>
                collection
                  ? setShown((now) => now + PAGE)
                  : openFromPreview(group.slug)
              }
            >
              {collection
                ? `Show ${Math.min(PAGE, group.total - group.items.length)} more`
                : `See all ${group.total} in ${group.title}`}
            </button>
          )}
        </section>
      ))}
      {!found.length && (
        <div className="fold-empty">
          <p>No folder matches that yet. Try a colour, such as “green”.</p>
          <button
            type="button"
            onClick={() => {
              setQuery("");
              open("");
            }}
          >
            Show all designs
          </button>
        </div>
      )}

      {picked.length > 0 && (
        <div className="fold-tray" role="region" aria-label="Your pack">
          <ul aria-hidden="true">
            {picked.slice(-4).map((id) => (
              <li key={id}>
                <img src={folderThumb(id)} alt="" width={44} height={44} />
              </li>
            ))}
          </ul>
          <p>{countLabel(picked.length)}</p>
          <label>
            <span className="sr-only">Format</span>
            <select
              value={format}
              onChange={(e) => setFormat(e.target.value as Format)}
            >
              {FORMATS.map((f) => (
                <option key={f} value={f}>
                  {FORMAT_NAMES[f]}
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            className="fold-cta"
            disabled={done !== null}
            onClick={pack}
          >
            <Download size={18} aria-hidden="true" />
            {done === null
              ? "Download ZIP"
              : `Packing ${done} of ${picked.length}`}
          </button>
          <button
            type="button"
            className="fold-icon"
            aria-label="Clear selection"
            disabled={done !== null}
            onClick={() => setPicked([])}
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>
      )}
    </section>
  );
}
