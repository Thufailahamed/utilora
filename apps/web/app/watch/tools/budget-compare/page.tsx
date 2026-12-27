import { getWatchDb } from "@/lib/watch/db";
import { ToolShell } from "@/components/watch/ToolShell";

export const dynamic = "force-dynamic";

export default async function BudgetComparePage() {
  const db = await getWatchDb();
  const rows = await db.all<{
    id: string;
    title: string;
    release_year: number | null;
    budget: number | null;
    revenue: number | null;
    provenance_source: string;
  }>(
    `SELECT id, title, release_year, budget, revenue, provenance_source
     FROM titles
     WHERE budget IS NOT NULL OR revenue IS NOT NULL
     ORDER BY revenue DESC LIMIT 12`,
  );

  return (
    <ToolShell
      title="Movie Budget & Revenue Comparison"
      description="Compare verified production budgets and box-office revenue where publicly disclosed."
    >
      {rows.length === 0 ? (
        <div className="rounded-2xl border border-white/10 bg-[#151619] p-6 text-sm text-[#acadb1]">
          No verified budget or box-office revenue records are currently loaded
          in the local database. ZappyKit Watch never fabricates financial
          figures; verified budget/revenue data populates when commercial TMDB
          or Wikidata box-office properties are synced.
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-white/10 bg-[#151619]">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-white/10 text-xs uppercase text-[#acadb1]">
              <tr>
                <th className="p-4">Title</th>
                <th className="p-4">Budget</th>
                <th className="p-4">Revenue</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10 text-white">
              {rows.map((r) => (
                <tr key={r.id}>
                  <td className="p-4 font-semibold">{r.title}</td>
                  <td className="p-4">
                    {r.budget ? `$${r.budget.toLocaleString()}` : "Undisclosed"}
                  </td>
                  <td className="p-4 text-[#c2fb55]">
                    {r.revenue
                      ? `$${r.revenue.toLocaleString()}`
                      : "Undisclosed"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </ToolShell>
  );
}
