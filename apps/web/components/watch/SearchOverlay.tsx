"use client";

import { useEffect, useState, useRef } from "react";
import { useRouter } from "next/navigation";
import { Search, X, ChevronRight } from "lucide-react";
import type { TitleCard } from "@utilora/watch-core";
import { titleHref } from "./PosterCard";
import { getAuthorizedPoster } from "@/lib/watch/artwork";

export function SearchOverlay({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const [titles, setTitles] = useState<TitleCard[]>([]);
  const [people, setPeople] = useState<
    Array<{
      id: string;
      slug: string;
      name: string;
      known_for_department: string | null;
    }>
  >([]);
  const [activeIndex, setActiveIndex] = useState(0);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (open) {
      setActiveIndex(0);
      setTimeout(() => inputRef.current?.focus(), 30);
    } else {
      setQuery("");
      setTitles([]);
      setPeople([]);
    }
  }, [open]);

  useEffect(() => {
    if (!open || !query.trim()) {
      setTitles([]);
      setPeople([]);
      return;
    }
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await fetch(
          `/api/watch/search?q=${encodeURIComponent(query.trim())}`,
        );
        if (res.ok) {
          const data = await res.json();
          setTitles(data.titles ?? []);
          setPeople(data.people ?? []);
          setActiveIndex(0);
        }
      } finally {
        setLoading(false);
      }
    }, 130);
    return () => clearTimeout(timer);
  }, [open, query]);

  if (!open) return null;

  const allHits = [
    ...titles.map((t) => ({
      id: t.id,
      href: titleHref(t),
      title: t.title,
      meta: `${t.release_year ?? "TBA"} · ${t.media_type} · ${t.original_language.toUpperCase()}`,
      poster: getAuthorizedPoster(t.title, t.provenance_source),
    })),
    ...people.map((p) => ({
      id: p.id,
      href: `/watch/people/${p.slug}`,
      title: p.name,
      meta: p.known_for_department ?? "Film Professional",
      poster: null,
    })),
  ];

  function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Escape") {
      onClose();
      return;
    }
    if (allHits.length === 0) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((prev) => (prev + 1) % allHits.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((prev) => (prev - 1 + allHits.length) % allHits.length);
    } else if (e.key === "Enter") {
      e.preventDefault();
      const target = allHits[activeIndex];
      onClose();
      if (target) {
        router.push(target.href);
      } else if (query.trim()) {
        router.push(`/watch/discover?q=${encodeURIComponent(query.trim())}`);
      }
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Search titles"
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/70 px-4 pt-[10vh] backdrop-blur-md"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[690px] overflow-hidden rounded-[22px] border border-white/15 bg-[#151619] text-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="relative flex items-center gap-4 border-b border-white/15 px-6 py-5 pr-16">
          <Search className="h-6 w-6 text-[#c2fb55]" />
          <input
            ref={inputRef}
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Search titles, genres or languages…"
            aria-label="Title, genre or language"
            className="w-full bg-transparent text-lg text-white placeholder:text-zinc-500 focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="absolute right-4 top-1/2 -translate-y-1/2 rounded-full bg-[#101114]/80 p-2 text-zinc-300 transition hover:bg-zinc-800 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-[55dvh] overflow-y-auto p-4">
          {loading ? (
            <div className="space-y-2 p-2">
              <div className="h-14 animate-pulse rounded-xl bg-white/5" />
              <div className="h-14 animate-pulse rounded-xl bg-white/5" />
            </div>
          ) : !query.trim() ? (
            <p className="px-3 py-6 text-sm text-[#acadb1]">
              Type to search across ZappyKit Watch&apos;s catalog, or press
              Enter in Discover for combinable filters.
            </p>
          ) : allHits.length === 0 ? (
            <div className="px-3 py-6">
              <p className="text-sm font-medium text-white">
                No instant matches for &ldquo;{query}&rdquo;
              </p>
              <p className="mt-1 text-xs text-[#acadb1]">
                Try a different title, genre, or language.
              </p>
            </div>
          ) : (
            <div>
              <h3 className="px-3 pb-3 pt-1 text-xs font-semibold uppercase tracking-wider text-[#acadb1]">
                {allHits.length} {allHits.length === 1 ? "result" : "results"}
              </h3>
              <div className="space-y-1">
                {allHits.map((hit, idx) => (
                  <button
                    key={hit.id}
                    type="button"
                    onClick={() => {
                      onClose();
                      router.push(hit.href);
                    }}
                    className={`flex w-full items-center gap-4 rounded-[13px] p-2.5 text-left transition ${
                      idx === activeIndex
                        ? "bg-white/[0.07]"
                        : "hover:bg-white/[0.05]"
                    }`}
                  >
                    {hit.poster ? (
                      <img
                        src={hit.poster}
                        alt=""
                        className="h-[62px] w-[44px] rounded-md object-cover"
                      />
                    ) : (
                      <div className="flex h-[62px] w-[44px] items-center justify-center rounded-md border border-white/10 bg-zinc-900 text-[10px] font-semibold uppercase text-zinc-400">
                        {hit.title.slice(0, 2)}
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <b className="block truncate text-sm font-semibold text-white">
                        {hit.title}
                      </b>
                      <small className="mt-0.5 block text-xs text-[#acadb1]">
                        {hit.meta}
                      </small>
                    </div>
                    <ChevronRight
                      className={`h-4 w-4 ${idx === activeIndex ? "text-[#c2fb55]" : "text-zinc-500"}`}
                    />
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        <p className="hidden border-t border-white/15 px-6 py-4 text-xs text-[#c1c1c1] sm:block">
          <kbd className="mr-1 rounded border border-white/20 px-1.5 py-0.5">
            ↑
          </kbd>
          <kbd className="mr-2 rounded border border-white/20 px-1.5 py-0.5">
            ↓
          </kbd>
          Navigate &nbsp;
          <kbd className="mx-1 rounded border border-white/20 px-1.5 py-0.5">
            Enter
          </kbd>
          Open &nbsp;
          <kbd className="mx-1 rounded border border-white/20 px-1.5 py-0.5">
            Esc
          </kbd>
          Close
        </p>
      </div>
    </div>
  );
}
