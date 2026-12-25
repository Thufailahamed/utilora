import type { DesignSummary } from "@utilora/tool-registry/design";
import data from "../../../../packages/tool-registry/design/summary.json";
import review from "../../../../scripts/design/review.json";

export const metadata = { title: "Design library" };

const summary = data as unknown as DesignSummary;
const n = (v: number) => v.toLocaleString("en");
const mb = (v: number) => `${(v / 1e6).toFixed(1)} MB`;

const Table = ({ head, rows }: { head: string[]; rows: string[][] }) => (
  <div tabIndex={0} style={{ overflow: "auto", maxHeight: 520 }}>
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

// Published R2 prices, per month: storage per GB and class B reads per
// million, each after the free allowance.
const R2 = { storage: 0.015, freeGb: 10, reads: 0.36, freeReads: 10 };

/** Read-only view of the last import. Decisions are made in review.json. */
export default function Page() {
  const bytes = Object.values(summary.bytes).reduce((a, b) => a + b, 0);
  const gb = bytes / 1e9;
  const cost = Math.max(0, gb - R2.freeGb) * R2.storage;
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
      <h1>Design library</h1>
      <p>
        Last import {summary.updatedAt}. Only files with a verified licence are
        published. Icons and illustrations also count unique drawings, without
        their weights and styles.
      </p>
      <Table
        head={["Category", "Published", "Unique", "Stored"]}
        rows={Object.entries(summary.counts).map(([c, count]) => [
          c,
          n(count),
          n(summary.uniqueVectors[c as "icons"] ?? count),
          mb(summary.bytes[c as "icons"] ?? 0),
        ])}
      />
      <h2>Infrastructure</h2>
      <p>
        {mb(bytes)} in {n(summary.files)} static files, served by the web
        Worker&apos;s static assets, which are free to store and request. The
        platform allows 20,000 files per Worker on the free plan. The same data
        in R2 would cost ${cost.toFixed(2)} a month for storage and $
        {R2.reads.toFixed(2)} per million reads after the first {R2.freeReads}{" "}
        million.
      </p>
      <p>
        Requests, downloads and popularity are not collected, so none are shown
        here.
      </p>
      <h2>Source registry</h2>
      <Table
        head={[
          "Source",
          "Category",
          "Licence",
          "Evidence",
          "Version",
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
          s.version.slice(0, 12),
          n(s.found),
          n(s.published),
          n(s.duplicates),
          s.importedAt.slice(0, 10),
        ])}
      />
      <h2>Rejected by the importer</h2>
      <Table head={["Source", "Category", "Reason", "Files"]} rows={rejected} />
      <h2>Takedowns</h2>
      <p>
        To withdraw a file, add its key and a reason to
        scripts/design/review.json, run the importer and finish.ts --prune, then
        redeploy.
      </p>
      {down.length ? (
        <Table head={["Key", "Reason"]} rows={down} />
      ) : (
        <p>No takedowns recorded.</p>
      )}
    </main>
  );
}
