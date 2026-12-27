import type { ProviderAdapter, ProviderPageResult } from "../types.js";

/**
 * OMDb Provider Adapter
 * Licensing: Commercial use requires paid/Patreon commercial tier.
 */
export class OmdbAdapter implements ProviderAdapter {
  readonly name = "omdb";
  readonly requiresCommercialLicense = true;
  readonly rateLimitPerSecond = 10;

  constructor(private readonly apiKey = process.env.OMDB_API_KEY) {}

  async fetchPage(): Promise<ProviderPageResult> {
    if (!this.apiKey) {
      throw new Error(
        "OMDB_API_KEY is not configured. Configure a commercial OMDb API key.",
      );
    }
    return { items: [], nextCursor: null, hasMore: false };
  }
}
