import { writeFileSync } from "node:fs";
import { designs, project } from "../packages/tool-registry/templates.ts";
import { templateCatalog } from "../packages/tool-registry/templates-catalog.ts";
import { parseProject, issue } from "../packages/text-engine/templates.ts";

const seen = new Set();
const rows = [];
const marketing = [];
const catalogById = new Map(templateCatalog.map((entry) => [entry.id, entry]));
for (const d of designs) {
  const p = parseProject(JSON.stringify(project(d)), d.id);
  if (issue(p) || seen.has(d.id)) throw Error("Invalid template " + d.id);
  if (
    !p.pages.every((page) => page.layers.some((layer) => layer.kind === "text"))
  )
    throw Error("Template page without editable text: " + d.id);
  seen.add(d.id);
  const summary = catalogById.get(d.id);
  const route = "/templates/" + d.id;
  const subcategory = summary?.subcategory ?? d.subcategory ?? d.group;
  rows.push(
    [
      d.group,
      subcategory,
      d.title.replaceAll("|", "\\|"),
      route,
      d.style,
      d.width + " × " + d.height,
      d.pages.length,
      d.license,
      (d.author ?? "Utilora").replaceAll("|", "\\|"),
      (d.sourceName ?? "Utilora original").replaceAll("|", "\\|"),
    ].join(" | "),
  );
  const firstTextField =
    d.pages[0].layers.find((l) => l.kind === "text")?.label ?? "sample text";
  marketing.push({
    id: d.id,
    route,
    title: d.title,
    category: d.group,
    subcategory,
    license: d.license,
    author: d.author ?? "Utilora",
    useCase: d.description,
    steps: [
      "Open the sample and choose Edit template",
      "Change " + firstTextField + " in Quick edit",
      "Review every page and export a PDF, PNG or SVG",
    ],
    review:
      "Use only sample data. Check the downloaded document before sharing." +
      (d.conversionLimitations?.length
        ? " Review the displayed conversion limitations."
        : ""),
  });
}
writeFileSync(
  "docs/TEMPLATE_CATALOG.md",
  [
    "# Utilora template catalog",
    "",
    "Generated with `node --experimental-strip-types scripts/template-catalog.mjs`. Each row represents a distinct published design. Pages within a deck or worksheet count together. Imported designs show their verified license, original author and source; originals are authored in the shared template engine.",
    "",
    "Category | Subcategory | Design | Route | Style | Dimensions | Pages | License | Author | Source",
    "--- | --- | --- | --- | --- | --- | --- | --- | --- | ---",
    ...rows,
    "",
  ].join("\n"),
);
writeFileSync(
  "marketing/one-tool-a-day/templates.json",
  JSON.stringify(marketing, null, 2) + "\n",
);
console.log(
  `Wrote ${rows.length} template catalog rows and marketing entries.`,
);
