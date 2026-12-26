import type { Metadata } from "next";
import { notFound } from "next/navigation";
import {
  getSubcategoryRoute,
  getSubcategoryRoutes,
  subcategorySeo,
} from "@utilora/tool-registry";
import { SubcategoryPage } from "@/components/subcategory-page";
import { OG_IMAGE } from "@/lib/seo";

export const dynamicParams = false;

export function generateStaticParams() {
  return getSubcategoryRoutes().map(({ category, subcategory }) => ({
    category: category.slug,
    topic: subcategory.id,
  }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ category: string; topic: string }>;
}): Promise<Metadata> {
  const { category: categorySlug, topic } = await params;
  const route = getSubcategoryRoute(categorySlug, topic);
  if (!route) return {};
  const seo = subcategorySeo(route);
  const path = `/topics/${route.category.slug}/${route.subcategory.id}`;
  return {
    title: seo.title,
    description: seo.description,
    alternates: { canonical: path },
    openGraph: {
      title: `${seo.title} | ZappyKit`,
      description: seo.description,
      url: path,
      type: "website",
      images: [OG_IMAGE],
    },
    twitter: {
      card: "summary_large_image",
      title: `${seo.title} | ZappyKit`,
      description: seo.description,
      images: [OG_IMAGE.url],
    },
    robots: { index: true, follow: true },
  };
}

export default async function TopicPage({
  params,
}: {
  params: Promise<{ category: string; topic: string }>;
}) {
  const { category: categorySlug, topic } = await params;
  const route = getSubcategoryRoute(categorySlug, topic);
  if (!route) notFound();
  return (
    <SubcategoryPage
      category={route.category}
      subcategory={route.subcategory}
      tools={route.tools}
    />
  );
}
