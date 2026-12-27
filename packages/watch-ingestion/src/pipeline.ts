import crypto from "node:crypto";
import type { DbAdapter } from "@utilora/watch-db";
import type { NormalizedTitle, ProviderAdapter } from "./types.js";

export interface IngestionOptions {
  mode: "bulk" | "incremental" | "refresh" | "dry_run";
  maxPages?: number;
  pageSize?: number;
  maxRetries?: number;
}

export interface IngestionSummary {
  jobId: string;
  provider: string;
  mode: string;
  processedCount: number;
  createdCount: number;
  updatedCount: number;
  failedCount: number;
  lastCheckpoint: string | null;
}

function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

async function withRetry<T>(
  fn: () => Promise<T>,
  maxRetries = 3,
  baseDelayMs = 200,
): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      if (attempt < maxRetries) {
        const delay = baseDelayMs * Math.pow(2, attempt);
        await new Promise((r) => setTimeout(r, delay));
      }
    }
  }
  throw lastError;
}

function validateTitle(t: NormalizedTitle): string | null {
  if (!t.externalId || !t.slug || !t.title) {
    return "Missing required externalId, slug, or title";
  }
  if (t.voteAverage < 0 || t.voteAverage > 10) {
    return `Invalid voteAverage: ${t.voteAverage}`;
  }
  return null;
}

