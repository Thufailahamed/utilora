import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import {
  ROOT,
  STATE_FILE,
  fetchCached,
  readJson,
  sha256,
  slugify,
  truncate,
  writeJson,
} from "./lib.mjs";
import { parseProject, issue } from "../../packages/text-engine/templates.ts";
import { typstAdapter } from "../../packages/template-acquisition/adapters/typst.ts";
import { projectFeatures } from "../../packages/template-acquisition/adapters/common.ts";
import {
  LICENSE_RULES,
  buildAttribution,
  detectLicenseConflicts,
  extractEmbeddedLicenseNotices,
  licenseReview,
  normalizeLicense,
} from "../../packages/template-acquisition/licenses.ts";
import {
  canApprovePublication,
  findDuplicates,
  fingerprintProject,
  scoreQuality,
  tokenSet,
} from "../../packages/template-acquisition/quality.ts";
import { collectionsForSubcategory } from "../../packages/template-acquisition/project.ts";
import { templateSources } from "../../packages/template-acquisition/sources.ts";

const args = process.argv.slice(2);
const argValue = (name, fallback) => {
  const i = args.indexOf(name);
  return i >= 0 && args[i + 1] ? args[i + 1] : fallback;
};
const statePath = argValue("--state", STATE_FILE);
const existingState = existsSync(statePath)
  ? readJson(statePath)
  : {
      runAt: new Date().toISOString(),
      sourceId: "",
      candidates: [],
      sources: templateSources,
      originalTemplates: [],
    };
const sourceId = "typst-universe";
const source = templateSources.find((item) => item.id === sourceId);
if (!source || source.status !== "approved")
  throw new Error("Typst Universe source is not approved.");
const DATE = "2026-12-24";
const selection = readJson(
  join(ROOT, "scripts/template-acquisition/data/typst-universe-selection.json"),
);
const localRoot = process.env.TYPST_PACKAGES_DIR ?? "/tmp/typst-packages";
const b64 = (bytes) => Buffer.from(bytes).toString("base64");
const usedIds = new Set([
  ...existingState.candidates.map(
    (candidate) =>
      candidate.metadata?.designId ?? candidate.id.replace(/^cand-/, ""),
  ),
  ...(existingState.originalTemplates ?? []).map((template) => template.id),
]);
const existingConverted = existingState.candidates
  .filter(
    (candidate) =>
      candidate.lifecycle === "approved_for_publication" && candidate.project,
  )
  .map((candidate) => ({
    id: candidate.id,
    fingerprints: {
      sha256: candidate.metadata?.sourceSha256 ?? "",
      ...(candidate.fingerprints ?? {}),
    },
    tokens: new Set(candidate.tokens ?? []),
    pages: candidate.project.pages.length,
    quality: candidate.metadata?.qualityScore ?? 0,
  }));
