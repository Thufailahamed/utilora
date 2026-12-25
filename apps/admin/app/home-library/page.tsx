import type { HomeSummary } from "@utilora/tool-registry/home";
import data from "../../../../packages/tool-registry/home/summary.json";
import review from "../../../../scripts/home/review.json";

export const metadata = { title: "Home library" };

const summary = data as unknown as HomeSummary;
const n = (v: number) => v.toLocaleString("en");
const mb = (v: number) => `${(v / 1e6).toFixed(1)} MB`;
// Launch plan from the product brief, per category.
const TARGET: Record<string, number> = {
  houses: 3000,
  "floor-plans": 2000,
  interiors: 5000,
  gardens: 2000,
  furniture: 2000,
  materials: 1500,
  organization: 1500,
  renovation: 2000,
  exteriors: 1000,
};

const Table = ({ head, rows }: { head: string[]; rows: string[][] }) => (
  <div
    tabIndex={0}
    role="region"
    aria-label={head.join(", ")}
    style={{ overflow: "auto", maxHeight: 520 }}
  >
    <table>
      <thead>
        <tr>
          {head.map((h) => (
            <th key={h}>{h}</th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((row, i) => (
          <tr key={i}>
            {row.map((cell, j) => (
              <td key={j}>{cell}</td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  </div>
);

/** Read-only view of the last import. Decisions are made in review.json. */
export default function Page() {
  const { previews, models, data: records } = summary.bytes;
  const rejected = summary.sources.flatMap((s) =>
    Object.entries(s.rejected).map(([reason, count]) => [
      s.name,
      s.category,
      reason,
      n(count),
    ]),
  );
  const down = Object.entries(review.rejected as Record<string, string>);
  return (
    <main style={{ padding: 24 }}>
      <h1>Home library</h1>
      <p>
        Last import {summary.updatedAt}. Hosted entries have a verified licence
        and a preview on this site. External entries are a title and a link.
      </p>
      <Table
        head={["Category", "Hosted", "External links", "Target"]}
        rows={Object.entries(summary.counts).map(([c, count]) => [
          c,
          n(count.hosted),
          n(count.external),
          n(TARGET[c] ?? 0),
        ])}
      />
      <h2>Licences</h2>
      <Table
        head={["Licence", "Hosted entries"]}
        rows={Object.entries(summary.licenses).map(([l, count]) => [
          l,
          n(count),
        ])}
      />
      <h2>Storage</h2>
      <p>
        {mb(previews)} of previews, {mb(models)} of 3D models and {mb(records)}{" "}
        of records in {n(summary.files)} static files. {n(summary.shared)}{" "}
        materials reuse a preview from the design library. Static files are free
        to store and serve, with a limit of 20,000 files per Worker on the free
        plan, shared with the design library.
      </p>
      <p>Visits and downloads are not collected, so none are shown here.</p>
      <h2>Sources</h2>
      <Table
        head={[
          "Source",
          "Category",
          "Licence",
          "Evidence",
          "Found",
          "Published",
          "Duplicates",
          "Imported",
        ]}
        rows={summary.sources.map((s) => [
          s.name,
          s.category,
          s.license,
          s.evidence,
          n(s.found),
          n(s.published),
          n(s.duplicates),
          s.importedAt.slice(0, 10),
        ])}
      />
      <h2>Rejected by the importers</h2>
      <Table
        head={["Source", "Category", "Reason", "Entries"]}
        rows={rejected}
      />
      <h2>Rejected in review</h2>
      <p>
        To withdraw an entry, add its key and a reason to
        scripts/home/review.json, run scripts/home/finish.ts --prune, then
        redeploy.
      </p>
      {down.length ? (
        <Table head={["Key", "Reason"]} rows={down} />
      ) : (
        <p>None recorded.</p>
      )}
    </main>
  );
}
