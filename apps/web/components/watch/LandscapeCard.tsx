import Link from "next/link";
import type { TitleCard } from "@utilora/watch-core";
import { titleHref } from "./PosterCard";
import { RatingBadge } from "./RatingBadge";

export function LandscapeCard({
  item,
  subtitle,
}: {
  item: TitleCard;
  subtitle?: string;
}) {
  const href = titleHref(item);
  const backdropSrc =
    item.backdrop_path || `/api/artwork/backdrop/${item.slug}`;

  return (
    <Link href={href} className="group flex flex-col gap-2 focus:outline-none">
      <div className="relative aspect-video w-full overflow-hidden rounded-lg border border-white/10 bg-zinc-900 transition-all duration-300 group-hover:border-amber-400/40">
        <img
          src={backdropSrc}
          alt={item.title}
          loading="lazy"
          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/20 to-transparent" />
        <div className="absolute bottom-3 left-3 right-3 flex items-end justify-between gap-2">
          <div>
            <span className="text-[10px] font-semibold uppercase tracking-widest text-amber-400">
              {item.media_type} · {item.release_year ?? "TBA"}
            </span>
            <h3 className="line-clamp-1 text-base font-semibold text-white group-hover:text-amber-300">
              {item.title}
            </h3>
            {subtitle ? (
              <p className="line-clamp-1 text-xs text-zinc-300">{subtitle}</p>
            ) : null}
          </div>
          <RatingBadge score={item.vote_average} />
        </div>
      </div>
    </Link>
  );
}
