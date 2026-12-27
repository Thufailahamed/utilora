import type { ProviderAdapter, ProviderPageResult } from "../types.js";
import { DEV_FIXTURE_TITLES } from "../fixtures/catalog.js";

/**
 * Development Fixture Adapter
 * Clearly labeled `dev_fixture` provenance for local development and automated tests
 * when commercial API credentials are not configured.
 */
export class DevFixtureAdapter implements ProviderAdapter {
  readonly name = "dev_fixture";
  readonly requiresCommercialLicense = false;
  readonly rateLimitPerSecond = 1000;

  async fetchPage(
    cursor?: string | null,
    limit = 25,
  ): Promise<ProviderPageResult> {
    const offset = cursor ? Number(cursor) : 0;
    const slice = DEV_FIXTURE_TITLES.slice(offset, offset + limit);
    const nextOffset = offset + slice.length;
    const hasMore = nextOffset < DEV_FIXTURE_TITLES.length;

    return {
      items: slice,
      nextCursor: hasMore ? String(nextOffset) : null,
      hasMore,
    };
  }
}
