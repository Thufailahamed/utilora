import Link from "next/link";
import type { Metadata } from "next";
import { Calendar } from "lucide-react";
import { getWatchDb } from "@/lib/watch/db";
import { titleHref } from "@/components/watch/PosterCard";

export const metadata: Metadata = {
  title: "Upcoming Entertainment Calendar",
  description: "Confirmed upcoming movies, new TV seasons, and anime releases.",
};

export const dynamic = "force-dynamic";

export default async function UpcomingPage() {
  const db = await getWatchDb();
  const [titles, episodes] = await Promise.all([
    db.all<{
      id: string;
      slug: string;
      title: string;
      media_type: string;
      release_date: string | null;
      release_year: number | null;
      tagline: string | null;
    }>(
      `SELECT id, slug, title, media_type, release_date, release_year, tagline
       FROM titles
       WHERE release_date >= date('now') OR release_year >= 2027
       ORDER BY release_date ASC`,
    ),
    db.all<{
      id: string;
      title_slug: string;
      show_title: string;
      season_number: number;
      episode_number: number;
      name: string;
      air_date: string | null;
    }>(
      `SELECT e.id, t.slug as title_slug, t.title as show_title, e.season_number, e.episode_number, e.name, e.air_date
       FROM episodes e
       JOIN titles t ON t.id = e.title_id
       WHERE e.air_date >= date('now')
       ORDER BY e.air_date ASC`,
    ),
  ]);

  return (
    <div className="space-y-10">
      <div>
        <h1 className="flex items-center gap-2.5 font-serif text-3xl font-bold text-white">
          <Calendar className="h-7 w-7 text-amber-400" /> Upcoming Entertainment
          Calendar
        </h1>
        <p className="mt-1 text-sm text-zinc-400">
          Confirmed upcoming theatrical releases, streaming premieres, and new
          TV episodes.
        </p>
      </div>

      <section className="space-y-4">
        <h2 className="text-xl font-semibold text-white">
          Upcoming Films & Series
        </h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {titles.map((item) => (
            <Link
              key={item.id}
              href={titleHref(item)}
              className="rounded-xl border border-white/10 bg-zinc-900/60 p-5 transition hover:border-amber-400/40"
            >
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold uppercase tracking-wider text-amber-400">
                  {item.media_type}
                </span>
                <span className="rounded bg-white/10 px-2 py-0.5 font-mono text-zinc-200">
                  {item.release_date ?? item.release_year}
                </span>
              </div>
              <h3 className="mt-2 text-lg font-semibold text-white">
                {item.title}
              </h3>
              {item.tagline ? (
                <p className="mt-1 text-xs text-zinc-400">{item.tagline}</p>
              ) : null}
            </Link>
          ))}
        </div>
      </section>

      <section className="space-y-4">
        <h2 className="text-xl font-semibold text-white">
          Upcoming Television Episodes
        </h2>
        <div className="divide-y divide-white/10 rounded-xl border border-white/10 bg-zinc-900/50">
          {episodes.length === 0 ? (
            <p className="p-5 text-sm text-zinc-400">
              No upcoming episodes scheduled yet.
            </p>
          ) : (
            episodes.map((ep) => (
              <Link
                key={ep.id}
                href={`/watch/tv/${ep.title_slug}`}
                className="flex items-center justify-between p-4 transition hover:bg-white/[0.03]"
              >
                <div>
                  <p className="text-sm font-semibold text-white">
                    {ep.show_title} — S{ep.season_number}E{ep.episode_number}:{" "}
                    {ep.name}
                  </p>
                </div>
                <span className="text-xs font-mono text-amber-400">
                  {ep.air_date}
                </span>
              </Link>
            ))
          )}
        </div>
      </section>
    </div>
  );
}
