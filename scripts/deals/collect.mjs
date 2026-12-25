// Runs the permitted sources once with the API's own pipeline and writes the
// stored rows as SQL, ready for `wrangler d1 execute`.
//   node --experimental-strip-types scripts/deals/collect.mjs [source ...]
//   --keep=<file>   database file to continue from (default: a new one in memory)
//   none            as the only source name: score and write the kept file again
//   --pages=<source>:<n>  read more pages than the source normally allows
//   --agent=<text>  name to send to the sites instead of the usual one
//   --cache=<dir>   use answers saved there as <sha1 of the address>
import { createHash } from "node:crypto";
import { lookup } from "node:dns/promises";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { register } from "node:module";
import { join } from "node:path";
import { literal, openD1 } from "./d1.mjs";

const arg = (name) =>
  process.argv.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3);
register(new URL("./resolve.mjs", import.meta.url));
const { startJob, stepJob, refreshRates } =
  await import("../../apps/api/deals/jobs.ts");
const { rescore } = await import("../../apps/api/deals/pipeline.ts");
const { safeFetch } = await import("../../packages/deals-engine/server.ts");

const file = arg("keep");
const { sqlite, d1 } = openD1(file ?? ":memory:");
const cache = arg("cache");
const agent = arg("agent");
const resolve = async (host) =>
  (await lookup(host, { all: true })).map((a) => a.address);
const reader = (state) => async (url, init) => {
  const saved =
    cache && join(cache, createHash("sha1").update(url).digest("hex"));
  if (saved && existsSync(saved)) {
    state.cached = true;
    return {
      status: 200,
      url,
      headers: new Headers(),
      redirects: [],
      text: readFileSync(saved, "utf8"),
    };
  }
  state.cached = false;
  return safeFetch(
    url,
    agent
      ? { ...init, headers: { "User-Agent": agent, ...init?.headers } }
      : init,
    fetch,
    resolve,
  );
};
const [longer, pages] = (arg("pages") ?? "").split(":");
if (longer)
  sqlite
    .prepare("UPDATE deal_sources SET max_pages=? WHERE id=?")
    .run(Number(pages), longer);
const wanted = process.argv.slice(2).filter((a) => !a.startsWith("--"));
const sources = sqlite
  .prepare(
    "SELECT id,name,max_pages FROM deal_sources WHERE permission='approved' AND adapter!='none'",
  )
  .all()
  .filter((s) => !wanted.length || wanted.includes(s.id));
await refreshRates(d1, reader({})).catch(() =>
  console.log("rates: not available"),
);
// Sources are separate sites, so they run side by side; pages of one site do not.
await Promise.all(
  sources.map(async (s) => {
    const state = {};
    const fetcher = reader(state);
    const job = await startJob(d1, s.id, "collect");
    for (let wait = 0; wait !== null;) {
      if (wait && !(s.id === longer && state.cached))
        await new Promise((done) => setTimeout(done, wait * 1000));
      wait = await stepJob({ DB: d1 }, job.id, { fetcher });
    }
    const j = sqlite.prepare("SELECT * FROM deal_jobs WHERE id=?").get(job.id);
    console.log(
      `${s.name}: ${j.state}, ${j.page} pages, ${j.created_count} new, ${j.updated_count} updated, ${j.duplicate_count} duplicates, ${j.review_count} for review, ${j.rejected_count} refused${j.error ? ` (${j.error})` : ""}`,
    );
  }),
);
// Twice: an offer's place among its merchant's others needs final scores.
for (let i = 0; i < 2; i++)
  await rescore(
    d1,
    sqlite
      .prepare("SELECT id FROM deals")
      .all()
      .map((r) => r.id),
  );

const TABLES = [
  "deal_rates",
  "deal_brands",
  "deal_merchants",
  "deal_products",
  "deals",
  "deal_category_map",
  "deal_tags",
  "deal_country_map",
  "deal_aliases",
  "deal_coupons",
  "deal_offers",
  "deal_prices",
  "deal_verifications",
  "deal_terms",
];
const lines = [
  `-- Offers collected on ${new Date().toISOString()} by scripts/deals/collect.mjs.`,
  "-- Every row comes from a permitted source; see docs/deals/SOURCES.md.",
];
for (const table of TABLES) {
  const rows = sqlite.prepare(`SELECT * FROM ${table}`).all();
  if (!rows.length) continue;
  const columns = Object.keys(rows[0]);
  // D1 refuses statements above 100 kB.
  let batch = [];
  let size = 0;
  const flush = () => {
    if (batch.length)
      lines.push(
        `INSERT OR IGNORE INTO ${table}(${columns.join(",")}) VALUES\n${batch.join(",\n")};`,
      );
    batch = [];
    size = 0;
  };
  for (const row of rows) {
    const text = `(${columns.map((c) => literal(row[c])).join(",")})`;
    if (size + text.length > 80_000 || batch.length >= 100) flush();
    batch.push(text);
    size += text.length;
  }
  flush();
}
lines.push("DELETE FROM deal_search;");
lines.push(
  "INSERT INTO deal_search SELECT d.id,d.title,m.name,COALESCE((SELECT group_concat(tag,' ') FROM deal_tags WHERE deal_id=d.id),'')||' '||COALESCE((SELECT group_concat(category_id,' ') FROM deal_category_map WHERE deal_id=d.id),''),d.summary FROM deals d JOIN deal_merchants m ON m.id=d.merchant_id;",
);
for (const s of sqlite
  .prepare(
    "SELECT id,cursor,last_success,next_run FROM deal_sources WHERE last_success IS NOT NULL",
  )
  .all())
  lines.push(
    `UPDATE deal_sources SET cursor=${literal(s.cursor)},last_success=${s.last_success},next_run=${s.next_run} WHERE id=${literal(s.id)};`,
  );
lines.push(
  "INSERT INTO deal_settings VALUES ('version','1') ON CONFLICT(key) DO UPDATE SET value=CAST(value AS INTEGER)+1;",
);
writeFileSync(
  new URL("../../infrastructure/d1/deals-offers.sql", import.meta.url),
  `${lines.join("\n")}\n`,
);
const total = sqlite
  .prepare("SELECT state,COUNT(*) AS n FROM deals GROUP BY state")
  .all();
console.log(
  total.map((t) => `${t.state}: ${t.n}`).join(", "),
  `| stores: ${sqlite.prepare("SELECT COUNT(DISTINCT merchant_id) AS n FROM deals WHERE state='published'").get().n}`,
);
