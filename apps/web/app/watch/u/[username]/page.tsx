import Link from "next/link";
import { notFound } from "next/navigation";
import { User, Star, Bookmark } from "lucide-react";
import { getWatchDb } from "@/lib/watch/db";

export const dynamic = "force-dynamic";

export default async function PublicProfilePage({
  params,
}: {
  params: Promise<{ username: string }>;
}) {
  const { username } = await params;
  const db = await getWatchDb();
  const user = await db.get<{
    id: string;
    username: string;
    display_name: string;
    is_public_profile: number;
    created_at: string;
  }>(
    `SELECT id, username, display_name, is_public_profile, created_at FROM users WHERE username = ? LIMIT 1`,
    [username.toLowerCase()],
  );

  if (!user || user.is_public_profile !== 1) {
    notFound();
  }

  const [publicItems, reviews] = await Promise.all([
    db.all<{
      slug: string;
      title: string;
      media_type: string;
      status: string;
      personal_rating: number | null;
    }>(
      `SELECT t.slug, t.title, t.media_type, wi.status, wi.personal_rating
       FROM watchlist_items wi
       JOIN watchlists w ON w.id = wi.watchlist_id
       JOIN titles t ON t.id = wi.title_id
       WHERE wi.user_id = ? AND w.is_public = 1
       ORDER BY wi.updated_at DESC LIMIT 30`,
      [user.id],
    ),
    db.all<{
      id: string;
      title_slug: string;
      title: string;
      media_type: string;
      rating: number;
      headline: string | null;
      body: string;
      created_at: string;
    }>(
      `SELECT r.id, t.slug as title_slug, t.title, t.media_type, r.rating, r.headline, r.body, r.created_at
       FROM reviews r
       JOIN titles t ON t.id = r.title_id
       WHERE r.user_id = ? AND r.status = 'published'
       ORDER BY r.created_at DESC LIMIT 20`,
      [user.id],
    ),
  ]);

  return (
    <div className="space-y-8">
      <section className="rounded-2xl border border-white/10 bg-[#151619] p-6 sm:p-10">
        <div className="flex items-center gap-4">
          <div className="flex h-14 w-14 items-center justify-center rounded-full border border-[#c2fb55]/50 bg-[#090a0c] text-lg font-bold uppercase text-[#c2fb55]">
            {user.username.slice(0, 2)}
          </div>
          <div>
            <h1 className="text-2xl font-bold text-white sm:text-3xl">
              {user.display_name}
            </h1>
            <p className="text-xs text-[#acadb1]">
              @{user.username} · Member since {user.created_at.slice(0, 10)}
            </p>
          </div>
        </div>
      </section>

      <section className="space-y-4">
        <h2 className="flex items-center gap-2 text-lg font-semibold text-white">
          <Bookmark className="h-4 w-4 text-[#c2fb55]" /> Public Watchlist
        </h2>
        {publicItems.length === 0 ? (
          <p className="text-sm text-[#acadb1]">
            This user has not shared a public watchlist yet.
          </p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {publicItems.map((item) => {
              const isTv = ["tv", "miniseries", "anime"].includes(
                item.media_type,
              );
              return (
                <Link
                  key={item.slug}
                  href={
                    isTv
                      ? `/watch/tv/${item.slug}`
                      : `/watch/movie/${item.slug}`
                  }
                  className="flex items-center justify-between rounded-xl border border-white/10 bg-[#151619] p-4 transition hover:border-[#c2fb55]/50"
                >
                  <div>
                    <p className="text-sm font-semibold text-white">
                      {item.title}
                    </p>
                    <p className="text-xs capitalize text-[#acadb1]">
                      {item.status.replace(/_/g, " ")}
                    </p>
                  </div>
                  {item.personal_rating ? (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#c2fb55]">
                      <Star className="h-3.5 w-3.5 fill-current" />{" "}
                      {item.personal_rating}
                    </span>
                  ) : null}
                </Link>
              );
            })}
          </div>
        )}
      </section>

      <section className="space-y-4">
        <h2 className="flex items-center gap-2 text-lg font-semibold text-white">
          <User className="h-4 w-4 text-[#c2fb55]" /> Public Reviews
        </h2>
        {reviews.length === 0 ? (
          <p className="text-sm text-[#acadb1]">No public reviews yet.</p>
        ) : (
          <div className="space-y-3">
            {reviews.map((r) => (
              <div
                key={r.id}
                className="rounded-xl border border-white/10 bg-[#151619] p-4"
              >
                <div className="flex items-center justify-between text-xs">
                  <Link
                    href={
                      ["tv", "miniseries", "anime"].includes(r.media_type)
                        ? `/watch/tv/${r.title_slug}`
                        : `/watch/movie/${r.title_slug}`
                    }
                    className="font-semibold text-[#c2fb55] hover:underline"
                  >
                    {r.title}
                  </Link>
                  <span className="text-zinc-300">{r.rating}/10</span>
                </div>
                {r.headline ? (
                  <h3 className="mt-1 text-sm font-semibold text-white">
                    {r.headline}
                  </h3>
                ) : null}
                <p className="mt-1 text-sm text-zinc-300">{r.body}</p>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
