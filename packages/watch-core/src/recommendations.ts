import type { DbAdapter } from "@utilora/watch-db";
import type { TitleCard } from "./queries.js";

export interface MoodQuizInput {
  moods: string[];
  experience?: "light" | "intense" | "mind_bending" | "heartwarming" | "any";
  maxMinutes?: number;
  company?: "alone" | "friends" | "family";
  languages?: string[];
  providers?: string[];
  country?: string;
  excludeTitleIds?: string[];
}

export interface RecommendedTitle extends TitleCard {
  matchScore: number;
  reasons: string[];
}

export async function recommendForMood(
  db: DbAdapter,
  input: MoodQuizInput,
  limit = 12,
): Promise<RecommendedTitle[]> {
  const candidates = await db.all<
    TitleCard & {
      mood_slugs: string | null;
      genre_names: string | null;
      provider_slugs: string | null;
    }
  >(
    `SELECT
       t.id, t.slug, t.media_type, t.title, t.original_title, t.tagline,
       t.release_date, t.release_year, t.original_language, t.runtime_minutes,
       t.poster_path, t.backdrop_path, t.certification, t.vote_average,
       t.vote_count, t.popularity_score, t.is_award_winner, t.is_hidden_gem,
       t.is_featured, t.series_status, t.total_seasons, t.total_episodes, t.provenance_source,
       GROUP_CONCAT(DISTINCT m.slug) as mood_slugs,
       GROUP_CONCAT(DISTINCT g.name) as genre_names,
       GROUP_CONCAT(DISTINCT sp.slug) as provider_slugs
     FROM titles t
     LEFT JOIN title_moods tm ON tm.title_id = t.id
     LEFT JOIN moods m ON m.id = tm.mood_id
     LEFT JOIN title_genres tg ON tg.title_id = t.id
     LEFT JOIN genres g ON g.id = tg.genre_id
     LEFT JOIN streaming_availability sa ON sa.title_id = t.id AND sa.country_code = ?
     LEFT JOIN streaming_providers sp ON sp.id = sa.provider_id
     GROUP BY t.id`,
    [(input.country ?? "US").toUpperCase()],
  );

  const excluded = new Set(input.excludeTitleIds ?? []);
  const wantedMoods = new Set(input.moods.map((m) => m.toLowerCase()));
  const wantedLangs = new Set(
    (input.languages ?? []).map((l) => l.toLowerCase()),
  );
  const wantedProviders = new Set(
    (input.providers ?? []).map((p) => p.toLowerCase()),
  );

  const scored: RecommendedTitle[] = [];

  for (const row of candidates) {
    if (excluded.has(row.id)) continue;

    // Family-safe filter if watching with family
    if (
      input.company === "family" &&
      (row.certification === "R" || row.certification === "TV-MA")
    ) {
      continue;
    }

    let score = row.vote_average * 5 + Math.min(20, row.popularity_score * 0.2);
    const reasons: string[] = [];

    const titleMoods = (row.mood_slugs ?? "").split(",").filter(Boolean);
    let moodHits = 0;
    for (const m of titleMoods) {
      if (wantedMoods.has(m)) {
        moodHits++;
        score += 30;
      }
    }
    if (moodHits > 0) {
      reasons.push(
        `Matches your ${titleMoods.filter((m) => wantedMoods.has(m)).join(", ")} mood`,
      );
    }

    if (input.maxMinutes && row.runtime_minutes) {
      if (row.runtime_minutes <= input.maxMinutes) {
        score += 18;
        reasons.push(
          `Fits your ${input.maxMinutes}m time window (${row.runtime_minutes}m)`,
        );
      } else {
        score -= 25;
      }
    }

    if (
      wantedLangs.size > 0 &&
      wantedLangs.has(row.original_language.toLowerCase())
    ) {
      score += 15;
      reasons.push(
        `In your preferred language (${row.original_language.toUpperCase()})`,
      );
    }

    const titleProviders = (row.provider_slugs ?? "")
      .split(",")
      .filter(Boolean);
    const matchedProviders = titleProviders.filter((p) =>
      wantedProviders.has(p),
    );
    if (matchedProviders.length > 0) {
      score += 20;
      reasons.push(`Available on ${matchedProviders.join(", ")}`);
    }

    if (
      input.company === "family" &&
      (row.certification === "G" ||
        row.certification === "PG" ||
        row.certification === "TV-PG")
    ) {
      score += 12;
      reasons.push("Family-friendly certification");
    }

    if (reasons.length === 0) {
      reasons.push(
        row.vote_average >= 8.0
          ? `Critically acclaimed (${row.vote_average.toFixed(1)}/10)`
          : "Popular discovery pick",
      );
    }

    scored.push({
      ...row,
      matchScore: Math.round(score),
      reasons,
    });
  }

  // Sort by score descending, then introduce controlled diversity across media_type
  scored.sort((a, b) => b.matchScore - a.matchScore);
  return scored.slice(0, limit);
}

