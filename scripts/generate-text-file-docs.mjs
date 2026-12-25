/**
 * Generate TEXT_TOOL_CATALOG.md, FILE_TOOL_CATALOG.md,
 * TEXT_CAPABILITY_MATRIX.md and FILE_CAPABILITY_MATRIX.md from the canonical
 * registry so the documentation can never drift from published tools.
 *
 * Usage: node --experimental-strip-types scripts/generate-text-file-docs.mjs
 * Then run Prettier on the generated files.
 */
import { writeFileSync } from "node:fs";
import { registry } from "../packages/tool-registry/index.ts";

const header = (title, intro) => `# ${title}

${intro}

> Generated from \`packages/tool-registry\` by
> \`scripts/generate-text-file-docs.mjs\`. Do not edit by hand: change the tool
> definition and regenerate.

`;

function toolTable(tools) {
  const lines = [
    "| Tool | ID | URL | Description | Platforms |",
    "| --- | --- | --- | --- | --- |",
  ];
  for (const tool of tools) {
    const platforms = tool.platforms.join(", ");
    lines.push(
      `| ${tool.name} | \`${tool.id}\` | \`/${tool.category}/${tool.slug}\` | ${tool.description.replace(/\|/g, "\\|")} | ${platforms} |`,
    );
  }
  return lines.join("\n");
}

function capabilityTable(tools) {
  const lines = [
    "| Tool | ID | Status | Engine | Platforms | Environments | Max input | Max output | Timeout | Worker | WASM | Local only | File input |",
    "| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |",
  ];
  for (const tool of tools) {
    const processing = tool.processing ?? {};
    const engine = processing.engine ?? "text-engine / file-core (pure JS)";
    const yes = (value) => (value ? "yes" : value === false ? "no" : "—");
    lines.push(
      `| ${tool.name} | \`${tool.id}\` | Published | ${engine.replace(/\|/g, "\\|")} | ${tool.platforms.join(", ")} | ${tool.environments.join(", ")} | ${tool.maxInputBytes.toLocaleString("en-US")} B | ${tool.maxOutputBytes.toLocaleString("en-US")} B | ${tool.timeoutMs} ms | ${yes(processing.workerCompatible)} | ${yes(processing.wasm)} | ${yes(processing.localOnly)} | ${yes(processing.fileInput)} |`,
    );
  }
  return lines.join("\n");
}

const textTools = registry.filter((tool) => tool.category === "text");
const fileTools = registry.filter((tool) => tool.category === "files");

writeFileSync(
  "docs/TEXT_TOOL_CATALOG.md",
  header(
    "Text Tool Catalog",
    `Every published text tool: ${textTools.length} entries including the Phase 0/1 foundation tools. Text tools run in the browser, Node, Workers, the API, local and remote MCP, the CLI and SDKs when their platforms allow.`,
  ) +
    toolTable(textTools) +
    "\n",
);

writeFileSync(
  "docs/FILE_TOOL_CATALOG.md",
  header(
    "File Tool Catalog",
    `Every published file tool: ${fileTools.length} entries. Archive, inspection, organization, encoding and data/document conversion utilities.`,
  ) +
    toolTable(fileTools) +
    "\n",
);

writeFileSync(
  "docs/TEXT_CAPABILITY_MATRIX.md",
  header(
    "Text Capability Matrix",
    "Authoritative capability reference for every published text tool. Platform and environment columns come from the canonical registry; processing columns from the tool's declared processing hints. See each tool page for user-facing limitations and `docs/TEXT_SECURITY.md` for threat boundaries.",
  ) +
    capabilityTable(textTools) +
    "\n",
);

writeFileSync(
  "docs/FILE_CAPABILITY_MATRIX.md",
  header(
    "File Capability Matrix",
    "Authoritative capability reference for every published file tool. Platform and environment columns come from the canonical registry. 7Z extraction is intentionally absent: no maintained 7z decoder is installed, so it is not published. See `docs/ARCHIVE_SECURITY.md` and `docs/FILE_SECURITY.md`.",
  ) +
    capabilityTable(fileTools) +
    "\n",
);

console.log(
  `Wrote catalogs and matrices for ${textTools.length} text and ${fileTools.length} file tools.`,
);
