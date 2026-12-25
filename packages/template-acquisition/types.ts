import type { Project, Sheet, Layer } from "@utilora/text-engine/templates";

export const TEMPLATE_CATEGORIES = [
  "Career",
  "Business",
  "Finance",
  "Presentations",
  "Social",
  "Planners",
  "Education",
  "Certificates",
  "Posters",
  "Lifestyle",
  "Branding",
] as const;
export type TemplateCategory = (typeof TEMPLATE_CATEGORIES)[number];

export const SUBCATEGORIES = [
  "Resume",
  "Cover letter",
  "Portfolio",
  "Proposal",
  "Business plan",
  "Company profile",
  "Report",
  "Meeting agenda",
  "Project management",
  "HR document",
  "Org chart",
  "Invoice",
  "Quotation",
  "Receipt",
  "Budget planner",
  "Expense tracker",
  "Financial spreadsheet",
  "Presentation",
  "Pitch deck",
  "Research presentation",
  "Social media graphic",
  "YouTube thumbnail",
  "Marketing banner",
  "Poster",
  "Flyer",
  "Brochure",
  "Menu",
  "Product catalog",
  "Certificate",
  "Invitation",
  "Wedding planner",
  "Daily planner",
  "Weekly planner",
  "Calendar",
  "Habit tracker",
  "Study planner",
  "Travel planner",
  "Worksheet",
  "Flashcard",
  "Lesson plan",
  "Infographic",
  "Recipe card",
  "Printable",
  "Business card",
  "Letterhead",
] as const;
export type TemplateSubcategory = (typeof SUBCATEGORIES)[number];

export type LicenseId =
  | "CC0-1.0"
  | "CC-BY-4.0"
  | "CC-BY-3.0"
  | "CC-BY-SA-4.0"
  | "CC-BY-SA-3.0"
  | "MIT"
  | "MIT-0"
  | "Apache-2.0"
  | "BSD-2-Clause"
  | "BSD-3-Clause"
  | "Unlicense"
  | "ISC"
  | "Utilora-Original"
  | "NOASSERTION"
  | "PROPRIETARY"
  | "UNKNOWN";

export type SourceStatus =
  "approved" | "research-only" | "rejected" | "deprecated";

export type AcquisitionMethod =
  | "html-directory"
  | "official-api"
  | "repository-scan"
  | "git-clone"
  | "sitemap"
  | "manual"
  | "none";

export type TemplateSource = {
  id: string;
  name: string;
  homepage: string;
  termsUrl: string;
  verificationDate: string;
  status: SourceStatus;
  region: string;
  languages: string[];
  methods: AcquisitionMethod[];
  licensePolicy: string;
  rateLimit: string;
  robotsPolicy: string;
  commercialUse: "yes" | "no" | "conditional" | "unknown";
  modification: "yes" | "no" | "conditional" | "unknown";
  redistribution: "yes" | "no" | "conditional" | "unknown";
  competingUse: "allowed" | "prohibited" | "conditional" | "unknown";
  embeddedAssetPolicy: string;
  reason: string;
  notes: string[];
  discoveryUrl?: string;
};

export const LIFECYCLE_STATES = [
  "discovered",
  "license_review",
  "approved_for_import",
  "downloaded",
  "converted",
  "quality_review",
  "approved_for_publication",
  "published",
  "rejected",
  "quarantined",
  "takedown",
] as const;
export type LifecycleState = (typeof LIFECYCLE_STATES)[number];

export type CandidateFormat =
  | "odt"
  | "ott"
  | "ods"
  | "ots"
  | "odp"
  | "otp"
  | "odg"
  | "otg"
  | "docx"
  | "pptx"
  | "xlsx"
  | "pdf"
  | "svg"
  | "html"
  | "css"
  | "json"
  | "md"
  | "tex"
  | "typ"
  | "png"
  | "jpeg"
  | "unknown";

export type TemplateSourceFormat = CandidateFormat | "utilora-v1";

export type LicenseEvidence = {
  sourceUrl: string;
  sourceField: string;
  sourceValue: string;
  licenseUrl?: string;
  verifiedAt: string;
  embeddedLicenseNotices: string[];
  conflicts: string[];
  checksum?: string;
};

export type Attribution = {
  author: string;
  sourceTitle: string;
  sourceUrl: string;
  license: LicenseId;
  licenseUrl?: string;
  requirement: "none" | "credit" | "credit-and-share-alike";
  text: string;
  authorEvidence: string;
};

