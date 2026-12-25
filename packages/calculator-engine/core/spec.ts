/**
 * Shared contract for every Utilora calculator.
 *
 * A calculator spec carries the canonical metadata (id, route, formula,
 * fields, outputs, example) together with one pure `compute` function. The
 * registry turns specs into tool contracts; the website turns the same
 * metadata into forms, result labels and SEO copy. Nothing here touches the
 * DOM, the network or a React component.
 */

export type CalculatorFieldKind = "number" | "select" | "text" | "boolean";
export type CalculatorInputValue = number | string | boolean;
export type CalculatorInput = Record<string, CalculatorInputValue>;
export type CalculatorOutputValue =
  number | string | boolean | number[] | string[];
export type CalculatorResult = Record<string, CalculatorOutputValue>;

export type CalculatorField = {
  key: string;
  label: string;
  kind: CalculatorFieldKind;
  /** Concrete starting value. It must also appear in the spec example. */
  default: CalculatorInputValue;
  options?: readonly string[];
  min?: number;
  max?: number;
  step?: number;
  hint?: string;
  /** Suggested textarea height for multi-line text fields. */
  rows?: number;
};

export type CalculatorOutputSpec = {
  key: string;
  label: string;
  kind: "number" | "integer" | "text" | "boolean" | "numbers" | "texts";
  unit?: string;
  /** Display hint for the website result renderer. The stored value is unchanged. */
  format?: "currency" | "percent" | "plain";
  /** Series and label arrays belong in the finance chart/table panel. */
  chart?: boolean;
};

/** Which product division owns a calculator: the calculator directory, Finance or Daily. */
export type CalculatorDivision = "calculators" | "finance" | "daily";

export type CalculatorFormula = {
  id: string;
  expression: string;
  variables?: string;
  assumptions?: readonly string[];
  /** Textbook, standard or agency source. Never a fabricated citation. */
  source?: string;
};

export type CalculatorSpec = {
  id: string;
  name: string;
  slug: string;
  /** Topic id from the owning category's subcategories. */
  topic: string;
  /** Owning product division. Defaults to the calculator directory. */
  division?: CalculatorDivision;
  description: string;
  keywords?: readonly string[];
  formula: CalculatorFormula;
  fields: readonly CalculatorField[];
  outputs: readonly CalculatorOutputSpec[];
  example: CalculatorInput;
  compute: (input: CalculatorInput) => CalculatorResult;
};

const ID_PATTERN = /^[a-z][a-z0-9_]{2,60}$/;
const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const TOPICS = new Set([
  "mathematics",
  "science",
  "engineering",
  "finance",
  "construction",
  "statistics",
  "everyday",
]);

/** Finance division subcategory ids. Keep in sync with the category registry. */
export const FINANCE_TOPICS = [
  "investing",
  "loans",
  "mortgages",
  "savings",
  "retirement",
  "stocks",
  "income-tax",
  "business",
  "budgeting",
  "percentages",
] as const;

const FINANCE_TOPIC_SET = new Set<string>(FINANCE_TOPICS);

/** Daily division subcategory ids. Keep in sync with the category registry. */
export const DAILY_TOPICS = [
  "time",
  "productivity",
  "calendar",
  "travel",
  "shopping",
  "household",
  "cooking",
  "family",
  "decisions",
  "digital",
] as const;

const DAILY_TOPIC_SET = new Set<string>(DAILY_TOPICS);

