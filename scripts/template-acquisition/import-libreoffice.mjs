import { join } from "node:path";
import {
  ROOT,
  STATE_FILE,
  cleanDisplayTitle,
  fetchCached,
  guessLanguage,
  prepareZipAssets,
  readJson,
  sha256,
  slugify,
  truncate,
  writeJson,
} from "./lib.mjs";
import { issue } from "../../packages/text-engine/templates.ts";
import {
  originalTemplateDesigns,
  designs,
} from "../../packages/tool-registry/templates.ts";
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
import {
  collectionsForSubcategory,
  maybeCategory,
} from "../../packages/template-acquisition/project.ts";
import {
  adapterFor,
  formatFromFilename,
} from "../../packages/template-acquisition/adapters/index.ts";
import { templateSources } from "../../packages/template-acquisition/sources.ts";
import { parseProject as validateProject } from "../../packages/text-engine/templates.ts";

const args = process.argv.slice(2);
const argValue = (name, fallback) => {
  const i = args.indexOf(name);
  return i >= 0 && args[i + 1] ? args[i + 1] : fallback;
};
const limit = Number(argValue("--limit", "150"));
const statePath = argValue("--state", STATE_FILE);
const sourceId = "libreoffice-extensions";
const DATE = "2026-12-24";
const SNAPSHOT = "scripts/template-acquisition/data/libreoffice-discovery.json";

const snapshot = readJson(join(ROOT, SNAPSHOT));
const source = templateSources.find((item) => item.id === sourceId);
if (!source || source.status !== "approved")
  throw new Error("LibreOffice source is not approved.");

const eligibleSnapshot = snapshot
  .filter((entry) => ["CC-BY", "CC0", "MIT"].includes(entry.licenseText))
  .filter(
    (entry) =>
      entry.download &&
      /\.(ott|ots|otp|otg|odt|ods|odp|odg|xlsx)$/i.test(
        entry.download.split("?")[0],
      ),
  )
  .sort((a, b) => (b.downloads ?? 0) - (a.downloads ?? 0))
  .slice(0, limit);

const originalIds = new Set(originalTemplateDesigns.map((design) => design.id));
const usedIds = new Set(originalIds);
function uniqueId(title) {
  const base = `lo-${slugify(title, 52)}`;
  let id = base;
  let suffix = 2;
  while (usedIds.has(id)) id = `${base}-${suffix++}`;
  usedIds.add(id);
  return id;
}

const DENY_TITLE =
  /birth certificate|naturalization|passport|driver'?s? licen[cs]e|social security|lottery|gambl|roulette|casino|bitcoin|crypto|nude|sex|weapon/i;

function authorFromSource(entry, cleanTitle) {
  void cleanTitle;
  const text = `${entry.title}. ${entry.description ?? entry.desc ?? ""}`;
  const known = [
    "InDiFi MKCL-KF",
    "MKCL-KF",
    "MKCL",
    "Natalie Chmura",
    "Pavan Rauch",
    "bajinra",
    "Jonathan Naylor, The Academic Papers UK",
    "Arvin61r58",
  ];
  for (const name of known) {
    if (
      new RegExp(
        `\\b(?:by|By|created by|Created by|Made by|Designed by)\\s+${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`,
        "i",
      ).test(text)
    )
      return {
        author: name,
        authorEvidence: `LibreOffice Extensions source title/description attribution mentions "${name}"`,
      };
  }
  const made = text.match(
    /\b(?:Made by|Created by|Designed by|created by)\s+([^.\n]{2,70})/i,
  );
  if (made) {
    const author = made[1].trim().replace(/\s+/g, " ").replace(/,$/, "");
    if (author && !/^(?:a |the |an |its |their )/i.test(author))
      return {
        author,
        authorEvidence: `LibreOffice Extensions source description attribution ("${truncate(made[0], 90)}")`,
      };
  }
  if (entry.author && String(entry.author).trim())
    return {
      author: String(entry.author).trim(),
      authorEvidence: "LibreOffice Extensions source author field",
    };
  return undefined;
}

