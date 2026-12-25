import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { ROOT, readJson } from "./lib.mjs";

const manifest = readJson(
  join(ROOT, "packages/template-acquisition/data/collection-manifest.json"),
);
const q = (value) => {
  if (value === null || value === undefined) return "NULL";
  if (typeof value === "number") return String(value);
  return `'${String(value).replaceAll("'", "''")}'`;
};
const now = Date.parse(manifest.generatedAt);
const lines = [
  "-- Phase 15.1 template acquisition seed (sources, published template metadata, license/import events).",
  "-- Generated from packages/template-acquisition/data/collection-manifest.json.",
  "-- Apply after 0007_template_acquisition.sql in a reviewed local/staging D1 database:",
  "--   wrangler d1 execute <database> --local --file=../../infrastructure/d1/template-acquisition-seed.sql",
  "-- Do not apply blindly to production; review source entries and publishing records first.",
  "",
];
for (const source of manifest.sources) {
  lines.push(
    `INSERT OR IGNORE INTO template_sources(id,name,homepage,terms_url,discovery_url,status,region,languages_json,methods_json,license_policy,rate_limit,robots_policy,commercial_use,modification,redistribution,competing_use,embedded_asset_policy,reason,notes_json,verification_date,metadata_json,updated_at) VALUES (${q(source.id)},${q(source.name)},${q(source.homepage)},${q(source.termsUrl)},${q(source.discoveryUrl ?? null)},${q(source.status)},${q(source.region)},${q(JSON.stringify(source.languages))},${q(JSON.stringify(source.methods))},${q(source.licensePolicy)},${q(source.rateLimit)},${q(source.robotsPolicy)},${q(source.commercialUse)},${q(source.modification)},${q(source.redistribution)},${q(source.competingUse)},${q(source.embeddedAssetPolicy)},${q(source.reason)},${q(JSON.stringify(source.notes))},${q(source.verificationDate)},'{}',${now});`,
  );
}
lines.push("");
const published = manifest.candidates.filter(
  (candidate) => candidate.lifecycle === "published",
);
for (const candidate of published) {
  const metadata = candidate.metadata ?? {};
  const summaryMetadata = {
    designId: metadata.designId,
    category: metadata.category,
    subcategory: metadata.subcategory,
    style: metadata.style,
    pageCount: metadata.pageCount,
    width: metadata.width,
    height: metadata.height,
    editableFeatures: metadata.editableFeatures,
    conversionLimitations: metadata.conversionLimitations,
    storedSourcePath: metadata.storedSourcePath,
    storedDefinitionPath: metadata.storedDefinitionPath,
    qualityScore: metadata.qualityScore,
    collections: metadata.collections,
    tags: metadata.tags,
  };
  lines.push(
    `INSERT OR IGNORE INTO template_candidates(id,source_id,source_url,source_file_url,title,author,format,license,license_url,lifecycle,status_reason,duplicate_of,quality_score,quality_json,license_evidence_json,attribution,preview_key,source_object_key,definition_key,source_sha256,source_bytes,metadata_json,discovered_at,updated_at,published_at) VALUES (${q(candidate.id)},${q(candidate.sourceId)},${q(candidate.sourceUrl)},${q(candidate.sourceFileUrl)},${q(metadata.title ?? candidate.title)},${q(candidate.author ?? null)},${q(candidate.format)},${q(candidate.license)},${q(candidate.licenseUrl ?? null)},'published',${q(candidate.statusReason ?? null)},${q(metadata.duplicateOf ?? null)},${q(metadata.qualityScore ?? null)},${q(JSON.stringify(metadata.quality ?? {}))},${q(JSON.stringify(candidate.licenseEvidence ?? {}))},${q(metadata.attribution?.text ?? null)},${q(metadata.previewPath ?? null)},${q(metadata.storedSourcePath ?? null)},${q(metadata.storedDefinitionPath ?? null)},${q(metadata.sourceSha256 ?? null)},${q(candidate.sourceBytes ?? 0)},${q(JSON.stringify(summaryMetadata))},${q(candidate.discoveredAt)},${now},${now});`,
  );
  lines.push(
    `INSERT OR IGNORE INTO template_license_events(id,candidate_id,action,actor,detail,created_at) VALUES (${q(`seed-${candidate.id}`)},${q(candidate.id)},'import.published','operator-review',${q(`License ${metadata.license ?? candidate.license}; author ${metadata.originalAuthor ?? candidate.author ?? "unknown"}; source ${candidate.sourceUrl}`.slice(0, 480))},${now});`,
  );
}
lines.push("");
const outDir = join(ROOT, "infrastructure/d1");
mkdirSync(outDir, { recursive: true });
writeFileSync(join(outDir, "template-acquisition-seed.sql"), lines.join("\n"));
console.log(
  `Generated seed SQL: ${manifest.sources.length} sources, ${published.length} published candidates, ${published.length} license events.`,
);
