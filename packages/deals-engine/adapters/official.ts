import { OFFICIAL_OFFERS, type OfficialOffer } from "../data/official.ts";
import { plainText } from "../normalize.ts";
import type { Adapter, RawOffer } from "../types.ts";
import { day } from "./common.ts";

export const pageText = (html: string) =>
  plainText(html, 600_000).replace(/\s+/g, " ");
const byUrl = new Map<string, OfficialOffer[]>();
for (const o of OFFICIAL_OFFERS)
  byUrl.set(o.url, [...(byUrl.get(o.url) ?? []), o]);
const urls = [...byUrl.keys()];
const PER_PAGE = 6;

export function officialOffer(
  o: OfficialOffer,
  quote: string,
  now: number,
): RawOffer {
  return {
    externalId: o.id,
    title: o.title,
    merchant: {
      name: o.merchant,
      // A maker's page on GitHub does not make GitHub the maker's site.
      url:
        /(^|\.)github\.com$/.test(new URL(o.url).hostname) &&
        !o.merchant.startsWith("GitHub")
          ? null
          : new URL(o.url).origin,
    },
    url: o.url,
    sourceUrl: o.url,
    summary: o.summary,
    type: o.type,
    category: o.category,
    tags: o.tags,
    price: o.price,
    originalPrice: o.original,
    currency: o.currency,
    coupon: o.coupon,
    discountPct: o.pct,
    priceEvidence: o.original
      ? `Both prices were shown on the merchant's page on ${day(now)}.`
      : null,
    countries: o.countries,
    expires: o.expires ? Date.parse(o.expires) : null,
    permanent: o.permanent,
    cardRequired: o.card,
    subscriptionRequired: o.subscription,
    autoRenews: o.renews,
    student: o.student,
    startup: o.startup,
    eligibility: o.eligibility,
    terms: o.terms,
    redemption: o.redeem,
    popularity: 0.6,
    evidence: {
      method: "merchant_page",
      text: `The merchant's page says: “${quote}”`,
      url: o.url,
    },
    verification: "merchant_confirmed",
  };
}
/** Opens each offer page again and looks for the sentence the offer rests on. */
export const official: Adapter = async (ctx) => {
  const start = Number(ctx.cursor ?? 0);
  const offers: RawOffer[] = [];
  const skipped: { externalId: string; reason: string; review?: boolean }[] =
    [];
  await Promise.all(
    urls.slice(start, start + PER_PAGE).map(async (url) => {
      let text: string | null = null;
      let reason = "";
      try {
        const page = await ctx.fetch(url, {
          maxBytes: 8_000_000,
          timeoutMs: 20_000,
        });
        if (page.status === 200) text = pageText(page.text);
        else reason = `The page answered ${page.status}.`;
      } catch (error) {
        reason =
          error instanceof Error
            ? error.message
            : "The page could not be read.";
      }
      for (const o of byUrl.get(url)!) {
        const found = text === null ? null : new RegExp(o.proof).exec(text);
        if (found)
          offers.push(officialOffer(o, found[0].slice(0, 140), ctx.now));
        else
          skipped.push({
            externalId: o.id,
            reason:
              reason ||
              "The wording this offer rests on is no longer on the page.",
            // A blocked page proves nothing, so only missing wording asks for a review.
            review: text !== null,
          });
      }
    }),
  );
  const next = start + PER_PAGE;
  return { offers, skipped, cursor: next < urls.length ? String(next) : null };
};
