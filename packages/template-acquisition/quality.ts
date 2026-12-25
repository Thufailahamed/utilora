import { checksumSha256 } from "@utilora/file-core";
import { parseProject } from "@utilora/text-engine/templates";
import type { Project } from "@utilora/text-engine/templates";
import { LICENSE_RULES } from "./licenses.ts";
import { perceptualHashFromProject, hammingDistanceHex } from "./preview.ts";
import type {
  ConversionLimitations,
  DuplicateMatch,
  Fingerprints,
  LicenseEvidence,
  QualityBreakdown,
  TemplateMetadata,
} from "./types.ts";

const sha = (text: string) => checksumSha256(new TextEncoder().encode(text));

function normalizeText(project: Project): string {
  return project.pages
    .map((page) =>
      page.layers
        .filter((l) => l.kind === "text" || l.kind === "bill")
        .map((l) => l.value)
        .join(" "),
    )
    .join(" ")
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function tokenSet(project: Project): Set<string> {
  const stop = new Set([
    "the",
    "and",
    "for",
    "with",
    "your",
    "you",
    "this",
    "that",
    "from",
    "are",
    "our",
    "will",
    "can",
    "have",
    "not",
    "but",
    "all",
    "any",
    "into",
    "their",
    "template",
    "sample",
    "example",
    "name",
    "title",
    "text",
    "page",
  ]);
  return new Set(
    normalizeText(project)
      .split(" ")
      .filter((word) => word.length > 2 && !stop.has(word)),
  );
}

function structureSignature(project: Project): string {
  const parts: string[] = [];
  for (const page of project.pages) {
    for (const l of page.layers) {
      const relX = Math.round((l.x / project.width) * 24);
      const relY = Math.round((l.y / project.height) * 24);
      const relW = Math.max(1, Math.round((l.w / project.width) * 24));
      const relH = Math.max(1, Math.round((l.h / project.height) * 24));
      const textBucket =
        l.kind === "text" || l.kind === "bill"
          ? Math.min(9, Math.floor(l.value.trim().length / 16))
          : 0;
      parts.push(
        `${l.kind}:${relX}:${relY}:${relW}:${relH}:${Math.round(l.size)}:${textBucket}`,
      );
    }
    parts.push("|");
  }
  return sha(parts.join(";"));
}

function colorIndependentLayout(project: Project): string {
  const parts: string[] = [];
  for (const page of project.pages) {
    for (const l of page.layers) {
      const relX = Math.round((l.x / project.width) * 12);
      const relY = Math.round((l.y / project.height) * 12);
      const relW = Math.max(1, Math.round((l.w / project.width) * 12));
      const relH = Math.max(1, Math.round((l.h / project.height) * 12));
      parts.push(
        `${l.kind}:${relX}:${relY}:${relW}:${relH}:${Math.round(l.size / 2)}`,
      );
    }
    parts.push("|");
  }
  return sha(parts.join(";"));
}

export function fingerprintProject(
  project: Project,
  sourceBytes: Uint8Array,
): Fingerprints {
  return {
    sha256: checksumSha256(sourceBytes),
    normalizedTextHash: sha(normalizeText(project)),
    structureHash: structureSignature(project),
    colorIndependentLayoutHash: colorIndependentLayout(project),
    perceptualHash: perceptualHashFromProject(project, 0),
  };
}

export function jaccard(a: Set<string>, b: Set<string>): number {
  if (!a.size && !b.size) return 1;
  let intersection = 0;
  for (const value of a) if (b.has(value)) intersection++;
  return intersection / Math.max(1, a.size + b.size - intersection);
}

export type DuplicateCandidate = {
  id: string;
  fingerprints: Fingerprints;
  tokens: Set<string>;
  pages: number;
};

export function findDuplicates(
  candidate: DuplicateCandidate,
  existing: DuplicateCandidate[],
): DuplicateMatch[] {
  const matches: DuplicateMatch[] = [];
  for (const other of existing) {
    const sameShape = candidate.pages === other.pages;
    if (candidate.fingerprints.sha256 === other.fingerprints.sha256) {
      matches.push({
        candidateId: other.id,
        kind: "exact-file",
        similarity: 1,
      });
      continue;
    }
    const tokenScore = jaccard(candidate.tokens, other.tokens);
    const structureEqual =
      candidate.fingerprints.structureHash === other.fingerprints.structureHash;
    const colorIndependentEqual =
      candidate.fingerprints.colorIndependentLayoutHash ===
      other.fingerprints.colorIndependentLayoutHash;
    const hamming = hammingDistanceHex(
      candidate.fingerprints.perceptualHash,
      other.fingerprints.perceptualHash,
    );
    const textSame =
      candidate.fingerprints.normalizedTextHash ===
      other.fingerprints.normalizedTextHash;
    if (
      textSame &&
      sameShape &&
      (structureEqual || colorIndependentEqual || tokenScore > 0.75)
    ) {
      matches.push({
        candidateId: other.id,
        kind: "normalized-content",
        similarity: tokenScore,
      });
      continue;
    }
    if (
      sameShape &&
      (structureEqual || colorIndependentEqual) &&
      tokenScore >= 0.55
    ) {
      matches.push({
        candidateId: other.id,
        kind: "layout-similarity",
        similarity: Math.max(tokenScore, 0.85),
      });
      continue;
    }
    if (sameShape && hamming <= 5 && tokenScore >= 0.45) {
      matches.push({
        candidateId: other.id,
        kind: "perceptual",
        similarity: 1 - hamming / 64,
      });
    }
  }
  return matches.sort((a, b) => b.similarity - a.similarity).slice(0, 8);
}

function scoreVisual(project: Project): { score: number; flags: string[] } {
  const flags: string[] = [];
  let score = 55;
  const pages = project.pages;
  const layerCounts = pages.map((p) => p.layers.length);
  const avgLayers = layerCounts.reduce((a, b) => a + b, 0) / pages.length;
  if (avgLayers >= 8) score += 10;
  if (avgLayers >= 18) score += 5;
  if (layerCounts.some((n) => n === 0)) {
    score -= 25;
    flags.push("empty-page");
  }
  if (
    pages.some(
      (page) =>
        !page.layers.some(
          (layer) => layer.kind === "text" || layer.kind === "bill",
        ),
    )
  ) {
    score -= 30;
    flags.push("page-without-text");
  }
  const hasLargeBlock = pages.some((p) =>
    p.layers.some(
      (l) =>
        (l.kind === "rect" || l.kind === "ellipse") &&
        l.w * l.h > project.width * project.height * 0.03,
    ),
  );
  if (hasLargeBlock) score += 8;
  const colors = new Set(
    pages.flatMap((p) =>
      p.layers
        .filter((l) => l.kind === "rect" || l.kind === "ellipse")
        .map((l) => l.color.toLowerCase()),
    ),
  );
  if (colors.size >= 2) score += 7;
  if (
    pages.some(
      (p) => p.background !== "#ffffff" && p.background !== "transparent",
    )
  )
    score += 6;
  const offPage = pages.some((p) =>
    p.layers.some(
      (l) =>
        l.x + l.w > project.width + 2 ||
        l.y + l.h > project.height + 2 ||
        l.x < -1 ||
        l.y < -1,
    ),
  );
  if (offPage) {
    score -= 12;
    flags.push("layer-outside-page");
  }
  const textLayers = pages.reduce(
    (sum, p) => sum + p.layers.filter((l) => l.kind === "text").length,
    0,
  );
  if (textLayers >= 6) score += 12;
  else if (textLayers >= 2) score += 5;
  else {
    score -= 20;
    flags.push("little-text");
  }
  return { score: Math.max(0, Math.min(100, score)), flags };
}

function scoreTypography(project: Project): { score: number; flags: string[] } {
  const flags: string[] = [];
  const text = project.pages.flatMap((p) =>
    p.layers.filter((l) => l.kind === "text" || l.kind === "bill"),
  );
  if (!text.length) return { score: 0, flags: ["no-text-layers"] };
  let score = 58;
  const sizes = new Set(text.map((l) => Math.round(l.size)));
  if (sizes.size >= 2) score += 12;
  if (sizes.size >= 4) score += 8;
  else if (sizes.size === 1) {
    score -= 12;
    flags.push("single-type-scale");
  }
  const tiny = text.filter((l) => l.size < 6.5).length;
  if (tiny) {
    score -= Math.min(20, tiny * 4);
    flags.push("tiny-text");
  }
  const huge = text.filter((l) => l.size > 140).length;
  if (huge) {
    score -= 10;
    flags.push("oversized-type");
  }
  const longValues = text.filter((l) => l.value.length > 1400).length;
  if (longValues) {
    score -= 10;
    flags.push("text-split-required");
  }
  const boldHeadings = text.filter((l) => l.bold).length;
  if (boldHeadings > 0) score += 8;
  if (sizes.size >= 2 && boldHeadings > 0) score += 6;
  return { score: Math.max(0, Math.min(100, score)), flags };
}

function scoreLayout(project: Project): { score: number; flags: string[] } {
  const flags: string[] = [];
  let score = 64;
  if (project.pages.length >= 1 && project.pages.length <= 20) score += 10;
  const safeMargins = project.pages.every((p) =>
    p.layers
      .filter(
        (l) =>
          (l.kind === "text" || l.kind === "image") &&
          l.w < project.width * 0.95,
      )
      .every(
        (l) =>
          l.x >= -1 &&
          l.y >= -1 &&
          l.x + l.w <= project.width + 2 &&
          l.y + l.h <= project.height + 2,
      ),
  );
  if (safeMargins) score += 10;
  else flags.push("edge-overflow");
  const pagesWithOverflow = project.pages.filter((p) =>
    p.layers.some((l) => l.y + l.h > project.height + 2),
  ).length;
  if (pagesWithOverflow) {
    score -= 10;
    flags.push("vertical-overflow");
  }
  const layersPerPage = project.pages.map((p) => p.layers.length);
  if (Math.max(...layersPerPage) > 80) {
    score -= 30;
    flags.push("layer-limit-exceeded");
  }
  if (project.pages.length > 20) {
    score -= 30;
    flags.push("page-limit-exceeded");
  }
  const emptyBand = project.pages.some((p) => {
    const textLayers = p.layers.filter((l) => l.kind === "text");
    return textLayers.length === 0;
  });
  if (emptyBand) score -= 10;
  return { score: Math.max(0, Math.min(100, score)), flags };
}

function scoreImages(project: Project): { score: number; flags: string[] } {
  const images = project.pages.flatMap((p) =>
    p.layers.filter((l) => l.kind === "image"),
  );
  if (!images.length) return { score: 88, flags: [] };
  const flags: string[] = [];
  let score = 72;
  const totalArea = images.reduce((sum, l) => sum + l.w * l.h, 0);
  const pageArea = project.width * project.height * project.pages.length;
  if (totalArea / pageArea < 0.8) score += 8;
  else flags.push("full-page-raster");
  const largeFiles = images.filter((l) => l.value.length > 500_000).length;
  if (largeFiles) {
    score -= 10;
    flags.push("large-image-payload");
  }
  if (totalArea / pageArea > 0.85) {
    score -= 25;
    flags.push("raster-dominated");
  }
  return { score: Math.max(0, Math.min(100, score)), flags };
}

function scoreEditability(
  project: Project,
  limitations: ConversionLimitations,
): { score: number; flags: string[] } {
  const flags: string[] = [];
  const layers = project.pages.flatMap((p) => p.layers);
  const text = layers.filter(
    (l) => l.kind === "text" || l.kind === "bill",
  ).length;
  const shapes = layers.filter(
    (l) => l.kind === "rect" || l.kind === "ellipse",
  ).length;
  const images = layers.filter((l) => l.kind === "image").length;
  const total = Math.max(1, layers.length);
  let score = 30 + (text / total) * 45 + (shapes / total) * 15;
  if (text >= 8) score += 8;
  if (limitations.editableFeatures.includes("text")) score += 5;
  if (limitations.editableFeatures.length === 0) score -= 25;
  if (images === total) {
    score = 18;
    flags.push("flattened-image-only");
  } else if (images / total > 0.65) {
    score -= 18;
    flags.push("raster-heavy");
  }
  score -= Math.min(12, limitations.limitations.length * 2);
  if (limitations.limitations.some((l) => /flattened|raster/i.test(l)))
    flags.push("raster-fallback");
  return { score: Math.max(0, Math.min(100, score)), flags };
}

function scoreContent(project: Project): { score: number; flags: string[] } {
  const flags: string[] = [];
  const text = normalizeText(project);
  const words = text ? text.split(" ").filter(Boolean) : [];
  let score = 55;
  if (words.length >= 15) score += 12;
  if (words.length >= 40) score += 12;
  if (words.length >= 100) score += 8;
  if (words.length < 6) {
    score -= 25;
    flags.push("minimal-content");
  }
  if (
    /lorem ipsum|hipster ipsum|dolor sit amet|consectetur adipiscing/.test(text)
  ) {
    score -= 22;
    flags.push("lorem-ipsum-fill");
  }
  if (/\b(todo|tbd|placeholder|insert text here|sample text)\b/.test(text)) {
    score -= 10;
    flags.push("placeholder-copy");
  }
  if (
    /certificate of (birth|naturalization)|social security card|passport|driver'?s? licen[cs]e|diploma mill/.test(
      text,
    )
  ) {
    score -= 35;
    flags.push("misleading-official-document");
  }
  return { score: Math.max(0, Math.min(100, score)), flags };
}

