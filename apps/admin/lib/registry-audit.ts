import {
  categorySeo,
  editorialCollections,
  getCategory,
  getSubcategoryRoutes,
  metadata,
  productCategories,
  registry,
  toolSeo,
  subcategorySeo,
  type RegisteredTool,
} from "@utilora/tool-registry";

const TITLE_MIN = 15;
const TITLE_MAX = 65;
const DESCRIPTION_MIN = 70;
const DESCRIPTION_MAX = 165;

export type SeoKind = "tool" | "category" | "subcategory" | "collection";

export type SeoAuditEntry = {
  kind: SeoKind;
  label: string;
  path: string;
  title: string;
  description: string;
  titleLength: number;
  descriptionLength: number;
  titleError: boolean;
  descriptionError: boolean;
  duplicateTitle: boolean;
  duplicateDescription: boolean;
  suggestions: string[];
  status: "ok" | "improve" | "error";
};

export type SeoAudit = {
  entries: SeoAuditEntry[];
  totals: Record<SeoKind, number>;
  errorCount: number;
  improveCount: number;
  errors: string[];
  suggestions: string[];
  ranges: { title: [number, number]; description: [number, number] };
};

type Parser = { safeParse(value: unknown): { success: boolean } };
type JsonSchemaShape = {
  properties?: Record<string, unknown>;
  type?: string;
};

function parses(schema: unknown, value: unknown) {
  return (schema as Parser).safeParse(value).success;
}

function schemaPropertyCount(schema: unknown) {
  const shape = schema as JsonSchemaShape;
  if (shape.properties) return Object.keys(shape.properties).length;
  return shape.type === "object" ? 0 : 1;
}

function countByKind(entries: SeoAuditEntry[]): Record<SeoKind, number> {
  return entries.reduce(
    (totals, entry) => {
      totals[entry.kind] += 1;
      return totals;
    },
    { tool: 0, category: 0, subcategory: 0, collection: 0 },
  );
}

/**
 * Builds an SEO metadata audit for every indexable public page generated from
 * the canonical registry. No network calls, no fabricated scores.
 */
export function buildSeoAudit(): SeoAudit {
  const raw: Omit<
    SeoAuditEntry,
    | "titleLength"
    | "descriptionLength"
    | "titleError"
    | "descriptionError"
    | "duplicateTitle"
    | "duplicateDescription"
    | "suggestions"
    | "status"
  >[] = [];

  for (const tool of registry) {
    const seo = toolSeo(tool);
    raw.push({
      kind: "tool",
      label: tool.name,
      path: `/${tool.category}/${tool.slug}`,
      title: `${seo.title} | ZappyKit`,
      description: seo.description,
    });
  }
  for (const category of productCategories.filter((item) => item.published)) {
    const seo = categorySeo(category);
    raw.push({
      kind: "category",
      label: category.name,
      path: `/${category.slug}`,
      title: `${seo.title} | Utilora`,
      description: seo.description,
    });
  }
  for (const route of getSubcategoryRoutes()) {
    const seo = subcategorySeo(route);
    raw.push({
      kind: "subcategory",
      label: `${route.subcategory.name} — ${route.category.name}`,
      path: `/topics/${route.category.slug}/${route.subcategory.id}`,
      title: `${seo.title} | Utilora`,
      description: seo.description,
    });
  }
  for (const collection of editorialCollections) {
    raw.push({
      kind: "collection",
      label: collection.name,
      path: `/collections/${collection.slug}`,
      title: `${collection.name} | Utilora`,
      description: collection.description,
    });
  }

  const titleCounts = new Map<string, number>();
  const descriptionCounts = new Map<string, number>();
  for (const entry of raw) {
    titleCounts.set(entry.title, (titleCounts.get(entry.title) ?? 0) + 1);
    descriptionCounts.set(
      entry.description,
      (descriptionCounts.get(entry.description) ?? 0) + 1,
    );
  }

  const entries: SeoAuditEntry[] = raw.map((entry) => {
    const titleLength = entry.title.length;
    const descriptionLength = entry.description.length;
    const duplicateTitle = (titleCounts.get(entry.title) ?? 0) > 1;
    const duplicateDescription =
      (descriptionCounts.get(entry.description) ?? 0) > 1;
    const titleError = titleLength > TITLE_MAX || titleLength === 0;
    const descriptionError =
      descriptionLength > DESCRIPTION_MAX || descriptionLength === 0;
    const suggestions: string[] = [];
    if (titleLength < TITLE_MIN)
      suggestions.push(`Title is shorter than ${TITLE_MIN} characters.`);
    if (descriptionLength < DESCRIPTION_MIN)
      suggestions.push(
        `Description is shorter than ${DESCRIPTION_MIN} characters.`,
      );
    if (duplicateTitle) suggestions.push("Title is not unique.");
    if (duplicateDescription) suggestions.push("Description is not unique.");
    if (titleLength > TITLE_MAX)
      suggestions.push(`Title exceeds ${TITLE_MAX} characters.`);
    if (descriptionLength > DESCRIPTION_MAX)
      suggestions.push(`Description exceeds ${DESCRIPTION_MAX} characters.`);
    const status =
      titleError || descriptionError || duplicateTitle || duplicateDescription
        ? "error"
        : suggestions.length > 0
          ? "improve"
          : "ok";
    return {
      ...entry,
      titleLength,
      descriptionLength,
      titleError,
      descriptionError,
      duplicateTitle,
      duplicateDescription,
      suggestions,
      status,
    };
  });

  const errors: string[] = [];
  const suggestions: string[] = [];
  for (const entry of entries) {
    if (entry.duplicateTitle)
      errors.push(`Duplicate title on ${entry.path}: “${entry.title}”`);
    if (entry.duplicateDescription)
      errors.push(`Duplicate description on ${entry.path}`);
    if (entry.titleError)
      errors.push(
        `Title length ${entry.titleLength} outside limit on ${entry.path}`,
      );
    if (entry.descriptionError)
      errors.push(
        `Description length ${entry.descriptionLength} outside limit on ${entry.path}`,
      );
    for (const note of entry.suggestions) {
      if (
        note.startsWith("Title is shorter") ||
        note.startsWith("Description is shorter")
      )
        suggestions.push(`${entry.path}: ${note}`);
    }
  }

  return {
    entries,
    totals: countByKind(entries),
    errorCount: entries.filter((entry) => entry.status === "error").length,
    improveCount: entries.filter((entry) => entry.status === "improve").length,
    errors,
    suggestions,
    ranges: {
      title: [TITLE_MIN, TITLE_MAX],
      description: [DESCRIPTION_MIN, DESCRIPTION_MAX],
    },
  };
}

