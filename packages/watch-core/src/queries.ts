import type { DbAdapter } from "@utilora/watch-db";

export interface TitleCard {
  id: string;
  slug: string;
  media_type: string;
  title: string;
  original_title: string;
  tagline: string | null;
  release_date: string | null;
  release_year: number | null;
  original_language: string;
  runtime_minutes: number | null;
  poster_path: string | null;
  backdrop_path: string | null;
  certification: string | null;
  vote_average: number;
  vote_count: number;
  popularity_score: number;
  is_award_winner: number;
  is_hidden_gem: number;
  is_featured: number;
  series_status: string | null;
  total_seasons: number | null;
  total_episodes: number | null;
  provenance_source?: string;
}

export interface DiscoverFilters {
  q?: string;
  mediaType?: string;
  genre?: string;
  year?: number;
  decade?: number;
  minRuntime?: number;
  maxRuntime?: number;
  minRating?: number;
  maxRating?: number;
  minVotes?: number;
  language?: string;
  country?: string;
  certification?: string;
  provider?: string;
  region?: string;
  mood?: string;
  seriesStatus?: string;
  awardWinner?: boolean;
  sort?:
    | "popular"
    | "rating"
    | "newest"
    | "oldest"
    | "trending"
    | "shortest"
    | "longest"
    | "most_reviewed"
    | "random";
  page?: number;
  limit?: number;
}

const CARD_COLUMNS = `
  t.id, t.slug, t.media_type, t.title, t.original_title, t.tagline,
  t.release_date, t.release_year, t.original_language, t.runtime_minutes,
  t.poster_path, t.backdrop_path, t.certification, t.vote_average,
  t.vote_count, t.popularity_score, t.is_award_winner, t.is_hidden_gem,
  t.is_featured, t.series_status, t.total_seasons, t.total_episodes, t.provenance_source
`;

