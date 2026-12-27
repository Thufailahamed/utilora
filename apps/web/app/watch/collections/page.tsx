import Link from "next/link";
import type { Metadata } from "next";
import { getWatchDb } from "@/lib/watch/db";

export const metadata: Metadata = {
  title: "Editorial Collections",
  description:
    "Curated cinema collections, regional spotlights, and dynamic watchlists.",
};

export const dynamic = "force-dynamic";

export default async function CollectionsPage() {
  const db = await getWatchDb();
  const collections = await db.all<{
    id: string;
    slug: string;
    title: string;
    description: string;
    collection_type: string;
  }>(
    `SELECT id, slug, title, description, collection_type FROM collections WHERE status = 'published' ORDER BY display_order ASC`,
  );

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-serif text-3xl font-bold text-white">
          Editorial Collections
        </h1>
        <p className="mt-1 text-sm text-zinc-400">
          Curated guides across psychological thrillers, regional cinema, anime,
          and quick watches.
        </p>
      </div>

      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {collections.map((col) => (
          <Link
            key={col.id}
            href={`/watch/collections/${col.slug}`}
            className="group flex flex-col justify-between rounded-xl border border-white/10 bg-zinc-900/60 p-6 transition hover:border-amber-400/40"
          >
            <div>
              <span className="text-[10px] font-semibold uppercase tracking-widest text-amber-400">
                {col.collection_type}
              </span>
              <h2 className="mt-2 text-lg font-semibold text-white group-hover:text-amber-300">
                {col.title}
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-zinc-400">
                {col.description}
              </p>
            </div>
            <span className="mt-5 text-xs font-semibold text-amber-400">
              Explore collection →
            </span>
          </Link>
        ))}
      </div>
    </div>
  );
}
