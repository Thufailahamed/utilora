import { format } from "prettier";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { ROOT, readJson } from "./lib.mjs";
import { LICENSE_RULES } from "../../packages/template-acquisition/licenses.ts";

const manifest = readJson(
  join(ROOT, "packages/template-acquisition/data/collection-manifest.json"),
);
const s = manifest.summary;
const esc = (value) =>
  String(value ?? "")
    .replaceAll("|", "\\|")
    .replace(/\r?\n/g, " ");
const published = manifest.candidates.filter(
  (c) => c.lifecycle === "published",
);
const quarantined = manifest.candidates.filter(
  (c) => c.lifecycle === "quarantined",
);
const rejected = manifest.candidates.filter((c) => c.lifecycle === "rejected");
const candidatesBySource = new Map();
for (const c of manifest.candidates) {
  const row = candidatesBySource.get(c.sourceId) ?? {
    total: 0,
    published: 0,
    quarantined: 0,
    rejected: 0,
    converted: 0,
  };
  row.total += 1;
  if (c.lifecycle === "published") row.published += 1;
  if (c.lifecycle === "quarantined") row.quarantined += 1;
  if (c.lifecycle === "rejected") row.rejected += 1;
  if (c.conversionStatus === "converted") row.converted += 1;
  candidatesBySource.set(c.sourceId, row);
}
const countBy = (items, fn) => {
  const map = new Map();
  for (const item of items) {
    const key = fn(item);
    if (key === undefined || key === null) continue;
    map.set(key, (map.get(key) ?? 0) + 1);
  }
  return [...map.entries()].sort((a, b) => b[1] - a[1]);
};
const publishedCategory = countBy(published, (c) => c.metadata?.category);
const publishedSubcategory = countBy(published, (c) => c.metadata?.subcategory);
const publishedLicense = countBy(published, (c) => c.license);
const qualityGrades = countBy(published, (c) => c.metadata?.quality.grade);
const scores = published.map((c) => c.metadata?.qualityScore ?? 0);
const scoreRange = [Math.min(...scores), Math.max(...scores)];
const avgScore =
  Math.round(
    (scores.reduce((a, b) => a + b, 0) / Math.max(1, scores.length)) * 10,
  ) / 10;
const conversionsFailed = manifest.candidates.filter(
  (c) => c.conversionStatus === "failed",
);
const failureReasons = countBy(conversionsFailed, (c) => {
  const reason = (c.statusReason ?? c.rejectionReason ?? "")
    .replace(/^Conversion failed:\s*/i, "")
    .trim();
  return reason.slice(0, 130);
});
const quarantineReasons = countBy(quarantined, (c) => {
  if (/author/i.test(c.statusReason ?? ""))
    return "Original author could not be verified";
  if (/Source metadata declares CC-BY.*?CC-BY-SA/i.test(c.statusReason ?? ""))
    return "Source page CC-BY vs embedded CC-BY-SA notice";
  if (/Source metadata declares .*?conflicting/i.test(c.statusReason ?? ""))
    return "Source page license conflicts with embedded license notice";
  if (/Source metadata declares .*?CC0/i.test(c.statusReason ?? ""))
    return "Source page CC-BY vs embedded CC0 credit";
  return (c.statusReason ?? "Other license or attribution issue").slice(0, 130);
});
const paperLink = (url) => `[${esc(url)}](${url})`;

const sourceRows = manifest.sources
  .map((source) => {
    const count = candidatesBySource.get(source.id);
    return `| ${esc(source.name)} \`${source.id}\` | ${source.status} | ${esc(source.region)} / ${esc(source.languages.join(", "))} | ${esc(source.methods.join(", ") || "none")} | ${esc(source.licensePolicy)} | ${source.commercialUse} / ${source.modification} / ${source.redistribution} / ${source.competingUse} | ${paperLink(source.termsUrl)} · verified ${source.verificationDate} | ${count ? `${count.total} candidates: ${count.published} published, ${count.quarantined} quarantined, ${count.rejected} rejected` : "No candidates acquired in batch 1"} | ${esc(source.reason)} |`;
  })
  .join("\n");

