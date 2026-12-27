"use client";

import { useEffect, useState } from "react";
import { Bookmark, Check, Share2, Star } from "lucide-react";

interface LibraryEntry {
  titleId: string;
  slug: string;
  title: string;
  mediaType: string;
  runtimeMinutes?: number | null;
  status: string;
  personalRating?: number;
  personalNotes?: string;
  updatedAt: string;
}

const STATUSES = [
  { value: "want_to_watch", label: "Want to Watch" },
  { value: "watching", label: "Currently Watching" },
  { value: "completed", label: "Completed" },
  { value: "favorites", label: "Favourites" },
  { value: "on_hold", label: "On Hold" },
  { value: "dropped", label: "Dropped" },
];

export function LibraryActionsPanel({
  titleId,
  slug,
  title,
  mediaType,
  releaseYear,
  runtimeMinutes,
}: {
  titleId: string;
  slug: string;
  title: string;
  mediaType: string;
  releaseYear?: number | null;
  runtimeMinutes?: number | null;
}) {
  const [status, setStatus] = useState<string>("");
  const [rating, setRating] = useState<number>(0);
  const [notes, setNotes] = useState<string>("");
  const [copied, setCopied] = useState(false);
  const [savedFlash, setSavedFlash] = useState(false);
  const [isAuthed, setIsAuthed] = useState(false);

  useEffect(() => {
    try {
      const rvRaw = localStorage.getItem("utilora_recently_viewed");
      const rv: Array<{
        slug: string;
        title: string;
        media_type: string;
        release_year?: number | null;
      }> = rvRaw ? JSON.parse(rvRaw) : [];
      const nextRv = [
        { slug, title, media_type: mediaType, release_year: releaseYear },
        ...rv.filter((x) => x.slug !== slug),
      ].slice(0, 12);
      localStorage.setItem("utilora_recently_viewed", JSON.stringify(nextRv));
    } catch {
      // Ignore
    }

    fetch("/api/watch/library")
      .then(async (res) => {
        if (res.ok) {
          setIsAuthed(true);
          const data = (await res.json()) as {
            items: Array<{
              title_id: string;
              status: string;
              personal_rating: number | null;
              personal_notes: string | null;
            }>;
          };
          const match = data.items.find((i) => i.title_id === titleId);
          if (match) {
            setStatus(match.status);
            setRating(match.personal_rating ?? 0);
            setNotes(match.personal_notes ?? "");
          }
          return;
        }
        // Anonymous fallback
        const libRaw = localStorage.getItem("utilora_library");
        const lib: Record<string, LibraryEntry> = libRaw
          ? JSON.parse(libRaw)
          : {};
        const existing = lib[titleId];
        if (existing) {
          setStatus(existing.status);
          setRating(existing.personalRating ?? 0);
          setNotes(existing.personalNotes ?? "");
        }
      })
      .catch(() => {});
  }, [titleId, slug, title, mediaType, releaseYear]);

  async function saveEntry(
    nextStatus: string,
    nextRating: number,
    nextNotes: string,
  ) {
    const resolvedStatus = nextStatus || "want_to_watch";
    if (isAuthed) {
      if (!nextStatus && !nextRating && !nextNotes) {
        await fetch(
          `/api/watch/library?titleId=${encodeURIComponent(titleId)}`,
          {
            method: "DELETE",
          },
        );
      } else {
        await fetch("/api/watch/library", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            titleId,
            status: resolvedStatus,
            personalRating: nextRating || null,
            personalNotes: nextNotes || null,
          }),
        });
      }
    } else {
      try {
        const libRaw = localStorage.getItem("utilora_library");
        const lib: Record<string, LibraryEntry> = libRaw
          ? JSON.parse(libRaw)
          : {};
        if (!nextStatus && !nextRating && !nextNotes) {
          delete lib[titleId];
        } else {
          lib[titleId] = {
            titleId,
            slug,
            title,
            mediaType,
            runtimeMinutes,
            status: resolvedStatus,
            personalRating: nextRating || undefined,
            personalNotes: nextNotes || undefined,
            updatedAt: new Date().toISOString(),
          };
        }
        localStorage.setItem("utilora_library", JSON.stringify(lib));
      } catch {
        // Ignore
      }
    }

    setSavedFlash(true);
    setTimeout(() => setSavedFlash(false), 1500);
  }

  function handleShare() {
    if (typeof window !== "undefined") {
      navigator.clipboard?.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  }

  return (
    <div className="rounded-xl border border-white/10 bg-[#111116] p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Bookmark className="h-4 w-4 text-amber-400" />
          <span className="text-sm font-semibold text-white">
            Personal Library & Tracking
          </span>
          {savedFlash ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-400/15 px-2 py-0.5 text-[11px] font-medium text-emerald-300">
              <Check className="h-3 w-3" />{" "}
              {isAuthed ? "Synced" : "Saved locally"}
            </span>
          ) : null}
        </div>
        <button
          type="button"
          onClick={handleShare}
          className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-medium text-zinc-200 hover:bg-white/10"
        >
          {copied ? (
            <Check className="h-3.5 w-3.5 text-emerald-400" />
          ) : (
            <Share2 className="h-3.5 w-3.5" />
          )}
          {copied ? "Link Copied" : "Share"}
        </button>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="mb-1 block text-xs text-zinc-400">
            Watchlist Status
          </label>
          <select
            aria-label="Watchlist Status"
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              void saveEntry(e.target.value, rating, notes);
            }}
            className="w-full rounded-lg border border-white/10 bg-zinc-950 px-3 py-2 text-xs text-white focus:border-amber-400 focus:outline-none"
          >
            <option value="">+ Add to Watchlist</option>
            {STATUSES.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="mb-1 block text-xs text-zinc-400">
            Your Personal Rating
          </label>
          <div className="flex items-center gap-1">
            {[2, 4, 6, 8, 10].map((val) => (
              <button
                key={val}
                type="button"
                onClick={() => {
                  setRating(val);
                  const nextSt = status || "completed";
                  setStatus(nextSt);
                  void saveEntry(nextSt, val, notes);
                }}
                className={`flex items-center gap-1 rounded-lg border px-2.5 py-2 text-xs font-medium transition ${
                  rating >= val
                    ? "border-amber-400/50 bg-amber-400/15 text-amber-300"
                    : "border-white/10 bg-zinc-950 text-zinc-400 hover:text-white"
                }`}
              >
                <Star
                  className={`h-3 w-3 ${rating >= val ? "fill-current" : ""}`}
                />
                {val}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div>
        <label className="mb-1 block text-xs text-zinc-400">
          Personal Notes
        </label>
        <input
          type="text"
          value={notes}
          onChange={(e) => {
            setNotes(e.target.value);
            void saveEntry(status || "want_to_watch", rating, e.target.value);
          }}
          placeholder={
            isAuthed
              ? "Private viewing notes (synced to your account)..."
              : "Private viewing notes (saved locally, syncs on sign-in)..."
          }
          className="w-full rounded-lg border border-white/10 bg-zinc-950 px-3 py-2 text-xs text-white placeholder:text-zinc-500 focus:border-amber-400 focus:outline-none"
        />
      </div>
    </div>
  );
}
