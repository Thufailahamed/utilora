import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { execFileSync } from "node:child_process";
import {
  CACHE,
  STATE_FILE,
  cleanDisplayTitle,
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
const sourceId = "typst-templates";
const source = templateSources.find((item) => item.id === sourceId);
if (!source || source.status !== "approved")
  throw new Error("Typst official templates source is not approved.");
const DATE = "2026-12-24";
const OFFICIAL_REPO = join(CACHE, "typst-templates");
if (!existsSync(OFFICIAL_REPO)) {
  execFileSync(
    "git",
    [
      "clone",
      "--depth",
      "1",
      "https://github.com/typst/templates",
      OFFICIAL_REPO,
    ],
    { stdio: "pipe" },
  );
}
const names = readdirSync(OFFICIAL_REPO).filter((name) =>
  existsSync(join(OFFICIAL_REPO, name, "template", "main.typ")),
);
if (!names.length)
  throw new Error("No official Typst templates found in repository clone.");

function parseToml(text) {
  const value = (key) =>
    text.match(new RegExp(`^${key}\\s*=\\s*"([^"]*)"`, "m"))?.[1];
  const array = (key) =>
    text
      .match(new RegExp(`^${key}\\s*=\\s*\\[([^\\]]*)\\]`, "m"))?.[1]
      ?.match(/"([^"]*)"/g)
      ?.map((part) => part.slice(1, -1)) ?? [];
  return {
    name: value("name"),
    version: value("version"),
    license: value("license"),
    description: value("description"),
    authors: array("authors"),
    keywords: array("keywords"),
    categories: array("categories"),
  };
}

function categoryFor(name, meta) {
  const text =
    `${name} ${meta.description ?? ""} ${meta.keywords.join(" ")}`.toLowerCase();
  if (/letter/.test(text) && !/newsletter/.test(text))
    return {
      category: "Branding",
      subcategory: "Letterhead",
      style: /appreciated|classic|formal/.test(text)
        ? "Corporate"
        : "Minimalist",
    };
  if (/newsletter|announcement|news/.test(text))
    return {
      category: "Social",
      subcategory: "Marketing banner",
      style: "Editorial",
    };
  if (/book|novel|fiction|story/.test(text))
    return {
      category: "Lifestyle",
      subcategory: "Printable",
      style: "Editorial",
    };
  if (/invoice|billing/.test(text))
    return { category: "Finance", subcategory: "Invoice", style: "Minimalist" };
  if (/resume|\bcv\b|curriculum/.test(text))
    return {
      category: "Career",
      subcategory: "Resume",
      style: /academic|acad|classic/.test(text) ? "Academic" : "Minimalist",
    };
  if (/presentation|slides|deck|slide/.test(text))
    return {
      category: "Presentations",
      subcategory: /pitch|startup/.test(text) ? "Pitch deck" : "Presentation",
      style: "Modern",
    };
  if (/calendar/.test(text))
    return {
      category: "Planners",
      subcategory: "Calendar",
      style: "Minimalist",
    };
  if (
    /paper|journal|conference|mathematic|ieee|ams|thesis|report|proposal/.test(
      text,
    )
  )
    return {
      category: "Business",
      subcategory: "Report",
      style: /ieee|ams|math/.test(text) ? "Academic" : "Editorial",
    };
  return { category: "Business", subcategory: "Report", style: "Minimalist" };
}

const B64 = (bytes) => Buffer.from(bytes).toString("base64");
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
      sha256:
        candidate.metadata?.sourceSha256 ??
        sha256(Buffer.from(JSON.stringify(candidate.project))),
      normalizedTextHash: "",
      structureHash: "",
      colorIndependentLayoutHash: "",
      perceptualHash: "",
      ...(candidate.fingerprints ?? {}),
    },
    tokens: new Set(candidate.tokens ?? []),
    pages: candidate.project.pages.length,
    quality: candidate.metadata?.qualityScore ?? 0,
  }));
