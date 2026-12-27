import { notFound } from "next/navigation";
import { getPersonDetail } from "@utilora/watch-core";
import { getWatchDb } from "@/lib/watch/db";
import { PosterCard } from "@/components/watch/PosterCard";

export const dynamic = "force-dynamic";

export default async function PersonDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const db = await getWatchDb();
  const detail = await getPersonDetail(db, slug);
  if (!detail) notFound();

  const awards = JSON.parse(
    String(detail.person.awards_json || "[]"),
  ) as string[];

  return (
    <div className="space-y-10">
      <section className="rounded-2xl border border-white/10 bg-zinc-900/60 p-6 sm:p-10 space-y-4">
        <span className="text-xs font-semibold uppercase tracking-widest text-amber-400">
          {String(detail.person.known_for_department ?? "Film Professional")}
        </span>
        <h1 className="font-serif text-3xl font-bold text-white sm:text-5xl">
          {String(detail.person.name)}
        </h1>
        {detail.person.biography ? (
          <p className="max-w-3xl text-sm leading-relaxed text-zinc-300 sm:text-base">
            {String(detail.person.biography)}
          </p>
        ) : null}
        {awards.length > 0 ? (
          <div className="flex flex-wrap gap-2 pt-2">
            {awards.map((award) => (
              <span
                key={award}
                className="rounded-full border border-amber-400/30 bg-amber-400/10 px-3 py-1 text-xs font-medium text-amber-300"
              >
                {award}
              </span>
            ))}
          </div>
        ) : null}
      </section>

      <section className="space-y-4">
        <h2 className="text-xl font-semibold text-white">Filmography</h2>
        <div className="grid grid-cols-2 gap-5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
          {detail.filmography.map((item) => (
            <PosterCard key={`${item.id}-${item.role_type}`} item={item} />
          ))}
        </div>
      </section>
    </div>
  );
}
