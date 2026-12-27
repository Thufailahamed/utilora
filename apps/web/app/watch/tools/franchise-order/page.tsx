import Link from "next/link";
import { getWatchDb } from "@/lib/watch/db";
import { titleHref } from "@/components/watch/PosterCard";

export const dynamic = "force-dynamic";

export default async function FranchiseOrderPage() {
  const db = await getWatchDb();
  const franchises = await db.all<{
    id: string;
    slug: string;
    name: string;
    description: string | null;
  }>(`SELECT id, slug, name, description FROM franchises`);
  const items = await db.all<{
    franchise_id: string;
    slug: string;
    title: string;
    media_type: string;
    release_year: number | null;
    release_order: number;
    chronological_order: number;
    notes: string | null;
  }>(
    `SELECT fi.franchise_id, t.slug, t.title, t.media_type, t.release_year, fi.release_order, fi.chronological_order, fi.notes
     FROM franchise_items fi
     JOIN titles t ON t.id = fi.title_id
     ORDER BY fi.chronological_order ASC`,
  );

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-serif text-3xl font-bold text-white">
          Franchise Watch Order
        </h1>
        <p className="mt-1 text-sm text-zinc-400">
          Verified chronological and release-order viewing guides.
        </p>
      </div>

      {franchises.map((f) => {
        const entries = items.filter((i) => i.franchise_id === f.id);
        return (
          <section
            key={f.id}
            className="space-y-4 rounded-2xl border border-white/10 bg-zinc-900/60 p-6"
          >
            <div>
              <h2 className="text-xl font-semibold text-white">{f.name}</h2>
              {f.description ? (
                <p className="mt-1 text-sm text-zinc-400">{f.description}</p>
              ) : null}
            </div>
            <div className="space-y-3">
              {entries.map((e) => (
                <Link
                  key={e.slug}
                  href={titleHref(e)}
                  className="flex items-center justify-between rounded-xl border border-white/10 bg-zinc-950/60 p-4 transition hover:border-amber-400/40"
                >
                  <div>
                    <span className="text-xs font-semibold uppercase tracking-wider text-amber-400">
                      Order #{e.chronological_order} (Release #{e.release_order}
                      )
                    </span>
                    <p className="mt-0.5 text-base font-semibold text-white">
                      {e.title} ({e.release_year ?? "TBA"})
                    </p>
                    {e.notes ? (
                      <p className="mt-0.5 text-xs text-zinc-400">{e.notes}</p>
                    ) : null}
                  </div>
                  <span className="text-xs text-amber-400">View →</span>
                </Link>
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}