export type PublicationCheck = { key: string; label: string; passed: boolean };
export type PublicationRow = {
  id: string;
  name: string;
  route: string;
  categoryId: string;
  categoryName: string;
  version: string;
  ready: boolean;
  checks: PublicationCheck[];
  failedChecks: string[];
};

export type PublicationAudit = {
  rows: PublicationRow[];
  toolCount: number;
  readyCount: number;
  liveCategories: number;
  plannedCategories: number;
  liveCategoryNames: string[];
  plannedCategoryNames: string[];
  toolsInUnpublishedCategories: string[];
  checkLabels: string[];
  allReady: boolean;
};

/**
 * Evaluates each registry tool against the publication invariants described in
 * docs/ADDING_A_TOOL.md. Publication itself remains code-reviewed (no admin
 * mutation endpoint is invented here).
 */
export function buildPublicationAudit(): PublicationAudit {
  const routeCounts = new Map<string, number>();
  for (const tool of registry) {
    const route = `${tool.category}/${tool.slug}`;
    routeCounts.set(route, (routeCounts.get(route) ?? 0) + 1);
  }
  const rows: PublicationRow[] = registry.map((tool: RegisteredTool) => {
    const category = getCategory(tool.category);
    const meta = metadata(tool);
    const route = `${tool.category}/${tool.slug}`;
    const checks: PublicationCheck[] = [
      {
        key: "status",
        label: "Published registry status",
        passed: tool.status === "published",
      },
      {
        key: "category",
        label: "Category is published",
        passed: Boolean(category?.published),
      },
      {
        key: "route",
        label: "Tool route is unique",
        passed: (routeCounts.get(route) ?? 0) === 1,
      },
      {
        key: "schemas",
        label: "Input and output schemas exist",
        passed:
          schemaPropertyCount(meta.inputSchema) > 0 &&
          schemaPropertyCount(meta.outputSchema) > 0,
      },
      {
        key: "examples",
        label: "Example input and output validate",
        passed:
          parses(tool.input, tool.example) &&
          parses(tool.output, meta.exampleOutput),
      },
      {
        key: "topics",
        label: "Topics match category subcategories",
        passed:
          tool.topics.length > 0 &&
          tool.topics.every((topic) =>
            (category?.subcategories ?? []).some((item) => item.id === topic),
          ),
      },
      {
        key: "interfaces",
        label:
          "Interfaces consistent (web + local MCP; remote only when Worker-feasible)",
        passed:
          tool.platforms.includes("web") &&
          tool.platforms.includes("local-mcp") &&
          tool.platforms.includes("api") ===
            tool.platforms.includes("remote-mcp") &&
          (tool.platforms.includes("api") ||
            (!tool.environments.includes("worker") &&
              !tool.environments.includes("native"))),
      },
      {
        key: "discovery",
        label: "Name, description and topics present",
        passed:
          tool.name.trim().length > 0 &&
          tool.description.trim().length > 0 &&
          tool.topics.length > 0,
      },
    ];
    const failedChecks = checks
      .filter((check) => !check.passed)
      .map((check) => check.label);
    return {
      id: tool.id,
      name: tool.name,
      route: `/${route}`,
      categoryId: tool.category,
      categoryName: category?.name ?? tool.category,
      version: tool.version,
      ready: failedChecks.length === 0,
      checks,
      failedChecks,
    };
  });
  const live = productCategories.filter((category) => category.published);
  const planned = productCategories.filter((category) => !category.published);
  const toolsInUnpublishedCategories = rows
    .filter((row) => planned.some((category) => category.id === row.categoryId))
    .map((row) => row.id);
  return {
    rows,
    toolCount: rows.length,
    readyCount: rows.filter((row) => row.ready).length,
    liveCategories: live.length,
    plannedCategories: planned.length,
    liveCategoryNames: live.map((category) => category.name),
    plannedCategoryNames: planned.map((category) => category.name),
    toolsInUnpublishedCategories,
    checkLabels: rows[0]?.checks.map((check) => check.label) ?? [],
    allReady: rows.every((row) => row.ready),
  };
}