function categoryFor(entry, format, cleanTitle) {
  const text = `${entry.title} ${entry.description ?? entry.desc ?? ""}`;
  const guessed = maybeCategory(text);
  let category = guessed.category;
  let subcategory = guessed.subcategory;
  if (format === "otp" || format === "odp" || format === "pptx") {
    category = "Presentations";
    if (
      /pitch|startup|seed|investor|sales pitch|business strategy|strategic growth|融资|路演/i.test(
        text,
      )
    )
      subcategory = "Pitch deck";
    else if (
      /research|lecture|academic|astronomy|lesson|thesis|education|teaching|classroom|math presentation/i.test(
        text,
      )
    )
      subcategory = "Research presentation";
    else subcategory = "Presentation";
  } else if (format === "ots" || format === "ods" || format === "xlsx") {
    const plannerSubs = [
      "Calendar",
      "Habit tracker",
      "Weekly planner",
      "Daily planner",
      "Study planner",
      "Travel planner",
      "Project management",
    ];
    if (/wedding|christening|baptism|invitation/i.test(text)) {
      category = "Certificates";
      subcategory = "Wedding planner";
    } else if (plannerSubs.includes(guessed.subcategory)) {
      category =
        guessed.subcategory === "Project management" ? "Business" : "Planners";
      subcategory = guessed.subcategory;
    } else if (
      [
        "Budget planner",
        "Expense tracker",
        "Financial spreadsheet",
        "Invoice",
        "Quotation",
        "Receipt",
      ].includes(guessed.subcategory)
    ) {
      category = "Finance";
      subcategory = guessed.subcategory;
    } else if (
      /gantt|project planning|project management|shift|scheduler|timesheet|hours|stundennachweis|work plan/i.test(
        text,
      )
    ) {
      category = "Planners";
      subcategory = "Project management";
    } else if (
      /calendar|kalender|calendario|calendrier|jahreskalender|month planer/i.test(
        text,
      )
    ) {
      category = "Planners";
      subcategory = "Calendar";
    } else if (/meal plan|recipe|cookbook/i.test(text)) {
      category = /meal plan/i.test(text) ? "Planners" : "Lifestyle";
      subcategory = /meal plan/i.test(text) ? "Weekly planner" : "Recipe card";
    } else if (
      /worksheet|maths|multiplication|tablas de multiplicar|rege?x exercise|school/i.test(
        text,
      )
    ) {
      category = "Education";
      subcategory = "Worksheet";
    } else if (
      /budget|haushaltsbuch|orcamento|orçamento|finance|checkbook|register|account|depot|loan|remboursement|sepa|abrechnung|stundennachweis/i.test(
        text,
      )
    ) {
      category = "Finance";
      subcategory = /budget|haushaltsbuch|orcamento|orçamento/i.test(text)
        ? "Budget planner"
        : /expense|ausgaben/i.test(text)
          ? "Expense tracker"
          : "Financial spreadsheet";
    } else {
      category = "Finance";
      subcategory = "Financial spreadsheet";
    }
  } else if (format === "otg" || format === "odg" || format === "svg") {
    if (/certificate|award|urkunde/i.test(text)) {
      category = "Certificates";
      subcategory = "Certificate";
    } else if (
      /invitation|wedding|greeting card|christmas card|birthday/i.test(text)
    ) {
      category = "Certificates";
      subcategory = /wedding/i.test(text) ? "Wedding planner" : "Invitation";
    } else if (
      /brochure|flyer|dépliant|depliant|leaflet|pamphlet/i.test(text)
    ) {
      category = "Posters";
      subcategory = /brochure|dépliant|depliant/i.test(text)
        ? "Brochure"
        : "Flyer";
    } else if (/menu/i.test(text)) {
      category = "Posters";
      subcategory = "Menu";
    } else if (/business card/i.test(text)) {
      category = "Branding";
      subcategory = "Business card";
    } else if (/poster/i.test(text)) {
      category = "Posters";
      subcategory = "Poster";
    } else if (/flashcard|index card|cards/i.test(text)) {
      category = "Education";
      subcategory = "Flashcard";
    } else if (/worksheet|graph|paper/i.test(text)) {
      category = "Education";
      subcategory = "Worksheet";
    } else {
      category = guessed.category;
      subcategory = guessed.subcategory;
    }
  } else {
    // Writer / document formats.
    if (
      /resume|curriculum vitae|\bcv\b|lebenslauf|履歴書|curiculum|curriculum/i.test(
        cleanTitle + " " + text,
      )
    ) {
      category = "Career";
      subcategory = "Resume";
    } else if (/cover letter|anschreiben|lettre de motivation/i.test(text)) {
      category = "Career";
      subcategory = "Cover letter";
    } else if (/invoice|rechnung|facture|justinvoice/i.test(text)) {
      category = "Finance";
      subcategory = "Invoice";
    } else if (/quotation|quote|estimate|devis/i.test(text)) {
      category = "Finance";
      subcategory = "Quotation";
    } else if (/budget/i.test(text)) {
      category = "Finance";
      subcategory = "Budget planner";
    } else if (/weekly meal plan|meal plan|camp meal/i.test(text)) {
      category = "Planners";
      subcategory = "Weekly planner";
    } else if (/recipe|rezept|recette|cookbook/i.test(text)) {
      category = "Lifestyle";
      subcategory = "Recipe card";
    } else if (/certificate|award|urkunde/i.test(text)) {
      category = "Certificates";
      subcategory = "Certificate";
    } else if (
      /wedding|christening|baptism|invitation|\bgreeting card\b|\bbirthday card\b|\bchristmas card\b/i.test(
        text,
      )
    ) {
      category = "Certificates";
      subcategory = /wedding/i.test(text) ? "Wedding planner" : "Invitation";
    } else if (/letterhead|briefvorlage|fensterbrief|\bletter\b/i.test(text)) {
      category = "Branding";
      subcategory = "Letterhead";
    } else if (/book|novel|ebook|manuscript|literature/i.test(text)) {
      category = "Lifestyle";
      subcategory = "Printable";
    } else if (/meeting|compte-rendu/i.test(text)) {
      category = "Business";
      subcategory = "Meeting agenda";
    } else if (/interview|scorecard|employee|attendance|\bhr\b/i.test(text)) {
      category = "Business";
      subcategory = "HR document";
    } else if (
      /project documentation|project report|report|article|white paper|assignment|project/i.test(
        text,
      )
    ) {
      category = /assignment|school work/i.test(text)
        ? "Education"
        : "Business";
      subcategory = /assignment|school work/i.test(text)
        ? "Worksheet"
        : "Report";
    } else if (/proposal|freelancer/i.test(text)) {
      category = "Business";
      subcategory = "Proposal";
    } else if (/worksheet|exercise|school work/i.test(text)) {
      category = "Education";
      subcategory = "Worksheet";
    } else if (/to do list|todo|planner|calendar/i.test(text)) {
      category = "Planners";
      subcategory = "Daily planner";
    } else if (format === "xlsx") {
      category = "Finance";
      subcategory = "Financial spreadsheet";
    }
  }
  return { category, subcategory, style: guessed.style };
}