export type QualityBreakdown = {
  visualAppearance: number;
  typography: number;
  layoutConsistency: number;
  imageQuality: number;
  editability: number;
  contentUsefulness: number;
  exportCompatibility: number;
  mobileEditorCompatibility: number;
  licensingCompleteness: number;
  total: number;
  grade: "A" | "B" | "C" | "D" | "F";
  flags: string[];
};

export type Fingerprints = {
  sha256: string;
  normalizedTextHash: string;
  structureHash: string;
  colorIndependentLayoutHash: string;
  perceptualHash: string;
};

export type DuplicateMatch = {
  candidateId: string;
  kind:
    "exact-file" | "normalized-content" | "layout-similarity" | "perceptual";
  similarity: number;
};

export type ConversionLimitations = {
  editableFeatures: string[];
  limitations: string[];
  sourceFormat: TemplateSourceFormat;
  sourcePages?: number;
  qualityWarnings?: string[];
};

export type TemplateMetadata = {
  candidateId: string;
  designId?: string;
  title: string;
  description: string;
  category: TemplateCategory;
  subcategory: TemplateSubcategory;
  tags: string[];
  style: string;
  intendedUse: string;
  language: string;
  width: number;
  height: number;
  pageCount: number;
  editableFeatures: string[];
  exportFormats: string[];
  previewPath?: string;
  originalSourceUrl: string;
  originalFileUrl: string;
  originalAuthor: string;
  authorEvidence: string;
  license: LicenseId;
  licenseUrl?: string;
  licenseEvidence: LicenseEvidence;
  attribution: Attribution;
  importDate: string;
  qualityScore: number;
  quality: QualityBreakdown;
  publicationStatus: LifecycleState;
  sourceId: string;
  sourceName: string;
  sourceFormat: TemplateSourceFormat;
  sourceSha256: string;
  sourceBytes: number;
  storedSourcePath?: string;
  storedDefinitionPath?: string;
  conversionLimitations: string[];
  collections: string[];
  duplicateOf?: string;
  duplicates: DuplicateMatch[];
};

export type CollectionCandidate = {
  id: string;
  sourceId: string;
  sourceUrl: string;
  sourceFileUrl: string;
  title: string;
  sourceTitle?: string;
  designId?: string;
  description: string;
  author: string;
  authorEvidence: string;
  license: LicenseId;
  licenseUrl?: string;
  licenseEvidence: LicenseEvidence;
  format: CandidateFormat;
  category: TemplateCategory;
  subcategory: TemplateSubcategory;
  tags: string[];
  style: string;
  language: string;
  discoveredAt: string;
  lifecycle: LifecycleState;
  statusReason?: string;
  metadata?: TemplateMetadata;
  project?: Project;
  sourceBytes?: number;
  downloadStatus?: "not-downloaded" | "downloaded" | "failed" | "missing";
  conversionStatus?:
    "not-converted" | "converted" | "failed" | "unsupported" | "quarantined";
  rejectionReason?: string;
  error?: string;
};

export type CollectionManifest = {
  generatedAt: string;
  phase: string;
  target: number;
  sources: TemplateSource[];
  candidates: CollectionCandidate[];
  originalTemplates: {
    id: string;
    title: string;
    category: TemplateCategory;
    subcategory: TemplateSubcategory;
    style: string;
    pages: number;
  }[];
  summary: {
    sourcesDiscovered: number;
    sourcesApproved: number;
    sourcesRejected: number;
    templatesDiscovered: number;
    templatesLegallyEligible: number;
    templatesDownloaded: number;
    templatesImported: number;
    fullyEditableTemplates: number;
    originalTemplates: number;
    importedPublishedTemplates: number;
    publishedTemplates: number;
    duplicatesRemoved: number;
    licensingIssues: number;
    licenseConflicts: number;
    missingAuthor: number;
    conversionFailures: number;
    quarantined: number;
    discoveryBreakdown?: Record<string, number>;
    storage: {
      sourceBytes: number;
      previewCount: number;
      previewBytes: number;
      totalBytes: number;
    };
  };
};

export type ImportResult = {
  project: Project;
  format: CandidateFormat;
  editableFeatures: string[];
  limitations: string[];
  warnings: string[];
  metadata: {
    title?: string;
    author?: string;
    authorEvidence?: string;
    licenseNotices: string[];
    language?: string;
    pages: number;
    embeddedImages: number;
    omittedImages: number;
    originalPageSize?: { width: number; height: number };
  };
  qualityHints?: {
    sourceUpdatedAt?: string;
    sourceScreenshotUrl?: string;
  };
};

export type ImageAsset = {
  name?: string;
  pngDataUrl: string;
  width: number;
  height: number;
};

export type SheetLayer = Layer;
export type ProjectSheet = Sheet;
