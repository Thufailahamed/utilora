/**
 * Regenerate the calculator reference documentation from the canonical
 * `@utilora/calculator-engine` catalog.
 *
 * Usage: node --experimental-strip-types scripts/generate-calculator-docs.mjs
 */
import { writeFileSync } from "node:fs";
import { CALCULATORS } from "../packages/calculator-engine/catalog.ts";

// Finance calculators live in the Finance division and have their own docs.
const SPECS = CALCULATORS.filter((spec) => spec.division !== "finance");

const byTopic = new Map();
for (const spec of SPECS) {
  if (!byTopic.has(spec.topic)) byTopic.set(spec.topic, []);
  byTopic.get(spec.topic).push(spec);
}
const topicOrder = [
  "mathematics",
  "statistics",
  "science",
  "engineering",
  "construction",
  "everyday",
  "finance",
];
const topics = [...byTopic.keys()].sort(
  (a, b) => topicOrder.indexOf(a) - topicOrder.indexOf(b),
);

const route = (spec) => `/calculators/${spec.slug}`;
const cell = (value) => String(value).replaceAll("|", "\\|");

const catalog = [
  "# Calculator Catalog",
  "",
  `Generated from \`@utilora/calculator-engine\` by \`scripts/generate-calculator-docs.mjs\`. ${SPECS.length} published calculator specs across ${topics.length} calculator subcategories. The pre-existing percentage calculator adds one more published page (399 calculator tools in total); its "difference" mode covers the percentage-difference catalog entry.`,
  "",
  ...topics.flatMap((topic) => [
    `## ${topic[0].toUpperCase()}${topic.slice(1)} (${byTopic.get(topic).length})`,
    "",
    "| Calculator | Route | Inputs | Outputs |",
    "| --- | --- | --- | --- |",
    ...byTopic
      .get(topic)
      .map(
        (spec) =>
          `| ${cell(spec.name)} | \`${route(spec)}\` | ${cell(
            spec.fields.map((field) => field.label).join(", "),
          )} | ${cell(spec.outputs.map((output) => output.label).join(", "))} |`,
      ),
    "",
  ]),
  "## Platform exposure",
  "",
  "Every calculator is pure JavaScript and is declared for the same platforms as the shared registry contract: web, iOS, Android, API, remote MCP, local MCP, CLI and SDK. Only the web surface is implemented natively in this repository; the mobile platforms are declarative until native work is authorized. No calculator reads files, the network, the clock or random numbers.",
  "",
].join("\n");

const formulas = [
  "# Formula Registry",
  "",
  `Every published calculator formula, generated from the catalog. ${SPECS.length} formulas are registered and must stay unique.`,
  "",
  "Each entry records the formula identifier, the expression, its variables, assumptions and a factual source. The source names a standard result or agency method; it is never a fabricated citation.",
  "",
  ...topics.flatMap((topic) => [
    `## ${topic[0].toUpperCase()}${topic.slice(1)}`,
    "",
    ...byTopic
      .get(topic)
      .flatMap((spec) => [
        `### ${spec.name}`,
        "",
        `- **Calculator id:** \`${spec.id}\``,
        `- **Formula id:** \`${spec.formula.id}\``,
        `- **Expression:** \`${spec.formula.expression}\``,
        ...(spec.formula.variables
          ? [`- **Variables:** ${spec.formula.variables}`]
          : []),
        ...(spec.formula.assumptions?.length
          ? [`- **Assumptions:** ${spec.formula.assumptions.join(" ")}`]
          : []),
        ...(spec.formula.source
          ? [`- **Source:** ${spec.formula.source}`]
          : []),
        `- **Route:** \`${route(spec)}\``,
        "",
      ]),
  ]),
].join("\n");

const matrix = [
  "# Calculator Capability Matrix",
  "",
  `Generated from the catalog (${SPECS.length} specs). Every calculator is a pure, deterministic calculation in \`@utilora/calculator-engine\`: no file input, no network, no WASM, no Canvas, no clock and no randomness.`,
  "",
  "## Platforms and environments",
  "",
  "| Capability | Value |",
  "| --- | --- |",
  "| Registry platforms | web, iOS, Android, API, remote MCP, local MCP, CLI, SDK |",
  "| Runtime environments | browser, native, node, worker |",
  "| Side effects | pure |",
  "| Network access | none |",
  "| File access | none |",
  "| Timeout | 10 seconds per execution |",
  "| Input size | bounded string fields (20,000 characters each) plus finite numbers |",
  "| Worker compatible | yes |",
  "",
  "## Per-calculator contract",
  "",
  "| Calculator | Topic | Inputs | Outputs | Output kinds |",
  "| --- | --- | --- | --- | --- |",
  ...SPECS.map(
    (spec) =>
      `| ${cell(spec.name)} | ${spec.topic} | ${spec.fields.length} | ${spec.outputs.length} | ${cell(
        [...new Set(spec.outputs.map((output) => output.kind))].join(", "),
      )} |`,
  ),
  "",
  "## Known boundaries",
  "",
  "- Results use IEEE-754 double precision; the display rounds, the stored value does not.",
  "- Engineering and construction calculators are preliminary estimates, not code-compliance checks or professional advice.",
  "- Distribution and special-function calculators rely on documented numerical approximations with stated error bounds.",
  "- Symbolic calculus is deliberately bounded; unsupported expressions fail with an explicit message instead of a fabricated answer.",
  "",
].join("\n");

const marketing = SPECS.map((spec) => ({
  id: spec.id,
  name: spec.name,
  topic: spec.topic,
  url: route(spec),
  problem: spec.description,
  demoInput: spec.example,
  expectedResult: spec.compute(spec.example),
  videoHook: `${spec.description} Here is the answer in under 30 seconds.`,
  tutorialTitle: `${spec.name}: worked example`,
  contentCategory: spec.topic,
}));

writeFileSync("docs/CALCULATOR_CATALOG.md", catalog);
writeFileSync("docs/FORMULA_REGISTRY.md", formulas);
writeFileSync("docs/CALCULATOR_CAPABILITY_MATRIX.md", matrix);
writeFileSync(
  "docs/calculator-marketing.json",
  JSON.stringify(marketing, null, 2) + "\n",
);
console.log(
  `Wrote CALCULATOR_CATALOG.md (${SPECS.length}), FORMULA_REGISTRY.md (${SPECS.length}), CALCULATOR_CAPABILITY_MATRIX.md and calculator-marketing.json (${marketing.length}).`,
);
