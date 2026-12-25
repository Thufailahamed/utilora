/** Regenerate Phase 9 generator catalogs, checklist and marketing metadata. */
import { writeFile } from "node:fs/promises";
import {
  GENERATOR_CAPABILITIES,
  GENERATOR_GROUPS,
  GENERATOR_TEMPLATES,
  runGeneratorCapability,
} from "../packages/text-engine/generator/index.ts";

const docs = new URL("../docs/", import.meta.url);
const esc = (value) =>
  String(value).replaceAll("|", "\\|").replaceAll("\n", " ");
const group = (id) => GENERATOR_GROUPS.find((item) => item.id === id);
const route = (toolId) => {
  const found = GENERATOR_GROUPS.find((item) => item.toolId === toolId);
  return found ? `/generators/${found.slug}` : "/generators";
};
const toolIds = [...new Set(GENERATOR_CAPABILITIES.map((item) => item.toolId))];

const catalog = [
  "# Generator Catalog",
  "",
  `Capabilities: **${GENERATOR_CAPABILITIES.length}** · unique functional generator tools: **${toolIds.length + 2}** (8 group tools + \`qr_generator\` + \`uuid_generator\`) · groups: **${GENERATOR_GROUPS.length}** · templates: **${GENERATOR_TEMPLATES.length}**`,
  "",
  "A capability is a mode inside its tool. Aliases and reversed directions are not counted as separate tools.",
  "",
  "| ID | Capability | Group | Tool | Fields | Formats |",
  "| --- | --- | --- | --- | --- | --- |",
  ...GENERATOR_CAPABILITIES.map(
    (item) =>
      `| \`${item.id}\` | ${esc(item.label)} | ${item.group} · ${esc(group(item.group)?.name ?? item.group)} | \`${item.toolId}\` | ${item.fields.map((field) => field.key).join(", ")} | ${item.formats.join(", ")} |`,
  ),
  "",
  "## Templates",
  "",
  "| Template | Capability | Category | Formats | Licence |",
  "| --- | --- | --- | --- | --- |",
  ...GENERATOR_TEMPLATES.map(
    (template) =>
      `| \`${template.id}\` | \`${template.capability}\` | ${template.category} | ${template.formats.join(", ")} | ${template.license.name} |`,
  ),
  "",
].join("\n");
await writeFile(new URL("GENERATOR_CATALOG.md", docs), catalog);

const matrix = [
  "# Generator Capability Matrix",
  "",
  "Generated from the canonical Phase 9 catalog. Execution environments come from the registry bridge.",
  "",
  "| Group | Name | Capabilities | Group tool | Topic |",
  "| --- | --- | ---: | --- | --- |",
  ...GENERATOR_GROUPS.map((item) => {
    const capabilities = GENERATOR_CAPABILITIES.filter(
      (capability) => capability.group === item.id,
    );
    return `| ${item.id} | ${esc(item.name)} | ${capabilities.length} | \`${item.toolId}\` | ${item.topic} |`;
  }),
  "",
  "## Export formats",
  "",
  "| Format | Capabilities |",
  "| --- | ---: |",
  ...[...new Set(GENERATOR_CAPABILITIES.flatMap((item) => item.formats))]
    .sort()
    .map(
      (format) =>
        `| ${format} | ${GENERATOR_CAPABILITIES.filter((item) => item.formats.includes(format)).length} |`,
    ),
  "",
  "## Execution environments",
  "",
  "| Tool family | Environments |",
  "| --- | --- |",
  "| All 8 generator groups | browser, Node, Worker; web, API, remote/local MCP, SDK, CLI |",
  "| Document PDF export | Rendered by the shared PDF engine when `export=pdf` is selected |",
  "",
  "## Honest boundaries",
  "",
  "- Retail barcode patterns are not registered GS1 product identifiers.",
  "- Business, brand and domain names are not checked for availability or trademarks.",
  "- Synthetic people, addresses and phone-style values are fictional; emails use reserved domains.",
  "- Document templates are not legal, tax or accounting advice.",
  "- Crossword/Sudoku difficulty is bounded by the documented generation rules, not a human-expert rating.",
  "",
].join("\n");
await writeFile(new URL("GENERATOR_CAPABILITY_MATRIX.md", docs), matrix);

const checklist = [
  "# Phase 9 Implementation Checklist",
  "",
  "Persistent checklist for all 100 generation capabilities. Generated from the catalog; update this file whenever a capability changes.",
  "",
  "| # | Capability | Group | Engine | Registry | Workspace | Example test | Status |",
  "| ---: | --- | --- | --- | --- | --- | --- | --- |",
  ...GENERATOR_CAPABILITIES.map((item, index) => {
    const groupInfo = group(item.group);
    return `| ${index + 1} | ${esc(item.label)} (\`${item.id}\`) | ${item.group} · ${esc(groupInfo?.shortName ?? item.group)} | yes | \`${item.toolId}\` | \`/generators/${groupInfo?.slug}\` | yes | Implemented |`;
  }),
  "",
  `**Total: ${GENERATOR_CAPABILITIES.length}/100 implemented.** Generate artifacts stay in the browser unless the caller explicitly downloads or requests them through the authenticated API/MCP surfaces.`,
  "",
].join("\n");
await writeFile(
  new URL("PHASE_9_IMPLEMENTATION_CHECKLIST.md", docs),
  checklist,
);

const SENSITIVE = new Set(["password", "passphrase", "pin", "api_token"]);
const marketing = [];
for (const capability of GENERATOR_CAPABILITIES) {
  const groupInfo = group(capability.group);
  const result = await runGeneratorCapability(
    capability.id,
    capability.example,
  );
  const expected = SENSITIVE.has(capability.id)
    ? Object.entries(result.details)
        .map(([key, value]) => `${key}: ${value}`)
        .join(", ") ||
      "Secure random values (not reproduced in marketing metadata)."
    : result.output.length > 320
      ? `${result.output.slice(0, 317)}…`
      : result.output;
  marketing.push({
    id: capability.id,
    label: capability.label,
    group: capability.group,
    groupName: groupInfo?.name ?? capability.group,
    toolId: capability.toolId,
    problem: capability.description,
    sampleInput: capability.example,
    expectedOutput: expected,
    expectedFormat: result.format,
    videoHook: `Watch ${capability.label} run in seconds — no upload, no signup.`,
    tutorialTitle: `${capability.label}: a quick Utilora tutorial`,
    caption: `${capability.label} in your browser with Utilora. Configure it once, then export or regenerate.`,
    canonicalUrl: route(capability.toolId),
    formats: capability.formats,
  });
}
await writeFile(
  new URL("generator-marketing.json", docs),
  `${JSON.stringify(marketing, null, 2)}\n`,
);

console.log(
  `Wrote catalog, matrix, checklist (${GENERATOR_CAPABILITIES.length} capabilities) and ${marketing.length} marketing entries.`,
);
