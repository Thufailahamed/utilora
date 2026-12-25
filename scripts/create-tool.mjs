#!/usr/bin/env node
// Scaffolds a new Utilora tool from templates without publishing placeholders.
import { existsSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const categories = new Set([
  "pdf",
  "image",
  "video",
  "audio",
  "text",
  "files",
  "calculators",
  "converters",
  "developer",
  "generators",
  "studio",
  "finance",
  "learn",
  "games",
  "quizzes",
  "templates",
  "explore",
  "career",
  "daily",
  "wellness",
]);
const templates = new Set([
  "calculator",
  "unit-converter",
  "text",
  "single-file",
  "multi-file",
  "file-conversion",
  "pdf",
  "image",
  "audio",
  "video",
  "data-processing",
  "developer",
  "generator",
  "visualization",
]);

function parseArgs(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i++) {
    const token = argv[i];
    if (!token.startsWith("--")) continue;
    const key = token.slice(2);
    const next = argv[i + 1];
    if (!next || next.startsWith("--")) args[key] = true;
    else {
      args[key] = next;
      i++;
    }
  }
  return args;
}

function slugify(value) {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

const args = parseArgs(process.argv.slice(2));
if (args.help || !args.name || !args.category || !args.template) {
  console.error(`Usage: pnpm utilora:create-tool --name "Tool name" --category <id> --template <template> [--dry-run] [--force] [--output-root <dir>]

Templates: ${[...templates].join(", ")}
Categories: ${[...categories].join(", ")}`);
  process.exit(args.help ? 0 : 1);
}

const name = String(args.name).trim();
const category = String(args.category).trim().toLowerCase();
const template = String(args.template).trim().toLowerCase();
if (name.length < 3 || name.length > 80) {
  console.error("Tool name must be between 3 and 80 characters.");
  process.exit(1);
}
if (!categories.has(category)) {
  console.error(
    `Unknown category “${category}”. Choose one of: ${[...categories].join(", ")}`,
  );
  process.exit(1);
}
if (!templates.has(template)) {
  console.error(
    `Unknown template “${template}”. Choose one of: ${[...templates].join(", ")}`,
  );
  process.exit(1);
}
const id = slugify(String(args.id ?? name)).replaceAll("-", "_");
if (!/^[a-z][a-z0-9_]{2,60}$/.test(id)) {
  console.error(
    "Generated identifier is invalid. Use a more descriptive name or --id.",
  );
  process.exit(1);
}
const slug = slugify(String(args.slug ?? name));
if (!/^[a-z0-9][a-z0-9-]{1,60}$/.test(slug)) {
  console.error("Generated slug is invalid.");
  process.exit(1);
}
const description = String(
  args.description ??
    `Process ${name.toLowerCase()} locally with clear validation and exportable results.`,
);
const root = args["output-root"]
  ? resolve(String(args["output-root"]))
  : repoRoot;
const registryText = await readFile(
  join(repoRoot, "packages/tool-registry/index.ts"),
  "utf8",
).catch(() => "");
if (new RegExp(`id:\\s*["']${id}["']`).test(registryText)) {
  console.error(
    `Tool id “${id}” already exists in packages/tool-registry/index.ts.`,
  );
  process.exit(1);
}
const templateSource = await readFile(
  join(repoRoot, `templates/tools/${template}.ts`),
  "utf8",
);
const replacements = {
  "{{id}}": id,
  "{{slug}}": slug,
  "{{name}}": name.replaceAll('"', '\\"'),
  "{{category}}": category,
  "{{description}}": description.replaceAll('"', '\\"'),
  "{{template}}": template,
};
const render = (source) =>
  Object.entries(replacements).reduce(
    (text, [token, value]) => text.replaceAll(token, value),
    source,
  );
const generatedFiles = {
  [`packages/tool-registry/generated/${id}.ts`]: render(templateSource),
  [`apps/web/components/tools/generated/${id}.tsx`]: `"use client";

// Generated website entry point for ${name}.
// Keep this draft unpublished until the registry entry, engine, tests and
// metadata are complete. Reuse existing processing components instead of
// creating a bespoke file UI.
import { ToolWorkbench } from "@/components/tool/workbench";

export function GeneratedToolEntry() {
  return (
    <section aria-label="${name} workbench">
      <ToolWorkbench toolId="${id}" />
    </section>
  );
}
`,
  [`tests/generated/${id}.test.ts`]: `import { describe, expect, it } from "vitest";
import * as draft from "../../packages/tool-registry/generated/${id}.ts";

describe("${name} draft contract", () => {
  it("keeps a valid unpublished scaffold contract", () => {
    expect(draft.templateMeta.id).toBe("${id}");
    expect(draft.templateMeta.category).toBe("${category}");
    expect(draft.templateMeta.slug).toBe("${slug}");
    expect(draft.inputSchema).toBeDefined();
    expect(draft.outputSchema).toBeDefined();
    expect(typeof draft.execute).toBe("function");
  });
});
`,
  [`docs/tools/${id}.md`]: `# ${name}

- **Tool id:** \`${id}\`
- **Slug:** \`${slug}\`
- **Category:** \`${category}\`
- **Template:** \`${template}\`
- **SEO title suggestion:** ${name} | Utilora
- **SEO description:** ${description}
- **Status:** Draft scaffold — not published, not in the registry, sitemap or MCP discovery.

## Implementation checklist

1. Implement the engine logic using shared packages (\`@utilora/*-engine\`) and dynamic imports for heavy libraries.
2. Add declared processing hints (engine, workerCompatible, progress, maxFileBytes, fileInput) to the registry definition.
3. Integrate the definition into \`packages/tool-registry/index.ts\` only when real tests pass; keep \`status\` published only after validation.
4. Add input UI config in \`apps/web/lib/tool-ui.ts\` and a result renderer case in \`components/tool/result-renderers.tsx\`.
5. Add tests for valid input, invalid/malicious input, cancellation, limits and export.
6. Update docs/PAGE_INVENTORY.md, sitemap metadata and run full verification (typecheck, lint, format, boundaries, tests, builds, mobile compatibility).
7. Confirm MCP/API exposure is genuinely supported before enabling those platforms.
`,
  [`docs/tools/${id}-registry-snippet.md`]: `# Registry integration snippet for ${id}

Do not add this automatically. Integrate only after implementation and validation:

\`\`\`ts
// packages/tool-registry/index.ts
// import the completed definition from ./generated/${id}.ts and add it to registry[]
\`\`\`

Required checks: registry validation, example execution, API/MCP compatibility,
local-first privacy declaration, output validation and automated tests.
`,
};
const existing = Object.keys(generatedFiles).filter((file) =>
  existsSync(join(root, file)),
);
if (existing.length > 0 && !args.force) {
  console.error(
    `Refusing to overwrite existing files without --force:\n${existing.join("\n")}`,
  );
  process.exit(1);
}
if (args["dry-run"]) {
  console.log(
    JSON.stringify(
      { id, slug, category, template, files: Object.keys(generatedFiles) },
      null,
      2,
    ),
  );
  process.exit(0);
}
for (const [file, content] of Object.entries(generatedFiles)) {
  const target = join(root, file);
  await mkdir(dirname(target), { recursive: true });
  await writeFile(target, content, "utf8");
}
console.log(`Created unpublished tool scaffold for ${name} (${id}).`);
console.log(
  Object.keys(generatedFiles)
    .map((file) => `- ${file}`)
    .join("\n"),
);
console.log(
  "Nothing was added to the live registry. Follow docs/tools/" +
    id +
    ".md before publishing.",
);