/** Validate the shape of one calculator and materialize example defaults. */
export function defineCalculator(spec: CalculatorSpec): CalculatorSpec {
  const division = spec.division ?? "calculators";
  if (!ID_PATTERN.test(spec.id))
    throw new Error(`Invalid calculator id “${spec.id}”.`);
  if (!SLUG_PATTERN.test(spec.slug))
    throw new Error(`Invalid calculator slug “${spec.slug}”.`);
  if (division === "finance") {
    if (!FINANCE_TOPIC_SET.has(spec.topic))
      throw new Error(`Unknown finance topic “${spec.topic}”.`);
  } else if (division === "daily") {
    if (!DAILY_TOPIC_SET.has(spec.topic))
      throw new Error(`Unknown daily topic “${spec.topic}”.`);
  } else if (!TOPICS.has(spec.topic)) {
    throw new Error(`Unknown calculator topic “${spec.topic}”.`);
  }
  if (!spec.name.trim()) throw new Error(`Calculator ${spec.id} needs a name.`);
  if (!spec.description.trim())
    throw new Error(`Calculator ${spec.id} needs a description.`);
  if (!spec.formula.id || !spec.formula.expression)
    throw new Error(`Calculator ${spec.id} needs a formula definition.`);
  if (spec.fields.length === 0)
    throw new Error(`Calculator ${spec.id} needs at least one field.`);
  if (spec.outputs.length === 0)
    throw new Error(`Calculator ${spec.id} needs at least one output.`);

  const fieldKeys = new Set<string>();
  for (const field of spec.fields) {
    if (fieldKeys.has(field.key))
      throw new Error(`Duplicate field “${field.key}” on ${spec.id}.`);
    fieldKeys.add(field.key);
    if (field.kind === "select" && !(field.options?.length ?? 0))
      throw new Error(
        `Select field “${field.key}” on ${spec.id} needs options.`,
      );
    if (field.kind === "number" && typeof field.default !== "number")
      throw new Error(
        `Field “${field.key}” on ${spec.id} needs a numeric default.`,
      );
  }

  const outputKeys = new Set<string>();
  for (const output of spec.outputs) {
    if (outputKeys.has(output.key))
      throw new Error(`Duplicate output “${output.key}” on ${spec.id}.`);
    outputKeys.add(output.key);
  }

  const example: CalculatorInput = { ...spec.example };
  for (const field of spec.fields) {
    if (!(field.key in example)) example[field.key] = field.default;
    const value = example[field.key]!;
    if (field.kind === "number" && typeof value !== "number")
      throw new Error(
        `Example field “${field.key}” on ${spec.id} must be a number.`,
      );
    if (field.kind === "boolean" && typeof value !== "boolean")
      throw new Error(
        `Example field “${field.key}” on ${spec.id} must be a boolean.`,
      );
    if (field.kind === "select") {
      if (typeof value !== "string" || !field.options?.includes(value))
        throw new Error(
          `Example field “${field.key}” on ${spec.id} must be one of its options.`,
        );
    }
    if (field.kind === "text" && typeof value !== "string")
      throw new Error(
        `Example field “${field.key}” on ${spec.id} must be text.`,
      );
  }
  for (const field of spec.fields) {
    if (field.kind === "number") {
      const value = example[field.key] as number;
      if (field.min !== undefined && value < field.min)
        throw new Error(
          `Example “${field.key}” on ${spec.id} is below its minimum.`,
        );
      if (field.max !== undefined && value > field.max)
        throw new Error(
          `Example “${field.key}” on ${spec.id} is above its maximum.`,
        );
    }
  }
  return { ...spec, division, example };
}

function describeValue(value: unknown): string {
  if (Array.isArray(value)) return `[${value.slice(0, 6).join(", ")}…]`;
  return String(value);
}

/**
 * Execute every reference example and check the declared output contract.
 * Used by the catalog and by tests; it never runs for a user input.
 */