function titleTags(title, subcategory, style, language, format) {
  const stop = new Set([
    "the",
    "and",
    "for",
    "with",
    "template",
    "free",
    "editable",
    "professional",
    "modern",
    "simple",
    "basic",
    "your",
  ]);
  const tags = title
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((word) => word.length > 2 && !stop.has(word))
    .slice(0, 7);
  return [
    ...new Set([
      subcategory.toLowerCase(),
      style.toLowerCase(),
      language,
      format,
      ...tags,
    ]),
  ].slice(0, 12);
}

const existingConverted = [];
const candidates = [];
const counters = {
  discovered: eligibleSnapshot.length,
  downloaded: 0,
  converted: 0,
  approvedForPublication: 0,
  rejected: 0,
  quarantined: 0,
  failed: 0,
};

for (const [index, entry] of eligibleSnapshot.entries()) {
  const rawTitle = entry.title;
  const displayTitle = cleanDisplayTitle(entry.title);
  const id = uniqueId(displayTitle);
  const format = formatFromFilename(entry.download.split("/").pop());
  const downloadUrl = entry.download.startsWith("http")
    ? entry.download
    : `https://extensions.libreoffice.org${entry.download}`;
  const sourceUrl = `https://extensions.libreoffice.org${entry.link}`;
  const description = `${truncate(entry.description || entry.desc || "Editable template from LibreOffice Extensions.", 250)}`;
  const base = {
    id: `cand-${id}`,
    sourceId,
    sourceUrl,
    sourceFileUrl: downloadUrl,
    title: displayTitle,
    sourceTitle: rawTitle,
    description,
    author: "",
    authorEvidence: "",
    license: normalizeLicense(
      `${entry.licenseText ?? ""} ${entry.licenseTitle ?? ""}`,
    ),
    licenseUrl: entry.licenseHref ?? undefined,
    licenseEvidence: {
      sourceUrl,
      sourceField: "LibreOffice Extensions release license table",
      sourceValue:
        `${entry.licenseText ?? ""}${entry.licenseTitle ? ` — ${entry.licenseTitle}` : ""}${entry.licenseHref ? ` — ${entry.licenseHref}` : ""}`.trim(),
      licenseUrl: entry.licenseHref ?? undefined,
      verifiedAt: DATE,
      embeddedLicenseNotices: [],
      conflicts: [],
    },
    format,
    category: "Business",
    subcategory: "Report",
    tags: [],
    style: "Professional",
    language: guessLanguage(`${entry.title} ${entry.description ?? ""}`),
    discoveredAt: DATE,
    lifecycle: "discovered",
    downloadStatus: "not-downloaded",
    conversionStatus: "not-converted",
  };
  if (DENY_TITLE.test(`${entry.title} ${entry.description ?? ""}`)) {
    candidates.push({
      ...base,
      lifecycle: "rejected",
      rejectionReason:
        "Denylisted misleading, regulated or off-category subject.",
    });
    counters.rejected += 1;
    continue;
  }
  let bytes;
  try {
    bytes = await fetchCached(downloadUrl, {
      maxBytes: 4 * 1024 * 1024,
      cacheKey: sha256(entry.download),
    });
    base.downloadStatus = "downloaded";
    base.sourceBytes = bytes.length;
    counters.downloaded += 1;
  } catch (error) {
    base.downloadStatus = "failed";
    base.lifecycle = "discovered";
    base.error = `Download failed: ${error instanceof Error ? error.message : "unknown error"}`;
    base.rejectionReason = base.error;
    candidates.push(base);
    counters.failed += 1;
    continue;
  }
  const adapter = adapterFor(format);
  if (!adapter) {
    base.lifecycle = "rejected";
    base.conversionStatus = "unsupported";
    base.rejectionReason = `No import adapter is available for ${format}.`;
    candidates.push(base);
    counters.rejected += 1;
    continue;
  }
  let assets;
  try {
    assets = await prepareZipAssets(bytes);
  } catch {
    assets = new Map();
  }
  let conversion;
  try {
    conversion = await adapter.convert({
      id,
      bytes,
      filename: entry.download.split("/").pop(),
      format,
      title: entry.title,
      assets,
    });
    validateProject(JSON.stringify(conversion.project), id);
    if (issue(conversion.project)) throw new Error(issue(conversion.project));
    base.conversionStatus = "converted";
    counters.converted += 1;
  } catch (error) {
    base.lifecycle = "rejected";
    base.conversionStatus = "failed";
    base.error = `Conversion failed: ${error instanceof Error ? error.message : "unknown error"}`;
    base.rejectionReason = base.error;
    candidates.push(base);
    counters.failed += 1;
    continue;
  }
  const { project } = conversion;
  const category = categoryFor(entry, format, displayTitle);
  const declaredLicense = base.license;
  const rule = LICENSE_RULES[declaredLicense];
  const noticeTexts = conversion.metadata.licenseNotices ?? [];
  const embedded = extractEmbeddedLicenseNotices(
    noticeTexts.map((text) => ({ where: "embedded metadata", text })),
  );
  const conflicts = detectLicenseConflicts(
    declaredLicense,
    noticeTexts.map((text) => ({ where: "embedded metadata", text })),
  );
  const sourceAuthor = authorFromSource(entry, displayTitle);
  const embeddedAuthor = conversion.metadata.author?.trim();
  const embeddedAuthorEvidence = conversion.metadata.authorEvidence;
  let describedAuthor;
  for (const notice of noticeTexts) {
    const anchor = notice.match(/<a\b[^>]*>([^<]{2,60})<\/a>/i);
    if (
      anchor &&
      /(?:erstellt|created|made|designed|authored|créé|creado)\b/i.test(notice)
    ) {
      describedAuthor = anchor[1].replace(/&[a-z]+;/gi, " ").trim();
      break;
    }
    const match = notice.match(
      /\b(?:created|made|designed|authored|erstellt|hergestellt|créé|creado|creato)\s+(?:by|von|par|por|da)\s+([A-ZÄÖÜ][A-Za-zÄÖÜäöüß.'-]+(?:\s+[A-ZÄÖÜ][A-Za-zÄÖÜäöüß.'-]+){0,5}(?:,\s*[A-Z][^.;]{0,40})?)/,
    );
    if (match) {
      describedAuthor = match[1].replace(/\s+/g, " ").trim();
      break;
    }
  }
  const author =
    embeddedAuthor || describedAuthor || sourceAuthor?.author || "";
  const authorEvidence = embeddedAuthor
    ? `${embeddedAuthorEvidence ?? "embedded file metadata"} (${format.toUpperCase()} metadata)`
    : describedAuthor
      ? "Embedded document metadata description credits the author"
      : sourceAuthor?.authorEvidence || "";
  const licenseEvidence = {
    sourceUrl,
    sourceField: "LibreOffice Extensions release license table",
    sourceValue:
      `${entry.licenseText ?? ""}${entry.licenseTitle ? ` — ${entry.licenseTitle}` : ""}${entry.licenseHref ? ` — ${entry.licenseHref}` : ""}`.trim(),
    licenseUrl: entry.licenseHref ?? rule.url,
    verifiedAt: DATE,
    embeddedLicenseNotices: embedded.notices,
    conflicts,
  };
  const attribution = buildAttribution({
    author: author || "Unknown author",
    authorEvidence,
    sourceTitle: rawTitle,
    sourceUrl,
    license: declaredLicense,
    licenseUrl: licenseEvidence.licenseUrl,
    modified: true,
  });
  const tokens = tokenSet(project);
  const fingerprints = fingerprintProject(project, bytes);
  const duplicates = findDuplicates(
    { id, fingerprints, tokens, pages: project.pages.length },
    existingConverted,
  );
  const quality = scoreQuality({
    project,
    sourceFormat: format,
    license: declaredLicense,
    licenseEvidence,
    author,
    authorEvidence,
    sourceId,
    originalSourceUrl: sourceUrl,
    conversion: {
      editableFeatures: conversion.editableFeatures,
      limitations: conversion.limitations,
      sourceFormat: format,
      sourcePages: conversion.metadata.pages,
    },
    sourceUpdatedAt: entry.updated ?? undefined,
  });
  const quickMetadata = {
    candidateId: `cand-${id}`,
    title: displayTitle,
    description,
    category: category.category,
    subcategory: category.subcategory,
    tags: titleTags(
      displayTitle,
      category.subcategory,
      category.style,
      base.language,
      format,
    ),
    style: category.style,
    intendedUse: `${category.subcategory} template with editable sample content.`,
    language: base.language,
    width: project.width,
    height: project.height,
    pageCount: project.pages.length,
    editableFeatures: conversion.editableFeatures,
    exportFormats: ["SVG", "PNG", "JPEG", "JSON", "PDF"],
    previewPath: `/templates-previews/${id}.svg`,
    originalSourceUrl: sourceUrl,
    originalFileUrl: downloadUrl,
    originalAuthor: author,
    authorEvidence,
    license: declaredLicense,
    licenseUrl: licenseEvidence.licenseUrl,
    licenseEvidence,
    attribution,
    importDate: DATE,
    qualityScore: quality.total,
    quality,
    publicationStatus: "quality_review",
    sourceId,
    sourceName: source.name,
    sourceFormat: format,
    sourceSha256: fingerprints.sha256,
    sourceBytes: bytes.length,
    conversionLimitations: conversion.limitations,
    collections: collectionsForSubcategory(category.subcategory),
    duplicateOf: duplicates[0]?.candidateId?.replace(/^cand-/, "") ?? undefined,
    duplicates,
  };
  const gate = canApprovePublication(quickMetadata);
  const review = licenseReview(declaredLicense);
  let lifecycle = "approved_for_publication";
  const reasons = [];
  if (conflicts.length) {
    lifecycle = "quarantined";
    reasons.push(...conflicts);
  } else if (!author) {
    lifecycle = "quarantined";
    reasons.push(
      "Original author could not be verified from file metadata or source attribution.",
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
  } else {
    lifecycle = "approved_for_publication";
    reasons.push(
      "Passed automated license, quality, duplicate and project validation gates; awaiting explicit publication approval.",
    );
  }
  if (lifecycle === "quarantined") counters.quarantined += 1;
  else if (lifecycle === "rejected") counters.rejected += 1;
  else counters.approvedForPublication += 1;
  quickMetadata.publicationStatus = lifecycle;
  const metadata = { ...quickMetadata, publicationStatus: lifecycle };
  const candidate = {
    ...base,
    license: declaredLicense,
    licenseUrl: licenseEvidence.licenseUrl,
    licenseEvidence,
    author,
    authorEvidence,
    category: category.category,
    subcategory: category.subcategory,
    tags: metadata.tags,
    style: category.style,
    lifecycle,
    statusReason: reasons.join(" "),
    rejectionReason:
      lifecycle === "rejected" || lifecycle === "quarantined"
        ? reasons.join(" ")
        : undefined,
    metadata,
    ...(lifecycle === "approved_for_publication"
      ? { project, tokens: [...tokens], fingerprints }
      : {}),
  };
  candidates.push(candidate);
  if (lifecycle === "approved_for_publication") {
    existingConverted.push({
      id: `cand-${id}`,
      fingerprints,
      tokens,
      pages: project.pages.length,
      quality: quality.total,
    });
  }
  if ((index + 1) % 10 === 0)
    console.log(
      `processed ${index + 1}/${eligibleSnapshot.length} · approved ${counters.approvedForPublication} · rejected ${counters.rejected} · quarantined ${counters.quarantined} · failed ${counters.failed}`,
    );
}

