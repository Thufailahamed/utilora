import { FetchError } from "../safe-fetch.ts";
import type { Adapter, RawOffer } from "../types.ts";
import { getText, records, str, time, type Json } from "./common.ts";
import { blocks, field } from "./xml.ts";

/** RFC 4180 CSV with a header row. */
export function parseCsv(text: string, maxRows = 5000): Json[] {
  const rows: string[][] = [[]];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]!;
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') cell += text[++i];
      else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"' && cell === "") quoted = true;
    else if (ch === "," || ch === "\n") {
      rows.at(-1)!.push(cell.replace(/\r$/, ""));
      cell = "";
      if (ch === "\n") {
        if (rows.length > maxRows) break;
        rows.push([]);
      }
    } else cell += ch;
  }
  rows.at(-1)!.push(cell.replace(/\r$/, ""));
  const [head = [], ...body] = rows;
  return body
    .filter((row) => row.some(Boolean))
    .slice(0, maxRows)
    .map((row) =>
      Object.fromEntries(
        head.map((name, i) => [
          name.trim().replace(/^\ufeff/, ""),
          row[i] ?? "",
        ]),
      ),
    );
}
const truth = (value: unknown) =>
  /^(1|true|yes)$/i.test(str(value)) || value === true
    ? true
    : /^(0|false|no)$/i.test(str(value)) || value === false
      ? false
      : null;
const list = (value: unknown) =>
  (Array.isArray(value) ? value.map(str) : str(value).split(/[|;]/))
    .map((v) => v.trim())
    .filter(Boolean);
/** One row from a file or partner feed. Missing columns stay unknown. */
export function rowToOffer(
  row: Json,
  map: Record<string, string> = {},
  needsReview = true,
): RawOffer | null {
  const get = (name: string) => row[map[name] ?? name];
  const url = str(get("url"));
  const title = str(get("title"));
  const merchant = str(get("merchant"));
  if (!url || !title || !merchant) return null;
  return {
    externalId: str(get("id")) || url,
    title,
    merchant: { name: merchant, url: str(get("merchant_url")) || null },
    brand: str(get("brand")) || null,
    url,
    sourceUrl: str(get("source_url")) || url,
    summary: str(get("summary")) || null,
    body: str(get("body")) || null,
    category: str(get("category")) || null,
    type: (str(get("type")) || null) as RawOffer["type"],
    tags: list(get("tags")),
    image: str(get("image")) || null,
    imageRights: str(get("image_rights")) || null,
    price: str(get("price")) || null,
    originalPrice: str(get("original")) || null,
    currency: str(get("currency")).toUpperCase() || null,
    discountPct: Number(str(get("discount"))) || null,
    coupon: str(get("coupon")) || null,
    countries: list(get("countries")).map((v) => v.toUpperCase()),
    starts: time(get("starts")),
    expires: time(get("expires")),
    cardRequired: truth(get("card_required")),
    subscriptionRequired: truth(get("subscription_required")),
    permanent: truth(get("permanent")),
    student: truth(get("student")) ?? false,
    startup: truth(get("startup")) ?? false,
    eligibility: str(get("eligibility")) || null,
    redemption: str(get("redemption")) || null,
    terms: str(get("terms")) || null,
    evidence: {
      method: "feed",
      text: "Listed in the feed or file supplied for this source.",
      url: str(get("source_url")) || url,
    },
    verification: "source_checked",
    needsReview,
  };
}
export function parseRows(text: string, format: string): Json[] {
  if (format === "csv") return parseCsv(text);
  if (format === "json") {
    const data = JSON.parse(text) as unknown;
    return records(
      Array.isArray(data)
        ? data
        : ((data as Json).offers ?? (data as Json).items),
    ).slice(0, 5000);
  }
  return blocks(text, "item")
    .slice(0, 1000)
    .map((item) => ({
      id: field(item, "guid"),
      title: field(item, "title"),
      url: field(item, "link"),
      summary: field(item, "description"),
      starts: field(item, "pubDate"),
      merchant: field(item, "merchant"),
      price: field(item, "price"),
      currency: field(item, "currency"),
      coupon: field(item, "coupon"),
      expires: field(item, "expires"),
    }));
}
/** RSS, CSV or JSON from a partner. The address can hold a key, so it is a secret. */
export const feed: Adapter = async (ctx) => {
  const url = str(ctx.config.url) || ctx.secrets[str(ctx.config.secret)];
  if (!url)
    throw new FetchError(
      "NOT_CONFIGURED",
      `Set the secret ${str(ctx.config.secret)} first`,
    );
  const text = await getText(ctx, url, 20_000_000);
  const start = Number(ctx.cursor ?? 0);
  let rows: Json[];
  try {
    rows = parseRows(text, str(ctx.config.format) || "rss");
  } catch {
    throw new FetchError("BAD_FORMAT", "The feed could not be read");
  }
  const map = (ctx.config.map ?? {}) as Record<string, string>;
  const defaults = ctx.config.merchant ? { merchant: ctx.config.merchant } : {};
  const part = rows.slice(start, start + 200);
  const offers = part.flatMap((row) => {
    const offer = rowToOffer(
      { ...row, ...(row.merchant ? {} : defaults) },
      map,
      ctx.config.trusted !== true,
    );
    return offer ? [offer] : [];
  });
  return {
    offers,
    cursor: start + 200 < rows.length ? String(start + 200) : null,
  };
};
