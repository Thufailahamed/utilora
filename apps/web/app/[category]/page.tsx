import type { Metadata } from "next";
import { notFound } from "next/navigation";
import {
  categorySeo,
  getCategory,
  productCategories,
  type CategoryDefinition,
} from "@utilora/tool-registry";
import { CategoryPage } from "@/components/category-page";
import { OG_IMAGE } from "@/lib/seo";

export const dynamicParams = false;

export function generateStaticParams() {
  return productCategories
    .filter(
      (category) => category.id !== "explore" && category.id !== "templates",
    )
    .map((category) => ({ category: category.slug }));
}

function resolveCategory(slug: string): CategoryDefinition | undefined {
  const category = getCategory(slug);
  if (!category || category.group === "internal" || category.id === "explore")
    return undefined;
  return category;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ category: string }>;
}): Promise<Metadata> {
  const { category: slug } = await params;
  const category = resolveCategory(slug);
  if (!category) return {};
  const seo = categorySeo(category);
  const title = seo.title;
  return {
    title,
    description: seo.description,
    alternates: { canonical: `/${category.slug}` },
    openGraph: {
      title,
      description: category.summary,
      url: `/${category.slug}`,
      type: "website",
      images: [OG_IMAGE],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description: category.summary,
      images: [OG_IMAGE.url],
    },
    robots: category.published
      ? { index: true, follow: true }
      : { index: false, follow: true },
  };
}

export default async function Page({
  params,
}: {
  params: Promise<{ category: string }>;
}) {
  const { category: slug } = await params;
  const category = resolveCategory(slug);
  if (!category) notFound();
  return <CategoryPage category={category} />;
}
