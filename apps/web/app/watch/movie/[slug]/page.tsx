import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTitleDetail } from "@utilora/watch-core";
import { getWatchDb } from "@/lib/watch/db";
import { TitleDetailView } from "@/components/watch/TitleDetailView";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const db = await getWatchDb();
  const detail = await getTitleDetail(db, slug);
  if (!detail) return { title: "Title Not Found" };
  return {
    title: `${detail.title.title} (${detail.title.release_year ?? "TBA"})`,
    description: String(detail.title.synopsis ?? detail.title.tagline ?? ""),
  };
}

export default async function MovieDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const db = await getWatchDb();
  const detail = await getTitleDetail(db, slug);
  if (!detail) notFound();
  return <TitleDetailView detail={detail} />;
}
