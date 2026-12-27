import Link from "next/link";
import type { getTitleDetail } from "@utilora/watch-core";
import { RatingBadge } from "./RatingBadge";
import { WhereToWatchPanel } from "./WhereToWatchPanel";
import { LibraryActionsPanel } from "./LibraryActionsPanel";
import { TvEpisodeBrowser } from "./TvEpisodeBrowser";
import { PosterCard } from "./PosterCard";
import { AdSlot } from "./AdSlot";
import { ReviewsPanel } from "./ReviewsPanel";
import {
  getAuthorizedBackdrop,
  getAuthorizedPoster,
} from "@/lib/watch/artwork";

type TitleDetail = NonNullable<Awaited<ReturnType<typeof getTitleDetail>>>;

export function TitleDetailView({ detail }: { detail: TitleDetail }) {
  const t = detail.title;
  const slug = String(t.slug);
  const title = String(t.title);
  const originalTitle = String(t.original_title);
  const mediaType = String(t.media_type);
  const provenance = String(t.provenance_source ?? "dev_fixture");
  const posterSrc = getAuthorizedPoster(title, provenance);
  const backdropObj = getAuthorizedBackdrop(title, provenance);
  const backdropSrc = backdropObj?.src ?? posterSrc;
  const ratings = JSON.parse(String(t.ratings_json || "[]")) as Array<{
    source: string;
    value: string;
    normalizedScore: number;
  }>;

  const isTv =
    mediaType === "tv" || mediaType === "miniseries" || mediaType === "anime";
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": isTv ? "TVSeries" : "Movie",
    name: title,
    datePublished: t.release_date ?? undefined,
    description: t.synopsis ?? undefined,
    inLanguage: t.original_language,
  };

  return (
    <div className="space-y-10">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      {/* Cinematic Backdrop Header */}
      <section className="relative overflow-hidden rounded-2xl border border-white/10 bg-[#111216]">
        {backdropSrc ? (
          <div className="absolute inset-0">
            <img
              src={backdropSrc}
              alt=""
              className="h-full w-full object-cover opacity-35"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#090a0c] via-[#090a0c]/80 to-transparent" />
          </div>
        ) : null}

        <div className="relative grid gap-8 p-6 sm:p-10 md:grid-cols-[220px_1fr]">
          <div className="aspect-[2/3] w-44 overflow-hidden rounded-xl border border-white/15 bg-[#15161b] shadow-2xl sm:w-full">
            {posterSrc ? (
              <img
                src={posterSrc}
                alt={title}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full w-full flex-col justify-between p-5">
                <span className="text-[11px] font-semibold uppercase tracking-widest text-[#acadb1]">
                  {mediaType} · {String(t.original_language).toUpperCase()}
                </span>
                <p className="font-serif text-xl font-semibold text-white">
                  {title}
                </p>
                <span className="text-xs text-zinc-500">
                  {String(t.release_year ?? "TBA")}
                </span>
              </div>
            )}
          </div>

          <div className="flex flex-col justify-end space-y-4">
            <div className="flex flex-wrap items-center gap-2 text-xs font-semibold uppercase tracking-wider text-amber-400">
              <span>{mediaType}</span>
              {t.release_year ? <span>· {String(t.release_year)}</span> : null}
              {t.runtime_minutes ? (
                <span>· {String(t.runtime_minutes)} min</span>
              ) : null}
              {t.certification ? (
                <span className="rounded border border-white/20 px-1.5 py-0.5 text-[10px] text-zinc-200">
                  {String(t.certification)}
                </span>
              ) : null}
            </div>

            <div>
              <h1 className="font-serif text-3xl font-bold text-white sm:text-5xl">
                {title}
              </h1>
              {originalTitle !== title ? (
                <p className="mt-1 text-sm text-zinc-400">
                  Original title: {originalTitle}
                </p>
              ) : null}
            </div>

            {t.tagline ? (
              <p className="text-base italic text-zinc-300">
                &ldquo;{String(t.tagline)}&rdquo;
              </p>
            ) : null}

            <div className="flex flex-wrap items-center gap-2.5">
              {ratings.map((r) => (
                <RatingBadge
                  key={r.source}
                  score={r.normalizedScore}
                  source={r.source}
                  size="md"
                />
              ))}
              {detail.genres.map((g) => (
                <Link
                  key={g.id}
                  href={`/watch/genre/${g.slug}`}
                  className="rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs font-medium text-zinc-200 hover:border-amber-400/50"
                >
                  {g.name}
                </Link>
              ))}
            </div>

            {t.synopsis ? (
              <p className="max-w-3xl text-sm leading-relaxed text-zinc-300 sm:text-base">
                {String(t.synopsis)}
              </p>
            ) : null}
          </div>
        </div>
      </section>

      <div className="grid gap-8 lg:grid-cols-3">
        <div className="space-y-8 lg:col-span-2">
          <WhereToWatchPanel
            titleId={String(t.id)}
            initialRegion="US"
            initialItems={detail.availability}
          />

          <LibraryActionsPanel
            titleId={String(t.id)}
            slug={slug}
            title={title}
            mediaType={mediaType}
            releaseYear={t.release_year as number | null}
            runtimeMinutes={t.runtime_minutes as number | null}
          />

          {detail.seasons.length > 0 ? (
            <TvEpisodeBrowser
              titleId={String(t.id)}
              seasons={detail.seasons}
              episodes={detail.episodes}
            />
          ) : null}

          {t.official_trailer_url ? (
            <section className="space-y-3">
              <h2 className="text-lg font-semibold text-white">
                Official Trailer
              </h2>
              <div className="aspect-video overflow-hidden rounded-xl border border-white/10 bg-black">
                <iframe
                  src={String(t.official_trailer_url)}
                  title={`${title} Official Trailer`}
                  className="h-full w-full"
                  allow="accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                />
              </div>
            </section>
          ) : null}

          {/* Cast & Crew */}
          {detail.credits.length > 0 ? (
            <section className="space-y-4">
              <h2 className="text-lg font-semibold text-white">Cast & Crew</h2>
              <div className="grid gap-3 sm:grid-cols-2">
                {detail.credits.map((c) => (
                  <Link
                    key={`${c.person_id}-${c.role_type}`}
                    href={`/watch/people/${c.slug}`}
                    className="flex items-center justify-between rounded-xl border border-white/10 bg-zinc-900/50 p-3.5 transition hover:border-amber-400/40"
                  >
                    <div>
                      <p className="text-sm font-semibold text-white">
                        {c.name}
                      </p>
                      <p className="text-xs text-zinc-400">
                        {c.character_name
                          ? `as ${c.character_name}`
                          : (c.job_title ?? c.role_type)}
                      </p>
                    </div>
                    <span className="text-xs uppercase tracking-wider text-amber-400">
                      {c.role_type}
                    </span>
                  </Link>
                ))}
              </div>
            </section>
          ) : null}

          <ReviewsPanel
            titleId={String(t.id)}
            initialReviews={detail.reviews}
          />
        </div>

        {/* Sidebar */}
        <aside className="space-y-6">
          <div className="rounded-xl border border-white/10 bg-zinc-900/60 p-5 space-y-3 text-xs">
            <h3 className="text-sm font-semibold text-white">
              Metadata & Provenance
            </h3>
            <dl className="space-y-2 text-zinc-400">
              <div className="flex justify-between">
                <dt>Original Language</dt>
                <dd className="font-medium uppercase text-zinc-200">
                  {String(t.original_language)}
                </dd>
              </div>
              {t.network ? (
                <div className="flex justify-between">
                  <dt>Network</dt>
                  <dd className="font-medium text-zinc-200">
                    {String(t.network)}
                  </dd>
                </div>
              ) : null}
              {t.series_status ? (
                <div className="flex justify-between">
                  <dt>Series Status</dt>
                  <dd className="font-medium capitalize text-zinc-200">
                    {String(t.series_status)}
                  </dd>
                </div>
              ) : null}
              <div className="flex justify-between">
                <dt>Data Provenance</dt>
                <dd className="font-mono text-amber-400">
                  {String(t.provenance_source)}
                </dd>
              </div>
            </dl>
          </div>

          {detail.collections.length > 0 ? (
            <div className="rounded-xl border border-white/10 bg-zinc-900/60 p-5 space-y-3">
              <h3 className="text-sm font-semibold text-white">
                Featured in Collections
              </h3>
              <ul className="space-y-2 text-xs">
                {detail.collections.map((col) => (
                  <li key={col.id}>
                    <Link
                      href={`/watch/collections/${col.slug}`}
                      className="text-amber-400 hover:underline"
                    >
                      {col.title} →
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          {detail.franchises.length > 0 ? (
            <div className="rounded-xl border border-white/10 bg-zinc-900/60 p-5 space-y-2">
              <h3 className="text-sm font-semibold text-white">
                Franchise Watch Order
              </h3>
              {detail.franchises.map((f) => (
                <Link
                  key={f.id}
                  href="/watch/tools/franchise-order"
                  className="block text-xs text-amber-400 hover:underline"
                >
                  {f.name} Viewing Guide →
                </Link>
              ))}
            </div>
          ) : null}

          <AdSlot slotKey="detail_sidebar" minHeightPx={250} enabled={false} />
        </aside>
      </div>

      {detail.similar.length > 0 ? (
        <section className="space-y-4">
          <h2 className="text-xl font-semibold text-white">Similar Titles</h2>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-6">
            {detail.similar.map((item) => (
              <PosterCard key={item.id} item={item} />
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}
