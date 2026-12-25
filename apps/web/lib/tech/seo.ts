import type { Metadata } from "next";
import { OG_IMAGE } from "@/lib/seo";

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