function scoreExport(project: Project): { score: number; flags: string[] } {
  const flags: string[] = [];
  let score = 70;
  try {
    parseProject(JSON.stringify(project), project.id);
    score += 20;
  } catch {
    score = 0;
    flags.push("invalid-project");
  }
  let bytes = 0;
  try {
    bytes = new TextEncoder().encode(JSON.stringify(project)).length;
  } catch {
    bytes = 5_000_000;
  }
  if (bytes > 4_000_000) {
    score -= 40;
    flags.push("project-size-limit");
  } else if (bytes > 2_000_000) {
    score -= 10;
    flags.push("large-project");
  }
  if (
    project.width < 100 ||
    project.width > 4096 ||
    project.height < 100 ||
    project.height > 4096
  ) {
    score -= 30;
    flags.push("invalid-dimensions");
  }
  if (project.pages.length > 20) {
    score -= 30;
    flags.push("too-many-pages");
  }
  if (project.pages.some((p) => p.layers.length > 80)) {
    score -= 30;
    flags.push("too-many-layers");
  }
  if (project.pages.some((p) => p.layers.some((l) => l.value.length > 1500)))
    flags.push("text-truncated");
  return { score: Math.max(0, Math.min(100, score)), flags };
}

function scoreMobile(project: Project): { score: number; flags: string[] } {
  const flags: string[] = [];
  let score = 72;
  const maxLayers = Math.max(...project.pages.map((p) => p.layers.length));
  if (maxLayers <= 80) score += 10;
  else {
    score -= 35;
    flags.push("mobile-layer-limit");
  }
  if (project.pages.length <= 20) score += 8;
  else {
    score -= 30;
    flags.push("mobile-page-limit");
  }
  try {
    const bytes = new TextEncoder().encode(JSON.stringify(project)).length;
    if (bytes <= 4_000_000) score += 10;
    else {
      score -= 30;
      flags.push("mobile-project-size");
    }
  } catch {
    score -= 30;
  }
  const images = project.pages.flatMap((p) =>
    p.layers.filter((l) => l.kind === "image"),
  );
  if (images.length <= 12) score += 4;
  else if (images.length > 40) {
    score -= 10;
    flags.push("many-images");
  }
  if (maxLayers > 60) flags.push("dense-layers");
  return { score: Math.max(0, Math.min(100, score)), flags };
}