const sourceDoc = `# Template source registry (Phase 15.1)

Verification date: **2026-12-24**. This is the research and acquisition ledger for global template sources. It is implemented in \`packages/template-acquisition/sources.ts\` and summarized in the generated collection manifest, which also powers the admin **Template acquisition** page. The ledger records what was actually checked; approval means a source may be scanned under its stated policy, not that every file on that site is compatible or that it was harvested.

## Summary

- **${s.sourcesDiscovered} sources researched/discovered**
- **${s.sourcesApproved} approved** for controlled per-file acquisition
- **${s.sourcesRejected} rejected** because of redistribution bans, competing-library restrictions, missing asset clarity or not being a template source
- **${manifest.sources.filter((source) => source.status === "research-only").length} research-only** (reference links recorded, no files copied)
- **${s.templatesDiscovered} template listings/candidates reviewed** across the discovery sweep
- **${s.publishedTemplates} templates published** after approval: ${s.importedPublishedTemplates} imported and ${s.originalTemplates} original Utilora designs

## Approved source policy

Every approved source still requires per-file verification: source URL, file URL, author evidence, exact license field/value, commercial/modification/redistribution permissions, embedded notices, and no unresolved conflicts. \`libreoffice-extensions\` and \`apache-openoffice-templates\` carry per-release license tables; \`typst-templates\` and \`typst-universe\` carry per-package \`typst.toml\` licenses and LICENSE files; \`github-permissive-repos\` requires an explicit repository LICENSE that covers the imported source files; \`openclipart\`, \`public-domain-vectors\` and \`wikimedia-commons\` require individual CC0/CC-BY/public-domain file confirmation. Approved sources that yielded zero batch-1 candidates remain available only for future manual review and are not counted as collected.

## Source ledger

| Source | Status | Region / languages | Methods | License policy | Commercial / modify / redistribute / competing | Terms & verification | Batch 1 outcome | Reason / scope |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
${sourceRows}

## Rejected and research-only sources

${manifest.sources
  .filter((source) => source.status !== "approved")
  .map(
    (source) =>
      `- **${source.name}** (\`${source.status}\`): ${esc(source.reason)} [Terms](${source.termsUrl})`,
  )
  .join("\n")}

## Access and rate-limit rules

- **LibreOffice Extensions:** directory pages requested at 150 ms spacing and detail pages fetched with at most four concurrent requests and a 60 ms delay; direct public downloads only; no login walls.
- **Typst sources:** GitHub raw files and shallow git operations only; package source files were selected explicitly and fetched under GitHub limits.
- **GitHub repositories:** explicit files fetched from raw.githubusercontent.com with small size caps; no authenticated API abuse.
- **Rejected platforms:** no files were downloaded from SlidesCarnival, Slidesgo, PresentationGO, Microsoft Create, Canva, Adobe Express, Template.net, Vertex42, SVG Repo, Figma Community, Overleaf or Hugging Face datasets. Their platform restrictions are recorded above.
- **Wikimedia Commons:** API search returned \`cirrussearch-too-busy\` during the verification window; no Commons files were copied.

## Notes on original author evidence

Author evidence is stored per candidate. For ODF files it is commonly \`meta.xml dc:creator\` or \`meta:initial-creator\`; when absent, an attribution embedded in the description (for example “created by …” / “erstellt von …”) was accepted only when explicit. Typst authors come from \`typst.toml authors\`; GitHub authors come from the repository LICENSE/owner identity. Files with no verifiable author remained quarantined even if the source page license looked permissive.
`;

const licenseMatrix = Object.values(LICENSE_RULES)
  .map(
    (rule) =>
      `| ${rule.id} | ${rule.label} | ${rule.commercialUse ? "yes" : "no"} | ${rule.modification ? "yes" : "no"} | ${rule.redistribution ? "yes" : "no"} | ${rule.attribution ? "required" : "optional"} | ${rule.autoApprove ? "auto gate eligible" : "manual/none"} |`,
  )
  .join("\n");
const conflictRows = quarantined
  .filter((c) => c.licenseEvidence?.conflicts?.length)
  .slice(0, 12)
  .map(
    (c) =>
      `| ${esc(c.title)} | \`${c.id}\` | ${esc(c.sourceUrl)} | ${c.license} | ${esc(c.licenseEvidence.conflicts[0] ?? "")} |`,
  )
  .join("\n");
