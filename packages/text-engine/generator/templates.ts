/**
 * Reusable generator template metadata.
 *
 * Templates are declarative: they point at a capability, carry default
 * settings, list editable fields and supported exports, and state their
 * licence. Rendering stays inside the capability handler so there is one
 * source of truth for generated output.
 */
export type GeneratorTemplateCategory =
  "document" | "visual" | "data" | "education" | "everyday";

export type GeneratorTemplate = {
  /** Stable identifier. Never change it once published. */
  id: string;
  name: string;
  category: GeneratorTemplateCategory;
  capability: string;
  description: string;
  defaults: Record<string, string | number | boolean>;
  editableFields: string[];
  previewKind: "html" | "svg" | "text" | "table";
  formats: string[];
  license: {
    id: string;
    name: string;
    note: string;
  };
};

const ORIGINAL_LICENSE = {
  id: "LicenseRef-Utilora-Original",
  name: "Utilora Original Template License",
  note: "Original Utilora template. Free to use and adapt for personal or commercial documents; no attribution required. Not legal, tax or accounting advice.",
} as const;

const DOCUMENT_FIELDS = [
  "companyName",
  "companyDetails",
  "clientName",
  "clientDetails",
  "documentNumber",
  "currency",
  "items",
  "taxRate",
  "discountType",
  "discountValue",
  "notes",
  "terms",
  "accentColor",
];

function documentTemplates(
  capability: string,
  name: string,
  defaults: Record<string, string | number | boolean>,
): GeneratorTemplate[] {
  return [
    {
      id: `${capability}-classic`,
      name: `${name} · Classic`,
      category: "document",
      capability,
      description:
        "Serif headings, a ruled header and a formal table for traditional business correspondence.",
      defaults: { ...defaults, template: "classic" },
      editableFields: [...DOCUMENT_FIELDS, "template"],
      previewKind: "html",
      formats: ["HTML", "PDF", "JSON", "TXT"],
      license: ORIGINAL_LICENSE,
    },
    {
      id: `${capability}-modern`,
      name: `${name} · Modern`,
      category: "document",
      capability,
      description:
        "Contemporary sans-serif layout with a strong accent bar and generous spacing.",
      defaults: { ...defaults, template: "modern" },
      editableFields: [...DOCUMENT_FIELDS, "template"],
      previewKind: "html",
      formats: ["HTML", "PDF", "JSON", "TXT"],
      license: ORIGINAL_LICENSE,
    },
    {
      id: `${capability}-minimal`,
      name: `${name} · Minimal`,
      category: "document",
      capability,
      description:
        "Quiet, low-ink layout with light rules and no accent bar, suited to printing and archiving.",
      defaults: { ...defaults, template: "minimal" },
      editableFields: [...DOCUMENT_FIELDS, "template"],
      previewKind: "html",
      formats: ["HTML", "PDF", "JSON", "TXT"],
      license: ORIGINAL_LICENSE,
    },
  ];
}

