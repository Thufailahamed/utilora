// Produce a reviewable D1 seed without credentials or remote writes.
import { DatabaseSync } from "node:sqlite";
import { readFileSync, writeFileSync } from "node:fs";
import {
  repos,
  guide,
  collections,
} from "../packages/tool-registry/opensource/index.ts";
const [, , output] = process.argv;
if (!output) throw Error("Pass the path for a NEW seed SQL file");
const db = new DatabaseSync(":memory:");
db.exec(readFileSync("apps/api/migrations/0008_opensource.sql", "utf8"));
const sql = [];
function insert(table, ...values) {
  const quote = (x) =>
    typeof x === "number"
      ? String(x)
      : x === null
        ? "NULL"
        : "'" + x.replaceAll("'", "''") + "'";
  const statement =
    "INSERT OR IGNORE INTO " +
    table +
    " VALUES(" +
    values.map(quote).join(",") +
    ");";
  db.exec(statement);
  sql.push(statement);
}
for (const r of repos) {
  const obs = r.history.at(-1);
  insert(
    "os_repositories",
    r.id,
    r.name,
    JSON.stringify(r),
    r.stars,
    obs.at,
    obs.at + (r.stars >= 1000 ? 43200000 : 259200000),
    "published",
    null,
    0,
  );
  for (const t of r.categories) insert("os_categories", r.id, t);
  for (const p of r.history)
    insert(
      "os_snapshots",
      r.id,
      Math.floor(p.at / 86400000),
      p.at,
      p.stars,
      p.forks,
    );
  const g = guide(r);
  if (g)
    insert("os_guides", r.id, g.version, g.sha, JSON.stringify(g), g.status);
}
for (const [title, q] of Object.entries(collections))
  insert("os_collections", title, q);
for (const table of [
  "os_repositories",
  "os_categories",
  "os_snapshots",
  "os_guides",
  "os_collections",
])
  console.log(table, db.prepare("SELECT COUNT(*) n FROM " + table).get().n);
console.log(
  "SQLite bytes",
  db.prepare("PRAGMA page_count").get().page_count *
    db.prepare("PRAGMA page_size").get().page_size,
);
writeFileSync(output, sql.join("\n") + "\n", { flag: "wx" });
db.close();