const originals = designs
  .filter((design) => originalIds.has(design.id))
  .map((design) => ({
    id: design.id,
    title: design.title,
    category: design.group,
    subcategory: maybeCategory(`${design.title} ${design.description}`)
      .subcategory,
    style: design.style,
    pages: design.pages.length,
  }));

const state = {
  runAt: new Date().toISOString(),
  sourceId,
  candidates,
  counters,
  sources: templateSources,
  originalTemplates: originals.map((item) => ({
    id: item.id,
    title: item.title,
    category: item.category,
    subcategory:
      {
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
      }[item.id] ?? item.subcategory,
    style: item.style,
    pages: item.pages,
  })),
};
writeJson(statePath, state);
console.log(JSON.stringify(counters, null, 2));
console.log("Wrote state:", statePath);
const lifecycleCounts = {};
for (const candidate of candidates)
  lifecycleCounts[candidate.lifecycle] =
    (lifecycleCounts[candidate.lifecycle] ?? 0) + 1;
console.log("Lifecycle:", lifecycleCounts);
const reasons = {};
for (const candidate of candidates.filter((c) =>
  ["rejected", "quarantined"].includes(c.lifecycle),
)) {
  const key = (candidate.statusReason ?? "unknown").slice(0, 90);
  reasons[key] = (reasons[key] ?? 0) + 1;
}
console.log(
  Object.entries(reasons)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 15)
    .map(([k, v]) => `${v} × ${k}`)
    .join("\n"),
);
