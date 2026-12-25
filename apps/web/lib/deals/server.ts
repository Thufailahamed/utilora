import "server-only";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import type { Listing } from "./types";

type Service = { fetch(input: Request): Promise<Response> };
export function apiService(): Service | null {
  try {
    return (
      (getCloudflareContext().env as unknown as { API_SERVICE?: Service })
        .API_SERVICE ?? null
    );
  } catch {
    return null;
  }
}
export const apiBase = () =>
  (
    process.env.UTILORA_API_URL ??
    process.env.UTILORA_PLAY_API_URL ??
    process.env.NEXT_PUBLIC_API_URL ??
    "http://localhost:8787"
  ).replace(/\/$/, "");

/** Sends a request to the API through the service binding when there is one. */
export function callApi(path: string, init: RequestInit = {}) {
  const service = apiService();
  return service
    ? service.fetch(new Request(`https://utilora-api.internal${path}`, init))
    : fetch(`${apiBase()}${path}`, init);
}
export type Query = Record<string, string | string[] | undefined>;
/** Reads public deals data. `null` means the API said that it does not exist. */
export async function getDeals<T>(
  path: string,
  query: Query = {},
  revalidate = 0,
): Promise<T | null> {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query))
    if (typeof value === "string" && value) params.set(key, value);
  const response = await callApi(
    `/api/v1/deals${path}${params.size ? `?${params}` : ""}`,
    {
      signal: AbortSignal.timeout(10_000),
      ...(revalidate ? { next: { revalidate } } : { cache: "no-store" }),
    } as RequestInit,
  );
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`Deals API answered ${response.status}`);
  return (await response.json()) as T;
}

/** A few offers from each collection, for its cover. A miss leaves it plain. */
export async function getCovers(slugs: string[]) {
  const pages = await Promise.all(
    slugs.map((slug) =>
      getDeals<Listing>(
        `/collection/${encodeURIComponent(slug)}`,
        {},
        3600,
      ).catch(() => null),
    ),
  );
  return new Map(slugs.map((slug, i) => [slug, pages[i]?.items ?? []]));
}