export const GENERATOR_TEMPLATES: readonly GeneratorTemplate[] = [
  ...documentTemplates("invoice", "Invoice", { taxRate: 8, draft: true }),
  ...documentTemplates("quotation", "Quotation", { taxRate: 8, draft: true }),
  ...documentTemplates("receipt", "Receipt", { taxRate: 0, draft: false }),
  {
    id: "certificate-formal",
    name: "Certificate · Formal",
    category: "document",
    capability: "certificate",
    description:
      "Portrait or landscape certificate with a double frame and seal.",
    defaults: { template: "formal", orientation: "landscape" },
    editableFields: [
      "recipient",
      "achievement",
      "issuer",
      "signer",
      "date",
      "orientation",
    ],
    previewKind: "html",
    formats: ["HTML", "PDF", "TXT"],
    license: ORIGINAL_LICENSE,
  },
  {
    id: "certificate-modern",
    name: "Certificate · Modern",
    category: "document",
    capability: "certificate",
    description: "Dark, contemporary certificate with an accent frame.",
    defaults: { template: "modern", orientation: "landscape" },
    editableFields: [
      "recipient",
      "achievement",
      "issuer",
      "signer",
      "date",
      "orientation",
    ],
    previewKind: "html",
    formats: ["HTML", "PDF", "TXT"],
    license: ORIGINAL_LICENSE,
  },
  {
    id: "business-card-modern",
    name: "Business card · Modern",
    category: "document",
    capability: "business_card",
    description: "Rounded dark card with an accent corner shape.",
    defaults: { layout: "modern" },
    editableFields: [
      "name",
      "title",
      "company",
      "email",
      "phone",
      "website",
      "accentColor",
    ],
    previewKind: "html",
    formats: ["HTML", "TXT"],
    license: ORIGINAL_LICENSE,
  },
  {
    id: "qr-brand",
    name: "Branded QR",
    category: "visual",
    capability: "qr_universal",
    description:
      "High error-correction QR with brand colours and an optional centre logo.",
    defaults: {
      errorCorrection: "H",
      size: 512,
      foreground: "#1c2b1d",
      background: "#ffffff",
    },
    editableFields: [
      "content",
      "size",
      "margin",
      "errorCorrection",
      "foreground",
      "background",
      "logoDataUri",
    ],
    previewKind: "svg",
    formats: ["SVG", "PNG", "TXT"],
    license: ORIGINAL_LICENSE,
  },
  {
    id: "palette-editorial",
    name: "Editorial palette",
    category: "visual",
    capability: "palette",
    description: "Five-colour analogous palette for editorial layouts.",
    defaults: { scheme: "analogous", count: 5, seed: "editorial" },
    editableFields: ["baseColor", "scheme", "count", "seed"],
    previewKind: "svg",
    formats: ["CSS", "JSON", "SVG"],
    license: ORIGINAL_LICENSE,
  },
  {
    id: "mesh-hero",
    name: "Hero mesh gradient",
    category: "visual",
    capability: "mesh_gradient",
    description: "Soft multi-colour mesh for hero sections and social cards.",
    defaults: { blobs: 6, width: 960, height: 540, seed: "hero" },
    editableFields: ["colors", "blobs", "seed", "width", "height"],
    previewKind: "svg",
    formats: ["SVG", "CSS"],
    license: ORIGINAL_LICENSE,
  },
  {
    id: "mock-api-list",
    name: "Mock API list",
    category: "data",
    capability: "mock_api_response",
    description: "A paginated JSON envelope for front-end fixtures.",
    defaults: { shape: "paginated", count: 5, status: 200, seed: "fixture" },
    editableFields: ["resource", "shape", "count", "schema", "status", "seed"],
    previewKind: "text",
    formats: ["JSON"],
    license: ORIGINAL_LICENSE,
  },
  {
    id: "worksheet-classroom",
    name: "Classroom worksheet",
    category: "education",
    capability: "arithmetic_worksheet",
    description: "Printable arithmetic practice with an answer key.",
    defaults: {
      operations: "+, -, ×",
      digits: 2,
      questions: 16,
      includeAnswers: true,
      columns: 4,
    },
    editableFields: [
      "operations",
      "digits",
      "questions",
      "allowNegative",
      "columns",
      "includeAnswers",
      "seed",
    ],
    previewKind: "html",
    formats: ["HTML", "TXT"],
    license: ORIGINAL_LICENSE,
  },
  {
    id: "sudoku-print",
    name: "Printable Sudoku",
    category: "education",
    capability: "sudoku",
    description: "Two medium puzzles with unique solutions and an answer key.",
    defaults: {
      difficulty: "medium",
      count: 2,
      includeSolutions: true,
      seed: "print",
    },
    editableFields: ["difficulty", "count", "includeSolutions", "seed"],
    previewKind: "html",
    formats: ["HTML", "TXT", "JSON"],
    license: ORIGINAL_LICENSE,
  },
  {
    id: "decision-wheel",
    name: "Decision wheel",
    category: "everyday",
    capability: "decision_wheel",
    description: "Weighted decision wheel with an SVG preview.",
    defaults: { count: 1, seed: "decide" },
    editableFields: ["options", "count", "seed"],
    previewKind: "svg",
    formats: ["TXT", "JSON", "SVG"],
    license: ORIGINAL_LICENSE,
  },
];

export function templatesForCapability(
  capabilityId: string,
): GeneratorTemplate[] {
  return GENERATOR_TEMPLATES.filter(
    (template) => template.capability === capabilityId,
  );
}

export function getGeneratorTemplate(id: string): GeneratorTemplate {
  const template = GENERATOR_TEMPLATES.find((item) => item.id === id);
  if (!template) throw new Error(`Unknown generator template "${id}".`);
  return template;
}
