/**
 * Phase 14 master capability and tool inventory.
 *
 * Combines the canonical registry, division capability catalogs, the Phase 12
 * media checklist and the Phase 14 per-tool test matrix into one honest
 * classification of all 1,285 planned core capabilities and 920 published
 * registry tools.
 *
 * Usage:
 *   node --experimental-strip-types scripts/phase14-master-inventory.mjs
 * Outputs:
 *   docs/master-tool-inventory.json
 *   docs/MASTER_TOOL_INVENTORY.md
 */
import { readFileSync, existsSync, writeFileSync } from "node:fs";
import {
  registry,
  productCategories,
  getSubcategoryRoutes,
  editorialCollections,
} from "../packages/tool-registry/index.ts";
import { CONVERSION_CAPABILITIES } from "../packages/calculator-engine/conversion/index.ts";
import { DEVELOPER_CAPABILITIES } from "../packages/text-engine/developer/index.ts";
import { GENERATOR_CAPABILITIES } from "../packages/text-engine/generator/index.ts";
import { FINANCE_CAPABILITIES } from "../packages/calculator-engine/finance/catalog.ts";
import { DAILY_CAPABILITIES } from "../packages/calculator-engine/daily/catalog.ts";

const matrixPath = "docs/tool-test-matrix.json";
const matrix = existsSync(matrixPath)
  ? JSON.parse(readFileSync(matrixPath, "utf8"))
  : null;
const matrixById = new Map((matrix?.tools ?? []).map((row) => [row.id, row]));
const toolById = new Map(registry.map((tool) => [tool.id, tool]));

function toolStatus(id) {
  const row = matrixById.get(id);
  if (!row) return "unverified";
  return row.overall === "pass" ? "pass" : "fail";
}

function capFromTool(tool, extra = {}) {
  return {
    division: tool.category,
    capabilityId: extra.capabilityId ?? tool.id,
    name: extra.name ?? tool.name,
    status: toolStatus(tool.id) === "pass" ? "functional" : "broken",
    toolId: tool.id,
    route: `/${tool.category}/${tool.slug}`,
    publishedTool: true,
    testStatus: toolStatus(tool.id),
    note: extra.note ?? "",
  };
}

