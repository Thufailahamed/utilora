import { Suspense } from "react";
import type { Metadata } from "next";
import { discoverTitles } from "@utilora/watch-core";
import { getWatchDb } from "@/lib/watch/db";
import { PosterCard } from "@/components/watch/PosterCard";
import { DiscoverFiltersBar } from "@/components/watch/DiscoverFiltersBar";

export const metadata: Metadata = {
  title: "Movies",
  description:
    "Browse feature films, animated movies, and documentaries on ZappyKit Watch.",
};

export const dynamic = "force-dynamic";

export default async function MoviesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const sp = await searchParams;
  const db = await getWatchDb();

  const [result, genres, moods, providers] = await Promise.all([
    discoverTitles(db, {
      mediaType: "movie",
      genre: sp.genre,
      maxRuntime: sp.maxRuntime ? Number(sp.maxRuntime) : undefined,
      language: sp.language,
      provider: sp.provider,
      mood: sp.mood,
      sort: (sp.sort as "popular") ?? "popular",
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
        <h1 className="font-serif text-3xl font-bold text-white">Movies</h1>
        <p className="mt-1 text-sm text-zinc-400">
          Explore {result.total} curated feature films across global cinema.
        </p>
      </div>

      <Suspense fallback={null}>
        <DiscoverFiltersBar
          options={{ genres, moods, providers }}
          basePath="/watch/movies"
          hideMediaType
        />
      </Suspense>

      <div className="grid grid-cols-2 gap-5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
        {result.items.map((item) => (
          <PosterCard key={item.id} item={item} />
        ))}
      </div>
    </div>
  );
}
