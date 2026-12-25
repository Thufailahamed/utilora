export default function Loading() {
  return (
    <div role="status" aria-label="Loading products">
      <div
        className="tc-ghost"
        style={{ height: 60, width: "min(420px, 80%)", margin: "40px 0 40px" }}
      />
      <div className="tc-browse">
        <div className="tc-ghost" style={{ height: 480 }} />
        <div className="tc-grid">
          {Array.from({ length: 8 }, (_, i) => (
            <div key={i} className="tc-ghost" style={{ height: 290 }} />
          ))}
        </div>
      </div>
    </div>
  );
}
