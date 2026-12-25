import type { RawOffer } from "./types.ts";

const ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
  ndash: "–",
  mdash: "—",
  rsquo: "’",
  lsquo: "‘",
  ldquo: "“",
  rdquo: "”",
  hellip: "…",
};
export function decodeEntities(text: string) {
  return text.replace(
    /&(#x[0-9a-f]+|#\d+|[a-z]+);/gi,
    (whole, name: string) => {
      if (name[0] === "#") {
        const code =
          name[1]?.toLowerCase() === "x"
            ? parseInt(name.slice(2), 16)
            : Number(name.slice(1));
        return code > 31 && code < 0x110000 ? String.fromCodePoint(code) : " ";
      }
      return ENTITIES[name.toLowerCase()] ?? whole;
    },
  );
}
/** Untrusted text or HTML to one plain-text paragraph per block. */
export function plainText(value: unknown, max = 4000) {
  const decoded = decodeEntities(String(value ?? "").slice(0, max * 6));
  const text = decodeEntities(
    decoded
      .replace(/<(script|style|iframe|object)\b[\s\S]*?<\/\1\s*>/gi, " ")
      .replace(/<\/(p|div|li|h\d|tr)\s*>|<br\s*\/?>/gi, "\n")
      .replace(/<!--[\s\S]*?-->|<\/?[a-z][^>]*>/gi, " "),
  )
    // Control and bidirectional override characters can disguise text.
    .replace(
      /[\u0000-\u0009\u000b-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g,
      " ",
    )
    .split("\n")
    .map((line) => line.replace(/\s+/g, " ").trim())
    .filter(Boolean)
    .join("\n");
  return clip(text, max);
}
export function clip(text: string, max: number) {
  if (text.length <= max) return text;
  const cut = text.slice(0, max - 1);
  return `${cut.slice(0, Math.max(cut.lastIndexOf(" "), max * 0.6)).replace(/[\s,;:.–—-]+$/, "")}…`;
}
export function firstSentence(text: string, max = 180) {
  const line = text.split("\n")[0] ?? "";
  const end = line.search(/[.!?]["”’)]?\s+[\p{Lu}“"]/u);
  return clip(end > 40 ? line.slice(0, end + 1) : line, max);
}
export function slugify(text: string, max = 70) {
  const slug = text
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/['’]/g, "")
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  if (slug.length <= max) return slug;
  const cut = slug.slice(0, max);
  return cut.slice(0, Math.max(cut.lastIndexOf("-"), 20)).replace(/-+$/, "");
}

const NO_DECIMALS = new Set(["JPY", "KRW", "VND", "CLP", "ISK", "HUF", "UGX"]);
/** HUF, ISK are written without decimals in shops, but D1 always holds ISO minor units. */
export function minorDigits(currency: string) {
  return NO_DECIMALS.has(currency) && !["HUF", "ISK"].includes(currency)
    ? 0
    : ["KWD", "BHD", "OMR", "JOD", "TND"].includes(currency)
      ? 3
      : 2;
}
/** Exact decimal string to minor units. Returns null for anything unclear. */
export function toMinor(
  value: string | number | null | undefined,
  currency: string,
) {
  if (value === null || value === undefined || value === "") return null;
  const text = String(value).trim();
  const match = /^(\d{1,12})(?:\.(\d+))?$/.exec(text);
  if (!match) return null;
  const digits = minorDigits(currency);
  const fraction = (match[2] ?? "").padEnd(digits + 1, "0");
  const minor =
    Number(match[1]) * 10 ** digits +
    Number(fraction.slice(0, digits) || 0) +
    (Number(fraction[digits]) >= 5 ? 1 : 0);
  return Number.isSafeInteger(minor) ? minor : null;
}
const SYMBOLS: [RegExp, string][] = [
  [/US\$|USD/i, "USD"],
  [/CA\$|C\$|CAD/i, "CAD"],
  [/A\$|AU\$|AUD/i, "AUD"],
  [/S\$|SGD/i, "SGD"],
  [/£|GBP/i, "GBP"],
  [/€|EUR/i, "EUR"],
  [/₹|INR/i, "INR"],
  [/LKR/i, "LKR"],
  [/\$/, "USD"],
];
/** "$11.99", "US$ 5", "£3.50". A bare "$" is only read as USD when allowed. */
export function parsePrice(text: string, bareDollarIsUsd = false) {
  const amount = /(\d{1,3}(?:,\d{3})+|\d+)(?:\.(\d{1,2}))?/.exec(text);
  if (!amount) return null;
  for (const [pattern, currency] of SYMBOLS) {
    if (!pattern.test(text)) continue;
    if (pattern.source === "\\$" && !bareDollarIsUsd) return null;
    return {
      amount: `${amount[1]!.replaceAll(",", "")}${amount[2] ? `.${amount[2]}` : ""}`,
      currency,
    };
  }
  return null;
}

const TRACKING =
  /^(utm_.+|gclid|fbclid|msclkid|mc_[ce]id|igshid|ref_src|wt\.mc_id|yclid|_ga)$/i;
/** Stable form of a public http(s) address, or null. */
export function canonicalUrl(value: unknown): string | null {
  if (typeof value !== "string" || value.length > 2000) return null;
  let url: URL;
  try {
    url = new URL(value.trim());
  } catch {
    return null;
  }
  if (!/^https?:$/.test(url.protocol) || url.username || url.password)
    return null;
  if (!isPublicHost(url.hostname)) return null;
  url.hash = "";
  for (const key of [...url.searchParams.keys()])
    if (TRACKING.test(key)) url.searchParams.delete(key);
  return url.href;
}
/** Rejects addresses and names that can only be reached inside a network. */
export function isPublicHost(hostname: string) {
  const host = hostname.toLowerCase().replace(/\.$/, "");
  // Literal addresses are never needed for a shop, so none are accepted.
  if (host.startsWith("[") || host.includes(":")) return false;
  if (/^[\d.]+$/.test(host) || /^0x/i.test(host)) return false;
  if (!host.includes(".")) return false;
  return !/(^|\.)(localhost|local|internal|intranet|lan|home|corp|private|test|example|invalid|onion|arpa)$/.test(
    host,
  );
}
const TWO_PART = /^(co|com|org|net|ac|gov|edu|or|ne)\.[a-z]{2}$/;
export function rootDomain(value: string | null | undefined) {
  if (!value) return null;
  try {
    const host = new URL(value).hostname.toLowerCase().replace(/^www\./, "");
    const parts = host.split(".");
    const tail = parts.slice(-2).join(".");
    return TWO_PART.test(tail) ? parts.slice(-3).join(".") : tail;
  } catch {
    return null;
  }
}
/** Lower-case words without edition noise, for matching the same item twice. */
export function titleKey(title: string) {
  return title
    .normalize("NFKD")
    .replace(/[\u0300-\u036f™®©]/g, "")
    .toLowerCase()
    .replace(/\((pc|steam|epic games?|gog|itch\.io|mobile|android|ios)\)/g, " ")
    .replace(/\b(giveaway|free download|steam key|key giveaway|pc)\b/g, " ")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}
export async function digest(text: string, length = 16) {
  const bytes = new Uint8Array(
    await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)),
  );
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0"))
    .join("")
    .slice(0, length);
}
export const cleanTag = (tag: string) =>
  plainText(tag, 40)
    .toLowerCase()
    .replace(/[^\p{L}\p{N}+#. -]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim();

/** A factual sentence built only from the record's own fields. */
export function factualSummary(o: RawOffer) {
  const given = o.summary ? firstSentence(plainText(o.summary, 600)) : "";
  if (given.length >= 24) return given;
  const where = `at ${plainText(o.merchant.name, 60)}`;
  if (Number(o.price) === 0)
    return `${plainText(o.title, 110)}, free ${where}.`;
  if (o.discountPct)
    return `${plainText(o.title, 110)}, ${Math.round(o.discountPct)}% off ${where}.`;
  return `${plainText(o.title, 120)} ${where}.`;
}