export async function searchTitlesFts(
  db: DbAdapter,
  query: string,
  limit = 20,
): Promise<TitleCard[]> {
  const clean = query.trim().replace(/['"*()]/g, " ");
  if (!clean) return [];
  const ftsQuery = clean
    .split(/\s+/)
    .filter(Boolean)
    .map((term) => `"${term}"*`)
    .join(" ");

  return db.all<TitleCard>(
    `SELECT ${CARD_COLUMNS}
     FROM titles_fts f
     JOIN titles t ON t.rowid = f.rowid
     WHERE titles_fts MATCH ?
     ORDER BY t.popularity_score DESC
     LIMIT ?`,
    [ftsQuery, limit],
  );
}

export async function discoverTitles(
  db: DbAdapter,
  filters: DiscoverFilters,
): Promise<{
  items: TitleCard[];
  total: number;
  page: number;
  totalPages: number;
}> {
  const where: string[] = ["1=1"];
  const params: unknown[] = [];
  let joins = "";

  if (filters.q && filters.q.trim()) {
    const clean = filters.q.trim().replace(/['"*()]/g, " ");
    const ftsQuery = clean
      .split(/\s+/)
      .filter(Boolean)
      .map((term) => `"${term}"*`)
      .join(" ");
    if (ftsQuery) {
      joins += ` JOIN titles_fts f ON f.rowid = t.rowid `;
      where.push(`titles_fts MATCH ?`);
      params.push(ftsQuery);
    }
  }

  if (filters.mediaType && filters.mediaType !== "all") {
    where.push(`t.media_type = ?`);
    params.push(filters.mediaType);
  }
  if (filters.genre) {
    joins += ` JOIN title_genres tg ON tg.title_id = t.id JOIN genres g ON g.id = tg.genre_id `;
    where.push(`g.slug = ?`);
    params.push(filters.genre);
  }
  if (filters.mood) {
    joins += ` JOIN title_moods tm ON tm.title_id = t.id JOIN moods m ON m.id = tm.mood_id `;
    where.push(`m.slug = ?`);
    params.push(filters.mood);
  }
  if (filters.provider) {
    joins += ` JOIN streaming_availability sa ON sa.title_id = t.id JOIN streaming_providers sp ON sp.id = sa.provider_id `;
    where.push(`sp.slug = ?`);
    params.push(filters.provider);
    if (filters.region) {
      where.push(`sa.country_code = ?`);
      params.push(filters.region.toUpperCase());
    }
  }
  if (filters.year) {
    where.push(`t.release_year = ?`);
    params.push(filters.year);
  }
  if (filters.decade) {
    where.push(`t.release_year >= ? AND t.release_year <= ?`);
    params.push(filters.decade, filters.decade + 9);
  }
  if (filters.minRuntime !== undefined) {
    where.push(`t.runtime_minutes >= ?`);
    params.push(filters.minRuntime);
  }
  if (filters.maxRuntime !== undefined) {
    where.push(`t.runtime_minutes <= ?`);
    params.push(filters.maxRuntime);
  }
  if (filters.minRating !== undefined) {
    where.push(`t.vote_average >= ?`);
    params.push(filters.minRating);
  }
  if (filters.maxRating !== undefined) {
    where.push(`t.vote_average <= ?`);
    params.push(filters.maxRating);
  }
  if (filters.minVotes !== undefined) {
    where.push(`t.vote_count >= ?`);
    params.push(filters.minVotes);
  }
  if (filters.language) {
    where.push(`t.original_language = ?`);
    params.push(filters.language);
  }
  if (filters.country) {
    where.push(`t.production_countries_json LIKE ?`);
    params.push(`%"${filters.country.toUpperCase()}"%`);
  }
  if (filters.certification) {
    where.push(`t.certification = ?`);
    params.push(filters.certification);
  }
  if (filters.seriesStatus) {
    where.push(`t.series_status = ?`);
    params.push(filters.seriesStatus);
  }
  if (filters.awardWinner) {
    where.push(`t.is_award_winner = 1`);
  }

  let orderBy = "t.popularity_score DESC, t.id ASC";
  switch (filters.sort) {
    case "rating":
      orderBy = "t.vote_average DESC, t.vote_count DESC";
      break;
    case "newest":
      orderBy = "t.release_date DESC NULLS LAST, t.release_year DESC";
      break;
    case "oldest":
      orderBy = "t.release_date ASC NULLS LAST, t.release_year ASC";
      break;
    case "shortest":
      orderBy = "COALESCE(t.runtime_minutes, 9999) ASC";
      break;
    case "longest":
      orderBy = "COALESCE(t.runtime_minutes, 0) DESC";
      break;
    case "most_reviewed":
      orderBy = "t.vote_count DESC";
      break;
    case "random":
      orderBy = "RANDOM()";
      break;
    case "trending":
    case "popular":
    default:
      orderBy = "t.popularity_score DESC, t.id ASC";
  }

  const limit = Math.min(48, Math.max(1, filters.limit ?? 24));
  const page = Math.max(1, filters.page ?? 1);
  const offset = (page - 1) * limit;

  const whereSql = where.join(" AND ");
  const countRow = await db.get<{ cnt: number }>(
    `SELECT COUNT(DISTINCT t.id) as cnt FROM titles t ${joins} WHERE ${whereSql}`,
    params,
  );
  const total = countRow?.cnt ?? 0;

  const items = await db.all<TitleCard>(
    `SELECT DISTINCT ${CARD_COLUMNS}
     FROM titles t
     ${joins}
     WHERE ${whereSql}
     ORDER BY ${orderBy}
     LIMIT ? OFFSET ?`,
    [...params, limit, offset],
  );

  return {
    items,
    total,
    page,
    totalPages: Math.max(1, Math.ceil(total / limit)),
  };
}

export async function getHomePageData(db: DbAdapter) {
  const [
    featured,
    trendingToday,
    popularMovies,
    popularTv,
    topRated,
    hiddenGems,
    anime,
    documentaries,
    awardWinning,
    regionalCinema,
    upcoming,
    collections,
    moods,
    popularPeople,
  ] = await Promise.all([
    db.all<TitleCard>(
      `SELECT ${CARD_COLUMNS} FROM titles t WHERE t.is_featured = 1 ORDER BY t.popularity_score DESC LIMIT 5`,
    ),
    db.all<TitleCard>(
      `SELECT ${CARD_COLUMNS} FROM titles t ORDER BY t.popularity_score DESC LIMIT 12`,
    ),
    db.all<TitleCard>(
      `SELECT ${CARD_COLUMNS} FROM titles t WHERE t.media_type = 'movie' ORDER BY t.popularity_score DESC LIMIT 12`,
    ),
    db.all<TitleCard>(
      `SELECT ${CARD_COLUMNS} FROM titles t WHERE t.media_type IN ('tv', 'miniseries') ORDER BY t.popularity_score DESC LIMIT 12`,
    ),
    db.all<TitleCard>(
      `SELECT ${CARD_COLUMNS} FROM titles t WHERE t.vote_count > 0 ORDER BY t.vote_average DESC LIMIT 12`,
    ),
    db.all<TitleCard>(
      `SELECT ${CARD_COLUMNS} FROM titles t WHERE t.is_hidden_gem = 1 ORDER BY t.vote_average DESC LIMIT 12`,
    ),
    db.all<TitleCard>(
      `SELECT ${CARD_COLUMNS} FROM titles t WHERE t.media_type = 'anime' ORDER BY t.popularity_score DESC LIMIT 12`,
    ),
    db.all<TitleCard>(
      `SELECT ${CARD_COLUMNS} FROM titles t WHERE t.media_type = 'documentary' ORDER BY t.popularity_score DESC LIMIT 12`,
    ),
    db.all<TitleCard>(
      `SELECT ${CARD_COLUMNS} FROM titles t WHERE t.is_award_winner = 1 ORDER BY t.vote_average DESC LIMIT 12`,
    ),
    db.all<TitleCard>(
      `SELECT ${CARD_COLUMNS} FROM titles t WHERE t.original_language != 'en' ORDER BY t.popularity_score DESC LIMIT 12`,
    ),
    db.all<TitleCard>(
      `SELECT ${CARD_COLUMNS} FROM titles t WHERE t.release_date >= date('now') OR t.release_year >= 2027 ORDER BY t.release_date ASC LIMIT 12`,
    ),
    db.all<{
      id: string;
      slug: string;
      title: string;
      description: string;
      collection_type: string;
    }>(
      `SELECT id, slug, title, description, collection_type FROM collections WHERE status = 'published' ORDER BY display_order ASC LIMIT 8`,
    ),
    db.all<{
      id: string;
      slug: string;
      name: string;
      description: string | null;
    }>(`SELECT id, slug, name, description FROM moods ORDER BY name ASC`),
    db.all<{
      id: string;
      slug: string;
      name: string;
      known_for_department: string | null;
      popularity_score: number;
    }>(
      `SELECT id, slug, name, known_for_department, popularity_score FROM people ORDER BY popularity_score DESC LIMIT 10`,
    ),
  ]);

  return {
    featured,
    trendingToday,
    popularMovies,
    popularTv,
    topRated,
    hiddenGems,
    anime,
    documentaries,
    awardWinning,
    regionalCinema,
    upcoming,
    collections,
    moods,
    popularPeople,
  };
}

export async function getTitleDetail(
  db: DbAdapter,
  slug: string,
  region = "US",
) {
  const title = await db.get<Record<string, unknown>>(
    `SELECT * FROM titles WHERE slug = ? LIMIT 1`,
    [slug],
  );
  if (!title) return null;

  const titleId = String(title.id);
  const [
    genres,
    moods,
    credits,
    seasons,
    episodes,
    availability,
    collections,
    franchises,
    reviews,
  ] = await Promise.all([
    db.all<{ id: string; slug: string; name: string }>(
      `SELECT g.id, g.slug, g.name FROM genres g JOIN title_genres tg ON tg.genre_id = g.id WHERE tg.title_id = ?`,
      [titleId],
    ),
    db.all<{ id: string; slug: string; name: string; weight: number }>(
      `SELECT m.id, m.slug, m.name, tm.weight FROM moods m JOIN title_moods tm ON tm.mood_id = m.id WHERE tm.title_id = ? ORDER BY tm.weight DESC`,
      [titleId],
    ),
    db.all<{
      person_id: string;
      slug: string;
      name: string;
      role_type: string;
      character_name: string | null;
      job_title: string | null;
      billing_order: number;
    }>(
      `SELECT p.id as person_id, p.slug, p.name, c.role_type, c.character_name, c.job_title, c.billing_order
         FROM credits c JOIN people p ON p.id = c.person_id
         WHERE c.title_id = ? ORDER BY c.role_type, c.billing_order ASC`,
      [titleId],
    ),
    db.all<{
      id: string;
      season_number: number;
      name: string;
      overview: string | null;
      air_date: string | null;
      episode_count: number;
    }>(
      `SELECT id, season_number, name, overview, air_date, episode_count FROM seasons WHERE title_id = ? ORDER BY season_number ASC`,
      [titleId],
    ),
    db.all<{
      id: string;
      season_number: number;
      episode_number: number;
      name: string;
      overview: string | null;
      air_date: string | null;
      runtime_minutes: number | null;
      vote_average: number;
    }>(
      `SELECT id, season_number, episode_number, name, overview, air_date, runtime_minutes, vote_average
         FROM episodes WHERE title_id = ? ORDER BY season_number ASC, episode_number ASC`,
      [titleId],
    ),
    db.all<{
      provider_slug: string;
      provider_name: string;
      monetization_type: string;
      deep_link: string;
      is_affiliate: number;
      verified_at: string;
    }>(
      `SELECT sp.slug as provider_slug, sp.name as provider_name, sa.monetization_type, sa.deep_link, sa.is_affiliate, sa.verified_at
         FROM streaming_availability sa
         JOIN streaming_providers sp ON sp.id = sa.provider_id
         WHERE sa.title_id = ? AND sa.country_code = ?
         ORDER BY sp.display_priority ASC`,
      [titleId, region.toUpperCase()],
    ),
    db.all<{ id: string; slug: string; title: string }>(
      `SELECT c.id, c.slug, c.title FROM collections c JOIN collection_items ci ON ci.collection_id = c.id WHERE ci.title_id = ? AND c.status = 'published'`,
      [titleId],
    ),
    db.all<{ id: string; slug: string; name: string }>(
      `SELECT f.id, f.slug, f.name FROM franchises f JOIN franchise_items fi ON fi.franchise_id = f.id WHERE fi.title_id = ?`,
      [titleId],
    ),
    db.all<{
      id: string;
      rating: number;
      headline: string | null;
      body: string;
      contains_spoilers: number;
      likes_count: number;
      created_at: string;
      username: string;
      display_name: string;
    }>(
      `SELECT r.id, r.rating, r.headline, r.body, r.contains_spoilers, r.likes_count, r.created_at, u.username, u.display_name
         FROM reviews r JOIN users u ON u.id = r.user_id
         WHERE r.title_id = ? AND r.status = 'published'
         ORDER BY r.created_at DESC LIMIT 20`,
      [titleId],
    ),
  ]);

  // Similar titles by shared genres
  const similar = await db.all<TitleCard>(
    `SELECT DISTINCT ${CARD_COLUMNS}
     FROM titles t
     JOIN title_genres tg ON tg.title_id = t.id
     WHERE tg.genre_id IN (SELECT genre_id FROM title_genres WHERE title_id = ?)
       AND t.id != ?
     ORDER BY t.popularity_score DESC
     LIMIT 6`,
    [titleId, titleId],
  );

  return {
    title,
    genres,
    moods,
    credits,
    seasons,
    episodes,
    availability,
    collections,
    franchises,
    reviews,
    similar,
  };
}

export async function getPersonDetail(db: DbAdapter, slug: string) {
  const person = await db.get<Record<string, unknown>>(
    `SELECT * FROM people WHERE slug = ? LIMIT 1`,
    [slug],
  );
  if (!person) return null;

  const filmography = await db.all<
    TitleCard & {
      role_type: string;
      character_name: string | null;
      job_title: string | null;
    }
  >(
    `SELECT ${CARD_COLUMNS}, c.role_type, c.character_name, c.job_title
     FROM credits c
     JOIN titles t ON t.id = c.title_id
     WHERE c.person_id = ?
     ORDER BY t.release_year DESC, t.popularity_score DESC`,
    [String(person.id)],
  );

  return { person, filmography };
}

export async function getCollectionDetail(db: DbAdapter, slug: string) {
  const collection = await db.get<Record<string, unknown>>(
    `SELECT * FROM collections WHERE slug = ? AND status = 'published' LIMIT 1`,
    [slug],
  );
  if (!collection) return null;

  const items = await db.all<TitleCard & { editorial_note: string | null }>(
    `SELECT ${CARD_COLUMNS}, ci.editorial_note
     FROM collection_items ci
     JOIN titles t ON t.id = ci.title_id
     WHERE ci.collection_id = ?
     ORDER BY ci.position ASC`,
    [String(collection.id)],
  );

  return { collection, items };
}
