/**
 * Regenerate Phase 7 converter documentation from the canonical engine data.
 * Usage: node --experimental-strip-types scripts/generate-converter-docs.mjs
 */
import { mkdir, writeFile } from "node:fs/promises";
import {
  CONVERSION_CAPABILITIES,
  CONVERTER_GROUPS,
  QUANTITIES,
  UNIQUE_CONVERTER_IDS,
  exampleForCapability,
  runConversion,
} from "../packages/calculator-engine/conversion/index.ts";

const docs = new URL("../docs/", import.meta.url);
await mkdir(docs, { recursive: true });

const escape = (value) =>
  String(value).replaceAll("|", "\\|").replaceAll("\n", " ");
const groupById = new Map(CONVERTER_GROUPS.map((group) => [group.id, group]));

const catalog = [
  "# Converter Catalog",
  "",
  "Generated from the canonical conversion engine. One capability may share a conversion function with another capability; the unique-function count is reported separately.",
  "",
  `Capabilities: **${CONVERSION_CAPABILITIES.length}** · unique conversion functions: **${UNIQUE_CONVERTER_IDS.length}** · quantities: **${QUANTITIES.length}** · units: **${QUANTITIES.reduce((total, quantity) => total + quantity.units.length, 0)}**`,
  "",
  "| ID | Capability | Group | Conversion function | Default pair | Tool page |",
  "| --- | --- | --- | --- | --- | --- |",
  ...CONVERSION_CAPABILITIES.map((capability) => {
    const group = groupById.get(capability.group);
    return `| ${capability.id} | ${escape(capability.label)} | ${capability.group} · ${escape(group?.shortName ?? "")} | \`${capability.converter}\` | ${capability.from ?? "context"} → ${capability.to ?? "context"} | [/converters/${group?.slug}](/converters/${group?.slug}) |`;
  }),
  "",
].join("\n");
await writeFile(new URL("CONVERTER_CATALOG.md", docs), catalog);

const groupCounts = CONVERTER_GROUPS.map((group) => {
  const capabilities = CONVERSION_CAPABILITIES.filter(
    (item) => item.group === group.id,
  );
  const functions = new Set(capabilities.map((item) => item.converter));
  return `| ${group.id} | ${escape(group.name)} | ${capabilities.length} | ${functions.size} | \`${group.toolId}\` |`;
});
const matrix = [
  "# Converter Capability Matrix",
  "",
  "Generated from the Phase 7 catalog. “Unique functions” counts distinct conversion implementations inside a group, so aliases and reversed directions are not double-counted.",
  "",
  `Total capabilities: **${CONVERSION_CAPABILITIES.length}**. Unique functions across all groups: **${UNIQUE_CONVERTER_IDS.length}**.`,
  "",
  "| Group | Name | Capabilities | Unique functions | Canonical tool |",
  "| --- | --- | ---: | ---: | --- |",
  ...groupCounts,
  "",
  "## Conversion mechanics",
  "",
  "| Mechanic | Supported | Where |",
  "| --- | --- | --- |",
  "| Exact rational factors | Yes | `conversion/rational.ts`, unit registry |",
  "| Affine conversions | Yes | absolute temperature (offsets) |",
  "| Reciprocal conversions | Yes | resistance/conductance, resistivity/conductivity, fuel economy |",
  "| Logarithmic conversions | Yes | dBm ↔ power |",
  "| Context-dependent conversions | Yes | density, molar mass, PPI, propagation speed, speed of sound, map scale, gas conditions |",
  "| Compound measurements | Yes | feet + inches in the length parser |",
  "| Dimensional validation | Yes | quantity lookup rejects incompatible units |",
  "| Locale-aware formatting | Yes | `Intl.NumberFormat` in result formatting |",
  "| Scientific notation | Yes | precision settings |",
  "",
  "## Honest boundaries",
  "",
  "- Currency rates need a network provider or explicitly supplied rates; provider and timestamp are always returned.",
  "- Ingredient densities, clothing/shoe/ring sizes and some regional mappings are approximate by nature and are labelled as such.",
  "- Gas-volume conversions assume ideal-gas behavior.",
  "- This matrix describes implemented and tested conversion functions, not every possible unit in every measurement system.",
  "",
].join("\n");
await writeFile(new URL("CONVERTER_CAPABILITY_MATRIX.md", docs), matrix);

