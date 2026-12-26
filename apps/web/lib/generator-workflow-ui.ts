export type GeneratorWorkflowUi = {
  title: string;
  description: string;
  runLabel: string;
  inputs: {
    key: string;
    label: string;
    kind: "text" | "number" | "textarea";
    defaultValue?: string | number;
    hint?: string;
  }[];
  outputs: { key: string; label: string; kind: "text" | "code" }[];
};

export const GENERATOR_WORKFLOW_UI: Record<string, GeneratorWorkflowUi> = {
  "text-base64-checksum": {
    title: "Text → Base64 → SHA-256",
    description:
      "Encode any text as Base64, then hash the encoded value with SHA-256. A two-step local workflow using the canonical Base64 and checksum tools.",
    runLabel: "Encode and hash",
    inputs: [
      {
        key: "text",
        label: "Text",
        kind: "textarea",
        defaultValue: "ZappyKit generators",
        hint: "UTF-8 text; nothing leaves this browser.",
      },
    ],
    outputs: [
      { key: "base64", label: "Base64", kind: "code" },
      { key: "sha256", label: "SHA-256", kind: "code" },
    ],
  },
  "mock-json-to-csv": {
    title: "Mock dataset → JSON → CSV",
    description:
      "Generate a reproducible synthetic dataset, format the JSON, then convert it to CSV with spreadsheet formula protection.",
    runLabel: "Generate dataset",
    inputs: [
      {
        key: "schema",
        label: "Schema",
        kind: "textarea",
        defaultValue:
          "id:integer(1,999), name:name, email:email, active:boolean",
        hint: "name:type pairs, comma or newline separated.",
      },
      { key: "count", label: "Records", kind: "number", defaultValue: 8 },
      { key: "seed", label: "Seed", kind: "text", defaultValue: "utilora" },
    ],
    outputs: [
      { key: "json", label: "Formatted JSON", kind: "code" },
      { key: "csv", label: "CSV", kind: "code" },
      { key: "rows", label: "Rows", kind: "text" },
    ],
  },
};
