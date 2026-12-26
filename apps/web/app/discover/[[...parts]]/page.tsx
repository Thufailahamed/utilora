import { notFound } from "next/navigation";
import {
  sites,
  bySlug,
  pages,
  pathFor,
  guides,
  related,
} from "@utilora/tool-registry/discover";
import { profileFor } from "@utilora/tool-registry/discover/design";
import { JsonLd } from "@/components/seo/json-ld";
import { Breadcrumbs } from "@/components/ui/primitives";
import { AdSlot } from "@/components/ads/ad-slot";
import { Library } from "../library";
import "../style.css";
import "../look.css";
type Props = { params: Promise<{ parts?: string[] }> };
export const dynamicParams = false;
export function generateStaticParams() {
  return [
    ...Object.keys(pages).map((page) => ({
      parts: page === "home" ? [] : [page],
    })),
    ...sites.map((s) => ({ parts: ["site", s.slug] })),
  ];
}
function resolve(parts: string[] = []) {
  const page = parts[0] ?? "home";
  const site =
    page === "site" && parts.length === 2 ? bySlug.get(parts[1]!) : undefined;
  if (
    !site &&
    (parts.length > 1 || parts[0] === "home" || !Object.hasOwn(pages, page))
  )
    notFound();
  const title = site?.name ?? pages[page]!;
  const path = site
    ? pathFor(site)
    : "/discover" + (page === "home" ? "" : "/" + page);
  const index = site
    ? Boolean(guides[site.slug])
    : [
        "home",
        "categories",
        "collections",
        "inspiration",
        "interactive",
        "free",
      ].includes(page);
  return { site, page, title, path, index };
}
export async function generateMetadata({ params }: Props) {
  const { site, page, title, path, index } = resolve((await params).parts);
  return {
    title: site
      ? title + " · Website guide"
      : page === "home"
        ? "Discover useful websites and apps"
        : title + " · Discover",
    description:
      site?.description ??
      "Explore " +
        title.toLowerCase() +
        " on ZappyKit. Find websites and apps, compare features and save favorites to your browser.",
    alternates: { canonical: path },
    robots: { index, follow: true },
  };
}
export default async function Page({ params }: Props) {
  const { site, page, title, index } = resolve((await params).parts);
  return (
    <div className="discover dsn-home">
      {page !== "home" && (
        <Breadcrumbs
          items={[
            { label: "Home", href: "/" },
            { label: "Discover", href: "/discover" },
            { label: title },
          ]}
        />
      )}
      {index && (
        <JsonLd
          data={{
            "@context": "https://schema.org",
            "@type": site ? "Article" : "CollectionPage",
            name: title,
            ...(site
              ? {
                  headline: site.description,
                  citation: [...site.sources, guides[site.slug]!.source],
                }
              : {}),
          }}
        />
      )}
      <Library
        key={site?.slug ?? page}
        page={page}
        site={site}
        profile={site && profileFor(site, related(site))}
      />
      {page === "home" && (
        <AdSlot placement="category_below_content" pageType="directory" />
      )}
    </div>
  );
}