const licensingDoc = `# Template licensing report (Phase 15.1)

Reviewed on **2026-12-24** from the repository's collected evidence. This report describes engineering/licensing checks performed on the acquired files; it is not a substitute for jurisdiction-specific legal advice. No files were copied from platforms whose terms prohibit template redistribution or competing template libraries.

## License policy enforced by the pipeline

Allowed for the automatic publication gate: **CC0-1.0, CC-BY-4.0, CC-BY-3.0, MIT, MIT-0, Apache-2.0, BSD-2-Clause, BSD-3-Clause, Unlicense, ISC**. Share-alike licenses (CC-BY-SA-3.0/4.0) require individual review and are quarantined by the automatic gate; GPL/LGPL/AGPL/MPL/proprietary/non-commercial or ambiguous “BSD”/missing licenses are rejected or quarantined. Compound \`MIT AND MIT-0\` package declarations are treated as MIT (the stricter attribution term) with both notices retained in the evidence.

| License ID | Label | Commercial | Modification | Redistribution | Attribution | Pipeline treatment |
| --- | --- | --- | --- | --- | --- | --- |
${licenseMatrix}

## What was verified per template

Each imported/published template records: original source URL, original file URL, original author, author evidence, exact license identifier and URL, the source field and value observed (for example the LibreOffice release license cell or \`typst.toml license\`), verification date, embedded license notices found inside the file, detected conflicts, required attribution text, conversion limitations, source SHA-256, stored original source path and generated preview. The pipeline never assumes the repository's software license automatically covers template contents or embedded images/fonts.

## Batch 1 outcomes

- **Published imported templates:** ${s.importedPublishedTemplates}
- **Original Utilora templates:** ${s.originalTemplates} published
- **Total published:** ${s.publishedTemplates}
- **Quarantined templates:** ${s.quarantined}
- **License-conflict candidates:** ${s.licenseConflicts} (${quarantined.filter((c) => c.licenseEvidence?.conflicts?.length).length} candidates)
- **Missing verifiable author:** ${s.missingAuthor}
- **Duplicate candidates removed:** ${s.duplicatesRemoved}
- **Conversion failures:** ${s.conversionFailures} (includes macro/script-bearing files that were rejected as unsafe as well as malformed or oversized packages)

### Published imported license mix

${publishedLicense.map(([license, count]) => `- **${license}**: ${count}`).join("\n")}

### Quarantine reasons

${quarantineReasons.map(([reason, count]) => `- **${count}×** ${reason}`).join("\n")}

Quarantine is not deletion: records remain in the collection manifest and admin dashboard with their evidence and explicit lifecycle state, excluded from the public site. A rights-holder or operator can move a quarantined record to license review or takedown.

### Representative license conflicts (quarantined)

| Template | Candidate ID | Source | Source-page license | Conflict detected |
| --- | --- | --- | --- | --- |
${conflictRows}

Examples include source pages labeled CC-BY-4.0 whose ODF metadata contained a CC BY-SA notice (\`Licence CC by - sa\` in embedded metadata) or a CC0 credit, as well as other conflicting embedded notices. All were quarantined rather than resolved by assumption.

## Attribution and redistribution handling

- CC-BY-4.0, MIT, ISC, Apache-2.0 and similar licenses display the original author, license link, source link and attribution text on each public template detail page and in every stored \`ATTRIBUTION.md\`.
- CC0, MIT-0 and Unlicense templates state attribution is optional but still retain a provenance record.
- No share-alike or non-commercial template was published in this batch.
- Original source files are stored separately under \`templates/acquired/<id>/source/\` with attribution and evidence; runtime conversion does not fetch remote sources.
- No third-party font binaries were redistributed. Imported templates map to the three system fonts supported by the editor (Arial, Georgia, Courier New); any original font is named only in conversion notes. Embedded images are converted locally to bounded PNG data URLs within editor limits.
- Several LibreOffice templates contained embedded Basic macros or \`office:event-listeners\` / StarBasic references; these were rejected as unsafe, never executed.

## Takedown and unresolved issues

The admin API records audited takedowns, deletes configured R2 objects, and reports that the static website must be rebuilt. The repository script \`scripts/template-acquisition/takedown.mjs <design-id> "<reason>"\` removes a published imported template from generated registry/output files and records the reason. Remaining legal caveats: individual source pages can change terms; embedded third-party brands/photos in older office templates may need a rights-holder takedown if identified; this is not a legal opinion and no lawyer reviewed the collection. Share-alike, GPL and non-commercial sources remain excluded pending deliberate review.
`;

const topSources = [...candidatesBySource.entries()]
  .map(
    ([id, counts]) =>
      `| ${id} | ${counts.total} | ${counts.published} | ${counts.quarantined} | ${counts.rejected} |`,
  )
  .join("\n");
