import type {
  ProviderAdapter,
  ProviderPageResult,
  NormalizedTitle,
} from "../types.js";

/**
 * TVmaze Provider Adapter
 * Licensing: Free tier is CC BY-SA 4.0 (requires attribution); commercial license available.
 * Rate limit: 20 calls per 10 seconds per IP.
 */
export class TvmazeAdapter implements ProviderAdapter {
  readonly name = "tvmaze";
  readonly requiresCommercialLicense = true;
  readonly rateLimitPerSecond = 2;

  async fetchPage(cursor?: string | null): Promise<ProviderPageResult> {
    const page = cursor ? Number(cursor) : 0;
    const res = await fetch(`https://api.tvmaze.com/shows?page=${page}`);
    if (res.status === 404) {
      return { items: [], nextCursor: null, hasMore: false };
    }
    if (!res.ok) {
      throw new Error(`TVmaze API error ${res.status}: ${await res.text()}`);
    }
    const shows = (await res.json()) as Array<Record<string, unknown>>;
    const items: NormalizedTitle[] = shows.map((s) => {
      const id = String(s.id);
      const name = String(s.name ?? "Untitled");
      const premiered =
        typeof s.premiered === "string" ? s.premiered : undefined;
      const ratingObj = s.rating as { average?: number | null } | undefined;
      const score = Number(ratingObj?.average ?? 0);
      return {
        externalId: id,
        slug: `${name
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/^-|-$/g, "")}-tv-${id}`,
        mediaType: "tv",
        title: name,
        originalTitle: name,
        synopsis:
          typeof s.summary === "string"
            ? s.summary.replace(/<[^>]+>/g, "")
            : undefined,
        releaseDate: premiered,
        releaseYear: premiered ? Number(premiered.slice(0, 4)) : undefined,
        originalLanguage:
          typeof s.language === "string"
            ? s.language.slice(0, 2).toLowerCase()
            : "en",
        productionCountries: [],
        runtimeMinutes:
          typeof s.averageRuntime === "number" ? s.averageRuntime : undefined,
        ratings:
          score > 0
            ? [
                {
                  source: "TVmaze",
                  value: `${score}/10`,
                  normalizedScore: score,
                },
              ]
            : [],
        voteAverage: score,
        voteCount: 0,
        popularityScore: Number(s.weight ?? 0),
        officialWebsite:
          typeof s.officialSite === "string" ? s.officialSite : undefined,
        externalIds: { tvmaze: id },
        seriesStatus:
          s.status === "Ended"
            ? "ended"
            : s.status === "Running"
              ? "returning"
              : "planned",
        genres: Array.isArray(s.genres) ? s.genres.map((g) => String(g)) : [],
        keywords: [],
        moods: [],
        credits: [],
        provenanceSource: "tvmaze",
      };
    });

    return {
      items,
      nextCursor: items.length > 0 ? String(page + 1) : null,
      hasMore: items.length > 0,
    };
  }
}
