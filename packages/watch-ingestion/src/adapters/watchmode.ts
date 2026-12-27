import type { ProviderAdapter, ProviderPageResult } from "../types.js";

/**
 * Watchmode Streaming Availability Adapter
 * Licensing: Commercial API plans permit commercial & affiliate deep-link usage.
 */
export class WatchmodeAdapter implements ProviderAdapter {
  readonly name = "watchmode";
  readonly requiresCommercialLicense = true;
  readonly rateLimitPerSecond = 5;

  constructor(private readonly apiKey = process.env.WATCHMODE_API_KEY) {}

  async fetchPage(cursor?: string | null): Promise<ProviderPageResult> {
    if (!this.apiKey) {
      throw new Error(
        "WATCHMODE_API_KEY is not configured. Add a Watchmode API key for live regional availability.",
      );
    }
    const page = cursor ? Number(cursor) : 1;
    const res = await fetch(
      `https://api.watchmode.com/v1/list-titles/?apiKey=${encodeURIComponent(this.apiKey)}&page=${page}&limit=50`,
    );
    if (!res.ok) {
      throw new Error(`Watchmode API error ${res.status}: ${await res.text()}`);
    }
    const data = (await res.json()) as {
      page: number;
      total_pages: number;
      titles: Array<Record<string, unknown>>;
    };
    return {
      items: data.titles.map((t) => ({
        externalId: String(t.id),
        slug: `${String(t.title ?? "title")
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")}-wm-${t.id}`,
        mediaType: t.type === "tv_series" ? "tv" : "movie",
        title: String(t.title ?? "Untitled"),
        originalTitle: String(t.title ?? "Untitled"),
        releaseYear: typeof t.year === "number" ? t.year : undefined,
        originalLanguage: "en",
        productionCountries: [],
        ratings: [],
        voteAverage: 0,
        voteCount: 0,
        popularityScore: 0,
        externalIds: {
          watchmode: String(t.id),
          ...(t.tmdb_id ? { tmdb: String(t.tmdb_id) } : {}),
          ...(t.imdb_id ? { imdb: String(t.imdb_id) } : {}),
        },
        genres: [],
        keywords: [],
        moods: [],
        credits: [],
        provenanceSource: "watchmode",
      })),
      nextCursor: data.page < data.total_pages ? String(data.page + 1) : null,
      hasMore: data.page < data.total_pages,
    };
  }
}
