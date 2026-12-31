import type { Metadata } from "next";
import {
  factValue,
  formatValue,
  techCategory,
  type Product,
} from "@utilora/tech-engine";
import { absoluteUrl, OG_IMAGE } from "../seo";
import { photoPath, productPath } from "./links";

export type ProductOfferInput = {
  price: number;
  currency: string;
  url: string;
  seller?: string;
  availability?: string;
};

export type ProductAggregateOfferInput = {
  lowPrice: number;
  highPrice?: number;
  currency: string;
  offerCount: number;
};

export type ProductReviewInput = {
  author: string;
  ratingValue: number;
  bestRating?: number;
  worstRating?: number;
  reviewBody?: string;
};

export type ProductAggregateRatingInput = {
  ratingValue: number;
  ratingCount?: number;
  reviewCount?: number;
  bestRating?: number;
  worstRating?: number;
};

function validOffer(o: ProductOfferInput) {
  return (
    typeof o.price === "number" &&
    Number.isFinite(o.price) &&
    o.price >= 0 &&
    Boolean(o.currency?.trim()) &&
    Boolean(o.url?.trim())
  );
}

function validAggregateOffer(a?: ProductAggregateOfferInput | null) {
  return (
    Boolean(a) &&
    typeof a!.lowPrice === "number" &&
    Number.isFinite(a!.lowPrice) &&
    a!.lowPrice >= 0 &&
    Boolean(a!.currency?.trim()) &&
    typeof a!.offerCount === "number" &&
    a!.offerCount >= 1
  );
}

function validReview(r: ProductReviewInput) {
  const worst = r.worstRating ?? 1;
  const best = r.bestRating ?? 5;
  return (
    Boolean(r.author?.trim()) &&
    typeof r.ratingValue === "number" &&
    Number.isFinite(r.ratingValue) &&
    r.ratingValue >= worst &&
    r.ratingValue <= best
  );
}

function validAggregateRating(a?: ProductAggregateRatingInput | null) {
  if (!a) return false;
  const worst = a.worstRating ?? 1;
  const best = a.bestRating ?? 5;
  const count = (a.ratingCount ?? 0) + (a.reviewCount ?? 0);
  return (
    typeof a.ratingValue === "number" &&
    Number.isFinite(a.ratingValue) &&
    a.ratingValue >= worst &&
    a.ratingValue <= best &&
    count >= 1
  );
}

/**
 * Emits Google Product snippet JSON-LD only when at least one genuine,
 * visible qualifying property (Offer, AggregateOffer, Review, or
 * AggregateRating) is present. Specs-only pages emit WebPage instead.
 */
