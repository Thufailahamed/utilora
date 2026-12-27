export type MediaType =
  | "movie"
  | "tv"
  | "miniseries"
  | "anime"
  | "documentary"
  | "animated"
  | "short"
  | "special";

export type MonetizationType =
  "subscription" | "free_with_ads" | "free" | "rent" | "buy";

export interface ExternalRating {
  source: string;
  value: string;
  normalizedScore: number; // 0-10 scale
  voteCount?: number;
}

export interface NormalizedCredit {
  personExternalId: string;
  personSlug: string;
  name: string;
  roleType: "cast" | "director" | "writer" | "producer" | "composer" | "crew";
  characterName?: string;
  jobTitle?: string;
  billingOrder: number;
  profilePath?: string;
  biography?: string;
  knownForDepartment?: string;
  popularityScore?: number;
  awards?: string[];
}

export interface NormalizedEpisode {
  seasonNumber: number;
  episodeNumber: number;
  name: string;
  overview?: string;
  airDate?: string;
  runtimeMinutes?: number;
  stillPath?: string;
  voteAverage?: number;
}

export interface NormalizedSeason {
  seasonNumber: number;
  name: string;
  overview?: string;
  airDate?: string;
  posterPath?: string;
  episodes: NormalizedEpisode[];
}

export interface NormalizedAvailability {
  countryCode: string;
  providerSlug: string;
  providerName: string;
  monetizationType: MonetizationType;
  deepLink: string;
  isAffiliate: boolean;
  verifiedAt: string;
}

export interface NormalizedTitle {
  externalId: string;
  slug: string;
  mediaType: MediaType;
  title: string;
  originalTitle: string;
  localizedTitles?: Record<string, string>;
  alternativeTitles?: string[];
  tagline?: string;
  synopsis?: string;
  releaseDate?: string;
  releaseYear?: number;
  originalLanguage: string;
  productionCountries: string[];
  runtimeMinutes?: number;
  posterPath?: string;
  backdropPath?: string;
  certification?: string;
  ratings: ExternalRating[];
  voteAverage: number;
  voteCount: number;
  popularityScore: number;
  budget?: number;
  revenue?: number;
  officialTrailerUrl?: string;
  officialWebsite?: string;
  externalIds: Record<string, string>;
  seriesStatus?:
    "returning" | "ended" | "canceled" | "in_production" | "planned";
  network?: string;
  totalSeasons?: number;
  totalEpisodes?: number;
  isAwardWinner?: boolean;
  isHiddenGem?: boolean;
  isFeatured?: boolean;
  genres: string[];
  keywords: string[];
  moods: Array<{ slug: string; weight: number }>;
  credits: NormalizedCredit[];
  seasons?: NormalizedSeason[];
  availability?: NormalizedAvailability[];
  provenanceSource: string;
}

export interface ProviderPageResult {
  items: NormalizedTitle[];
  nextCursor: string | null;
  hasMore: boolean;
}

export interface ProviderAdapter {
  readonly name: string;
  readonly requiresCommercialLicense: boolean;
  readonly rateLimitPerSecond: number;
  fetchPage(
    cursor?: string | null,
    limit?: number,
  ): Promise<ProviderPageResult>;
}
