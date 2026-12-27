"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Bookmark, Check, Info, Star } from "lucide-react";
import type { TitleCard } from "@utilora/watch-core";
import { getAuthorizedPoster } from "@/lib/watch/artwork";

export function titleHref(
  item: Pick<TitleCard, "media_type" | "slug">,
): string {
  const isTv =
    item.media_type === "tv" ||
    item.media_type === "miniseries" ||
    item.media_type === "anime";
  return isTv ? `/watch/tv/${item.slug}` : `/watch/movie/${item.slug}`;
}

export function PosterCard({
  item,
  priority = false,
}: {
  item: TitleCard;
  priority?: boolean;
}) {
  const href = titleHref(item);
  const authorizedPoster = getAuthorizedPoster(
    item.title,
    item.provenance_source,
  );
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem("utilora_library");
      if (raw) {
        const lib = JSON.parse(raw) as Record<string, unknown>;
        setSaved(Boolean(lib[item.id]));
      }
    } catch {
      // Ignore
    }
  }, [item.id]);

  function toggleBookmark(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    try {
      const raw = localStorage.getItem("utilora_library");
      const lib = raw ? (JSON.parse(raw) as Record<string, unknown>) : {};
      if (lib[item.id]) {
        delete lib[item.id];
        setSaved(false);
      } else {
        lib[item.id] = {
          titleId: item.id,
          slug: item.slug,
          title: item.title,
          mediaType: item.media_type,
          runtimeMinutes: item.runtime_minutes,
          status: "want_to_watch",
          updatedAt: new Date().toISOString(),
        };
        setSaved(true);
      }
      localStorage.setItem("utilora_library", JSON.stringify(lib));
    } catch {
      // Ignore
    }
  }

  const runtimeLabel =
    item.media_type === "tv" || item.media_type === "miniseries"
      ? "TV Series"
      : item.runtime_minutes
        ? item.runtime_minutes >= 60
          ? `${Math.floor(item.runtime_minutes / 60)}h ${
              item.runtime_minutes % 60 ? `${item.runtime_minutes % 60}m` : ""
            }`
          : `${item.runtime_minutes}m`
        : item.media_type.toUpperCase();

  return (
    <article className="uw-card">
      <Link
        href={href}
        className="uw-poster"
        aria-label={`Details for ${item.title}`}
      >
        {authorizedPoster ? (
          <img
            src={authorizedPoster}
            alt=""
            loading={priority ? "eager" : "lazy"}
          />
        ) : (
          <div className="flex h-full w-full flex-col justify-between bg-gradient-to-br from-[#17191f] to-[#0e0f13] p-4">
            <div className="flex items-center justify-between text-[10px] font-semibold uppercase tracking-widest text-[#acadb1]">
              <span>{item.media_type}</span>
              <span>{item.original_language.toUpperCase()}</span>
            </div>
            <div>
              <p className="line-clamp-4 font-serif text-base font-semibold leading-snug text-zinc-100">
                {item.title}
              </p>
              <p className="mt-1.5 text-[11px] text-zinc-500">
                {item.release_year ?? "TBA"}
              </p>
            </div>
            <span className="text-[10px] uppercase tracking-wider text-zinc-600">
              {item.provenance_source ?? "archive"}
            </span>
          </div>
        )}
        <span className="uw-poster-info">
          <Info className="h-[18px] w-[18px]" /> View details
        </span>
      </Link>

      <button
        type="button"
        onClick={toggleBookmark}
        aria-label={
          saved
            ? `Remove ${item.title} from watchlist`
            : `Add ${item.title} to watchlist`
        }
        title={saved ? "Remove from watchlist" : "Add to watchlist"}
        className={`uw-quick ${saved ? "uw-saved" : ""}`}
      >
        {saved ? (
          <Check className="h-[17px] w-[17px]" />
        ) : (
          <Bookmark className="h-[17px] w-[17px]" />
        )}
      </button>

      <Link href={href} className="uw-caption">
        <b>{item.title}</b>
        <span>
          <span>
            {item.release_year ?? "TBA"} · {runtimeLabel}
          </span>
          {item.vote_average > 0 ? (
            <em>
              <Star className="h-3 w-3 fill-current" />{" "}
              {item.vote_average.toFixed(1)}
            </em>
          ) : null}
        </span>
      </Link>
    </article>
  );
}
