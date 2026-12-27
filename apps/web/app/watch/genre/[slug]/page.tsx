import { discoverTitles } from "@utilora/watch-core";
import { getWatchDb } from "@/lib/watch/db";
import { PosterCard } from "@/components/watch/PosterCard";

export const dynamic = "force-dynamic";

export default async function GenrePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const db = await getWatchDb();
  const result = await discoverTitles(db, { genre: slug, limit: 36 });

  return (
    <div className="space-y-8">
      <div>
        <span className="text-xs font-semibold uppercase tracking-widest text-amber-400">
          Genre
        </span>
        <h1 className="mt-1 font-serif text-3xl font-bold capitalize text-white">
          {slug.replace(/-/g, " ")}
        </h1>
      </div>
      <div className="grid grid-cols-2 gap-5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
        {result.items.map((item) => (
          <PosterCard key={item.id} item={item} />
        ))}
      </div>
    </div>
  );
}
