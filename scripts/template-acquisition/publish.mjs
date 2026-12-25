import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import {
  ROOT,
  STATE_FILE,
  fetchCached,
  readJson,
  truncate,
  writeJson,
} from "./lib.mjs";
import { originalTemplateDesigns } from "../../packages/tool-registry/templates.ts";
import { extraOriginalDesigns } from "../../packages/tool-registry/templates-original-extra.ts";
import { parseProject, issue } from "../../packages/text-engine/templates.ts";
import { renderProjectSvg } from "../../packages/template-acquisition/preview.ts";
import { LICENSE_RULES } from "../../packages/template-acquisition/licenses.ts";
import { templateSources } from "../../packages/template-acquisition/sources.ts";

const args = process.argv.slice(2);
const argValue = (name, fallback) => {
  const i = args.indexOf(name);
  return i >= 0 && args[i + 1] ? args[i + 1] : fallback;
};
const statePath = argValue("--state", STATE_FILE);
const approvedFlag = args.includes("--approve-all-reviewed");
const state = readJson(statePath);
const acquiredDir = join(ROOT, "templates", "acquired");
const previewDir = join(ROOT, "apps", "web", "public", "templates-previews");
const originalSubcategory = {
  "field-resume": "Resume",
  "folio-graduate": "Resume",
  "scope-proposal": "Proposal",
  "standup-agenda": "Meeting agenda",
  "ledger-invoice": "Invoice",
  "estimate-print": "Quotation",
  "canopy-pitch": "Pitch deck",
  "night-class": "Presentation",
  "orbit-post": "Social media graphic",
  "fresh-thumbnail": "YouTube thumbnail",
  "week-map": "Weekly planner",
  "streak-log": "Habit tracker",
  "times-lab": "Worksheet",
  "botany-cards": "Flashcard",
  "honours-award": "Certificate",
  "vows-invitation": "Invitation",
  "open-press": "Poster",
  "counter-menu": "Menu",
  "pantry-card": "Recipe card",
  "route-trip": "Travel planner",
  "fold-contact": "Business card",
  "north-letter": "Letterhead",
};
// Unpublished designs. Their titles and ids stay reserved.
const reservedTemplates = [
  ...originalTemplateDesigns.map((design) => ({
    id: design.id,
    title: design.title,
    category: design.group,
    subcategory: originalSubcategory[design.id] ?? design.group,
    style: design.style,
    pages: design.pages.length,
  })),
  ...extraOriginalDesigns.map((design) => ({
    id: design.id,
    title: design.title,
    category: design.group,
    subcategory: design.subcategory ?? design.group,
    style: design.style,
    pages: design.pages.length,
  })),
];
const titleOwners = new Map(
  reservedTemplates.map((item) => [item.title.trim().toLowerCase(), item.id]),
);
const usedDesignIds = new Set(reservedTemplates.map((item) => item.id));

function uniqueDisplayTitle(title, format) {
  let candidate = title.trim();
  const key = candidate.toLowerCase();
  if (!titleOwners.has(key)) {
    titleOwners.set(key, "imported");
    return candidate;
  }
  candidate = `${title.trim()} · ${format.toUpperCase()}`;
  let suffix = 2;
  while (titleOwners.has(candidate.toLowerCase())) {
    candidate = `${title.trim()} · ${format.toUpperCase()} ${suffix++}`;
  }
  titleOwners.set(candidate.toLowerCase(), "imported");
  return candidate;
}