function scoreLicensing(input: {
  author: string;
  authorEvidence: string;
  license: TemplateMetadata["license"];
  licenseEvidence: LicenseEvidence;
  sourceId: string;
  originalSourceUrl: string;
}): { score: number; flags: string[] } {
  const flags: string[] = [];
  const rule = LICENSE_RULES[input.license];
  if (!rule) return { score: 0, flags: ["unknown-license"] };
  let score = 30;
  if (rule.autoApprove) score += 25;
  else flags.push("license-manual-review");
  if (input.author && input.authorEvidence) score += 15;
  else flags.push("missing-author");
  const ev = input.licenseEvidence;
  if (ev.sourceUrl && ev.sourceField && ev.sourceValue && ev.verifiedAt)
    score += 15;
  else flags.push("incomplete-license-evidence");
  if (ev.conflicts.length) {
    score -= 40;
    flags.push("license-conflict");
  }
  if (!input.sourceId || !input.originalSourceUrl) {
    score -= 15;
    flags.push("missing-source-url");
  }
  if (rule.redistribution && rule.modification && rule.commercialUse)
    score += 15;
  else flags.push("usage-rights-limited");
  return { score: Math.max(0, Math.min(100, score)), flags };
}

export function scoreQuality(input: {
  project: Project;
  sourceFormat: TemplateMetadata["sourceFormat"];
  license: TemplateMetadata["license"];
  licenseEvidence: LicenseEvidence;
  author: string;
  authorEvidence: string;
  sourceId: string;
  originalSourceUrl: string;
  conversion: ConversionLimitations;
  sourceUpdatedAt?: string;
}): QualityBreakdown {
  const visual = scoreVisual(input.project);
  const typography = scoreTypography(input.project);
  const layout = scoreLayout(input.project);
  const images = scoreImages(input.project);
  const editability = scoreEditability(input.project, input.conversion);
  const content = scoreContent(input.project);
  const exportCheck = scoreExport(input.project);
  const mobile = scoreMobile(input.project);
  const licensing = scoreLicensing({
    author: input.author,
    authorEvidence: input.authorEvidence,
    license: input.license,
    licenseEvidence: input.licenseEvidence,
    sourceId: input.sourceId,
    originalSourceUrl: input.originalSourceUrl,
  });
  const weights = {
    visualAppearance: 0.13,
    typography: 0.14,
    layoutConsistency: 0.1,
    imageQuality: 0.05,
    editability: 0.16,
    contentUsefulness: 0.1,
    exportCompatibility: 0.1,
    mobileEditorCompatibility: 0.08,
    licensingCompleteness: 0.14,
  };
  const parts = {
    visualAppearance: visual.score,
    typography: typography.score,
    layoutConsistency: layout.score,
    imageQuality: images.score,
    editability: editability.score,
    contentUsefulness: content.score,
    exportCompatibility: exportCheck.score,
    mobileEditorCompatibility: mobile.score,
    licensingCompleteness: licensing.score,
  };
  const flags = [
    ...new Set([
      ...visual.flags,
      ...typography.flags,
      ...layout.flags,
      ...images.flags,
      ...editability.flags,
      ...content.flags,
      ...exportCheck.flags,
      ...mobile.flags,
      ...licensing.flags,
      ...(input.conversion.qualityWarnings ?? []),
      ...(input.conversion.limitations.some((item) =>
        /20-page limit|beyond the first 20 pages|exceeded the 20/i.test(item),
      )
        ? ["page-limit-truncated"]
        : []),
    ]),
  ];
  const total =
    Math.round(
      (Object.keys(weights) as (keyof typeof weights)[]).reduce(
        (sum, key) => sum + parts[key] * weights[key],
        0,
      ) * 10,
    ) / 10;
  const grade: QualityBreakdown["grade"] =
    total >= 85
      ? "A"
      : total >= 75
        ? "B"
        : total >= 65
          ? "C"
          : total >= 50
            ? "D"
            : "F";
  return {
    visualAppearance: Math.round(parts.visualAppearance),
    typography: Math.round(parts.typography),
    layoutConsistency: Math.round(parts.layoutConsistency),
    imageQuality: Math.round(parts.imageQuality),
    editability: Math.round(parts.editability),
    contentUsefulness: Math.round(parts.contentUsefulness),
    exportCompatibility: Math.round(parts.exportCompatibility),
    mobileEditorCompatibility: Math.round(parts.mobileEditorCompatibility),
    licensingCompleteness: Math.round(parts.licensingCompleteness),
    total,
    grade,
    flags,
  };
}

