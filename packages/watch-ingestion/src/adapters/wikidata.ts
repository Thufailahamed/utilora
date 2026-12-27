import type {
  ProviderAdapter,
  ProviderPageResult,
  NormalizedTitle,
  MediaType,
} from "../types.js";

export interface WikidataSliceConfig {
  label: string;
  instanceOfQid: string;
  mediaType: MediaType;
  languageQid?: string;
  defaultLanguageCode: string;
}

/**
 * Curated commercial-safe CC0 Wikidata slices covering global & regional cinema.
 */
export const WIKIDATA_SLICES: WikidataSliceConfig[] = [
  {
    label: "Feature Films (Global)",
    instanceOfQid: "Q11424",
    mediaType: "movie",
    defaultLanguageCode: "en",
  },
  {
    label: "Television Series",
    instanceOfQid: "Q5398426",
    mediaType: "tv",
    defaultLanguageCode: "en",
  },
  {
    label: "Anime Series & Films",
    instanceOfQid: "Q1107",
    mediaType: "anime",
    defaultLanguageCode: "ja",
  },
  {
    label: "Documentaries",
    instanceOfQid: "Q93204",
    mediaType: "documentary",
    defaultLanguageCode: "en",
  },
  {
    label: "Sinhala Cinema (Sri Lanka)",
    instanceOfQid: "Q11424",
    mediaType: "movie",
    languageQid: "Q13267",
    defaultLanguageCode: "si",
  },
  {
    label: "Tamil Cinema",
    instanceOfQid: "Q11424",
    mediaType: "movie",
    languageQid: "Q5885",
    defaultLanguageCode: "ta",
  },
  {
    label: "Malayalam Cinema",
    instanceOfQid: "Q11424",
    mediaType: "movie",
    languageQid: "Q36236",
    defaultLanguageCode: "ml",
  },
  {
    label: "Hindi / Bollywood Cinema",
    instanceOfQid: "Q11424",
    mediaType: "movie",
    languageQid: "Q1568",
    defaultLanguageCode: "hi",
  },
  {
    label: "Korean Cinema",
    instanceOfQid: "Q11424",
    mediaType: "movie",
    languageQid: "Q9176",
    defaultLanguageCode: "ko",
  },
  {
    label: "Japanese Cinema",
    instanceOfQid: "Q11424",
    mediaType: "movie",
    languageQid: "Q5287",
    defaultLanguageCode: "ja",
  },
  {
    label: "French / European Cinema",
    instanceOfQid: "Q11424",
    mediaType: "movie",
    languageQid: "Q150",
    defaultLanguageCode: "fr",
  },
];

const LANG_QID_TO_CODE: Record<string, string> = {
  Q1860: "en",
  Q13267: "si",
  Q5885: "ta",
  Q36236: "ml",
  Q1568: "hi",
  Q9176: "ko",
  Q5287: "ja",
  Q150: "fr",
  Q188: "de",
  Q1321: "es",
  Q652: "it",
};

function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

/**
 * Wikidata SPARQL Provider Adapter (CC0 1.0 Public Domain)
 * Commercially permitted with zero API key cost.
 */
export class WikidataAdapter implements ProviderAdapter {
  readonly name = "wikidata";
  readonly requiresCommercialLicense = false;
  readonly rateLimitPerSecond = 1;

  constructor(
    private readonly slice: WikidataSliceConfig = WIKIDATA_SLICES[0]!,
  ) {}

