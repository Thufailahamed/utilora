export type EditorialCollection = {
  slug: string;
  name: string;
  description: string;
  /** Short editorial label, not a popularity claim. */
  label: string;
  toolIds: readonly string[];
  featured: boolean;
};

/**
 * Editorially curated starting points. Every entry must reference a published
 * tool in the canonical registry and is validated by validateRegistry().
 * Ordering is intentional and is not derived from fabricated usage data.
 */
export const editorialCollections: readonly EditorialCollection[] = [
  {
    slug: "everyday-essentials",
    name: "Everyday essentials",
    description:
      "A compact set of tools for quick percentages, conversions, labels and text checks.",
    label: "Start here",
    toolIds: [
      "percentage_calculator",
      "unit_converter",
      "qr_generator",
      "word_counter",
      "uuid_generator",
    ],
    featured: true,
  },
  {
    slug: "student-toolkit",
    name: "Student toolkit",
    description:
      "Check percentages, convert measurements, count words and compare drafts.",
    label: "Study",
    toolIds: [
      "percentage_calculator",
      "unit_converter",
      "word_counter",
      "text_diff",
    ],
    featured: true,
  },
  {
    slug: "developer-toolkit",
    name: "Developer toolkit",
    description:
      "Format JSON, encode data, generate identifiers and verify checksums using the same tools exposed by the API and MCP.",
    label: "Build",
    toolIds: [
      "json_formatter",
      "base64_converter",
      "url_converter",
      "sha256_checksum",
      "uuid_generator",
    ],
    featured: true,
  },
  {
    slug: "business-toolkit",
    name: "Business toolkit",
    description:
      "Review percentage changes, inspect CSV data and keep written material concise.",
    label: "Work",
    toolIds: [
      "percentage_calculator",
      "csv_inspector",
      "word_counter",
      "text_diff",
    ],
    featured: true,
  },
  {
    slug: "creator-toolkit",
    name: "Creator toolkit",
    description:
      "Create QR links, inspect image files and prepare short copy before publishing.",
    label: "Create",
    toolIds: [
      "qr_generator",
      "image_inspector",
      "word_counter",
      "url_converter",
    ],
    featured: false,
  },
  {
    slug: "document-productivity",
    name: "Document productivity",
    description:
      "Count copy, compare revisions, check tabular structure and tidy structured text.",
    label: "Documents",
    toolIds: ["word_counter", "text_diff", "csv_inspector", "json_formatter"],
    featured: false,
  },
  {
    slug: "image-essentials",
    name: "Image essentials",
    description:
      "Inspect PNG, GIF and JPEG dimensions, format, aspect ratio and file size locally before choosing an edit.",
    label: "Images",
    toolIds: ["image_inspector"],
    featured: false,
  },
  {
    slug: "finance-percentages",
    name: "Finance & percentages",
    description:
      "Quick money checks for percentages, compounding, mortgages, loans, retirement and break-even. Estimates only, not financial advice.",
    label: "Numbers",
    toolIds: [
      "percentage_calculator",
      "compound_interest",
      "mortgage_calculator",
      "loan_amortization",
      "retirement_savings",
      "break_even_point",
    ],
    featured: false,
  },
];

export const featuredCollections = editorialCollections.filter(
  (collection) => collection.featured,
);