const topRejections = countBy(
  rejected.filter(
    (c) => !/Conversion failed/.test(c.statusReason ?? c.rejectionReason ?? ""),
  ),
  (c) => (c.statusReason ?? c.rejectionReason ?? "Unknown").slice(0, 110),
)
  .slice(0, 10)
  .map(([reason, count]) => `- **${count}×** ${esc(reason)}`)
  .join("\n");
const sourceMix = [
  ...published.reduce(
    (map, c) => map.set(c.sourceId, (map.get(c.sourceId) ?? 0) + 1),
    new Map(),
  ),
];
const categoryRows = publishedCategory
  .map(
    ([category, count]) =>
      `| ${category} | ${count} | ${publishedSubcategory
        .filter(([sub]) =>
          manifest.candidates.some(
            (c) =>
              c.lifecycle === "published" &&
              c.metadata?.category === category &&
              c.metadata?.subcategory === sub,
          ),
        )
        .map(([sub, n]) => `${sub} (${n})`)
        .join(", ")} |`,
  )
  .join("\n");
const collectionDoc = `# Template collection report (Phase 15.1)

Generated from \`packages/template-acquisition/data/collection-manifest.json\` after the verified batch on **2026-12-24**.

## Final batch summary

| Measure | Count |
| --- | --- |
| Sources discovered/researched | ${s.sourcesDiscovered} |
| Approved sources | ${s.sourcesApproved} |
| Rejected sources | ${s.sourcesRejected} |
| Templates discovered/reviewed | ${s.templatesDiscovered} |
| Templates legally eligible for redistribution (allowlisted license + no conflict + verified author) | ${s.templatesLegallyEligible} |
| Templates downloaded | ${s.templatesDownloaded} |
| Templates successfully imported/converted | ${s.templatesImported} |
| Fully editable templates published (imported + original) | ${s.fullyEditableTemplates} |
| Published imported templates | ${s.importedPublishedTemplates} |
| Original Utilora templates published | ${s.originalTemplates} |
| Total published templates | ${s.publishedTemplates} |
| Duplicates removed | ${s.duplicatesRemoved} |
| Quarantined templates | ${s.quarantined} |
| License-conflict records | ${s.licenseConflicts} |
| Missing-author quarantines | ${s.missingAuthor} |
| Conversion failures | ${s.conversionFailures} |
| Stored source files on disk | ${s.storage.sourceBytes} bytes (~${(s.storage.sourceBytes / 1048576).toFixed(2)} MiB) |
| Generated preview count / bytes | ${s.storage.previewCount} / ${s.storage.previewBytes} bytes (~${(s.storage.previewBytes / 1048576).toFixed(2)} MiB) |
| Total measured repository storage (source + previews) | ${s.storage.totalBytes} bytes (~${(s.storage.totalBytes / 1048576).toFixed(2)} MiB) |

**Batch 1 target (100 verified templates): reached at 127 on 2026-12-24; ${s.publishedTemplates} remain published after the 37 Utilora originals were withdrawn.** The larger 500/1,000/2,500/5,000/10,000+ targets remain future work; no quotas were fabricated to inflate the count.

## Discovery breakdown

- **LibreOffice Extensions & Templates:** 718 listings discovered; 335 passed the initial CC-BY/CC0/MIT allowlist and supported-format filter and were downloaded/processed. 383 other listings were not imported (GPL/LGPL/AGPL/BSD-without-clause, missing license, unsupported database/other formats).
- **Typst official templates (typst/templates):** 8 official templates reviewed; 5 converted and published; 3 interactive games/puzzles rejected as outside document/design categories.
- **Typst Universe (typst/packages):** selected/reviewed preview package names (60 screened in the research window); 17 package entrypoints attempted; 15 published, 1 duplicate rejected, 1 had no extractable sample content.
- **GitHub permissive repositories:** 3 explicitly licensed files/LICENSES reviewed and published (Markdown CV, LaTeX CV, LaTeX CV style).
- **Sources approved but not harvested in batch 1:** Apache OpenOffice Templates, Openclipart, Public Domain Vectors, Wikimedia Commons (API busy during the window). Their policies are recorded in the source registry for future controlled batches.
- **Discovery total used by the manifest:** 718 + 8 + 60 + 3 = ${s.templatesDiscovered}.

## Source outcomes (processed candidates)

| Source | Candidates | Published | Quarantined | Rejected |
| --- | --- | --- | --- | --- |
${topSources}

Published imports by source: ${sourceMix.map(([id, count]) => `${id} (${count})`).join(", ")}.

## Published imported categories

| Category | Imported published | Subcategories represented |
| --- | --- | --- |
${categoryRows}

## Original Utilora templates

None are published. The 37 designs authored for Utilora were taken off the site on 2026-12-25 at the owner's request. Their definitions remain in the repository as engine test fixtures.

## Published imported quality and license mix

- Quality scores: range **${scoreRange[0]}–${scoreRange[1]}**, average **${avgScore}**; grades: ${qualityGrades.map(([grade, count]) => `${grade}: ${count}`).join(", ")}. Every published template has editable text layers on every page, within 20 pages and 80 layers per page, under 4 MB of project JSON, valid per the shared parser, no license conflicts, a verified author, and separately stored licensed source files.
- Published license mix: ${publishedLicense.map(([license, count]) => `${license} (${count})`).join(", ")}.
- Published duplicates: ${s.duplicatesRemoved} removed (${manifest.candidates
  .filter((c) => /Duplicate of/i.test(c.statusReason ?? ""))
  .map(
    (c) =>
      c.id.replace(/^cand-/, "") +
      " — duplicate of " +
      (c.statusReason
        .match(/Duplicate of (cand-[a-z0-9-]+)/)?.[1]
        ?.replace(/^cand-/, "") ?? "another design"),
  )
  .join(
    "; ",
  )}). Minor color/format variants are grouped by normalized/layout/perceptual fingerprinting rather than counted as separate designs.

## Rejections and failures

### Top non-conversion rejection reasons

${topRejections}

### Conversion failures (${conversionsFailed.length})

${failureReasons.map(([reason, count]) => `- **${count}×** ${esc(reason)}`).join("\n")}

Macro/script-bearing ODF packages and DOCX/Office macro payloads are rejected by design; no macro was executed. Some ODF downloads returned 404/oversized responses and were recorded as failed downloads (${manifest.candidates.filter((c) => c.downloadStatus === "failed").length}).

## Storage and infrastructure cost estimate

- **Measured repository storage for published templates:** ${s.storage.sourceBytes} source/attribution bytes + ${s.storage.previewBytes} preview bytes = **${s.storage.totalBytes} bytes (~${(s.storage.totalBytes / 1048576).toFixed(2)} MiB)** across ${s.storage.previewCount} preview files and ${published.length} stored source trees.
- The converted registry TypeScript (including full editable definitions) is also in the repository but not counted as R2 asset storage; a production R2 layout would store source objects, definition JSON and previews separately.
- **Cost estimate:** no Cloudflare resources were provisioned, so actual cost is **$0 measured**. At this batch size, storage is far below common R2/D1 free tiers; Cloudflare Queues generally requires the Workers Paid plan (currently listed around $5/month, subject to current Cloudflare pricing) once queues/Workers are deployed. A real 10,000-template library would need a dedicated storage/egress estimate before provisioning. No paid service was created or activated.

## Remaining blockers / honest notes

- 136 candidates are quarantined (84 missing author verification, 52 license conflicts) and remain unpublished; resolving them requires direct author/license confirmation, not assumptions.
- 40 conversion failures include 33 macro/script-bearing files, 4 oversized content streams, malformed packages, 1 Typst entrypoint without extractable sample content and 1 invalid project. They were not published.
- Typst/LaTeX/HTML/Markdown conversions are **reconstructed editable content** rather than compiled TeX/Typst rendering; limitations are displayed on every affected template. LibreOffice ODF conversions preserve structure and page geometry but cannot reproduce macros, indices, animations, charts and all media; these limits are stored per template.
- No deployment, Cloudflare resource provisioning, ad/subscription activation or native mobile work was performed. 500/1,000/2,500/5,000/10,000 targets remain open.
`;

writeFileSync(
  join(ROOT, "docs/TEMPLATE_SOURCE_REGISTRY.md"),
  await format(sourceDoc, { parser: "markdown" }),
);
writeFileSync(
  join(ROOT, "docs/TEMPLATE_LICENSING_REPORT.md"),
  await format(licensingDoc, { parser: "markdown" }),
);
writeFileSync(
  join(ROOT, "docs/TEMPLATE_COLLECTION_REPORT.md"),
  await format(collectionDoc, { parser: "markdown" }),
);
console.log("Generated source registry, licensing and collection reports.");
