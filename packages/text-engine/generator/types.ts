/** Shared contracts for the Phase 9 generator toolkit. */

export type GeneratorGroupId = "A" | "B" | "C" | "D" | "E" | "F" | "G" | "H";

export type GeneratorFieldKind =
  "text" | "textarea" | "number" | "select" | "boolean" | "color";

export type GeneratorField = {
  key: string;
  label: string;
  kind: GeneratorFieldKind;
  default?: string | number | boolean;
  options?: readonly string[];
  min?: number;
  max?: number;
  rows?: number;
  hint?: string;
  required?: boolean;
  sensitive?: boolean;
};

export type GeneratorInput = Record<
  string,
  string | number | boolean | undefined
>;

export type GeneratorTable = {
  columns: string[];
  rows: (string | number)[][];
};

export type GeneratorPreview = {
  kind: "css" | "html" | "json" | "svg" | "text" | "table";
  value: string;
};

export type GeneratorArtifact = {
  /** Safe file name including the extension. */
  name: string;
  mime: string;
  format: string;
  /** UTF-8 content for text artifacts (SVG, HTML, CSV, JSON, XML, SQL, TXT, CSS). */
  text?: string;
  /** Binary content for PNG, PDF and ZIP artifacts. */
  base64?: string;
};

export type GeneratorOutput = {
  output: string;
  format: string;
  details: Record<string, string | number | boolean | null>;
  table?: GeneratorTable;
  preview?: GeneratorPreview;
  artifacts?: GeneratorArtifact[];
  warnings: string[];
  assumptions: string[];
};

export type GeneratorHandler = (
  input: GeneratorInput,
) => GeneratorOutput | Promise<GeneratorOutput>;

export type GeneratorCapability = {
  id: string;
  label: string;
  group: GeneratorGroupId;
  toolId: string;
  description: string;
  keywords: readonly string[];
  fields: readonly GeneratorField[];
  example: GeneratorInput;
  assumptions: readonly string[];
  /** Export formats this capability genuinely produces. */
  formats: readonly string[];
  handler: GeneratorHandler;
};

export type GeneratorGroup = {
  id: GeneratorGroupId;
  name: string;
  shortName: string;
  toolId: string;
  slug: string;
  description: string;
  topic: string;
};

/** Serialisable capability metadata for the browser workspace. */
export type GeneratorCapabilityUi = {
  id: string;
  label: string;
  description: string;
  fields: GeneratorField[];
  example: GeneratorInput;
  assumptions: string[];
  formats: string[];
};