export async function runIngestionPipeline(
  db: DbAdapter,
  adapter: ProviderAdapter,
  options: IngestionOptions,
): Promise<IngestionSummary> {
  const jobId = `job_${crypto.randomUUID()}`;
  const maxPages = options.maxPages ?? 50;
  const pageSize = options.pageSize ?? 25;
  const maxRetries = options.maxRetries ?? 3;
  const minIntervalMs = Math.ceil(
    1000 / Math.max(1, adapter.rateLimitPerSecond),
  );

  await db.run(
    `INSERT INTO ingestion_jobs (id, provider, mode, status) VALUES (?, ?, ?, 'running')`,
    [jobId, adapter.name, options.mode],
  );

  let cursor: string | null = null;
  let processedCount = 0;
  let createdCount = 0;
  let updatedCount = 0;
  let failedCount = 0;

  try {
    for (let pageIndex = 0; pageIndex < maxPages; pageIndex++) {
      const pageStart = Date.now();
      const pageResult = await withRetry(
        () => adapter.fetchPage(cursor, pageSize),
        maxRetries,
      );

      for (const item of pageResult.items) {
        processedCount++;
        const validationError = validateTitle(item);
        if (validationError) {
          failedCount++;
          await db.run(
            `INSERT INTO ingestion_audit_logs (id, job_id, level, external_id, message) VALUES (?, ?, 'error', ?, ?)`,
            [
              `log_${crypto.randomUUID()}`,
              jobId,
              item.externalId,
              validationError,
            ],
          );
          continue;
        }

        if (options.mode === "dry_run") {
          await db.run(
            `INSERT INTO ingestion_audit_logs (id, job_id, level, external_id, message) VALUES (?, ?, 'info', ?, ?)`,
            [
              `log_${crypto.randomUUID()}`,
              jobId,
              item.externalId,
              `Dry-run validated: ${item.title}`,
            ],
          );
          continue;
        }

        try {
          const existing = await db.get<{ id: string }>(
            `SELECT id FROM titles WHERE (provenance_source = ? AND provenance_external_id = ?) OR slug = ? LIMIT 1`,
            [item.provenanceSource, item.externalId, item.slug],
          );

          const titleId =
            existing?.id ?? `ttl_${slugify(item.slug).slice(0, 48)}`;
          if (existing) {
            updatedCount++;
          } else {
            createdCount++;
          }

          await db.run(
            `INSERT INTO titles (
              id, slug, media_type, title, original_title, localized_titles_json, alternative_titles_json,
              tagline, synopsis, release_date, release_year, original_language, production_countries_json,
              runtime_minutes, poster_path, backdrop_path, certification, ratings_json, vote_average,
              vote_count, popularity_score, budget, revenue, official_trailer_url, official_website,
              external_ids_json, series_status, network, total_seasons, total_episodes,
              is_award_winner, is_hidden_gem, is_featured, provenance_source, provenance_external_id, last_updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))
            ON CONFLICT(id) DO UPDATE SET
              title = excluded.title,
              original_title = excluded.original_title,
              tagline = excluded.tagline,
              synopsis = excluded.synopsis,
              release_date = excluded.release_date,
              release_year = excluded.release_year,
              runtime_minutes = excluded.runtime_minutes,
              poster_path = excluded.poster_path,
              backdrop_path = excluded.backdrop_path,
              certification = excluded.certification,
              ratings_json = excluded.ratings_json,
              vote_average = excluded.vote_average,
              vote_count = excluded.vote_count,
              popularity_score = excluded.popularity_score,
              official_trailer_url = excluded.official_trailer_url,
              series_status = excluded.series_status,
              network = excluded.network,
              total_seasons = excluded.total_seasons,
              total_episodes = excluded.total_episodes,
              is_award_winner = excluded.is_award_winner,
              is_hidden_gem = excluded.is_hidden_gem,
              is_featured = excluded.is_featured,
              last_updated_at = datetime('now')`,
            [
              titleId,
              item.slug,
              item.mediaType,
              item.title,
              item.originalTitle,
              JSON.stringify(item.localizedTitles ?? {}),
              JSON.stringify(item.alternativeTitles ?? []),
              item.tagline ?? null,
              item.synopsis ?? null,
              item.releaseDate ?? null,
              item.releaseYear ?? null,
              item.originalLanguage,
              JSON.stringify(item.productionCountries),
              item.runtimeMinutes ?? null,
              item.posterPath ?? null,
              item.backdropPath ?? null,
              item.certification ?? null,
              JSON.stringify(item.ratings),
              item.voteAverage,
              item.voteCount,
              item.popularityScore,
              item.budget ?? null,
              item.revenue ?? null,
              item.officialTrailerUrl ?? null,
              item.officialWebsite ?? null,
              JSON.stringify(item.externalIds),
              item.seriesStatus ?? null,
              item.network ?? null,
              item.totalSeasons ?? null,
              item.totalEpisodes ?? null,
              item.isAwardWinner ? 1 : 0,
              item.isHiddenGem ? 1 : 0,
              item.isFeatured ? 1 : 0,
              item.provenanceSource,
              item.externalId,
            ],
          );

          // Upsert Genres
          for (const genreName of item.genres) {
            const gSlug = slugify(genreName);
            const gId = `gen_${gSlug}`;
            await db.run(
              `INSERT OR IGNORE INTO genres (id, slug, name) VALUES (?, ?, ?)`,
              [gId, gSlug, genreName],
            );
            await db.run(
              `INSERT OR IGNORE INTO title_genres (title_id, genre_id) VALUES (?, ?)`,
              [titleId, gId],
            );
          }

          // Upsert Keywords
          for (const kwName of item.keywords) {
            const kSlug = slugify(kwName);
            const kId = `kw_${kSlug}`;
            await db.run(
              `INSERT OR IGNORE INTO keywords (id, slug, name) VALUES (?, ?, ?)`,
              [kId, kSlug, kwName],
            );
            await db.run(
              `INSERT OR IGNORE INTO title_keywords (title_id, keyword_id) VALUES (?, ?)`,
              [titleId, kId],
            );
          }

          // Upsert Moods
          for (const m of item.moods) {
            const mId = `mood_${m.slug}`;
            await db.run(
              `INSERT OR IGNORE INTO moods (id, slug, name) VALUES (?, ?, ?)`,
              [
                mId,
                m.slug,
                m.slug
                  .replace(/-/g, " ")
                  .replace(/\b\w/g, (c) => c.toUpperCase()),
              ],
            );
            await db.run(
              `INSERT INTO title_moods (title_id, mood_id, weight) VALUES (?, ?, ?)
               ON CONFLICT(title_id, mood_id) DO UPDATE SET weight = excluded.weight`,
              [titleId, mId, m.weight],
            );
          }

          // Upsert People & Credits
          for (const credit of item.credits) {
            const pId = `per_${credit.personSlug}`;
            await db.run(
              `INSERT INTO people (id, slug, name, biography, profile_path, known_for_department, popularity_score, awards_json, provenance_source, last_updated_at)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))
               ON CONFLICT(id) DO UPDATE SET
                 name = excluded.name,
                 popularity_score = MAX(people.popularity_score, excluded.popularity_score),
                 last_updated_at = datetime('now')`,
              [
                pId,
                credit.personSlug,
                credit.name,
                credit.biography ?? null,
                credit.profilePath ?? null,
                credit.knownForDepartment ??
                  (credit.roleType === "cast" ? "Acting" : "Directing"),
                credit.popularityScore ?? 50,
                JSON.stringify(credit.awards ?? []),
                item.provenanceSource,
              ],
            );
            const cId = `crd_${titleId}_${pId}_${credit.roleType}_${credit.billingOrder}`;
            await db.run(
              `INSERT OR REPLACE INTO credits (id, title_id, person_id, role_type, character_name, job_title, billing_order)
               VALUES (?, ?, ?, ?, ?, ?, ?)`,
              [
                cId,
                titleId,
                pId,
                credit.roleType,
                credit.characterName ?? null,
                credit.jobTitle ?? null,
                credit.billingOrder,
              ],
            );
          }

          // Upsert Seasons & Episodes
          if (item.seasons) {
            for (const season of item.seasons) {
              const sId = `sea_${titleId}_s${season.seasonNumber}`;
              await db.run(
                `INSERT INTO seasons (id, title_id, season_number, name, overview, air_date, episode_count, poster_path)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                 ON CONFLICT(title_id, season_number) DO UPDATE SET
                   name = excluded.name,
                   episode_count = excluded.episode_count`,
                [
                  sId,
                  titleId,
                  season.seasonNumber,
                  season.name,
                  season.overview ?? null,
                  season.airDate ?? null,
                  season.episodes.length,
                  season.posterPath ?? null,
                ],
              );
              for (const ep of season.episodes) {
                const epId = `ep_${titleId}_s${ep.seasonNumber}e${ep.episodeNumber}`;
                await db.run(
                  `INSERT INTO episodes (id, season_id, title_id, season_number, episode_number, name, overview, air_date, runtime_minutes, vote_average)
                   VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                   ON CONFLICT(title_id, season_number, episode_number) DO UPDATE SET
                     name = excluded.name,
                     overview = excluded.overview,
                     air_date = excluded.air_date,
                     runtime_minutes = excluded.runtime_minutes`,
                  [
                    epId,
                    sId,
                    titleId,
                    ep.seasonNumber,
                    ep.episodeNumber,
                    ep.name,
                    ep.overview ?? null,
                    ep.airDate ?? null,
                    ep.runtimeMinutes ?? null,
                    ep.voteAverage ?? 0,
                  ],
                );
              }
            }
          }

          // Upsert Streaming Availability
          if (item.availability) {
            for (const avail of item.availability) {
              const provId = `prov_${avail.providerSlug}`;
              await db.run(
                `INSERT OR IGNORE INTO streaming_providers (id, slug, name) VALUES (?, ?, ?)`,
                [provId, avail.providerSlug, avail.providerName],
              );
              const avId = `av_${titleId}_${avail.countryCode}_${avail.providerSlug}_${avail.monetizationType}`;
              await db.run(
                `INSERT INTO streaming_availability (id, title_id, country_code, provider_id, monetization_type, deep_link, is_affiliate, provenance_source, verified_at)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                 ON CONFLICT(title_id, country_code, provider_id, monetization_type) DO UPDATE SET
                   deep_link = excluded.deep_link,
                   verified_at = excluded.verified_at`,
                [
                  avId,
                  titleId,
                  avail.countryCode,
                  provId,
                  avail.monetizationType,
                  avail.deepLink,
                  avail.isAffiliate ? 1 : 0,
                  item.provenanceSource,
                  avail.verifiedAt,
                ],
              );
            }
          }
        } catch (err) {
          failedCount++;
          await db.run(
            `INSERT INTO ingestion_audit_logs (id, job_id, level, external_id, message) VALUES (?, ?, 'error', ?, ?)`,
            [
              `log_${crypto.randomUUID()}`,
              jobId,
              item.externalId,
              err instanceof Error ? err.message : String(err),
            ],
          );
        }
      }

      cursor = pageResult.nextCursor;
      await db.run(
        `UPDATE ingestion_jobs SET checkpoint_cursor = ?, processed_count = ?, created_count = ?, updated_count = ?, failed_count = ? WHERE id = ?`,
        [
          cursor,
          processedCount,
          createdCount,
          updatedCount,
          failedCount,
          jobId,
        ],
      );

      if (!pageResult.hasMore) break;
      const elapsed = Date.now() - pageStart;
      if (elapsed < minIntervalMs && adapter.rateLimitPerSecond < 500) {
        await new Promise((r) => setTimeout(r, minIntervalMs - elapsed));
      }
    }

    await db.run(
      `UPDATE ingestion_jobs SET status = 'completed', finished_at = datetime('now') WHERE id = ?`,
      [jobId],
    );
  } catch (err) {
    await db.run(
      `UPDATE ingestion_jobs SET status = 'failed', finished_at = datetime('now') WHERE id = ?`,
      [jobId],
    );
    await db.run(
      `INSERT INTO ingestion_audit_logs (id, job_id, level, message) VALUES (?, ?, 'error', ?)`,
      [
        `log_${crypto.randomUUID()}`,
        jobId,
        err instanceof Error ? err.message : String(err),
      ],
    );
    throw err;
  }

  return {
    jobId,
    provider: adapter.name,
    mode: options.mode,
    processedCount,
    createdCount,
    updatedCount,
    failedCount,
    lastCheckpoint: cursor,
  };
}
