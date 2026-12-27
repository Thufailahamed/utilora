import Link from "next/link";
import { Calendar } from "lucide-react";
import { getWatchDb } from "@/lib/watch/db";
import { ToolShell } from "@/components/watch/ToolShell";
import { titleHref } from "@/components/watch/PosterCard";

export const dynamic = "force-dynamic";

export default async function CountdownPage() {
  const db = await getWatchDb();
  const upcoming = await db.all<{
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
     ORDER BY release_date ASC LIMIT 12`,
  );

  const nowMs = Date.now();

  return (
    <ToolShell
      title="Movie & Series Release Countdown"
      description="Live day countdowns for confirmed upcoming theatrical and streaming releases."
    >
      {upcoming.length === 0 ? (
        <p className="text-sm text-[#acadb1]">
          No confirmed upcoming release dates in the current window.
        </p>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {upcoming.map((item) => {
            const targetDate = item.release_date
              ? new Date(item.release_date).getTime()
              : null;
            const daysLeft = targetDate
              ? Math.max(
                  0,
                  Math.ceil((targetDate - nowMs) / (1000 * 60 * 60 * 24)),
                )
              : null;

            return (
              <Link
                key={item.id}
                href={titleHref(item)}
                className="rounded-2xl border border-white/10 bg-[#151619] p-5 transition hover:border-[#c2fb55]/60"
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold uppercase tracking-wider text-[#c2fb55]">
                    {item.media_type}
                  </span>
                  <span className="inline-flex items-center gap-1 text-[#acadb1]">
                    <Calendar className="h-3.5 w-3.5" />{" "}
                    {item.release_date ?? item.release_year}
                  </span>
                </div>
                <h2 className="mt-2 text-lg font-bold text-white">
                  {item.title}
                </h2>
                {daysLeft !== null ? (
                  <p className="mt-3 text-2xl font-bold text-[#c2fb55]">
                    {daysLeft}{" "}
                    <span className="text-xs font-normal text-[#acadb1]">
                      days left
                    </span>
                  </p>
                ) : (
                  <p className="mt-3 text-sm text-[#acadb1]">
                    Confirmed {item.release_year}
                  </p>
                )}
              </Link>
            );
          })}
        </div>
      )}
    </ToolShell>
  );
}
