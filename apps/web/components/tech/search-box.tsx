"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Search } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { techCategory } from "@utilora/tech-engine/categories";

type Hit = { slug: string; name: string; category: string; year?: number };
/** Search with suggestions. Up, Down, Enter and Escape work as in a list box. */
export function TechSearch({
  big = false,
  category,
  label = "Search products",
  onPick,
}: {
  big?: boolean;
  category?: string;
  label?: string;
  onPick?: (hit: Hit) => void;
}) {
  const router = useRouter();
  const id = useId();
  const [q, setQ] = useState("");
  const [hits, setHits] = useState<Hit[]>([]);
  const [open, setOpen] = useState(false);
  const [at, setAt] = useState(-1);
  const input = useRef<HTMLInputElement>(null);
  // Keeps what was typed while the page was still loading its script.
  useEffect(() => {
    if (input.current?.value) setQ(input.current.value);
  }, []);
  useEffect(() => {
    const text = q.trim();
    if (text.length < 2) return setHits([]);
    const stop = new AbortController();
    const timer = setTimeout(() => {
      fetch(
        `/tech/suggest?q=${encodeURIComponent(text)}${category ? `&category=${category}` : ""}`,
        { signal: stop.signal },
      )
        .then((r) =>
          r.ok ? (r.json() as Promise<{ hits: Hit[] }>) : { hits: [] },
        )
        .then((r) => {
          setHits(r.hits);
          setAt(-1);
        })
        .catch(() => {});
    }, 140);
    return () => {
      clearTimeout(timer);
      stop.abort();
    };
  }, [q, category]);
  const go = (hit: Hit) => {
    setOpen(false);
    if (!onPick) return router.push(`/tech/products/${hit.slug}`);
    setQ("");
    setHits([]);
    onPick(hit);
  };
  const shown = open && hits.length > 0;
  return (
    <form
      className={big ? "tc-search is-big" : "tc-search"}
      role="search"
      action="/tech/search"
      onSubmit={(e) => {
        e.preventDefault();
        if (at >= 0 && hits[at]) return go(hits[at]);
        if (onPick) return void (hits[0] && go(hits[0]));
        setOpen(false);
        if (q.trim())
          router.push(`/tech/search?q=${encodeURIComponent(q.trim())}`);
      }}
      onBlur={(e) =>
        !e.currentTarget.contains(e.relatedTarget) && setOpen(false)
      }
    >
      <Search size={big ? 20 : 17} aria-hidden />
      <input
        ref={input}
        name="q"
        type="search"
        role="combobox"
        autoComplete="off"
        aria-label={label}
        aria-expanded={shown}
        aria-controls={`${id}-list`}
        aria-autocomplete="list"
        aria-activedescendant={at >= 0 ? `${id}-${at}` : undefined}
        placeholder={big ? "RTX 4070, 27 inch 4K monitor, AM5 board" : label}
        value={q}
        maxLength={120}
        onFocus={() => setOpen(true)}
        onChange={(e) => {
          setQ(e.target.value);
          setOpen(true);
        }}
        onKeyDown={(e) => {
          if (e.key === "Escape") setOpen(false);
          if (!shown || (e.key !== "ArrowDown" && e.key !== "ArrowUp")) return;
          e.preventDefault();
          setAt((i) =>
            e.key === "ArrowDown"
              ? (i + 1) % hits.length
              : (i <= 0 ? hits.length : i) - 1,
          );
        }}
      />
      {big && <button className="grad-cta">Search</button>}
      <ul
        id={`${id}-list`}
        role="listbox"
        aria-label="Suggestions"
        hidden={!shown}
      >
        {hits.map((h, i) => (
          <li
            key={h.slug}
            id={`${id}-${i}`}
            role="option"
            aria-selected={i === at}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => go(h)}
            onMouseMove={() => setAt(i)}
          >
            <span>{h.name}</span>
            <small>{techCategory(h.category)?.name}</small>
          </li>
        ))}
      </ul>
      {!onPick && (
        <Link className="sr-only" href="/tech/search">
          All search options
        </Link>
      )}
    </form>
  );
}
