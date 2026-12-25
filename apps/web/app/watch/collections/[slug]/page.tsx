import { notFound } from "next/navigation";
import { getCollectionDetail } from "@utilora/watch-core";
import { getWatchDb } from "@/lib/watch/db";
import { PosterCard } from "@/components/watch/PosterCard";

export const dynamic = "force-dynamic";

export default async function CollectionDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const db = await getWatchDb();
  const detail = await getCollectionDetail(db, slug);
  if (!detail) notFound();

  return (
    <div className="space-y-8">
      <div className="rounded-2xl border border-white/10 bg-zinc-900/60 p-6 sm:p-10">
        <span className="text-xs font-semibold uppercase tracking-widest text-amber-400">
          {String(detail.collection.collection_type)} Collection
        </span>
        <h1 className="mt-2 font-serif text-3xl font-bold text-white sm:text-4xl">
          {String(detail.collection.title)}
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-zinc-300">
          {String(detail.collection.description)}
        </p>
      </div>

      <div className="grid grid-cols-2 gap-5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
        {detail.items.map((item) => (
          <PosterCard key={item.id} item={item} />
        ))}
      </div>
    </div>
  );
}
