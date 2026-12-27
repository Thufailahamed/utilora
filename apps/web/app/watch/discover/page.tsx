import { Suspense } from "react";
import type { Metadata } from "next";
import { discoverTitles } from "@utilora/watch-core";
import { getWatchDb } from "@/lib/watch/db";
import { PosterCard } from "@/components/watch/PosterCard";
import { DiscoverFiltersBar } from "@/components/watch/DiscoverFiltersBar";

export const metadata: Metadata = {
  title: "Discover Movies, Series & Anime",
  description:
    "Filter movies, TV shows, anime, and documentaries by genre, mood, runtime, language, and streaming service.",
};

export const dynamic = "force-dynamic";

export default async function DiscoverPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const sp = await searchParams;
  const db = await getWatchDb();

  const [result, genres, moods, providers] = await Promise.all([
    discoverTitles(db, {
      q: sp.q,
      mediaType: sp.mediaType,
      genre: sp.genre,
      decade: sp.decade ? Number(sp.decade) : undefined,
      maxRuntime: sp.maxRuntime ? Number(sp.maxRuntime) : undefined,
      minRating: sp.minRating ? Number(sp.minRating) : undefined,
      language: sp.language,
      provider: sp.provider,
      region: sp.region ?? "US",
      mood: sp.mood,
      awardWinner: sp.awardWinner === "true",
      sort: (sp.sort as "popular") ?? "popular",
      page: sp.page ? Number(sp.page) : 1,
      limit: 24,
    }),
    db.all<{ slug: string; name: string }>(
      `SELECT slug, name FROM genres ORDER BY name ASC`,
    ),
    db.all<{ slug: string; name: string }>(
      `SELECT slug, name FROM moods ORDER BY name ASC`,
    ),
    db.all<{ slug: string; name: string }>(
      `SELECT slug, name FROM streaming_providers ORDER BY name ASC`,
    ),
  ]);

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-serif text-3xl font-bold text-white">
          {sp.q
            ? `Search Results for "${sp.q}"`
            : "Discover Cinema & Television"}
        </h1>
        <p className="mt-1 text-sm text-zinc-400">
          {result.total} verified {result.total === 1 ? "title" : "titles"}{" "}
          matching your filters
        </p>
      </div>

      <Suspense fallback={null}>
        <DiscoverFiltersBar options={{ genres, moods, providers }} />
      </Suspense>

      {result.items.length === 0 ? (
        <div className="rounded-xl border border-white/10 bg-zinc-900/40 p-12 text-center">
          <p className="text-base font-medium text-white">
            No titles match this exact filter combination.
          </p>
          <p className="mt-1 text-sm text-zinc-400">
            Try clearing one or more filters to broaden your discovery.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
          {result.items.map((item) => (
            <PosterCard key={item.id} item={item} />
          ))}
        </div>
      )}
    </div>
  );
}
