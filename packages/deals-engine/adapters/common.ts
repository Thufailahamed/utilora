import { FetchError } from "../safe-fetch.ts";
import type { AdapterContext } from "../types.ts";

export async function getText(
  ctx: AdapterContext,
  url: string,
  maxBytes?: number,
) {
  const response = await ctx.fetch(url, { maxBytes });
  if (response.status !== 200)
    throw new FetchError("BAD_STATUS", `Source answered ${response.status}`);
  return response.text;
}
export async function getJson(
  ctx: AdapterContext,
  url: string,
  maxBytes?: number,
): Promise<unknown> {
  const text = await getText(ctx, url, maxBytes);
  try {
    return JSON.parse(text);
  } catch {
    throw new FetchError("BAD_FORMAT", "Source did not return JSON");
  }
}
export type Json = Record<string, unknown>;
export const records = (value: unknown): Json[] =>
  Array.isArray(value)
    ? value.filter((v): v is Json => typeof v === "object" && v !== null)
    : [];
export const str = (value: unknown) =>
  typeof value === "string" || typeof value === "number" ? String(value) : "";
export const texts = (value: unknown) =>
  Array.isArray(value)
    ? value.filter((v): v is string => typeof v === "string")
    : [];
/** Feed dates without a zone are read as UTC. */
export function time(value: unknown) {
  const text = str(value).trim();
  if (!text || text === "N/A") return null;
  const at = Date.parse(
    /^\d{4}-\d\d-\d\d \d\d:\d\d/.test(text)
      ? `${text.replace(" ", "T")}Z`
      : text,
  );
  return Number.isFinite(at) ? at : null;
}
export const day = (now: number) => new Date(now).toISOString().slice(0, 10);
/** Feeds of indie games include adult work, which is not listed here. */
export const ADULT =
  /\b(18\+|nsfw|hentai|porn|erotic|lewd|sexy?|sexual|nud(e|ity)|adult[- ]only|r-?18|fetish|futa|milf|bdsm|boobs?)\b/i;