export function techProductJsonLd({
  product,
  offers,
  aggregateOffer,
  reviews,
  aggregateRating,
}: {
  product: Product;
  offers?: ProductOfferInput[] | null;
  aggregateOffer?: ProductAggregateOfferInput | null;
  reviews?: ProductReviewInput[] | null;
  aggregateRating?: ProductAggregateRatingInput | null;
}) {
  const c = techCategory(product.category);
  const url = absoluteUrl(productPath(product.slug));
  const image = product.photo
    ? absoluteUrl(photoPath(product.slug))
    : undefined;
  const validOffers = (offers ?? []).filter(validOffer);
  const hasAggOffer = validAggregateOffer(aggregateOffer);
  const validReviews = (reviews ?? []).filter(validReview);
  const hasAggRating = validAggregateRating(aggregateRating);
  const qualifies =
    Boolean(product.name?.trim()) &&
    (validOffers.length > 0 ||
      hasAggOffer ||
      validReviews.length > 0 ||
      hasAggRating);

  if (!qualifies) {
    return {
      "@context": "https://schema.org",
      "@type": "WebPage",
      name: `${product.name} specs`,
      url,
      mainEntityOfPage: url,
      inLanguage: "en",
      isPartOf: {
        "@type": "WebSite",
        name: "ZappyKit",
        url: absoluteUrl("/"),
      },
      ...(image ? { primaryImageOfPage: image } : {}),
    };
  }

  return {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    ...(c ? { category: c.name } : {}),
    url,
    brand: { "@type": "Brand", name: product.brand },
    ...(product.mpn?.[0] ? { mpn: product.mpn[0] } : {}),
    ...(image ? { image } : {}),
    ...(c
      ? {
          additionalProperty: c.specs.flatMap((s) => {
            const text = formatValue(s, factValue(product.specs[s.key]));
            return text
              ? [{ "@type": "PropertyValue", name: s.label, value: text }]
              : [];
          }),
        }
      : {}),
    ...(hasAggOffer
      ? {
          offers: {
            "@type": "AggregateOffer",
            lowPrice: aggregateOffer!.lowPrice,
            ...(aggregateOffer!.highPrice !== undefined
              ? { highPrice: aggregateOffer!.highPrice }
              : {}),
            priceCurrency: aggregateOffer!.currency,
            offerCount: aggregateOffer!.offerCount,
          },
        }
      : validOffers.length === 1
        ? {
            offers: {
              "@type": "Offer",
              price: validOffers[0]!.price,
              priceCurrency: validOffers[0]!.currency,
              url: validOffers[0]!.url,
              ...(validOffers[0]!.availability
                ? { availability: validOffers[0]!.availability }
                : {}),
              ...(validOffers[0]!.seller
                ? {
                    seller: {
                      "@type": "Organization",
                      name: validOffers[0]!.seller,
                    },
                  }
                : {}),
            },
          }
        : validOffers.length > 1
          ? {
              offers: validOffers.map((o) => ({
                "@type": "Offer",
                price: o.price,
                priceCurrency: o.currency,
                url: o.url,
                ...(o.availability ? { availability: o.availability } : {}),
                ...(o.seller
                  ? { seller: { "@type": "Organization", name: o.seller } }
                  : {}),
              })),
            }
          : {}),
    ...(validReviews.length > 0
      ? {
          review: validReviews.map((r) => ({
            "@type": "Review",
            author: { "@type": "Person", name: r.author },
            reviewRating: {
              "@type": "Rating",
              ratingValue: r.ratingValue,
              bestRating: r.bestRating ?? 5,
              worstRating: r.worstRating ?? 1,
            },
            ...(r.reviewBody ? { reviewBody: r.reviewBody } : {}),
          })),
        }
      : {}),
    ...(hasAggRating
      ? {
          aggregateRating: {
            "@type": "AggregateRating",
            ratingValue: aggregateRating!.ratingValue,
            ...(aggregateRating!.ratingCount !== undefined
              ? { ratingCount: aggregateRating!.ratingCount }
              : {}),
            ...(aggregateRating!.reviewCount !== undefined
              ? { reviewCount: aggregateRating!.reviewCount }
              : {}),
            bestRating: aggregateRating!.bestRating ?? 5,
            worstRating: aggregateRating!.worstRating ?? 1,
          },
        }
      : {}),
  };
}

/** One place for titles, canonical links and sharing cards. */
export function techMeta({
  title,
  description,
  path,
  index = true,
  image,
}: {
  title: string;
  description: string;
  path: string;
  index?: boolean;
  image?: string;
}): Metadata {
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: {
      title,
      description,
      url: path,
      type: "website",
      images: image ? [{ url: image }] : [OG_IMAGE],
    },
    twitter: { card: "summary_large_image", title, description },
    ...(!index && { robots: { index: false, follow: true } }),
  };
}
export const listJsonLd = (
  name: string,
  items: { name: string; url: string }[],
) => ({
  "@context": "https://schema.org",
  "@type": "ItemList",
  name,
  numberOfItems: items.length,
  itemListElement: items.map((x, i) => ({
    "@type": "ListItem",
    position: i + 1,
    name: x.name,
    url: x.url,
  })),
});
