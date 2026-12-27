import { SqliteDbAdapter, runMigrations } from "@utilora/watch-db";
import { discoverTitles, searchTitlesFts } from "@utilora/watch-core";

async function runBenchmark() {
  const db = new SqliteDbAdapter(":memory:");
  await runMigrations(db);

  const TOTAL = 100_000;
  const t0 = Date.now();
  await db.exec("BEGIN TRANSACTION;");
  for (let i = 1; i <= TOTAL; i++) {
    const media = i % 5 === 0 ? "tv" : i % 7 === 0 ? "anime" : "movie";
    const lang = i % 4 === 0 ? "ko" : i % 6 === 0 ? "si" : "en";
    const year = 1980 + (i % 46);
    const score = Number((5 + (i % 50) * 0.1).toFixed(1));
    await db.run(
      `INSERT INTO titles (id, slug, media_type, title, original_title, release_year, original_language, runtime_minutes, vote_average, vote_count, popularity_score)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        `bench_${i}`,
        `benchmark-title-${i}`,
        media,
        `Benchmark Cinema Title ${i}`,
        `Benchmark Cinema Title ${i}`,
        year,
        lang,
        90 + (i % 60),
        score,
        100 + (i % 5000),
        (i % 100) + 0.5,
      ],
    );
  }
  await db.exec("COMMIT;");
  const insertMs = Date.now() - t0;

  const s0 = Date.now();
  const ftsRes = await searchTitlesFts(db, "Benchmark Cinema 999", 20);
  const ftsMs = Date.now() - s0;

  const d0 = Date.now();
  const discRes = await discoverTitles(db, {
    mediaType: "movie",
    language: "ko",
    maxRuntime: 120,
    sort: "rating",
    limit: 24,
  });
  const discMs = Date.now() - d0;

  console.log("=== 100,000-RECORD BENCHMARK REPORT (ISOLATED :memory: DB) ===");
  console.log(
    `Inserted ${TOTAL.toLocaleString()} titles (+ FTS5 triggers) in ${insertMs} ms`,
  );
  console.log(
    `FTS5 Search latency: ${ftsMs} ms (returned ${ftsRes.length} rows)`,
  );
  console.log(
    `Combinable Discovery Filter latency: ${discMs} ms (matched ${discRes.total.toLocaleString()} rows)`,
  );
}

runBenchmark().catch((err) => {
  console.error("Benchmark failed:", err);
  process.exit(1);
});
