"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Bookmark,
  Download,
  Trash2,
  Search,
  Globe,
  Lock,
  RefreshCw,
} from "lucide-react";

interface LibraryEntry {
  titleId: string;
  slug: string;
  title: string;
  mediaType: string;
  runtimeMinutes?: number | null;
  status: string;
  personalRating?: number | null;
  personalNotes?: string | null;
  rewatchCount?: number;
  updatedAt: string;
}

export default function LibraryPage() {
  const [entries, setEntries] = useState<LibraryEntry[]>([]);
  const [filter, setFilter] = useState("all");
  const [sortBy, setSortBy] = useState<"recent" | "title" | "rating">("recent");
  const [query, setQuery] = useState("");
  const [isAuthed, setIsAuthed] = useState(false);
  const [isPublic, setIsPublic] = useState(false);
  const [username, setUsername] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  async function loadLibrary() {
    try {
      const meRes = await fetch("/api/auth/me");
      const meData = (await meRes.json()) as {
        user?: { username: string } | null;
      };
      if (meData.user?.username) setUsername(meData.user.username);

      const res = await fetch("/api/watch/library");
      if (res.ok) {
        setIsAuthed(true);
        const data = (await res.json()) as {
          watchlist?: { is_public: number } | null;
          items: Array<{
            title_id: string;
            slug: string;
            title: string;
            media_type: string;
            runtime_minutes: number | null;
            status: string;
            personal_rating: number | null;
            personal_notes: string | null;
            rewatch_count: number;
            updated_at: string;
          }>;
        };
        setIsPublic(data.watchlist?.is_public === 1);
        setEntries(
          data.items.map((i) => ({
            titleId: i.title_id,
            slug: i.slug,
            title: i.title,
            mediaType: i.media_type,
            runtimeMinutes: i.runtime_minutes,
            status: i.status,
            personalRating: i.personal_rating,
            personalNotes: i.personal_notes,
            rewatchCount: i.rewatch_count ?? 0,
            updatedAt: i.updated_at,
          })),
        );
        return;
      }
      const raw = localStorage.getItem("utilora_library");
      if (raw) {
        const obj = JSON.parse(raw) as Record<string, LibraryEntry>;
        setEntries(Object.values(obj));
      }
    } catch {
      // Ignore
    }
  }

  useEffect(() => {
    void loadLibrary();
  }, []);

  async function removeItem(titleId: string) {
    if (isAuthed) {
      await fetch(`/api/watch/library?titleId=${encodeURIComponent(titleId)}`, {
        method: "DELETE",
      });
      setEntries((prev) => prev.filter((e) => e.titleId !== titleId));
    } else {
      const raw = localStorage.getItem("utilora_library");
      const obj: Record<string, LibraryEntry> = raw ? JSON.parse(raw) : {};
      delete obj[titleId];
      localStorage.setItem("utilora_library", JSON.stringify(obj));
      setEntries(Object.values(obj));
    }
  }

  async function bulkUpdateStatus(nextStatus: string) {
    if (selectedIds.length === 0) return;
    if (isAuthed) {
      await fetch("/api/watch/library", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ titleIds: selectedIds, status: nextStatus }),
      });
    } else {
      const raw = localStorage.getItem("utilora_library");
      const obj: Record<string, LibraryEntry> = raw ? JSON.parse(raw) : {};
      for (const id of selectedIds) {
        if (obj[id]) obj[id]!.status = nextStatus;
      }
      localStorage.setItem("utilora_library", JSON.stringify(obj));
    }
    setSelectedIds([]);
    await loadLibrary();
  }

  async function togglePublic() {
    if (!isAuthed) return;
    const next = !isPublic;
    await fetch("/api/watch/library", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isPublic: next }),
    });
    setIsPublic(next);
  }

  async function incrementRewatch(titleId: string) {
    if (!isAuthed) return;
    await fetch("/api/watch/library", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ incrementRewatchTitleId: titleId }),
    });
    await loadLibrary();
  }

  function exportJson() {
    const blob = new Blob([JSON.stringify(entries, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "zappykit-watch-library.json";
    a.click();
    URL.revokeObjectURL(url);
  }

  function exportCsv() {
    const header =
      "Title,MediaType,Status,PersonalRating,Rewatches,UpdatedAt\n";
    const rows = entries
      .map((e) =>
        [
          `"${e.title.replace(/"/g, '""')}"`,
          e.mediaType,
          e.status,
          e.personalRating ?? "",
          e.rewatchCount ?? 0,
          e.updatedAt,
        ].join(","),
      )
      .join("\n");
    const blob = new Blob([header + rows], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "zappykit-watch-library.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  const visible = entries
    .filter((e) => {
      if (filter !== "all" && e.status !== filter) return false;
      if (query.trim() && !e.title.toLowerCase().includes(query.toLowerCase()))
        return false;
      return true;
    })
    .sort((a, b) => {
      if (sortBy === "title") return a.title.localeCompare(b.title);
      if (sortBy === "rating")
        return (b.personalRating ?? 0) - (a.personalRating ?? 0);
      return b.updatedAt.localeCompare(a.updatedAt);
    });

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="flex items-center gap-2.5 text-3xl font-bold tracking-tight text-white sm:text-5xl">
            <Bookmark className="h-7 w-7 text-[#c2fb55]" /> My library
          </h1>
          <p className="mt-1 text-sm text-[#acadb1]">
            {isAuthed
              ? "Synced with your ZappyKit account across devices."
              : "Stored locally in your browser. Sign in to sync across devices."}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {isAuthed ? (
            <button
              type="button"
              onClick={() => void togglePublic()}
              className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-3.5 py-2 text-xs font-medium text-white hover:border-[#c2fb55]"
            >
              {isPublic ? (
                <Globe className="h-3.5 w-3.5 text-[#c2fb55]" />
              ) : (
                <Lock className="h-3.5 w-3.5" />
              )}
              {isPublic ? "Public Watchlist" : "Private Watchlist"}
            </button>
          ) : null}
          {isAuthed && isPublic && username ? (
            <Link
              href={`/watch/u/${username}`}
              className="inline-flex items-center rounded-full border border-[#c2fb55]/40 px-3.5 py-2 text-xs font-semibold text-[#c2fb55]"
            >
              Shareable Profile →
            </Link>
          ) : null}
          <button
            type="button"
            onClick={exportCsv}
            className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-3.5 py-2 text-xs font-medium text-white hover:bg-white/10"
          >
            <Download className="h-3.5 w-3.5" /> CSV
          </button>
          <button
            type="button"
            onClick={exportJson}
            className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-3.5 py-2 text-xs font-medium text-white hover:bg-white/10"
          >
            <Download className="h-3.5 w-3.5" /> JSON
          </button>
          <Link
            href="/watch/stats"
            className="uw-btn uw-btn-primary !min-h-[38px] !px-4 !text-xs"
          >
            View Stats
          </Link>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {[
            "all",
            "want_to_watch",
            "watching",
            "completed",
            "favorites",
            "on_hold",
            "dropped",
          ].map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setFilter(st)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-medium capitalize transition ${
                filter === st
                  ? "bg-[#c2fb55] text-[#0a1002] font-semibold"
                  : "border border-white/15 bg-white/5 text-zinc-300 hover:border-white/40"
              }`}
            >
              {st.replace(/_/g, " ")}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <select
            aria-label="Sort library"
            value={sortBy}
            onChange={(e) =>
              setSortBy(e.target.value as "recent" | "title" | "rating")
            }
            className="rounded-lg border border-white/15 bg-[#151619] px-3 py-1.5 text-xs text-white"
          >
            <option value="recent">Recently Updated</option>
            <option value="title">Title (A–Z)</option>
            <option value="rating">Personal Rating</option>
          </select>

          <div className="relative w-52">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter library..."
              className="w-full rounded-lg border border-white/15 bg-[#151619] py-1.5 pl-8 pr-3 text-xs text-white"
            />
          </div>
        </div>
      </div>

      {selectedIds.length > 0 ? (
        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-[#c2fb55]/40 bg-[#151619] p-3 text-xs">
          <span className="font-semibold text-[#c2fb55]">
            {selectedIds.length} selected
          </span>
          <button
            type="button"
            onClick={() => void bulkUpdateStatus("completed")}
            className="rounded bg-[#c2fb55] px-2.5 py-1 font-semibold text-[#0a1002]"
          >
            Mark Completed
          </button>
          <button
            type="button"
            onClick={() => void bulkUpdateStatus("want_to_watch")}
            className="rounded border border-white/15 px-2.5 py-1 text-white"
          >
            Move to Want to Watch
          </button>
          <button
            type="button"
            onClick={() => setSelectedIds([])}
            className="ml-auto text-[#acadb1] hover:text-white"
          >
            Clear selection
          </button>
        </div>
      ) : null}

      {visible.length === 0 ? (
        <div className="rounded-2xl border border-white/10 bg-[#151619] p-12 text-center">
          <p className="text-sm text-zinc-300">
            Your library is empty for this filter.
          </p>
          <Link
            href="/watch/discover"
            className="mt-4 inline-flex uw-btn uw-btn-primary"
          >
            Browse titles
          </Link>
        </div>
      ) : (
        <div className="divide-y divide-white/10 rounded-2xl border border-white/10 bg-[#151619]">
          {visible.map((item) => {
            const isTv = ["tv", "miniseries", "anime"].includes(item.mediaType);
            const checked = selectedIds.includes(item.titleId);
            return (
              <div
                key={item.titleId}
                className="flex items-center justify-between gap-4 p-4"
              >
                <div className="flex items-center gap-3">
                  <input
                    type="checkbox"
                    aria-label={`Select ${item.title}`}
                    checked={checked}
                    onChange={() =>
                      setSelectedIds((prev) =>
                        checked
                          ? prev.filter((x) => x !== item.titleId)
                          : [...prev, item.titleId],
                      )
                    }
                    className="h-4 w-4 accent-[#c2fb55]"
                  />
                  <div>
                    <Link
                      href={
                        isTv
                          ? `/watch/tv/${item.slug}`
                          : `/watch/movie/${item.slug}`
                      }
                      className="text-sm font-semibold text-white hover:text-[#c2fb55]"
                    >
                      {item.title}
                    </Link>
                    <p className="mt-0.5 text-xs text-[#acadb1]">
                      Status:{" "}
                      <span className="capitalize text-[#c2fb55]">
                        {item.status.replace(/_/g, " ")}
                      </span>
                      {item.personalRating
                        ? ` · Rating: ${item.personalRating}/10`
                        : ""}
                      {item.rewatchCount
                        ? ` · Rewatched ${item.rewatchCount}×`
                        : ""}
                      {item.personalNotes ? ` · "${item.personalNotes}"` : ""}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  {isAuthed ? (
                    <button
                      type="button"
                      onClick={() => void incrementRewatch(item.titleId)}
                      title="Log rewatch"
                      className="rounded-lg p-2 text-zinc-400 hover:bg-white/5 hover:text-[#c2fb55]"
                    >
                      <RefreshCw className="h-4 w-4" />
                    </button>
                  ) : null}
                  <button
                    type="button"
                    onClick={() => void removeItem(item.titleId)}
                    aria-label={`Remove ${item.title}`}
                    className="rounded-lg p-2 text-zinc-400 hover:bg-white/5 hover:text-rose-400"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
