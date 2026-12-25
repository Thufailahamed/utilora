import { existsSync } from "node:fs";
import {
  STATE_FILE,
  fetchCached,
  readJson,
  sha256,
  writeJson,
} from "./lib.mjs";
import { parseProject, issue } from "../../packages/text-engine/templates.ts";
import { latexAdapter } from "../../packages/template-acquisition/adapters/latex.ts";
import { markdownAdapter } from "../../packages/template-acquisition/adapters/markup.ts";
import { projectFeatures } from "../../packages/template-acquisition/adapters/common.ts";
import {
  LICENSE_RULES,
  buildAttribution,
  detectLicenseConflicts,
  extractEmbeddedLicenseNotices,
  licenseReview,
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
const sourceId = "github-permissive-repos";
const source = templateSources.find((item) => item.id === sourceId);
if (!source || source.status !== "approved")
  throw new Error("GitHub permissive repository source is not approved.");
const DATE = "2026-12-24";
const b64 = (bytes) => Buffer.from(bytes).toString("base64");

const entries = [
  {
    id: "gh-markdown-cv",
    repo: "elipapa/markdown-cv",
    branch: "master",
    file: "index.md",
    format: "md",
    title: "Markdown CV",
    category: "Career",
    subcategory: "Resume",
    style: "Minimalist",
    description:
      "A simple readable Markdown CV starter that can be published as a clean single-column resume.",
    author: "Eliseo Papa",
    authorEvidence:
      "MIT LICENSE copyright line: Copyright (c) 2015 Eliseo Papa",
  },
  {
    id: "gh-billryan-resume",
    repo: "billryan/resume",
    branch: "master",
    file: "resume.tex",
    format: "tex",
    title: "Elegant LaTeX Resume",
    category: "Career",
    subcategory: "Resume",
    style: "Elegant",
    description:
      "An elegant two-column LaTeX resume template with education, experience and project sections.",
    author: "Bill Ryan",
    authorEvidence:
      "GitHub repository owner/commit author billryan; README describes Bill Ryan's elegant LaTeX resume",
  },
  {
    id: "gh-latexcv-modern",
    repo: "jankapunkt/latexcv",
    branch: "master",
    file: "modern/main.tex",
    format: "tex",
    title: "LaTeX CV — Modern sidebar",
    category: "Career",
    subcategory: "Resume",
    style: "Modern",
    description:
      "A modern LaTeX CV with a shaded sidebar, structured contact details and experience sections.",
    author: "Jan Küster",
    authorEvidence: "MIT LICENSE copyright line: Copyright (c) 2015 Jan Küster",
  },
];

const usedIds = new Set(
  existingState.candidates.map(
    (c) => c.metadata?.designId ?? c.id.replace(/^cand-/, ""),
  ),
);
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
const newCandidates = [];
for (const entry of entries) {
  let id = entry.id;
  let suffix = 2;
  while (usedIds.has(id)) id = `${entry.id}-${suffix++}`;
  usedIds.add(id);
  const rawBase = `https://raw.githubusercontent.com/${entry.repo}/${entry.branch}`;
  const sourceUrl = `https://github.com/${entry.repo}/blob/${entry.branch}/${entry.file}`;
  const fileUrl = `${rawBase}/${entry.file}`;
  let licenseText = "";
  try {
    licenseText = new TextDecoder().decode(
      await fetchCached(`${rawBase}/LICENSE`, {
        maxBytes: 200_000,
        cacheKey: sha256(`github-license/${entry.repo}`),
      }),
    );
  } catch (error) {
    newCandidates.push({
      id: `cand-${id}`,
      designId: id,
      sourceId,
      sourceUrl,
      sourceFileUrl: fileUrl,
      title: entry.title,
      sourceTitle: entry.file,
      description: entry.description,
      author: entry.author,
      authorEvidence: entry.authorEvidence,
      license: "NOASSERTION",
      licenseEvidence: {
        sourceUrl: `${rawBase}/LICENSE`,
        sourceField: "Repository LICENSE",
        sourceValue: "License file could not be downloaded.",
        verifiedAt: DATE,
        embeddedLicenseNotices: [],
        conflicts: ["Repository LICENSE could not be verified."],
      },
      format: entry.format,
      category: entry.category,
      subcategory: entry.subcategory,
      tags: [
        entry.subcategory.toLowerCase(),
        entry.style.toLowerCase(),
        "github",
        entry.format,
      ],
      style: entry.style,
      language: "en",
      discoveredAt: DATE,
      lifecycle: "quarantined",
      downloadStatus: "not-downloaded",
      conversionStatus: "not-converted",
      statusReason: `License download failed: ${error instanceof Error ? error.message : "unknown"}`,
      rejectionReason: `License download failed: ${error instanceof Error ? error.message : "unknown"}`,
    });
    continue;
  }
  const isMit =
    /MIT License|Permission is hereby granted, free of charge/i.test(
      licenseText,
    );
  const licenseId = isMit ? "MIT" : "UNKNOWN";
  const rule = LICENSE_RULES[licenseId];
  const licenseEvidenceBase = {
    sourceUrl: `${rawBase}/LICENSE`,
    sourceField: "Repository LICENSE file",
    sourceValue: licenseText.replace(/\s+/g, " ").trim().slice(0, 280),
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
    title: entry.title,
    sourceTitle: entry.file,
    description: entry.description,
    author: entry.author,
    authorEvidence: entry.authorEvidence,
    license: licenseId,
    licenseUrl: rule.url,
    licenseEvidence: licenseEvidenceBase,
    format: entry.format,
    category: entry.category,
    subcategory: entry.subcategory,
    tags: [
      entry.subcategory.toLowerCase(),
      entry.style.toLowerCase(),
      "github",
      entry.format,
    ],
    style: entry.style,
    language: "en",
    discoveredAt: DATE,
    lifecycle: "discovered",
    downloadStatus: "not-downloaded",
    conversionStatus: "not-converted",
  };
  let bytes;
  try {
    bytes = await fetchCached(fileUrl, {
      maxBytes: 1_000_000,
      cacheKey: sha256(`${entry.repo}/${entry.file}`),
    });
    base.downloadStatus = "downloaded";
    base.sourceBytes = bytes.length;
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
  try {
    const adapter = entry.format === "tex" ? latexAdapter() : markdownAdapter();
    const conversion = await adapter.convert({
      id,
      bytes,
      filename: entry.file.split("/").pop(),
      format: entry.format,
      title: entry.title,
      assets: new Map(),
    });
    parseProject(JSON.stringify(conversion.project), id);
    if (issue(conversion.project)) throw new Error(issue(conversion.project));
    const { project } = conversion;
    base.conversionStatus = "converted";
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
      author: entry.author,
      authorEvidence: entry.authorEvidence,
      sourceTitle: entry.file,
      sourceUrl,
      license: licenseId,
      licenseUrl: rule.url,
      modified: true,
    });
    const tokens = tokenSet(project);
    const fingerprints = fingerprintProject(project, bytes);
    const duplicates = findDuplicates(
      { id: base.id, fingerprints, tokens, pages: project.pages.length },
      existingConverted,
    );
    const features = projectFeatures(project);
    const quality = scoreQuality({
      project,
      sourceFormat: entry.format,
      license: licenseId,
      licenseEvidence,
      author: entry.author,
      authorEvidence: entry.authorEvidence,
      sourceId,
      originalSourceUrl: sourceUrl,
      conversion: {
        editableFeatures: features,
        limitations: conversion.limitations,
        sourceFormat: entry.format,
        sourcePages: conversion.metadata.pages,
      },
    });
    const metadata = {
      candidateId: base.id,
      designId: id,
      title: entry.title,
      description: entry.description,
      category: entry.category,
      subcategory: entry.subcategory,
      tags: base.tags,
      style: entry.style,
      intendedUse: `${entry.subcategory} reconstructed from a permissively licensed GitHub template repository.`,
      language: "en",
      width: project.width,
      height: project.height,
      pageCount: project.pages.length,
      editableFeatures: features,
      exportFormats: ["SVG", "PNG", "JPEG", "JSON", "PDF"],
      previewPath: `/templates-previews/${id}.svg`,
      originalSourceUrl: sourceUrl,
      originalFileUrl: fileUrl,
      originalAuthor: entry.author,
      authorEvidence: entry.authorEvidence,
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
      sourceFormat: entry.format,
      sourceSha256: fingerprints.sha256,
      sourceBytes: bytes.length,
      conversionLimitations: conversion.limitations,
      collections: collectionsForSubcategory(entry.subcategory),
      duplicateOf: duplicates[0]?.candidateId?.replace(/^cand-/, ""),
      duplicates,
    };
    const gate = canApprovePublication(metadata);
    const review = licenseReview(licenseId);
    let lifecycle = "approved_for_publication";
    const reasons = [];
    if (conflicts.length || !isMit) {
      lifecycle = "quarantined";
      reasons.push(
        ...(conflicts.length
          ? conflicts
          : ["Repository LICENSE is not a recognized MIT grant."]),
      );
    } else if (!entry.author || !review.eligible) {
      lifecycle = "quarantined";
      reasons.push("Author or license review incomplete.");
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
    metadata.publicationStatus = lifecycle;
    const sourceFiles = [
      { path: entry.file, base64: b64(bytes) },
      { path: "LICENSE", base64: b64(new TextEncoder().encode(licenseText)) },
    ];
    try {
      const readme = await fetchCached(`${rawBase}/README.md`, {
        maxBytes: 500_000,
        cacheKey: sha256(`github-readme/${entry.repo}`),
      });
      sourceFiles.push({ path: "README.md", base64: b64(readme) });
    } catch {
      // README is optional provenance.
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
      metadata,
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
    console.log(
      candidate.id.padEnd(30),
      lifecycle.padEnd(22),
      quality.total,
      metadata.category,
      metadata.subcategory,
      reasons.join(" ").slice(0, 90),
    );
  } catch (error) {
    newCandidates.push({
      ...base,
      lifecycle: "rejected",
      conversionStatus: "failed",
      error: `Conversion failed: ${error instanceof Error ? error.message : "unknown"}`,
      rejectionReason: `Conversion failed: ${error instanceof Error ? error.message : "unknown"}`,
      statusReason: `Conversion failed: ${error instanceof Error ? error.message : "unknown"}`,
    });
    console.log(
      base.id,
      "REJECTED",
      error instanceof Error ? error.message : error,
    );
  }
}
const merged = {
  ...existingState,
  runAt: new Date().toISOString(),
  sources: templateSources,
  candidates: [...existingState.candidates, ...newCandidates],
};
writeJson(statePath, merged);
console.log(
  `Appended ${newCandidates.length} GitHub candidates; total ${merged.candidates.length}.`,
);