  async fetchPage(
    cursor?: string | null,
    limit = 50,
  ): Promise<ProviderPageResult> {
    const offset = cursor ? Number(cursor) : 0;
    const langFilter = this.slice.languageQid
      ? `?item wdt:P364 wd:${this.slice.languageQid}.`
      : "";

    const sparql = `
      SELECT ?item ?itemLabel ?itemDescription ?pubDate ?duration ?imdb ?tmdb ?lang ?countryLabel ?director ?directorLabel ?genreLabel WHERE {
        {
          SELECT DISTINCT ?item ?pubDate WHERE {
            ?item wdt:P31 wd:${this.slice.instanceOfQid};
                  wdt:P577 ?pubDate.
            ${langFilter}
            FILTER(?pubDate >= "2015-01-01"^^xsd:dateTime)
          }
          LIMIT ${Math.min(limit, 50)} OFFSET ${offset}
        }
        OPTIONAL { ?item wdt:P2047 ?duration. }
        OPTIONAL { ?item wdt:P345 ?imdb. }
        OPTIONAL { ?item wdt:P4947 ?tmdb. }
        OPTIONAL { ?item wdt:P364 ?lang. }
        OPTIONAL { ?item wdt:P495 ?country. }
        OPTIONAL { ?item wdt:P57 ?director. }
        OPTIONAL { ?item wdt:P136 ?genre. }
        SERVICE wikibase:label { bd:serviceParam wikibase:language "en,si,ta,ml,hi,ko,ja,fr". }
      }
    `;

    const url = `https://query.wikidata.org/sparql?format=json&query=${encodeURIComponent(sparql)}`;
    const res = await fetch(url, {
      signal: AbortSignal.timeout(20000),
      headers: {
        Accept: "application/sparql-results+json",
        "User-Agent":
          "UtiloraWatchBot/1.0 (https://utilora.dev; commercial-safe-cc0-ingestion)",
      },
    });
    if (!res.ok) {
      throw new Error(
        `Wikidata SPARQL error ${res.status}: ${await res.text()}`,
      );
    }

    const data = (await res.json()) as {
      results: { bindings: Array<Record<string, { value: string }>> };
    };

    // Group rows by QID because OPTIONAL joins (genres/directors) can produce multiple rows per item
    const byQid = new Map<string, NormalizedTitle>();

    for (const b of data.results.bindings) {
      const qid = b.item?.value.split("/").pop();
      if (!qid) continue;
      const rawTitle = b.itemLabel?.value ?? qid;
      // Skip unresolved QIDs without human-readable labels
      if (/^Q\d+$/.test(rawTitle)) continue;

      let existing = byQid.get(qid);
      if (!existing) {
        const pubDate = b.pubDate?.value.slice(0, 10);
        const yearNum = pubDate ? Number(pubDate.slice(0, 4)) : undefined;
        const runtime = b.duration?.value
          ? Math.round(Number(b.duration.value))
          : undefined;
        const langQid = b.lang?.value.split("/").pop();
        const langCode =
          (langQid && LANG_QID_TO_CODE[langQid]) ??
          this.slice.defaultLanguageCode;
        const imdb = b.imdb?.value;
        const tmdb = b.tmdb?.value;
        const baseSlug = slugify(rawTitle) || qid.toLowerCase();
        const slug = `${baseSlug}-${qid.toLowerCase()}`;

        existing = {
          externalId: qid,
          slug,
          mediaType: this.slice.mediaType,
          title: rawTitle,
          originalTitle: rawTitle,
          synopsis: b.itemDescription?.value,
          releaseDate:
            pubDate && /^\d{4}-\d{2}-\d{2}$/.test(pubDate)
              ? pubDate
              : undefined,
          releaseYear:
            yearNum && yearNum > 1880 && yearNum <= 2035 ? yearNum : undefined,
          originalLanguage: langCode,
          productionCountries: b.countryLabel?.value
            ? [b.countryLabel.value.slice(0, 2).toUpperCase()]
            : [],
          runtimeMinutes:
            runtime && runtime > 0 && runtime < 1000 ? runtime : undefined,
          posterPath: `/api/artwork/poster/${slug}`,
          backdropPath: `/api/artwork/backdrop/${slug}`,
          ratings: [],
          voteAverage: 0,
          voteCount: 0,
          popularityScore:
            (yearNum ? Math.max(10, (yearNum - 1950) * 0.8) : 30) +
            (imdb ? 15 : 0),
          externalIds: {
            wikidata: qid,
            ...(imdb ? { imdb } : {}),
            ...(tmdb ? { tmdb } : {}),
          },
          genres: [],
          keywords: [],
          moods: [],
          credits: [],
          provenanceSource: "wikidata",
        };
        byQid.set(qid, existing);
      }

      const genreName = b.genreLabel?.value;
      if (
        genreName &&
        !/^Q\d+$/.test(genreName) &&
        !existing.genres.includes(genreName)
      ) {
        existing.genres.push(genreName.replace(/\s+film$/i, "").trim());
      }

      const dirQid = b.director?.value.split("/").pop();
      const dirName = b.directorLabel?.value;
      if (
        dirQid &&
        dirName &&
        !/^Q\d+$/.test(dirName) &&
        !existing.credits.some((c) => c.personExternalId === dirQid)
      ) {
        existing.credits.push({
          personExternalId: dirQid,
          personSlug: `${slugify(dirName) || dirQid.toLowerCase()}-${dirQid.toLowerCase()}`,
          name: dirName,
          roleType: "director",
          jobTitle: "Director",
          billingOrder: existing.credits.length + 1,
          knownForDepartment: "Directing",
          popularityScore: 60,
        });
      }
    }

    const items = Array.from(byQid.values());
    const hasMore = items.length > 0;

    return {
      items,
      nextCursor: hasMore ? String(offset + Math.min(limit, 50)) : null,
      hasMore,
    };
  }
}