function attributionMarkdown(candidate, metadata, sourcePaths) {
  const rule = LICENSE_RULES[metadata.license];
  return [
    `# Attribution — ${metadata.title}`,
    "",
    "This template was imported into Utilora by adapting the original licensed source file.",
    "",
    `- **Original title:** ${candidate.sourceTitle ?? metadata.title}`,
    `- **Original author:** ${metadata.originalAuthor}`,
    `- **Author evidence:** ${metadata.authorEvidence}`,
    `- **Original source:** ${metadata.originalSourceUrl}`,
    `- **Original file:** ${metadata.originalFileUrl}`,
    `- **License identifier:** ${metadata.license} (${rule.label})`,
    `- **License URL:** ${metadata.licenseUrl}`,
    `- **License verified:** ${metadata.licenseEvidence.verifiedAt}`,
    `- **Source field:** ${metadata.licenseEvidence.sourceField}`,
    `- **Source value:** ${metadata.licenseEvidence.sourceValue}`,
    `- **Conversion date:** ${metadata.importDate}`,
    "",
    "## Required attribution",
    "",
    metadata.attribution,
    "",
    "## Conversion notes and limitations",
    "",
    ...metadata.conversionLimitations.map((note) => `- ${note}`),
    "",
    "## Stored original source files",
    "",
    ...sourcePaths.map((path) => `- ${path}`),
    "",
  ].join("\n");
}

const staged = state.candidates.filter(
  (candidate) => candidate.lifecycle === "approved_for_publication",
);
console.log(
  `${staged.length} candidate(s) staged at approved_for_publication. ${approvedFlag ? "Explicit approval flag provided — publishing reviewed templates." : "No publication performed; pass --approve-all-reviewed after review."}`,
);
if (!approvedFlag) process.exit(0);

rmSync(acquiredDir, { recursive: true, force: true });
mkdirSync(acquiredDir, { recursive: true });
mkdirSync(previewDir, { recursive: true });

