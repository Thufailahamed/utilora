/** Shared contracts for the Phase 8 developer toolkit. */

export type DeveloperGroupId =
  "A" | "B" | "C" | "D" | "E" | "F" | "G" | "H" | "I";

export type DeveloperFieldKind =
  "text" | "code" | "number" | "select" | "boolean" | "file" | "textarea";

export type DeveloperField = {
  key: string;
  label: string;
  kind: DeveloperFieldKind;
  default?: string | number | boolean;
  options?: readonly string[];
  min?: number;
  max?: number;
  rows?: number;
  hint?: string;
  required?: boolean;
  sensitive?: boolean;
};

export type DeveloperInput = Record<
  string,
  string | number | boolean | undefined
>;

export type DeveloperTable = {
  columns: string[];
  rows: (string | number)[][];
};

export type DeveloperTreeNode = {
  key: string;
  value?: string;
  type: "object" | "array" | "string" | "number" | "boolean" | "null";
  children?: DeveloperTreeNode[];
};

export type DeveloperPreview = {
  kind: "css" | "html" | "json" | "svg" | "text" | "table";
  value: string;
};

export type DeveloperOutput = {
  output: string;
  format: string;
  details: Record<string, string | number | boolean | null>;
  table?: DeveloperTable;
  tree?: DeveloperTreeNode[];
  preview?: DeveloperPreview;
  warnings: string[];
  assumptions: string[];
};

export type DeveloperHandler = (
  input: DeveloperInput,
) => DeveloperOutput | Promise<DeveloperOutput>;

export type DeveloperCapability = {
  id: string;
  label: string;
  group: DeveloperGroupId;
  toolId: string;
  description: string;
  keywords: readonly string[];
  fields: readonly DeveloperField[];
  example: DeveloperInput;
  formula: string;
  assumptions: readonly string[];
  handler: DeveloperHandler;
};

export type DeveloperGroup = {
  id: DeveloperGroupId;
  name: string;
  shortName: string;
  toolId: string;
  slug: string;
  description: string;
  topic: string;
};

/** Serialisable capability metadata for the browser workspace. */
export type DeveloperCapabilityUi = {
  id: string;
  label: string;
  description: string;
  fields: DeveloperField[];
  example: DeveloperInput;
  formula: string;
  assumptions: string[];
};
