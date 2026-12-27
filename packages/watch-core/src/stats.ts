import type { DbAdapter } from "@utilora/watch-db";

export interface EntertainmentStats {
  moviesWatched: number;
  seriesWatched: number;
  episodesWatched: number;
  totalHours: number;
  totalLibraryItems: number;
  averageRating: number | null;
  ratingDistribution: Array<{ rating: number; count: number }>;
  topGenres: Array<{ name: string; count: number }>;
  topLanguages: Array<{ language: string; count: number }>;
  topCountries: Array<{ country: string; count: number }>;
  topActors: Array<{ name: string; slug: string; count: number }>;
  topDirectors: Array<{ name: string; slug: string; count: number }>;
  monthlyActivity: Array<{ month: string; count: number }>;
  yearlyActivity: Array<{ year: string; count: number }>;
  currentStreakDays: number;
}

export async function getUserEntertainmentStats(
  db: DbAdapter,
  userId: string,
): Promise<EntertainmentStats> {
  const items = await db.all<{
    title_id: string;
    media_type: string;
    runtime_minutes: number | null;
    original_language: string;
    production_countries_json: string;
    status: string;
    personal_rating: number | null;
    watched_at: string | null;
    rewatch_count: number;
    updated_at: string;
  }>(
    `SELECT wi.title_id, t.media_type, t.runtime_minutes, t.original_language, t.production_countries_json,
            wi.status, wi.personal_rating, wi.watched_at, wi.rewatch_count, wi.updated_at
     FROM watchlist_items wi
     JOIN titles t ON t.id = wi.title_id
     WHERE wi.user_id = ?`,
    [userId],
  );

  const epRow = await db.get<{ cnt: number; mins: number | null }>(
    `SELECT COUNT(*) as cnt, SUM(COALESCE(e.runtime_minutes, 42)) as mins
     FROM episode_progress ep
     JOIN episodes e ON e.id = ep.episode_id
     WHERE ep.user_id = ?`,
    [userId],
  );

  const completed = items.filter((i) => i.status === "completed");
  const moviesWatched = completed.filter(
    (i) => !["tv", "miniseries", "anime"].includes(i.media_type),
  ).length;
  const seriesWatched = completed.filter((i) =>
    ["tv", "miniseries", "anime"].includes(i.media_type),
  ).length;
  const episodesWatched = epRow?.cnt ?? 0;

  let totalMinutes = epRow?.mins ?? 0;
  for (const item of completed) {
    if (!["tv", "miniseries", "anime"].includes(item.media_type)) {
      totalMinutes +=
        (item.runtime_minutes ?? 110) * (1 + (item.rewatch_count ?? 0));
    }
  }

  const rated = items.filter(
    (i) => typeof i.personal_rating === "number" && i.personal_rating > 0,
  );
  const averageRating =
    rated.length > 0
      ? Number(
          (
            rated.reduce((sum, i) => sum + (i.personal_rating ?? 0), 0) /
            rated.length
          ).toFixed(1),
        )
      : null;

  const ratingMap = new Map<number, number>();
  for (const r of rated) {
    const bucket = Math.round(r.personal_rating ?? 0);
    ratingMap.set(bucket, (ratingMap.get(bucket) ?? 0) + 1);
  }
  const ratingDistribution = Array.from({ length: 10 }, (_, idx) => ({
    rating: idx + 1,
    count: ratingMap.get(idx + 1) ?? 0,
  }));

  const langMap = new Map<string, number>();
  const countryMap = new Map<string, number>();
  const monthMap = new Map<string, number>();
  const yearMap = new Map<string, number>();
  const daySet = new Set<string>();

  for (const item of completed) {
    langMap.set(
      item.original_language.toUpperCase(),
      (langMap.get(item.original_language.toUpperCase()) ?? 0) + 1,
    );
    try {
      const countries = JSON.parse(
        item.production_countries_json || "[]",
      ) as string[];
      for (const c of countries) {
        countryMap.set(c, (countryMap.get(c) ?? 0) + 1);
      }
    } catch {
      // Ignore malformed JSON
    }
    const dt = (item.watched_at ?? item.updated_at).slice(0, 10);
    if (dt.length >= 7) {
      monthMap.set(dt.slice(0, 7), (monthMap.get(dt.slice(0, 7)) ?? 0) + 1);
      yearMap.set(dt.slice(0, 4), (yearMap.get(dt.slice(0, 4)) ?? 0) + 1);
      daySet.add(dt);
    }
  }

  const completedIds = completed.map((c) => c.title_id);
  let topGenres: Array<{ name: string; count: number }> = [];
  let topActors: Array<{ name: string; slug: string; count: number }> = [];
  let topDirectors: Array<{ name: string; slug: string; count: number }> = [];

  if (completedIds.length > 0) {
    const placeholders = completedIds.map(() => "?").join(",");
    topGenres = await db.all<{ name: string; count: number }>(
      `SELECT g.name, COUNT(*) as count
       FROM title_genres tg
       JOIN genres g ON g.id = tg.genre_id
       WHERE tg.title_id IN (${placeholders})
       GROUP BY g.id ORDER BY count DESC LIMIT 6`,
      completedIds,
    );
    topActors = await db.all<{ name: string; slug: string; count: number }>(
      `SELECT p.name, p.slug, COUNT(*) as count
       FROM credits c
       JOIN people p ON p.id = c.person_id
       WHERE c.title_id IN (${placeholders}) AND c.role_type = 'cast'
       GROUP BY p.id ORDER BY count DESC LIMIT 5`,
      completedIds,
    );
    topDirectors = await db.all<{ name: string; slug: string; count: number }>(
      `SELECT p.name, p.slug, COUNT(*) as count
       FROM credits c
       JOIN people p ON p.id = c.person_id
       WHERE c.title_id IN (${placeholders}) AND c.role_type = 'director'
       GROUP BY p.id ORDER BY count DESC LIMIT 5`,
      completedIds,
    );
  }

  return {
    moviesWatched,
    seriesWatched,
    episodesWatched,
    totalHours: Number((totalMinutes / 60).toFixed(1)),
    totalLibraryItems: items.length,
    averageRating,
    ratingDistribution,
    topGenres,
    topLanguages: Array.from(langMap.entries())
      .map(([language, count]) => ({ language, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 6),
    topCountries: Array.from(countryMap.entries())
      .map(([country, count]) => ({ country, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 6),
    topActors,
    topDirectors,
    monthlyActivity: Array.from(monthMap.entries())
      .map(([month, count]) => ({ month, count }))
      .sort((a, b) => a.month.localeCompare(b.month)),
    yearlyActivity: Array.from(yearMap.entries())
      .map(([year, count]) => ({ year, count }))
      .sort((a, b) => a.year.localeCompare(b.year)),
    currentStreakDays: daySet.size,
  };
}