const acquiredDesigns = [];
let storedSourceBytes = 0;
let previewBytes = 0;
const publishedCandidates = new Set();
for (const candidate of staged) {
  const metadata = candidate.metadata;
  if (!metadata || !candidate.project) {
    candidate.lifecycle = "rejected";
    candidate.statusReason =
      "Missing converted project or metadata at publication gate.";
    continue;
  }
  const designId =
    metadata.designId ??
    candidate.designId ??
    candidate.id.replace(/^cand-/, "");
  if (usedDesignIds.has(designId)) {
    candidate.lifecycle = "rejected";
    candidate.statusReason = `Duplicate design id ${designId}.`;
    continue;
  }
  usedDesignIds.add(designId);
  let project = candidate.project;
  project = parseProject(JSON.stringify(project), project.id);
  if (issue(project)) {
    candidate.lifecycle = "rejected";
    candidate.statusReason =
      issue(project) ?? "Project failed validation at publication gate.";
    continue;
  }
  if (
    project.pages.some(
      (page) =>
        !page.layers.some(
          (layer) => layer.kind === "text" || layer.kind === "bill",
        ),
    )
  ) {
    candidate.lifecycle = "rejected";
    candidate.statusReason =
      "Rejected at publication review: one or more pages contain no editable text layer.";
    candidate.rejectionReason = candidate.statusReason;
    continue;
  }
  const format = metadata.sourceFormat ?? candidate.format;
  const dir = join(acquiredDir, designId, "source");
  mkdirSync(dir, { recursive: true });
  const storedPaths = [];
  if (Array.isArray(candidate.sourceFiles) && candidate.sourceFiles.length) {
    for (const file of candidate.sourceFiles) {
      const relative = file.path.replace(/\.\./g, "_").replace(/^\/+/, "");
      const target = join(dir, relative);
      mkdirSync(join(target, ".."), { recursive: true });
      const bytes = Buffer.from(file.base64, "base64");
      writeFileSync(target, bytes);
      storedSourceBytes += bytes.length;
      storedPaths.push(`templates/acquired/${designId}/source/${relative}`);
    }
  } else {
    const bytes = await fetchCached(candidate.sourceFileUrl, {
      maxBytes: 4 * 1024 * 1024,
    });
    const target = join(dir, `source.${format}`);
    writeFileSync(target, bytes);
    storedSourceBytes += bytes.length;
    storedPaths.push(`templates/acquired/${designId}/source/source.${format}`);
  }
  metadata.designId = designId;
  metadata.title = uniqueDisplayTitle(metadata.title, format);
  const rawDescription = (metadata.description ?? "").trim();
  const sourceNote =
    rawDescription && !/^Editable template from/i.test(rawDescription)
      ? rawDescription
      : "";
  metadata.description = truncate(
    `${metadata.title} — editable ${metadata.subcategory.toLowerCase()} (${metadata.style.toLowerCase()} style) converted from ${metadata.sourceName} ${format.toUpperCase()}.${sourceNote ? ` ${sourceNote}` : " Edit text, shapes and page size locally, then export PDF, PNG, SVG or JSON."}`,
    300,
  );
  metadata.storedSourcePath = storedPaths[0];
  metadata.storedDefinitionPath =
    "packages/tool-registry/templates-acquired.ts";
  metadata.publicationStatus = "published";
  metadata.previewPath = `/templates-previews/${designId}.svg`;
  metadata.licenseEvidence = {
    ...metadata.licenseEvidence,
    checksum: metadata.sourceSha256,
  };
  writeFileSync(
    join(acquiredDir, designId, "ATTRIBUTION.md"),
    attributionMarkdown(candidate, metadata, storedPaths),
  );
  const svg = renderProjectSvg(project, 0, { includeTitle: true });
  writeFileSync(join(previewDir, `${designId}.svg`), svg);
  previewBytes += Buffer.byteLength(svg);
  candidate.lifecycle = "published";
  candidate.statusReason =
    "Published after explicit operator approval following automated license, quality, duplicate and project checks.";
  candidate.rejectionReason = undefined;
  candidate.project = undefined;
  candidate.tokens = undefined;
  candidate.fingerprints = undefined;
  candidate.sourceFiles = undefined;
  publishedCandidates.add(candidate.id);
  acquiredDesigns.push({
    version: 1,
    id: designId,
    title: metadata.title,
    group: metadata.category,
    style: metadata.style,
    description: metadata.description,
    width: project.width,
    height: project.height,
    pages: project.pages,
    tags: metadata.tags,
    license: metadata.license,
    formats: metadata.exportFormats,
    subcategory: metadata.subcategory,
    collections: metadata.collections,
    language: metadata.language,
    sourceName: metadata.sourceName,
    sourceUrl: metadata.originalSourceUrl,
    author: metadata.originalAuthor,
    licenseUrl: metadata.licenseUrl,
    attribution: metadata.attribution.text,
    attributionRequirement: metadata.attribution.requirement,
    editableFeatures: metadata.editableFeatures,
    conversionLimitations: metadata.conversionLimitations,
    verifiedAt: metadata.licenseEvidence.verifiedAt,
    qualityScore: metadata.qualityScore,
    sourceFormat: metadata.sourceFormat,
    sourceId: metadata.sourceId,
  });
}

const acquiredSource = `import type { Design } from "./templates";

/** Generated by node --experimental-strip-types scripts/template-acquisition/publish.mjs. Do not edit manually. */
export const acquiredDesigns: Design[] = ${JSON.stringify(acquiredDesigns, null, 2)};
`;
writeFileSync(
  join(ROOT, "packages", "tool-registry", "templates-acquired.ts"),
  acquiredSource,
);

