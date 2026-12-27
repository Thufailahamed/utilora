import path from "node:path";
import fs from "node:fs";
import { getLocalDb, runMigrations } from "@utilora/watch-db";
import { WikidataAdapter, WIKIDATA_SLICES } from "./adapters/wikidata.js";
import { TvmazeAdapter } from "./adapters/tvmaze.js";
import { runIngestionPipeline } from "./pipeline.js";

async function main() {
  const start = Date.now();
  const dbPath =
    process.env.UTILORA_DB_PATH ??
    path.resolve(process.cwd(), ".data", "utilora-watch.db");
  const db = getLocalDb(dbPath);
  await runMigrations(db);

  let totalProcessed = 0;
  let totalCreated = 0;
  let totalUpdated = 0;
  let totalFailed = 0;

  for (const slice of WIKIDATA_SLICES) {
    console.log(`\n[Wikidata] Ingesting slice: ${slice.label}...`);
    try {
      const adapter = new WikidataAdapter(slice);
      const summary = await runIngestionPipeline(db, adapter, {
        mode: "bulk",
        maxPages: 2,
        pageSize: 40,
      });
      console.log(
        `  -> processed=${summary.processedCount}, created=${summary.createdCount}, updated=${summary.updatedCount}, failed=${summary.failedCount}`,
      );
      totalProcessed += summary.processedCount;
      totalCreated += summary.createdCount;
      totalUpdated += summary.updatedCount;
      totalFailed += summary.failedCount;
    } catch (err) {
      console.warn(
        `  -> Slice warning (${slice.label}):`,
        err instanceof Error ? err.message : err,
      );
    }
  }

  console.log(`\n[TVmaze] Ingesting TV shows page 0...`);
  try {
    const tvmaze = new TvmazeAdapter();
    const tvSummary = await runIngestionPipeline(db, tvmaze, {
      mode: "bulk",
      maxPages: 1,
      pageSize: 100,
    });
    console.log(
      `  -> processed=${tvSummary.processedCount}, created=${tvSummary.createdCount}, updated=${tvSummary.updatedCount}, failed=${tvSummary.failedCount}`,
    );
    totalProcessed += tvSummary.processedCount;
    totalCreated += tvSummary.createdCount;
    totalUpdated += tvSummary.updatedCount;
    totalFailed += tvSummary.failedCount;
  } catch (err) {
    console.warn(
      `  -> TVmaze warning:`,
      err instanceof Error ? err.message : err,
    );
  }

  const countRow = await db.get<{ cnt: number }>(
    `SELECT COUNT(*) as cnt FROM titles`,
  );
  const completenessRow = await db.get<{
    with_year: number;
    with_synopsis: number;
    with_runtime: number;
    wikidata_cnt: number;
    tvmaze_cnt: number;
  }>(`
    SELECT
      SUM(CASE WHEN release_year IS NOT NULL THEN 1 ELSE 0 END) as with_year,
      SUM(CASE WHEN synopsis IS NOT NULL AND synopsis != '' THEN 1 ELSE 0 END) as with_synopsis,
      SUM(CASE WHEN runtime_minutes IS NOT NULL THEN 1 ELSE 0 END) as with_runtime,
      SUM(CASE WHEN provenance_source = 'wikidata' THEN 1 ELSE 0 END) as wikidata_cnt,
      SUM(CASE WHEN provenance_source = 'tvmaze' THEN 1 ELSE 0 END) as tvmaze_cnt
    FROM titles
  `);

  const dbSizeBytes = fs.existsSync(dbPath) ? fs.statSync(dbPath).size : 0;
  const elapsedSec = ((Date.now() - start) / 1000).toFixed(2);

  console.log("\n=== REAL INGESTION REPORT ===");
  console.log(`Duration: ${elapsedSec}s`);
  console.log(
    `Session Processed: ${totalProcessed} (created=${totalCreated}, updated=${totalUpdated}, failed=${totalFailed})`,
  );
  console.log(`Total DB Titles: ${countRow?.cnt ?? 0}`);
  console.log(
    `Provenance Breakdown: wikidata=${completenessRow?.wikidata_cnt ?? 0}, tvmaze=${completenessRow?.tvmaze_cnt ?? 0}`,
  );
  console.log(
    `Completeness: with_year=${completenessRow?.with_year ?? 0}, with_synopsis=${completenessRow?.with_synopsis ?? 0}, with_runtime=${completenessRow?.with_runtime ?? 0}`,
  );
  console.log(
    `Database Size: ${(dbSizeBytes / 1024).toFixed(1)} KB (${dbPath})`,
  );
}

main().catch((err) => {
  console.error("Real ingestion failed:", err);
  process.exit(1);
});
