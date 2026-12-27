import type {
  ProviderAdapter,
  ProviderPageResult,
  NormalizedTitle,
} from "../types.js";

/**
 * TMDB Provider Adapter
 * Licensing: Requires commercial TMDB license for ad-supported production use.
 * Attribution: "This product uses the TMDB API but is not endorsed or certified by TMDB."
 */
export class TmdbAdapter implements ProviderAdapter {
  readonly name = "tmdb";
  readonly requiresCommercialLicense = true;
  readonly rateLimitPerSecond = 35;

  constructor(private readonly apiKey = process.env.TMDB_API_KEY) {}

  async fetchPage(cursor?: string | null): Promise<ProviderPageResult> {
    if (!this.apiKey) {
      throw new Error(
        "TMDB_API_KEY is not configured. Obtain a commercial TMDB API key before enabling live TMDB ingestion.",
      );
    }
    const page = cursor ? Number(cursor) : 1;
    const url = `https://api.themoviedb.org/3/discover/movie?page=${page}&sort_by=popularity.desc`;
    const res = await fetch(url, {
      headers: {
        Authorization: `Bearer ${this.apiKey}`,
        Accept: "application/json",
      },
    });
    if (!res.ok) {
      throw new Error(`TMDB API error ${res.status}: ${await res.text()}`);
    }
    const data = (await res.json()) as {
      page: number;
      total_pages: number;
      results: Array<Record<string, unknown>>;
    };

    const items: NormalizedTitle[] = data.results.map((r) => {
      const id = String(r.id);
      const title = String(r.title ?? r.name ?? "Untitled");
      const releaseDate =
        typeof r.release_date === "string" ? r.release_date : undefined;
      return {
        externalId: id,
        slug: `${title
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/^-|-$/g, "")}-${id}`,
        mediaType: "movie",
        title,
        originalTitle: String(r.original_title ?? title),
        synopsis: typeof r.overview === "string" ? r.overview : undefined,
        releaseDate,
        releaseYear: releaseDate ? Number(releaseDate.slice(0, 4)) : undefined,
        originalLanguage: String(r.original_language ?? "en"),
        productionCountries: [],
        posterPath:
          typeof r.poster_path === "string"
            ? `https://image.tmdb.org/t/p/w500${r.poster_path}`
            : undefined,
        backdropPath:
          typeof r.backdrop_path === "string"
            ? `https://image.tmdb.org/t/p/w1280${r.backdrop_path}`
            : undefined,
        ratings: [
          {
            source: "TMDB",
            value: `${Number(r.vote_average ?? 0).toFixed(1)}/10`,
            normalizedScore: Number(r.vote_average ?? 0),
            voteCount: Number(r.vote_count ?? 0),
          },
        ],
        voteAverage: Number(r.vote_average ?? 0),
        voteCount: Number(r.vote_count ?? 0),
        popularityScore: Number(r.popularity ?? 0),
        externalIds: { tmdb: id },
        genres: [],
        keywords: [],
        moods: [],
        credits: [],
        provenanceSource: "tmdb",
      };
    });

    return {
      items,
      nextCursor: data.page < data.total_pages ? String(data.page + 1) : null,
      hasMore: data.page < data.total_pages,
    };
  }
}