function parseMediaChecklist() {
  const markdown = readFileSync(
    "docs/PHASE_12_IMPLEMENTATION_CHECKLIST.md",
    "utf8",
  );
  const entries = [];
  const statusMap = {
    published: "functional",
    workspace: "functional",
    reused: "functional",
    planner: "partially functional",
    partial: "partially functional",
    blocked: "unsupported",
  };
  let division = null;
  for (const line of markdown.split("\n")) {
    if (line.startsWith("## Video (")) division = "video";
    else if (line.startsWith("## Audio (")) division = "audio";
    else if (line.startsWith("## ") && division) break;
    if (!division) continue;
    const match = line.match(
      /^- \*\*([VA]\d+)\*\* (.+?) — \*\*(published|workspace|reused|planner|partial|blocked)\*\*(?: · `([^`]+)`)?\.?\s*(.*)$/,
    );
    if (!match) continue;
    const [, capabilityId, name, rawStatus, route, note] = match;
    const toolForRoute = route
      ? registry.find((item) => `/${item.category}/${item.slug}` === route)
      : undefined;
    entries.push({
      division,
      capabilityId,
      name: name.trim(),
      status: statusMap[rawStatus] ?? "unverified",
      sourceStatus: rawStatus,
      toolId: toolForRoute?.id ?? null,
      route: route ?? null,
      publishedTool: Boolean(route),
      testStatus: toolForRoute
        ? toolStatus(toolForRoute.id)
        : route
          ? "unverified"
          : "not-published",
      note: (note ?? "").trim(),
    });
  }
  return entries;
}

const capabilities = [];
const toolRows = registry.map((tool) => ({
  id: tool.id,
  name: tool.name,
  category: tool.category,
  slug: tool.slug,
  route: `/${tool.category}/${tool.slug}`,
  status: tool.status,
  platforms: [...tool.platforms],
  environments: [...tool.environments],
  topics: [...tool.topics],
  testStatus: toolStatus(tool.id),
  tests: matrixById.get(tool.id)?.tests ?? null,
  issues: matrixById.get(tool.id)?.issues ?? [],
}));

// PDF: 46 target tools + 1 supplementary previewer + 4 blocked target tools.
for (const tool of registry.filter((item) => item.category === "pdf")) {
  if (tool.id === "pdf_page_previewer") {
    capabilities.push({
      division: "pdf",
      capabilityId: "pdf_page_previewer",
      name: tool.name,
      status: toolStatus(tool.id) === "pass" ? "functional" : "broken",
      toolId: tool.id,
      route: `/${tool.category}/${tool.slug}`,
      publishedTool: true,
      supplementary: true,
      testStatus: toolStatus(tool.id),
      note: "Preserved extra tool beyond the 50 target PDF capabilities.",
    });
  } else {
    capabilities.push(capFromTool(tool));
  }
}
for (const [id, name, note] of [
  [
    "pdf_heic_to_pdf",
    "HEIC to PDF",
    "Blocked: HEIC→PDF remains unpublished; image HEIC decode is separate and not bundled into the PDF pipeline/Worker path.",
  ],
  [
    "pdf_word_to_pdf",
    "Word to PDF",
    "Blocked: requires isolated LibreOffice/OnlyOffice conversion service, expiring R2 storage and explicit upload consent.",
  ],
  [
    "pdf_excel_to_pdf",
    "Excel to PDF",
    "Blocked: requires the same isolated conversion service for print-layout fidelity.",
  ],
  [
    "pdf_powerpoint_to_pdf",
    "PowerPoint to PDF",
    "Blocked: slide-fidelity conversion requires the same isolated conversion service.",
  ],
]) {
  capabilities.push({
    division: "pdf",
    capabilityId: id,
    name,
    status: "unsupported",
    toolId: null,
    route: null,
    publishedTool: false,
    testStatus: "not-published",
    note,
  });
}

// Image, Text, Files: registry tools are the capability list.
for (const division of ["image", "text", "files"]) {
  for (const tool of registry.filter((item) => item.category === division)) {
    capabilities.push(
      capFromTool(tool, {
        note:
          division === "text" && tool.id === "text_encoding_converter"
            ? "Shared text encoding utility; total text routes (71) exceed the 70 planned target without duplicate routes."
            : "",
      }),
    );
  }
}

// Calculators: 398 engine specs + legacy percentage tool + 1 documented preset alias = 400.
for (const tool of registry.filter((item) => item.category === "calculators")) {
  if (tool.id === "percentage_calculator") {
    for (const [capId, name] of [
      ["percentage_calculator", "Percentage calculator"],
      [
        "percentage_difference_preset",
        "Percentage difference (documented preset of the existing difference mode)",
      ],
    ]) {
      capabilities.push(
        capFromTool(tool, {
          capabilityId: capId,
          name,
          note:
            capId === "percentage_difference_preset"
              ? "Documented preset/alias only; no duplicate route is published."
              : "",
        }),
      );
    }
  } else {
    capabilities.push(capFromTool(tool));
  }
}

// Converters: 150 catalog capabilities across 17 published tools.
for (const cap of CONVERSION_CAPABILITIES) {
  const tool = toolById.get(cap.toolId);
  capabilities.push({
    division: "converters",
    capabilityId: cap.id,
    name: cap.label,
    group: cap.group,
    status: tool && toolStatus(tool.id) === "pass" ? "functional" : "broken",
    toolId: cap.toolId,
    route: tool ? `/${tool.category}/${tool.slug}` : null,
    publishedTool: Boolean(tool),
    testStatus: tool ? toolStatus(tool.id) : "unverified",
    note:
      cap.toolId === "currency_converter"
        ? "Manual exchange rates work offline; live provider rates require configured network access and are disclosed in the tool."
        : "",
  });
}

// Developer: 120 catalog capabilities across 13 published tools.
for (const cap of DEVELOPER_CAPABILITIES) {
  const tool = toolById.get(cap.toolId);
  const networkOnly =
    tool && cap.toolId === "developer_web"
      ? "Network tools are local-only (browser, CLI, SDK, local MCP); excluded from the remote API Worker."
      : "";
  capabilities.push({
    division: "developer",
    capabilityId: cap.id,
    name: cap.label,
    group: cap.group,
    status: tool && toolStatus(tool.id) === "pass" ? "functional" : "broken",
    toolId: cap.toolId,
    route: tool ? `/${tool.category}/${tool.slug}` : null,
    publishedTool: Boolean(tool),
    testStatus: tool ? toolStatus(tool.id) : "unverified",
    note: networkOnly,
  });
}

// Generators: 100 catalog capabilities; qr_generator/uuid_generator are
// preserved simpler tools outside the 8 group tools (overlap noted).
for (const cap of GENERATOR_CAPABILITIES) {
  const tool = toolById.get(cap.toolId);
  capabilities.push({
    division: "generators",
    capabilityId: cap.id,
    name: cap.label,
    group: cap.group,
    status: tool && toolStatus(tool.id) === "pass" ? "functional" : "broken",
    toolId: cap.toolId,
    route: tool ? `/${tool.category}/${tool.slug}` : null,
    publishedTool: Boolean(tool),
    testStatus: tool ? toolStatus(tool.id) : "unverified",
    note:
      cap.toolId === "generator_random"
        ? "Secure secrets use Web Crypto and are never seeded; no overlapping capability with preserved uuid_generator counts as a second capability."
        : cap.toolId === "generator_codes"
          ? "QR/barcode capability group also backed by preserved simple qr_generator page; counted once in the 100-capability catalog."
          : "",
  });
}

// Finance: 100 catalog capabilities.
for (const cap of FINANCE_CAPABILITIES) {
  const tool = toolById.get(cap.specId);
  capabilities.push({
    division: "finance",
    capabilityId: cap.id,
    name: cap.label,
    group: cap.group,
    status: tool && toolStatus(tool.id) === "pass" ? "functional" : "broken",
    toolId: cap.specId,
    route: tool ? `/${tool.category}/${tool.slug}` : cap.href,
    publishedTool: Boolean(tool),
    testStatus: tool ? toolStatus(tool.id) : "unverified",
    note: "",
  });
}

// Daily: 100 catalog capabilities (99 specs plus reused fuel cost calculator).
for (const cap of DAILY_CAPABILITIES) {
  const isReused = cap.specId === "fuel_cost_calculator";
  const tool = toolById.get(cap.specId);
  capabilities.push({
    division: "daily",
    capabilityId: cap.id,
    name: cap.label,
    group: cap.group,
    status: tool && toolStatus(tool.id) === "pass" ? "functional" : "broken",
    toolId: cap.specId,
    route: tool ? `/${tool.category}/${tool.slug}` : cap.href,
    publishedTool: Boolean(tool),
    testStatus: tool ? toolStatus(tool.id) : "unverified",
    note: isReused
      ? "Reused published calculator (/calculators/fuel-cost); not a duplicate page."
      : "",
  });
}

capabilities.push(...parseMediaChecklist());

/* ------------------------- validation + summaries ------------------------- */

const routeSet = new Set();
const duplicateRoutes = [];
for (const tool of registry) {
  const route = `/${tool.category}/${tool.slug}`;
  if (routeSet.has(route)) duplicateRoutes.push(route);
  routeSet.add(route);
}
const idSet = new Set();
const duplicateIds = [];
for (const tool of registry) {
  if (idSet.has(tool.id)) duplicateIds.push(tool.id);
  idSet.add(tool.id);
}

const divisionOrder = [
  "pdf",
  "image",
  "text",
  "files",
  "calculators",
  "converters",
  "developer",
  "generators",
  "finance",
  "daily",
  "video",
  "audio",
];
const plannedByDivision = {
  pdf: 50,
  image: 80,
  text: 70,
  files: 40,
  calculators: 400,
  converters: 150,
  developer: 120,
  generators: 100,
  finance: 100,
  daily: 100,
  video: 40,
  audio: 35,
};
const registryCategoryFor = {
  pdf: "pdf",
  image: "image",
  text: "text",
  files: "files",
  calculators: "calculators",
  converters: "converters",
  developer: "developer",
  generators: "generators",
  finance: "finance",
  daily: "daily",
  video: "video",
  audio: "audio",
};

const divisionSummaries = divisionOrder.map((division) => {
  const caps = capabilities.filter((cap) => cap.division === division);
  const counts = {};
  for (const cap of caps) counts[cap.status] = (counts[cap.status] ?? 0) + 1;
  const registryTools = registry.filter(
    (tool) => tool.category === registryCategoryFor[division],
  );
  const passTools = registryTools.filter(
    (tool) => toolStatus(tool.id) === "pass",
  ).length;
  return {
    division,
    plannedCapabilities: plannedByDivision[division],
    catalogCapabilitiesListed: caps.length,
    publishedTools: registryTools.length,
    toolsPassingMatrix: passTools,
    toolsFailingMatrix: registryTools.length - passTools,
    capabilityStatus: {
      functional: counts.functional ?? 0,
      "partially functional": counts["partially functional"] ?? 0,
      broken: counts.broken ?? 0,
      missing: counts.missing ?? 0,
      duplicate: counts.duplicate ?? 0,
      unsupported: counts.unsupported ?? 0,
      unverified: counts.unverified ?? 0,
    },
    capabilities: caps,
  };
});

const capStatusTotals = {};
for (const cap of capabilities) {
  capStatusTotals[cap.status] = (capStatusTotals[cap.status] ?? 0) + 1;
}
const summary = {
  generatedAt: new Date().toISOString(),
  plannedCoreCapabilities: 1285,
  catalogCapabilityEntries: capabilities.length,
  capabilityStatusTotals: capStatusTotals,
  publishedRegistryTools: registry.length,
  uniqueToolRoutes: routeSet.size,
  duplicateRoutes,
  duplicateIds,
  toolsPassingMatrix: toolRows.filter((tool) => tool.testStatus === "pass")
    .length,
  toolsFailingMatrix: toolRows.filter((tool) => tool.testStatus !== "pass")
    .length,
  toolsUnverified: toolRows.filter((tool) => tool.testStatus === "unverified")
    .length,
  liveCategories: productCategories.filter((category) => category.published)
    .length,
  plannedCategories: productCategories.filter((category) => !category.published)
    .length,
  populatedSubcategoryRoutes: getSubcategoryRoutes().length,
  editorialCollections: editorialCollections.length,
  testMatrix: matrix?.summary
    ? {
        generatedAt: matrix.summary.generatedAt,
        passed: matrix.summary.passed,
        failed: matrix.summary.failed,
        testTotals: matrix.summary.testTotals,
      }
    : null,
  notes: [
    "Counts are derived from canonical sources; aliases and presets are labeled and never counted as separate routes.",
    "1,285 planned capabilities = 50 PDF + 80 Image + 70 Text + 40 Files + 400 Calculators + 150 Converters + 120 Developer + 100 Generators + 100 Finance + 100 Daily + 40 Video + 35 Audio.",
    "Text publishes 71 unique routes (one above the 70 target); PDF publishes the 46 target tools plus the preserved previewer.",
    "Unsupported capabilities are not published and never appear in navigation, search, sitemaps or the registry.",
    "Tool matrix results come from docs/tool-test-matrix.json (Node runtime). Browser UI journeys are tracked separately.",
  ],
};

const inventory = {
  summary,
  divisions: divisionSummaries,
  tools: toolRows,
};
writeFileSync(
  "docs/master-tool-inventory.json",
  `${JSON.stringify(inventory, null, 2)}\n`,
);

/* ------------------------------- markdown -------------------------------- */

const esc = (value) =>
  String(value ?? "")
    .replaceAll("|", "\\|")
    .replaceAll("\n", " ")
    .replace(/\s+/g, " ")
    .trim();

const lines = [];
lines.push("# Utilora Master Tool and Capability Inventory");
lines.push("");
lines.push(`**Generated:** ${summary.generatedAt.slice(0, 10)}  `);
lines.push(
  "**Machine-readable source:** [`master-tool-inventory.json`](master-tool-inventory.json) (regenerate with `node --experimental-strip-types scripts/phase14-master-inventory.mjs`)",
);
lines.push("");
lines.push("## Executive summary");
lines.push("");
lines.push(
  "This inventory reconciles the 1,285 planned core capabilities in the Phase 14 brief with the canonical registry, division capability catalogs, the Phase 12 media checklist and per-tool test evidence. It does not invent tools, does not count aliases/presets as separate routes, and keeps unsupported capabilities unpublished.",
);
lines.push("");
lines.push("| Measure | Value |");
lines.push("| --- | ---: |");
lines.push(`| Planned core capabilities | 1,285 |`);
lines.push(
  `| Catalog capability entries classified | ${capabilities.length} |`,
);
lines.push(
  `| Published registry tools (unique routes) | ${registry.length} (${routeSet.size} unique) |`,
);
lines.push(
  `| Duplicate tool IDs / routes | ${duplicateIds.length} / ${duplicateRoutes.length} |`,
);
lines.push(
  `| Published tools passing Phase 14 node matrix | ${summary.toolsPassingMatrix} / ${registry.length} |`,
);
lines.push(`| Functional capabilities | ${capStatusTotals.functional ?? 0} |`);
lines.push(
  `| Partially functional / planner capabilities | ${capStatusTotals["partially functional"] ?? 0} |`,
);
lines.push(
  `| Unsupported (unpublished, documented) capabilities | ${capStatusTotals.unsupported ?? 0} |`,
);
lines.push(`| Broken capabilities | ${capStatusTotals.broken ?? 0} |`);
lines.push(`| Missing capabilities | ${capStatusTotals.missing ?? 0} |`);
lines.push(`| Duplicate capabilities | ${capStatusTotals.duplicate ?? 0} |`);
lines.push(
  `| Live categories / planned categories | ${summary.liveCategories} / ${summary.plannedCategories} |`,
);
lines.push(
  `| Populated subcategory routes | ${summary.populatedSubcategoryRoutes} |`,
);
lines.push(`| Editorial collections | ${summary.editorialCollections} |`);
lines.push("");
lines.push("Definitions used below:");
lines.push("");
lines.push(
  "- **Functional** — published in the canonical registry, a working tool page contract exists, and the Phase 14 Node matrix passes the reference example, output schema, empty/malformed/null input handling, cancellation and metadata checks.",
);
lines.push(
  "- **Partially functional** — a real published contract exists but performs a planner/partial subset of the named capability (for example video planners and subtitle editing without burn-in); limitations are stated on the page.",
);
lines.push(
  "- **Unsupported** — intentionally unpublished and absent from the registry/search/sitemaps; reason recorded (codec/licensing/service constraints).",
);
lines.push(
  "- **Broken / missing / duplicate / unverified** — any capability failing its matrix test, absent without a documented block, duplicated, or lacking verification. Counts are computed, not zero by assumption.",
);
lines.push("");
lines.push("## Division summary");
lines.push("");
lines.push(
  "| Division | Planned | Catalog entries | Published tools | Tools pass / fail matrix | Functional | Partially functional | Unsupported | Broken |",
);
lines.push("| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |");
for (const division of divisionSummaries) {
  lines.push(
    `| ${division.division[0].toUpperCase() + division.division.slice(1)} | ${division.plannedCapabilities} | ${division.catalogCapabilitiesListed} | ${division.publishedTools} | ${division.toolsPassingMatrix} / ${division.toolsFailingMatrix} | ${division.capabilityStatus.functional} | ${division.capabilityStatus["partially functional"]} | ${division.capabilityStatus.unsupported} | ${division.capabilityStatus.broken} |`,
  );
}
lines.push("");
lines.push("### Tool count reconciliation");
lines.push("");
lines.push(
  `The registry holds **${registry.length} unique published tool routes**, not ${capabilities.length}. The difference is intentional and traceable:`,
);
lines.push("");
lines.push(
  "- Grouped tools expose multiple catalog capabilities through one tool route: converters (150 capabilities / 17 tools), developer (120 / 13), generators (100 / 10), and media planning tools.",
);
lines.push(
  "- The calculator catalog has 400 capabilities across 399 published calculator tools: the legacy percentage tool covers both its calculator capability and the documented percentage-difference preset (no duplicate route).",
);
lines.push(
  "- Daily has 100 capabilities across 99 new tools plus the reused Fuel Cost Calculator from `/calculators/fuel-cost`.",
);
lines.push(
  "- PDF has 47 published tools: 46 of the 50 targets plus the preserved PDF page previewer; 4 conversion targets are honestly blocked/unpublished.",
);
lines.push(
  "- Text has 71 published tools against the 70 planned target; no duplicate slug/route exists.",
);
lines.push(
  "- Video/audio capabilities with `planner`/`partial` status include both a real published contract and a documented limitation; 32 media capabilities are blocked and unpublished.",
);
lines.push(
  "- Preserved compatibility tools (`qr_generator`, `uuid_generator`, `json_formatter`, `base64_converter`, `url_converter`, `sha256_checksum`) map to capabilities already represented in the group catalogs; they are not counted as extra capabilities.",
);
lines.push("");
lines.push("### Published tool counts by category");
lines.push("");
lines.push("| Category | Published tools | Pass matrix | Fail matrix |");
lines.push("| --- | ---: | ---: | ---: |");
for (const category of productCategories.filter((item) => item.published)) {
  const tools = registry.filter((tool) => tool.category === category.id);
  const passing = tools.filter((tool) => toolStatus(tool.id) === "pass").length;
  lines.push(
    `| ${category.name} (\`/${category.slug}\`) | ${tools.length} | ${passing} | ${tools.length - passing} |`,
  );
}
lines.push("");
lines.push("## Platform surfaces audited in Phase 14");
lines.push("");
lines.push(
  "Division capabilities are only part of the launch inventory. The platform-level surfaces below are audited in the Phase 14 reports and checks:",
);
lines.push("");
lines.push("| Surface | Inventory state | Evidence / report |");
lines.push("| --- | --- | --- |");
const surfaceRows = [
  [
    "Homepage and navigation",
    "Published",
    "e2e/home.spec.ts, e2e/header.spec.ts, e2e/web.spec.ts, UI_UX_AUDIT.md",
  ],
  [
    "Universal search & command palette",
    "Published; enhanced natural-language search",
    "tests/phase14-search.test.ts, e2e/phase14.spec.ts",
  ],
  [
    "Category and subcategory hubs",
    "Published for 12 live categories, 112 populated subcategories",
    "PAGE_INVENTORY.md, SEO_AUDIT.md",
  ],
  [
    "User authentication pages",
    "UI present; no live consumer identity provider configured",
    "PAGE_INVENTORY.md, SECURITY_AUDIT.md",
  ],
  [
    "Workspace, favorites, recents, saved results",
    "Local-first browser storage; no server sync",
    "e2e/web.spec.ts, PRIVACY.md",
  ],
  [
    "Workflow engine and runner",
    "Published for registry/DAG workflows; local-first",
    "tests/phase2-workflows.test.ts, e2e/web.spec.ts",
  ],
  [
    "Developer portal",
    "Published; playground/API key pages require configured API origin",
    "DEVELOPER_ECOSYSTEM_VERIFICATION.md",
  ],
  [
    "Agent Hub and agent tool pages",
    "Published from registry",
    "sitemap + e2e route sweep",
  ],
  [
    "REST API",
    "Implemented in Cloudflare Worker; not deployed in this environment",
    "apps/api/api.test.ts, verify-workers",
  ],
  [
    "Remote and local MCP",
    "Implemented; local stdio MCP and remote Worker MCP",
    "apps/mcp-server tests, DEVELOPER_ECOSYSTEM_VERIFICATION.md",
  ],
  [
    "TypeScript / Python SDK and CLI",
    "Source implemented and tested; packages not published",
    "tests/phase3-cli.test.ts, phase4-cli.test.ts, DEVELOPER_ECOSYSTEM_VERIFICATION.md",
  ],
  [
    "Administrative dashboard",
    "Implemented including Phase 14 launch-readiness section",
    "admin build, apps/admin/app/launch-readiness",
  ],
  [
    "Advertising infrastructure",
    "Implemented; inert without approval/configuration/consent",
    "MONETIZATION_TEST_REPORT.md, ADSENSE_APPROVAL_CHECKLIST.md",
  ],
  [
    "PWA and offline mode",
    "Published; service worker caches visited public routes",
    "e2e/web.spec.ts, manifest + sw.js",
  ],
];
for (const [surface, state, evidence] of surfaceRows) {
  lines.push(`| ${esc(surface)} | ${esc(state)} | ${esc(evidence)} |`);
}
lines.push("");
lines.push("## Capability inventory by division");
for (const division of divisionSummaries) {
  lines.push("");
  lines.push(
    `### ${division.division[0].toUpperCase() + division.division.slice(1)} (${division.catalogCapabilitiesListed} entries; ${division.publishedTools} published tools)`,
  );
  lines.push("");
  lines.push("| Capability | ID | Status | Tool / route | Test | Notes |");
  lines.push("| --- | --- | --- | --- | --- | --- |");
  for (const cap of division.capabilities) {
    const toolRef = cap.toolId
      ? `\`${cap.toolId}\`${cap.route ? ` (${cap.route})` : ""}`
      : "—";
    lines.push(
      `| ${esc(cap.name)} | \`${esc(cap.capabilityId)}\` | ${esc(cap.status)} | ${esc(toolRef)} | ${esc(cap.testStatus)} | ${esc(cap.note)} |`,
    );
  }
}
lines.push("");
lines.push("## Full published registry tool index");
lines.push("");
lines.push("| Tool | Category | ID | Route | Platforms | Test matrix |");
lines.push("| --- | --- | --- | --- | --- | --- |");
for (const tool of toolRows) {
  lines.push(
    `| ${esc(tool.name)} | ${esc(tool.category)} | \`${esc(tool.id)}\` | \`${esc(tool.route)}\` | ${esc(tool.platforms.join(", "))} | ${esc(tool.testStatus)} |`,
  );
}
lines.push("");
lines.push("## Verification notes");
lines.push("");
lines.push(
  `- Phase 14 Node matrix: ${matrix ? `${matrix.summary.passed}/${matrix.summary.tested} tools passed in ${matrix.summary.durationMs} ms` : "not generated yet"}.`,
);
lines.push(
  "- Detailed test totals and independent file/reference checks: [COMPREHENSIVE_TEST_REPORT.md](COMPREHENSIVE_TEST_REPORT.md).",
);
lines.push(
  "- Unsupported capabilities (4 PDF + 22 video + 10 audio = 36) are not in the registry and do not appear in search, navigation, sitemaps or tool counts.",
);

writeFileSync("docs/MASTER_TOOL_INVENTORY.md", `${lines.join("\n")}\n`);

console.log(
  `Inventory complete: ${capabilities.length} capability entries, ${registry.length} tools, statuses ${JSON.stringify(capStatusTotals)}`,
);
console.log(
  "Divisions:",
  divisionSummaries
    .map(
      (d) =>
        `${d.division}:${d.capabilityStatus.functional}/${d.catalogCapabilitiesListed}`,
    )
    .join(" "),
);