export async function dismissRecommendation(
  db: DbAdapter,
  userId: string,
  titleId: string,
): Promise<void> {
  await db.run(
    `INSERT OR IGNORE INTO dismissed_recommendations (user_id, title_id) VALUES (?, ?)`,
    [userId, titleId],
  );
}

export async function resetRecommendationHistory(
  db: DbAdapter,
  userId: string,
): Promise<void> {
  await db.run(`DELETE FROM dismissed_recommendations WHERE user_id = ?`, [
    userId,
  ]);
}

export interface PersonalizedShelves {
  becauseYouWatched: RecommendedTitle[];
  becauseYouLiked: RecommendedTitle[];
  hiddenGems: RecommendedTitle[];
  recommendedTonight: RecommendedTitle[];
  discoverDifferent: RecommendedTitle[];
  continueWatching: RecommendedTitle[];
}

export async function getPersonalizedRecommendations(
  db: DbAdapter,
  userId: string | null,
  options: { hideWatched?: boolean; mood?: string; country?: string } = {},
): Promise<PersonalizedShelves> {
  const country = (options.country ?? "US").toUpperCase();

  const watchedRows = userId
    ? await db.all<{
        title_id: string;
        title: string;
        status: string;
        personal_rating: number | null;
        original_language: string;
      }>(
        `SELECT wi.title_id, t.title, wi.status, wi.personal_rating, t.original_language
         FROM watchlist_items wi
         JOIN titles t ON t.id = wi.title_id
         WHERE wi.user_id = ?`,
        [userId],
      )
    : [];

  const dismissedRows = userId
    ? await db.all<{ title_id: string }>(
        `SELECT title_id FROM dismissed_recommendations WHERE user_id = ?`,
        [userId],
      )
    : [];

  const dismissedSet = new Set(dismissedRows.map((d) => d.title_id));
  const watchedSet = new Set(
    watchedRows.filter((w) => w.status === "completed").map((w) => w.title_id),
  );
  const likedRows = watchedRows.filter(
    (w) => (w.personal_rating ?? 0) >= 8 || w.status === "favorites",
  );
  const watchingSet = new Set(
    watchedRows.filter((w) => w.status === "watching").map((w) => w.title_id),
  );

  // Favorite genres from user history
  const seedIds = [
    ...new Set([...likedRows.map((l) => l.title_id), ...watchedSet]),
  ];
  const favGenres = new Set<string>();
  if (seedIds.length > 0) {
    const placeholders = seedIds.map(() => "?").join(",");
    const genreRows = await db.all<{ name: string }>(
      `SELECT DISTINCT g.name FROM title_genres tg JOIN genres g ON g.id = tg.genre_id WHERE tg.title_id IN (${placeholders})`,
      seedIds,
    );
    for (const g of genreRows) favGenres.add(g.name);
  }

  const preferredLangs = new Set(watchedRows.map((w) => w.original_language));

  const allCandidates = await db.all<
    TitleCard & { genre_names: string | null; mood_slugs: string | null }
  >(
    `SELECT t.id, t.slug, t.media_type, t.title, t.original_title, t.tagline,
            t.release_date, t.release_year, t.original_language, t.runtime_minutes,
            t.poster_path, t.backdrop_path, t.certification, t.vote_average,
            t.vote_count, t.popularity_score, t.is_award_winner, t.is_hidden_gem,
            t.is_featured, t.series_status, t.total_seasons, t.total_episodes, t.provenance_source,
            GROUP_CONCAT(DISTINCT g.name) as genre_names,
            GROUP_CONCAT(DISTINCT m.slug) as mood_slugs
     FROM titles t
     LEFT JOIN title_genres tg ON tg.title_id = t.id
     LEFT JOIN genres g ON g.id = tg.genre_id
     LEFT JOIN title_moods tm ON tm.title_id = t.id
     LEFT JOIN moods m ON m.id = tm.mood_id
     GROUP BY t.id
     ORDER BY t.popularity_score DESC, t.vote_average DESC
     LIMIT 120`,
  );

  const continueWatching: RecommendedTitle[] = [];
  const scored: RecommendedTitle[] = [];
  const hiddenGems: RecommendedTitle[] = [];
  const discoverDifferent: RecommendedTitle[] = [];

  for (const row of allCandidates) {
    if (dismissedSet.has(row.id)) continue;
    if (watchingSet.has(row.id)) {
      continueWatching.push({
        ...row,
        matchScore: 100,
        reasons: ["Currently watching in your library"],
      });
    }
    if (options.hideWatched && watchedSet.has(row.id)) continue;

    const rowGenres = (row.genre_names ?? "").split(",").filter(Boolean);
    const sharedGenres = rowGenres.filter((g) => favGenres.has(g));
    const reasons: string[] = [];
    let score = row.vote_average * 6 + Math.min(20, row.popularity_score * 0.2);

    if (sharedGenres.length > 0) {
      score += sharedGenres.length * 22;
      reasons.push(
        `Matches your taste in ${sharedGenres.slice(0, 2).join(" & ")}`,
      );
    }
    if (preferredLangs.has(row.original_language)) {
      score += 12;
      reasons.push(
        `In ${row.original_language.toUpperCase()} from your viewing history`,
      );
    }
    if (options.mood && (row.mood_slugs ?? "").includes(options.mood)) {
      score += 25;
      reasons.push(`Matches "${options.mood}" mood`);
    }
    if (reasons.length === 0) {
      reasons.push(
        row.vote_average >= 8.0
          ? `Critically acclaimed (${row.vote_average.toFixed(1)}/10)`
          : `Popular ${row.media_type} pick (${country})`,
      );
    }

    const rec: RecommendedTitle = {
      ...row,
      matchScore: Math.round(score),
      reasons,
    };
    scored.push(rec);

    if (
      row.is_hidden_gem === 1 ||
      (row.vote_average >= 7.8 && row.vote_count < 3000)
    ) {
      hiddenGems.push({
        ...rec,
        reasons: [
          "Hidden gem with strong critical reception",
          ...reasons.slice(0, 1),
        ],
      });
    }
    if (
      favGenres.size > 0 &&
      sharedGenres.length === 0 &&
      !watchedSet.has(row.id)
    ) {
      discoverDifferent.push({
        ...rec,
        reasons: ["Outside your usual genres for fresh discovery"],
      });
    }
  }

  scored.sort((a, b) => b.matchScore - a.matchScore);
  const lastWatched = watchedRows[0]?.title;
  const lastLiked = likedRows[0]?.title;

  return {
    becauseYouWatched: scored.slice(0, 6).map((item) => ({
      ...item,
      reasons: lastWatched
        ? [`Because you watched ${lastWatched}`, ...item.reasons]
        : item.reasons,
    })),
    becauseYouLiked: scored.slice(2, 8).map((item) => ({
      ...item,
      reasons: lastLiked
        ? [`Because you liked ${lastLiked}`, ...item.reasons]
        : item.reasons,
    })),
    hiddenGems: hiddenGems.slice(0, 6),
    recommendedTonight: scored.slice(0, 6),
    discoverDifferent: (discoverDifferent.length > 0
      ? discoverDifferent
      : scored.slice(-6)
    ).slice(0, 6),
    continueWatching,
  };
}