export const PUBLICATION_QUALITY_THRESHOLD = 68;

export function canApprovePublication(metadata: TemplateMetadata): {
  approved: boolean;
  reasons: string[];
} {
  const reasons: string[] = [];
  const rule = LICENSE_RULES[metadata.license];
  if (!rule?.autoApprove)
    reasons.push("License is not automatically approved for publication.");
  if (!metadata.originalAuthor || !metadata.authorEvidence)
    reasons.push("Author attribution is missing.");
  if (!metadata.originalSourceUrl)
    reasons.push("Original source URL is missing.");
  if (metadata.licenseEvidence.conflicts.length)
    reasons.push("License conflicts must be resolved.");
  if (
    !metadata.licenseEvidence.sourceUrl ||
    !metadata.licenseEvidence.sourceField ||
    !metadata.licenseEvidence.sourceValue
  )
    reasons.push("License evidence is incomplete.");
  if (metadata.qualityScore < PUBLICATION_QUALITY_THRESHOLD)
    reasons.push(
      `Quality score ${metadata.qualityScore} is below the publication threshold ${PUBLICATION_QUALITY_THRESHOLD}.`,
    );
  if (metadata.quality.contentUsefulness < 45)
    reasons.push("Content usefulness is too low for a published starter.");
  if (metadata.quality.editability < 55)
    reasons.push(
      "Editable layer ratio is too low for a high-quality template.",
    );
  for (const flag of [
    "invalid-project",
    "no-text-layers",
    "empty-page",
    "page-without-text",
    "minimal-content",
    "page-limit-truncated",
  ]) {
    if (metadata.quality.flags.includes(flag))
      reasons.push(`Quality flag: ${flag}.`);
  }
  if (metadata.quality.flags.includes("invalid-project"))
    reasons.push("Project validation failed.");
  if (metadata.quality.flags.includes("misleading-official-document"))
    reasons.push(
      "Template resembles an official government or identity document.",
    );
  if (metadata.quality.flags.includes("flattened-image-only"))
    reasons.push("Template is flattened raster only and not editable.");
  if (metadata.quality.flags.includes("license-conflict"))
    reasons.push("License conflict flag is present.");
  if (metadata.duplicateOf)
    reasons.push(`Duplicate of ${metadata.duplicateOf}.`);
  if (rule.shareAlike)
    reasons.push("Share-alike license requires individual legal review.");
  return { approved: reasons.length === 0, reasons };
}
