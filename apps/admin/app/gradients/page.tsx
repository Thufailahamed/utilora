import report from "../../../../packages/tool-registry/gradients/report.json";

export const metadata = { title: "Gradient library" };

const Table = ({ head, rows }: { head: string[]; rows: string[][] }) => (
  <div tabIndex={0} style={{ overflow: "auto", maxHeight: 420 }}>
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
  const t = report.totals;
  return (
    <main style={{ padding: 24 }}>
      <h1>Gradient library</h1>
      <p>
        Import of {report.generatedAt}: {t.discovered} discovered, {t.published}{" "}
        published, {t.duplicates} duplicates, {t.rejected} rejected,{" "}
        {(t.originalBytes / 1e6).toFixed(1)} MB of raster originals.
      </p>
      <p>
        To take a design down, add its id to scripts/gradients/review.json, run
        the importer and redeploy. Download analytics are not collected.
      </p>
      <h2>Source and licence registry</h2>
      <Table
        head={["Source", "Licence", "Commit", "Found", "Published", "Rejected"]}
        rows={report.sources.map((s) => [
          s.name,
          s.license,
          s.commit.slice(0, 10),
          String(s.discovered),
          String(s.published),
          String(s.rejected),
        ])}
      />
      <h2>Rejected items</h2>
      <Table
        head={["Source", "Name", "Reason"]}
        rows={report.rejected.map((r) => [r.source, r.name, r.reason])}
      />
      <h2>Duplicates</h2>
      <Table
        head={["Skipped", "Kept", "Reason"]}
        rows={report.duplicates.map((d) => [d.id, d.of, d.reason])}
      />
    </main>
  );
}
