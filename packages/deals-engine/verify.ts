import { canonicalUrl, isPublicHost, rootDomain } from "./normalize.ts";
import type { Availability, DealState } from "./types.ts";

const SHORTENERS =
  /^(bit\.ly|tinyurl\.com|t\.co|goo\.gl|is\.gd|ow\.ly|cutt\.ly|rb\.gy|shorturl\.at|rebrand\.ly|t\.ly|buff\.ly)$/;
const RISKY_TLD = /\.(zip|mov|tk|ml|ga|cf|gq|top|click|cam|rest|icu|sbs|cfd)$/;
const BRANDS =
  /(amazon|paypal|apple|microsoft|google|netflix|steam|spotify|adobe|nike|samsung|ebay|walmart)/;

/** Reasons a person should look before a link is shown. Empty means none found. */
export function linkFlags(value: string) {
  const flags: string[] = [];
  const url = canonicalUrl(value);
  if (!url) return ["not a public web address"];
  const { hostname, protocol } = new URL(url);
  const domain = rootDomain(url) ?? hostname;
  if (protocol !== "https:") flags.push("not encrypted (http)");
  if (SHORTENERS.test(domain)) flags.push("hides its destination");
  if (hostname.includes("xn--"))
    flags.push("look-alike characters in the name");
  if (RISKY_TLD.test(hostname))
    flags.push("domain ending often used for abuse");
  const label = domain.split(".")[0] ?? "";
  const brand = BRANDS.exec(label)?.[1];
  if (brand && label !== brand)
    flags.push(`uses the name “${brand}” in another domain`);
  if ((label.match(/-/g) ?? []).length >= 3)
    flags.push("unusual number of hyphens");
  return flags;
}
/** Problems with a price claim. Any entry blocks automatic publication. */
export function priceFlags(o: {
  original: number | null;
  price: number | null;
  pct: number | null;
}) {
  const flags: string[] = [];
  if (o.original !== null && o.price !== null) {
    if (o.price > o.original) flags.push("sale price is above the list price");
    const real = o.original ? (1 - o.price / o.original) * 100 : 0;
    if (o.pct !== null && Math.abs(real - o.pct) > 3)
      flags.push("stated discount does not match the prices");
  }
  if (o.pct !== null && o.pct > 99 && (o.price ?? 0) > 0)
    flags.push("implausible discount");
  return flags;
}
export function lifecycle(
  d: { state: DealState; expires: number | null; last_seen: number },
  ttlHours: number | null,
  now: number,
): { state: DealState; reason: string | null } {
  if (d.state !== "published") return { state: d.state, reason: null };
  if (d.expires !== null && d.expires <= now)
    return { state: "expired", reason: "The end date has passed." };
  if (ttlHours && now - d.last_seen > ttlHours * 3_600_000)
    return {
      state: "expired",
      reason: "The source has not listed this offer recently.",
    };
  return { state: "published", reason: null };
}
/** Unknown availability is never reported as available. */
export function availableIn(
  d: { availability: Availability; countries: string[]; excluded: string[] },
  country: string,
): "yes" | "no" | "unknown" {
  if (d.excluded.includes(country)) return "no";
  if (d.availability === "global") return "yes";
  if (d.availability === "countries")
    return d.countries.includes(country) ? "yes" : "no";
  return "unknown";
}
export function sameSite(a: string, b: string) {
  const [x, y] = [rootDomain(a), rootDomain(b)];
  return Boolean(x && x === y);
}
export { isPublicHost };