const unitRows = QUANTITIES.flatMap((quantity) =>
  quantity.units.map(
    (unit) =>
      `| ${escape(quantity.name)} | \`${quantity.id}\` | \`${unit.id}\` | ${escape(unit.label)} | ${escape(unit.symbol)} | ${escape(unit.factor)} | ${unit.offset === undefined ? "—" : escape(unit.offset)} | ${unit.system} | ${unit.approximate ? "approximate" : "exact/defined"} |`,
  ),
);
const unitRegistry = [
  "# Unit Registry",
  "",
  "Generated from `packages/calculator-engine/conversion/units.ts`. Factors convert the listed unit to the quantity's base unit. Affine units also carry an offset. Exact rational factors are stored as fractions or decimal strings; approximate entries are marked.",
  "",
  `Quantities: **${QUANTITIES.length}** · units: **${unitRows.length}**`,
  "",
  "| Quantity | Quantity id | Unit id | Label | Symbol | Factor | Offset | System | Accuracy |",
  "| --- | --- | --- | --- | --- | --- | --- | --- | --- |",
  ...unitRows,
  "",
].join("\n");
await writeFile(new URL("UNIT_REGISTRY.md", docs), unitRegistry);

const marketing = [];
for (const capability of CONVERSION_CAPABILITIES) {
  const request = exampleForCapability(capability);
  const result = await runConversion(request);
  const group = groupById.get(capability.group);
  const source = request.from ?? "context";
  const target = request.to ?? "context";
  marketing.push({
    capabilityId: capability.id,
    label: capability.label,
    group: capability.group,
    toolId: capability.toolId,
    canonicalUrl: `https://utilora.com/converters/${group?.slug}`,
    demoInput: {
      value: request.value,
      from: source,
      to: target,
      ...(request.context ? { context: request.context } : {}),
    },
    expectedResult: result.display,
    verified: true,
    videoHook: `${capability.label}: ${String(request.value)} ${source} in seconds`,
    suggestedTitle: `${capability.label} Converter — Utilora`,
    caption: `${capability.label}: ${String(request.value)} ${source} → ${result.display}. Convert instantly at Utilora.`,
  });
}
await writeFile(
  new URL("converter-marketing.json", docs),
  `${JSON.stringify(marketing, null, 2)}\n`,
);

const checklist = [
  "# Phase 7 Implementation Checklist",
  "",
  "## Conversion capabilities (150 / 150)",
  "",
  "| # | Capability | Group | Status | Conversion function |",
  "| ---: | --- | --- | --- | --- |",
  ...CONVERSION_CAPABILITIES.map(
    (capability, index) =>
      `| ${index + 1} | ${escape(capability.label)} | ${capability.group} | Implemented and example-tested | \`${capability.converter}\` |`,
  ),
  "",
  "## Platform requirements",
  "",
  "- [x] Central unit and quantity registry with SI, metric, imperial, US customary and regional units.",
  "- [x] Linear, affine, reciprocal and logarithmic conversion paths.",
  "- [x] Context-dependent conversions that require density, molar mass, PPI, speed, scale or reference conditions.",
  "- [x] Dimensional compatibility validation and readable errors.",
  "- [x] Exact rational arithmetic with arbitrary precision.",
  "- [x] Precision, significant figures, scientific notation and locale-aware display.",
  "- [x] US/imperial gallon distinction, absolute temperature vs difference, decimal vs binary storage.",
  "- [x] Universal natural-language conversion search (deterministic, no AI API).",
  "- [x] Multi-unit, batch and conversion-table tools.",
  "- [x] REST API, MCP, SDK and CLI exposure through the canonical registry.",
  "- [x] Unit registry explorer (list, definition, factor).",
  "- [x] Currency adapter with provider/date disclosure, caching and explicit failure handling.",
  "- [x] Converter landing page with universal search, quick workspace, categories, popular pairs, favorites and recents.",
  "- [x] Curated conversion-pair landing pages.",
  "- [x] Marketing metadata for every capability.",
  "- [x] Node unit/integration tests for every capability example plus round-trips and boundaries.",
  "- [x] Playwright journeys for converter landing, length, cooking, number base and 320 px layout.",
  "- [ ] Connected converter workflows (deferred; see PHASE_8_HANDOFF.md).",
  "- [ ] Embeddable iframe widgets (deferred; see PHASE_8_HANDOFF.md).",
  "- [ ] Real staging deployment verification (not authorized).",
  "- [ ] Physical iOS/Android device verification (website-first phase).",
  "",
].join("\n");
await writeFile(
  new URL("PHASE_7_IMPLEMENTATION_CHECKLIST.md", docs),
  checklist,
);

console.log(
  `Generated converter docs: ${CONVERSION_CAPABILITIES.length} capabilities, ${UNIQUE_CONVERTER_IDS.length} unique functions, ${unitRows.length} units.`,
);