export function assertCalculatorSpecs(
  specs: readonly CalculatorSpec[],
): number {
  const ids = new Set<string>();
  const slugs = new Set<string>();
  const formulas = new Set<string>();
  const topics = new Set<string>();

  for (const spec of specs) {
    if (ids.has(spec.id))
      throw new Error(`Duplicate calculator id “${spec.id}”.`);
    if (slugs.has(spec.slug))
      throw new Error(`Duplicate calculator slug “${spec.slug}”.`);
    if (formulas.has(spec.formula.id))
      throw new Error(`Duplicate formula id “${spec.formula.id}”.`);
    ids.add(spec.id);
    slugs.add(spec.slug);
    formulas.add(spec.formula.id);
    topics.add(spec.topic);

    let result: CalculatorResult;
    try {
      result = spec.compute(spec.example);
    } catch (error) {
      throw new Error(
        `Calculator ${spec.id} failed its example: ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
    }
    for (const output of spec.outputs) {
      if (!(output.key in result))
        throw new Error(
          `Calculator ${spec.id} did not return declared output “${output.key}”.`,
        );
      const value = result[output.key];
      if (output.kind === "number" || output.kind === "integer") {
        if (typeof value !== "number" || !Number.isFinite(value))
          throw new Error(
            `Calculator ${spec.id} output “${output.key}” is not a finite number (${describeValue(value)}).`,
          );
        if (output.kind === "integer" && !Number.isInteger(value))
          throw new Error(
            `Calculator ${spec.id} output “${output.key}” is not an integer.`,
          );
      } else if (output.kind === "text") {
        if (typeof value !== "string")
          throw new Error(
            `Calculator ${spec.id} output “${output.key}” is not text.`,
          );
      } else if (output.kind === "boolean") {
        if (typeof value !== "boolean")
          throw new Error(
            `Calculator ${spec.id} output “${output.key}” is not a boolean.`,
          );
      } else if (output.kind === "numbers") {
        if (
          !Array.isArray(value) ||
          value.some(
            (item) => typeof item !== "number" || !Number.isFinite(item),
          )
        )
          throw new Error(
            `Calculator ${spec.id} output “${output.key}” is not a finite number list.`,
          );
      } else if (output.kind === "texts") {
        if (
          !Array.isArray(value) ||
          value.some((item) => typeof item !== "string")
        )
          throw new Error(
            `Calculator ${spec.id} output “${output.key}” is not a text list.`,
          );
      }
    }
    for (const key of Object.keys(result)) {
      if (!spec.outputs.some((output) => output.key === key))
        throw new Error(
          `Calculator ${spec.id} returned undeclared output “${key}”.`,
        );
    }
  }
  if (specs.length === 0) throw new Error("Calculator catalog is empty.");
  return specs.length;
}

/* ------------------------------- accessors ------------------------------- */

export function inputNumber(input: CalculatorInput, key: string): number {
  const value = input[key];
  if (typeof value !== "number" || !Number.isFinite(value))
    throw new Error(`“${key}” must be a finite number.`);
  return value;
}

export function inputInteger(input: CalculatorInput, key: string): number {
  const value = inputNumber(input, key);
  if (!Number.isInteger(value))
    throw new Error(`“${key}” must be a whole number.`);
  return value;
}

export function inputString(input: CalculatorInput, key: string): string {
  const value = input[key];
  if (typeof value !== "string") throw new Error(`“${key}” must be text.`);
  return value;
}

export function inputBoolean(input: CalculatorInput, key: string): boolean {
  const value = input[key];
  if (typeof value !== "boolean")
    throw new Error(`“${key}” must be true or false.`);
  return value;
}

export function parseNumberList(raw: string): number[] {
  const parts = raw
    .split(/[\s,;]+/)
    .map((part) => part.trim())
    .filter(Boolean);
  if (parts.length === 0) throw new Error("Enter at least one number.");
  return parts.map((part) => {
    const value = Number(part);
    if (!Number.isFinite(value)) throw new Error(`“${part}” is not a number.`);
    return value;
  });
}

export function inputNumberList(
  input: CalculatorInput,
  key: string,
  options: { min?: number; max?: number } = {},
): number[] {
  const values = parseNumberList(inputString(input, key));
  if (options.min !== undefined && values.length < options.min)
    throw new Error(`Enter at least ${options.min} numbers.`);
  if (options.max !== undefined && values.length > options.max)
    throw new Error(`Enter at most ${options.max} numbers.`);
  return values;
}

export function parseNumberMatrix(raw: string): number[][] {
  const rows = raw
    .split(/[;\n]+/)
    .map((row) => row.trim())
    .filter(Boolean);
  if (rows.length === 0) throw new Error("Enter at least one matrix row.");
  const matrix = rows.map((row) => parseNumberList(row));
  const width = matrix[0]!.length;
  if (matrix.some((row) => row.length !== width))
    throw new Error("Every matrix row must have the same number of columns.");
  return matrix;
}

export function inputMatrix(input: CalculatorInput, key: string): number[][] {
  return parseNumberMatrix(inputString(input, key));
}

export function assertPositive(value: number, label: string): number {
  if (!(value > 0)) throw new Error(`${label} must be greater than zero.`);
  return value;
}

export function assertNonNegative(value: number, label: string): number {
  if (!(value >= 0)) throw new Error(`${label} must not be negative.`);
  return value;
}

export function assertInteger(value: number, label: string): number {
  if (!Number.isInteger(value))
    throw new Error(`${label} must be a whole number.`);
  return value;
}

export function assertRange(
  value: number,
  min: number,
  max: number,
  label: string,
): number {
  if (!(value >= min && value <= max))
    throw new Error(`${label} must be between ${min} and ${max}.`);
  return value;
}
