// Reads the public Tech API from the server. Pages must still work when it does
// not answer, so every reader has an honest fallback.
import "server-only";
import { callApi } from "@/lib/deals/server";

export const HOME_PARTS = [
  "categories",
  "latest",
  "compare",
  "benchmarks",
  "builder",
  "ai",
  "tools",
  "guides",
  "recent",
  "glossary",
  "newsletter",
] as const;
async function read<T>(path: string, wait: number): Promise<T | null> {
  try {
    const r = await callApi(`/api/v1/tech${path}`, {
      signal: AbortSignal.timeout(wait),
      cache: "no-store",
    });
    return r.ok ? ((await r.json()) as T) : null;
  } catch {
    return null;
  }
}
export type Settings = {
  home: string[];
  flags: { community: boolean; affiliate: boolean };
  countries: { code: string; name: string; currency: string }[];
};
export const techSettings = () => read<Settings>("/settings", 1500);
export type BrowseOffer = {
  product: string;
  category: string;
  currency: string;
  price_minor: number;
  shipping_minor: number | null;
  condition: string;
  stock: string;
  url: string;
  coupon: string | null;
  checked: number;
  merchant: string;
  affiliate: number;
  usual_minor: number | null;
};
export const techOffers = (query: Record<string, string>) =>
  read<{ offers: BrowseOffer[] }>(
    `/offers?${new URLSearchParams(query)}`,
    4000,
  );
export type SharedBuild = {
  title: string;
  parts: Record<string, { slug: string; count?: number; price?: number }[]>;
  created: number;
};
export const techBuild = (id: string) =>
  /^[0-9a-f]{16}$/.test(id)
    ? read<SharedBuild>(`/builds/${id}`, 4000)
    : Promise.resolve(null);