const newCandidates = [];

for (const name of names.sort()) {
  const dir = join(OFFICIAL_REPO, name);
  const tomlText = readFileSync(join(dir, "typst.toml"), "utf8");
  const meta = parseToml(tomlText);
  const licenseId = normalizeLicense(meta.license ?? "");
  const title = cleanDisplayTitle(
    {
      "appreciated-letter": "Appreciated letter",
      badformer: "Badformer game",
      "cereal-words": "Cereal words puzzle",
      "charged-ieee": "Charged IEEE paper",
      "dashing-dept-news": "Dashing department newsletter",
      icicle: "Icicle game",
      "unequivocal-ams": "Unequivocal AMS paper",
      "wonderous-book": "Wonderous book",
    }[name] ?? name.replace(/[-_]/g, " "),
  );
  let id = `typst-${slugify(name, 46)}`;
  let suffix = 2;
  while (usedIds.has(id)) id = `typst-${slugify(name, 46)}-${suffix++}`;
  usedIds.add(id);
  const rawTitle = meta.name ?? name;
  const description = truncate(
    meta.description ??
      "Typst template reconstructed into an editable Utilora document.",
    260,
  );
  const sourceUrl = `https://github.com/typst/templates/tree/main/${name}`;
  const fileUrl = `https://raw.githubusercontent.com/typst/templates/main/${name}/template/main.typ`;
  const author = (meta.authors[0] ?? "Typst GmbH")
    .replace(/<[^>]*>/g, "")
    .replace(/\s+/g, " ")
    .trim();
  const base = {
    id: `cand-${id}`,
    designId: id,
    sourceId,
    sourceUrl,
    sourceFileUrl: fileUrl,
    title,
    sourceTitle: rawTitle,
    description,
    author,
    authorEvidence: `typst.toml authors field for ${name} (${author})`,
    license: licenseId,
    licenseUrl: LICENSE_RULES[licenseId]?.url,
    licenseEvidence: {
      sourceUrl: `https://raw.githubusercontent.com/typst/templates/main/${name}/typst.toml`,
      sourceField: "typst.toml package license (plus bundled LICENSE file)",
      sourceValue: `${meta.license ?? "missing"} · package ${meta.name}@${meta.version} · authors: ${meta.authors.join(", ")}`,
      licenseUrl: LICENSE_RULES[licenseId]?.url,
      verifiedAt: DATE,
      embeddedLicenseNotices: [],
      conflicts: [],
    },
    format: "typ",
    category: "Business",
    subcategory: "Report",
    tags: [],
    style: "Minimalist",
    language: "en",
    discoveredAt: DATE,
    lifecycle: "discovered",
    downloadStatus: "not-downloaded",
    conversionStatus: "not-converted",
  };
  if (/^(badformer|cereal-words|icicle)$/.test(name)) {
    newCandidates.push({
      ...base,
      lifecycle: "rejected",
      downloadStatus: "not-downloaded",
      conversionStatus: "unsupported",
      rejectionReason:
        "Interactive Typst game/puzzle, not a document or design template in the target categories.",
      statusReason:
        "Interactive Typst game/puzzle, not a document or design template in the target categories.",
    });
    continue;
  }
  const mainBytes = new Uint8Array(
    readFileSync(join(dir, "template", "main.typ")),
  );
  base.downloadStatus = "downloaded";
  base.sourceBytes = mainBytes.length;
  const category = categoryFor(name, meta);
  let conversion;
  try {
    conversion = await typstAdapter().convert({
      id,
      bytes: mainBytes,
      filename: "main.typ",
      format: "typ",
      title: rawTitle,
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
      error: `Conversion failed: ${error instanceof Error ? error.message : "unknown error"}`,
      rejectionReason: `Conversion failed: ${error instanceof Error ? error.message : "unknown error"}`,
      statusReason: `Conversion failed: ${error instanceof Error ? error.message : "unknown error"}`,
    });
    continue;
  }
  const { project } = conversion;
  const rule = LICENSE_RULES[licenseId];
  const review = licenseReview(licenseId);
  const notices = conversion.metadata.licenseNotices ?? [];
  const embedded = extractEmbeddedLicenseNotices(
    notices.map((text) => ({ where: "embedded metadata", text })),
  );
  const conflicts = detectLicenseConflicts(
    licenseId,
    notices.map((text) => ({ where: "embedded metadata", text })),
  );
  const licenseEvidence = {
    ...base.licenseEvidence,
    embeddedLicenseNotices: embedded.notices,
    conflicts,
  };
  const attribution = buildAttribution({
    author,
    authorEvidence: base.authorEvidence,
    sourceTitle: rawTitle,
    sourceUrl,
    license: licenseId,
    licenseUrl: licenseEvidence.licenseUrl,
    modified: true,
  });
  const tokens = tokenSet(project);
  const fingerprints = fingerprintProject(project, mainBytes);
  const duplicates = findDuplicates(
    { id: base.id, fingerprints, tokens, pages: project.pages.length },
    existingConverted,
  );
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
      editableFeatures: projectFeatures(project),
      limitations: conversion.limitations,
      sourceFormat: "typ",
      sourcePages: conversion.metadata.pages,
    },
  });
  const metadataBase = {
    candidateId: base.id,
    designId: id,
    title,
    description,
    category: category.category,
    subcategory: category.subcategory,
    tags: [
      ...new Set([
        category.subcategory.toLowerCase(),
        category.style.toLowerCase(),
        "typst",
        "typ",
        ...meta.keywords.slice(0, 5).map((keyword) => keyword.toLowerCase()),
      ]),
    ].slice(0, 12),
    style: category.style,
    intendedUse: `${category.subcategory} template reconstructed from a licensed Typst package.`,
    language: "en",
    width: project.width,
    height: project.height,
    pageCount: project.pages.length,
    editableFeatures: projectFeatures(project),
    exportFormats: ["SVG", "PNG", "JPEG", "JSON", "PDF"],
    previewPath: `/templates-previews/${id}.svg`,
    originalSourceUrl: sourceUrl,
    originalFileUrl: fileUrl,
    originalAuthor: author,
    authorEvidence: base.authorEvidence,
    license: licenseId,
    licenseUrl: licenseEvidence.licenseUrl,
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
    sourceBytes: mainBytes.length,
    conversionLimitations: conversion.limitations,
    collections: collectionsForSubcategory(category.subcategory),
    duplicateOf: duplicates[0]?.candidateId?.replace(/^cand-/, ""),
    duplicates,
  };
  const gate = canApprovePublication(metadataBase);
  let lifecycle = "approved_for_publication";
  const reasons = [];
  if (conflicts.length) {
    lifecycle = "quarantined";
    reasons.push(...conflicts);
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
  } else {
    reasons.push(
      "Passed automated license, quality, duplicate and project validation gates; awaiting explicit publication approval.",
    );
  }
  metadataBase.publicationStatus = lifecycle;
  const sourceFiles = [];
  for (const relative of [
    "template/main.typ",
    "lib.typ",
    "typst.toml",
    "LICENSE",
    "README.md",
  ]) {
    const file = join(dir, relative);
    if (
      existsSync(file) &&
      statSync(file).isFile() &&
      statSync(file).size < 1_500_000
    )
      sourceFiles.push({ path: relative, base64: B64(readFileSync(file)) });
  }
  const candidate = {
    ...base,
    licenseEvidence,
    category: category.category,
    subcategory: category.subcategory,
    tags: metadataBase.tags,
    style: category.style,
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
    (candidate.statusReason ?? candidate.error ?? "").slice(0, 80),
  );
console.log(
  `Appended ${newCandidates.length} Typst candidates to ${statePath}; total ${merged.candidates.length}.`,
);