const candidates = state.candidates.map((candidate) => {
  const { project, tokens, fingerprints, sourceFiles, ...rest } = candidate;
  void project;
  void tokens;
  void fingerprints;
  void sourceFiles;
  return rest;
});
const published = candidates.filter(
  (candidate) => candidate.lifecycle === "published",
);
const converted = candidates.filter(
  (candidate) => candidate.conversionStatus === "converted",
);
const downloaded = candidates.filter(
  (candidate) => candidate.downloadStatus === "downloaded",
);
const conflicts = candidates.reduce(
  (sum, candidate) => sum + (candidate.licenseEvidence?.conflicts?.length ?? 0),
  0,
);
const missingAuthor = candidates.filter(
  (candidate) =>
    candidate.lifecycle === "quarantined" &&
    /author/i.test(candidate.statusReason ?? ""),
).length;
const duplicatesRemoved = candidates.filter(
  (candidate) =>
    candidate.metadata?.duplicateOf ||
    /Duplicate of/i.test(
      candidate.statusReason ?? candidate.rejectionReason ?? "",
    ),
).length;
const licenseEligible = candidates.filter((candidate) => {
  const license = candidate.license;
  const rule = LICENSE_RULES[license];
  if (!rule?.autoApprove) return false;
  if ((candidate.licenseEvidence?.conflicts?.length ?? 0) > 0) return false;
  return Boolean(candidate.author || candidate.metadata?.originalAuthor);
}).length;
const sourceCounts = {
  libreofficeExtensionsListed: 718,
  libreofficeExtensionsProcessed: candidates.filter(
    (c) => c.sourceId === "libreoffice-extensions",
  ).length,
  typstOfficialReviewed: candidates.filter(
    (c) => c.sourceId === "typst-templates",
  ).length,
  typstUniverseReviewed: 60,
  typstUniverseAttempted: candidates.filter(
    (c) => c.sourceId === "typst-universe",
  ).length,
  githubFilesReviewed: candidates.filter(
    (c) => c.sourceId === "github-permissive-repos",
  ).length,
};
const manifest = {
  generatedAt: new Date().toISOString(),
  phase: "15.1",
  target: 100,
  sources: templateSources,
  candidates,
  originalTemplates: [],
  summary: {
    sourcesDiscovered: templateSources.length,
    sourcesApproved: templateSources.filter(
      (source) => source.status === "approved",
    ).length,
    sourcesRejected: templateSources.filter(
      (source) => source.status === "rejected",
    ).length,
    templatesDiscovered:
      sourceCounts.libreofficeExtensionsListed +
      sourceCounts.typstOfficialReviewed +
      sourceCounts.typstUniverseReviewed +
      sourceCounts.githubFilesReviewed,
    templatesLegallyEligible: licenseEligible,
    templatesDownloaded: downloaded.length,
    templatesImported: converted.length,
    fullyEditableTemplates: published.length,
    originalTemplates: 0,
    importedPublishedTemplates: published.length,
    publishedTemplates: published.length,
    duplicatesRemoved,
    licensingIssues: candidates.filter(
      (candidate) => candidate.lifecycle === "quarantined",
    ).length,
    licenseConflicts: conflicts,
    missingAuthor,
    conversionFailures: candidates.filter(
      (candidate) => candidate.conversionStatus === "failed",
    ).length,
    quarantined: candidates.filter(
      (candidate) => candidate.lifecycle === "quarantined",
    ).length,
    discoveryBreakdown: sourceCounts,
    storage: {
      sourceBytes: storedSourceBytes,
      previewCount: published.length,
      previewBytes,
      totalBytes: storedSourceBytes + previewBytes,
    },
  },
};
writeJson(
  join(
    ROOT,
    "packages",
    "template-acquisition",
    "data",
    "collection-manifest.json",
  ),
  manifest,
);
function writeManifestTs(value) {
  const source = `import type { CollectionManifest } from "./types.ts";

/** Generated by scripts/template-acquisition/publish.mjs and finalize-manifest.mjs. */
export const collectionManifest: CollectionManifest = ${JSON.stringify(value, null, 2)};
`;
  writeFileSync(
    join(ROOT, "packages", "template-acquisition", "collection.generated.ts"),
    source,
  );
}
writeManifestTs(manifest);
console.log(
  `Published ${published.length} imported templates. Stored ${(storedSourceBytes / 1024).toFixed(0)} KiB source and ${published.length} acquired previews (${(previewBytes / 1024).toFixed(0)} KiB).`,
);
console.log(JSON.stringify(manifest.summary, null, 2));
