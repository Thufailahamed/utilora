// Generate reviewable SQL offline. The approved web snapshot remains canonical.
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import {
  sites,
  guides,
  collections,
  awards,
  categories,
} from "../../packages/tool-registry/discover/index.ts";

const db = new DatabaseSync(":memory:");
db.exec(
  readFileSync(
    new URL("../../apps/api/migrations/0009_discover.sql", import.meta.url),
    "utf8",
  ),
);
const statements = [
  "DELETE FROM discover_catalog;",
  "DELETE FROM discover_collections;",
  "DELETE FROM discover_categories;",
];
const literal = (value) => "'" + String(value).replaceAll("'", "''") + "'";
for (const name of categories)
  statements.push(
    "INSERT INTO discover_categories VALUES (" + literal(name) + ");",
  );
for (const site of sites) {
  const fields = [
    site.slug,
    site.url,
    site.category,
    site.verified,
    JSON.stringify({
      ...site,
      guide: guides[site.slug],
      award: awards[site.slug],
    }),
  ];
  statements.push(
    "INSERT INTO discover_catalog VALUES (" +
      fields.map(literal).join(",") +
      ");",
  );
}
for (const collection of collections) {
  const data = {
    ...collection,
    slugs: collection.slugs.filter((slug) =>
      sites.some((s) => s.slug === slug),
    ),
  };
  statements.push(
    "INSERT INTO discover_collections VALUES (" +
      literal(collection.id) +
      "," +
      literal(JSON.stringify(data)) +
      ");",
  );
}
const sql = statements.join("\n");
db.exec(sql);
if (
  db.prepare("SELECT COUNT(*) AS n FROM discover_catalog").get().n !==
  sites.length
)
  throw new Error("Invalid snapshot");
process.stdout.write(sql + "\n");