function packageLicense(raw) {
  const text = String(raw ?? "").toLowerCase();
  if (
    text.includes("mit-0") &&
    text.includes("mit") &&
    !text.includes("mit-0 and") &&
    text.trim() === "mit and mit-0"
  )
    return "MIT";
  if (text.includes("and") && text.includes("mit-0")) return "MIT";
  return normalizeLicense(raw);
}
const newCandidates = [];
for (const item of selection) {
  let id = `typst-${slugify(item.name, 46)}`;
  let suffix = 2;
  while (usedIds.has(id)) id = `typst-${slugify(item.name, 46)}-${suffix++}`;
  usedIds.add(id);
  const sourceUrl = `https://github.com/typst/packages/tree/main/packages/preview/${item.name}/${item.version}`;
  const rawBase = `https://raw.githubusercontent.com/typst/packages/main/packages/preview/${item.name}/${item.version}`;
  const fileUrl = `${rawBase}/${item.file}`;
  const licenseId = packageLicense(item.license);
  const rule = LICENSE_RULES[licenseId];
  const author = item.authors
    .map((a) => a.replace(/<[^>]*>/g, "").trim())
    .filter(Boolean)
    .join(", ")
    .slice(0, 120);
  const licenseEvidenceBase = {
    sourceUrl: `${rawBase}/typst.toml`,
    sourceField: "typst.toml package license (and bundled LICENSE file)",
    sourceValue: `${item.license} · package ${item.name}@${item.version} · authors: ${item.authors.join(", ")}`,
    licenseUrl: rule.url,
    verifiedAt: DATE,
    embeddedLicenseNotices: [],
    conflicts: [],
  };
  const base = {
    id: `cand-${id}`,
    designId: id,
    sourceId,
    sourceUrl,
    sourceFileUrl: fileUrl,
    title: item.title,
    sourceTitle: item.name,
    description: truncate(item.description, 260),
    author,
    authorEvidence: `typst.toml authors field for ${item.name}@${item.version} (${author})`,
    license: licenseId,
    licenseUrl: rule.url,
    licenseEvidence: licenseEvidenceBase,
    format: "typ",
    category: item.category,
    subcategory: item.subcategory,
    tags: [
      ...new Set([
        item.subcategory.toLowerCase(),
        item.style.toLowerCase(),
        "typst",
        "typst-universe",
        ...item.keywords.slice(0, 5).map((k) => k.toLowerCase()),
      ]),
    ].slice(0, 12),
    style: item.style,
    language: "en",
    discoveredAt: DATE,
    lifecycle: "discovered",
    downloadStatus: "not-downloaded",
    conversionStatus: "not-converted",
  };
  let targetBytes;
  const localFile = join(
    localRoot,
    "packages",
    "preview",
    item.name,
    item.version,
    item.file,
  );
  try {
    if (existsSync(localFile))
      targetBytes = new Uint8Array(readFileSync(localFile));
    else
      targetBytes = await fetchCached(fileUrl, {
        maxBytes: 1_000_000,
        cacheKey: sha256(`${item.name}/${item.version}/${item.file}`),
      });
    base.downloadStatus = "downloaded";
    base.sourceBytes = targetBytes.length;
  } catch (error) {
    newCandidates.push({
      ...base,
      lifecycle: "rejected",
      downloadStatus: "failed",
      conversionStatus: "failed",
      error: `Download failed: ${error instanceof Error ? error.message : "unknown"}`,
      rejectionReason: `Download failed: ${error instanceof Error ? error.message : "unknown"}`,
      statusReason: `Download failed: ${error instanceof Error ? error.message : "unknown"}`,
    });
    continue;
  }
  let conversion;
  try {
    conversion = await typstAdapter().convert({
      id,
      bytes: targetBytes,
      filename: item.file,
      format: "typ",
      title: item.title,
      assets: new Map(),
    });
    parseProject(JSON.stringify(conversion.project), id);
    if (issue(conversion.project)) throw new Error(issue(conversion.project));
    base.conversionStatus = "converted";
  } catch (error) {
    newCandidates.push({
      ...base,
      lifecycle: "rejected",
      conversionStatus: "failed",
      error: `Conversion failed: ${error instanceof Error ? error.message : "unknown"}`,
      rejectionReason: `Conversion failed: ${error instanceof Error ? error.message : "unknown"}`,
      statusReason: `Conversion failed: ${error instanceof Error ? error.message : "unknown"}`,
    });
    continue;
  }
  const { project } = conversion;
  const notices = conversion.metadata.licenseNotices ?? [];
  const embedded = extractEmbeddedLicenseNotices(
    notices.map((text) => ({ where: "embedded metadata", text })),
  );
  const conflicts = detectLicenseConflicts(
    licenseId,
    notices.map((text) => ({ where: "embedded metadata", text })),
  );
  const licenseEvidence = {
    ...licenseEvidenceBase,
    embeddedLicenseNotices: embedded.notices,
    conflicts,
  };
  const attribution = buildAttribution({
    author,
    authorEvidence: base.authorEvidence,
    sourceTitle: item.name,
    sourceUrl,
    license: licenseId,
    licenseUrl: rule.url,
    modified: true,
  });
  const tokens = tokenSet(project);
  const fingerprints = fingerprintProject(project, targetBytes);
  const duplicates = findDuplicates(
    { id: base.id, fingerprints, tokens, pages: project.pages.length },
    existingConverted,
  );
  const features = projectFeatures(project);
  const quality = scoreQuality({
    project,
    sourceFormat: "typ",
    license: licenseId,
    licenseEvidence,
    author,
    authorEvidence: base.authorEvidence,
    sourceId,
    originalSourceUrl: sourceUrl,
    conversion: {
      editableFeatures: features,
      limitations: conversion.limitations,
      sourceFormat: "typ",
      sourcePages: conversion.metadata.pages,
    },
  });
  const metadataBase = {
    candidateId: base.id,
    designId: id,
    title: item.title,
    description: base.description,
    category: item.category,
    subcategory: item.subcategory,
    tags: base.tags,
    style: item.style,
    intendedUse: `${item.subcategory} template reconstructed from the licensed ${item.name} Typst package.`,
    language: "en",
    width: project.width,
    height: project.height,
    pageCount: project.pages.length,
    editableFeatures: features,
    exportFormats: ["SVG", "PNG", "JPEG", "JSON", "PDF"],
    previewPath: `/templates-previews/${id}.svg`,
    originalSourceUrl: sourceUrl,
    originalFileUrl: fileUrl,
    originalAuthor: author,
    authorEvidence: base.authorEvidence,
    license: licenseId,
    licenseUrl: rule.url,
    licenseEvidence,
    attribution,
    importDate: DATE,
    qualityScore: quality.total,
    quality,
    publicationStatus: "quality_review",
    sourceId,
    sourceName: source.name,
    sourceFormat: "typ",
    sourceSha256: fingerprints.sha256,
    sourceBytes: targetBytes.length,
    conversionLimitations: conversion.limitations,
    collections: collectionsForSubcategory(item.subcategory),
    duplicateOf: duplicates[0]?.candidateId?.replace(/^cand-/, ""),
    duplicates,
  };
  const gate = canApprovePublication(metadataBase);
  const review = licenseReview(licenseId);
  let lifecycle = "approved_for_publication";
  const reasons = [];
  if (conflicts.length) {
    lifecycle = "quarantined";
    reasons.push(...conflicts);
  } else if (!author) {
    lifecycle = "quarantined";
    reasons.push(
      "Original author could not be verified from package metadata.",
    );
  } else if (
    !review.eligible ||
    review.requiresManualReview ||
    !rule.autoApprove
  ) {
    lifecycle = "quarantined";
    reasons.push(review.reason);
  } else if (duplicates.length) {
    lifecycle = "rejected";
    reasons.push(
      `Duplicate of ${duplicates[0].candidateId} (${duplicates[0].kind}).`,
    );
  } else if (!gate.approved) {
    lifecycle = "rejected";
    reasons.push(...gate.reasons);
  } else
    reasons.push(
      "Passed automated license, quality, duplicate and project validation gates; awaiting explicit publication approval.",
    );
  metadataBase.publicationStatus = lifecycle;
  const sourceFiles = [];
  for (const file of item.files) {
    const local = join(
      localRoot,
      "packages",
      "preview",
      item.name,
      item.version,
      file.path,
    );
    try {
      const bytes = existsSync(local)
        ? new Uint8Array(readFileSync(local))
        : await fetchCached(`${rawBase}/${file.path}`, {
            maxBytes: 1_000_000,
            cacheKey: sha256(`${item.name}/${item.version}/${file.path}`),
          });
      sourceFiles.push({ path: file.path, base64: b64(bytes) });
    } catch {
      // Optional support files can be absent; the entrypoint and license are already downloaded.
    }
  }
  const candidate = {
    ...base,
    licenseEvidence,
    lifecycle,
    statusReason: reasons.join(" "),
    rejectionReason:
      lifecycle === "rejected" || lifecycle === "quarantined"
        ? reasons.join(" ")
        : undefined,
    metadata: metadataBase,
    sourceFiles,
    ...(lifecycle === "approved_for_publication"
      ? { project, tokens: [...tokens], fingerprints }
      : {}),
  };
  newCandidates.push(candidate);
  if (lifecycle === "approved_for_publication")
    existingConverted.push({
      id: base.id,
      fingerprints,
      tokens,
      pages: project.pages.length,
      quality: quality.total,
    });
}
const merged = {
  ...existingState,
  runAt: new Date().toISOString(),
  sources: templateSources,
  candidates: [...existingState.candidates, ...newCandidates],
};
writeJson(statePath, merged);
for (const candidate of newCandidates)
  console.log(
    candidate.id.padEnd(46),
    candidate.lifecycle.padEnd(22),
    String(candidate.metadata?.qualityScore ?? "-").padStart(5),
    candidate.metadata?.category ?? "",
    candidate.metadata?.subcategory ?? "",
    (candidate.statusReason ?? candidate.error ?? "").slice(0, 100),
  );
console.log(
  `Appended ${newCandidates.length} Typst Universe candidates; total ${merged.candidates.length}.`,
);
