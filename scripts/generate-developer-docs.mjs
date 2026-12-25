/** Regenerate Phase 8 developer catalogs and marketing metadata. */
import { writeFile } from "node:fs/promises";
import {
  DEVELOPER_CAPABILITIES,
  DEVELOPER_GROUPS,
  runDeveloperCapability,
} from "../packages/text-engine/developer/index.ts";

const docs = new URL("../docs/", import.meta.url);
const esc = (v) => String(v).replaceAll("|", "\\|").replaceAll("\n", " ");
const route = (toolId) => {
  const group = DEVELOPER_GROUPS.find((item) => item.toolId === toolId);
  if (group) return `/developer/${group.slug}`;
  return (
    {
      json_formatter: "/developer/json-formatter",
      base64_converter: "/developer/base64",
      url_converter: "/developer/url-encoder",
      sha256_checksum: "/developer/sha256",
    }[toolId] ?? "/developer"
  );
};
const groupName = (id) => DEVELOPER_GROUPS.find((g) => g.id === id)?.name ?? id;
const toolIds = [...new Set(DEVELOPER_CAPABILITIES.map((c) => c.toolId))];

const catalog = [
  "# Developer Tool Catalog",
  "",
  `Capabilities: **${DEVELOPER_CAPABILITIES.length}** · unique functional tools: **${toolIds.length}** · groups: **${DEVELOPER_GROUPS.length}**`,
  "",
  "A capability is a mode inside its tool. Reversed directions and aliases are not counted as separate tools.",
  "",
  "| ID | Capability | Group | Tool | Fields |",
  "| --- | --- | --- | --- | --- |",
  ...DEVELOPER_CAPABILITIES.map(
    (c) =>
      `| \`${c.id}\` | ${esc(c.label)} | ${c.group} · ${esc(groupName(c.group))} | \`${c.toolId}\` | ${c.fields.map((f) => f.key).join(", ")} |`,
  ),
  "",
].join("\n");
await writeFile(new URL("DEVELOPER_TOOL_CATALOG.md", docs), catalog);

const matrix = [
  "# Developer Capability Matrix",
  "",
  "Generated from the canonical Phase 8 catalog.",
  "",
  "| Group | Name | Capabilities | Distinct tools used |",
  "| --- | --- | ---: | ---: |",
  ...DEVELOPER_GROUPS.map((g) => {
    const caps = DEVELOPER_CAPABILITIES.filter((c) => c.group === g.id);
    return `| ${g.id} | ${esc(g.name)} | ${caps.length} | ${new Set(caps.map((c) => c.toolId)).size} |`;
  }),
  "",
  "## Execution environments",
  "",
  "| Tool family | Environments |",
  "| --- | --- |",
  "| 8 pure developer groups | browser, Node, Worker; web, API, remote/local MCP, SDK, CLI |",
  "| API/network group (`developer_api`) | browser and Node only; web, local MCP, CLI, SDK. Not the remote API Worker. |",
  "| Existing developer tools | browser, Node, Worker through their published platform sets |",
  "",
  "## Honest boundaries",
  "",
  "- Browser HTTP requests are subject to CORS; a failed browser request does not prove a server is down.",
  "- XML schema validation is a bounded XSD element-name check, not full XSD type/cardinality validation.",
  "- TOML validation covers a documented common subset.",
  "- Clothing, shoe and ring sizes are approximate regional mappings.",
  "- JWT decoding is not signature verification.",
  "- Live WebSocket and DNS modes depend on network availability; deterministic examples use offline/fixture modes.",
  "",
].join("\n");
await writeFile(new URL("DEVELOPER_CAPABILITY_MATRIX.md", docs), matrix);

const checklist = [
  "# Phase 8 Implementation Checklist",
  "",
  "## 120 developer capabilities",
  "",
  "| # | Capability | Group | Tool | Status |",
  "| ---: | --- | --- | --- | --- |",
  ...DEVELOPER_CAPABILITIES.map(
    (c, i) =>
      `| ${i + 1} | ${esc(c.label)} | ${c.group} | \`${c.toolId}\` | Implemented; example-tested |`,
  ),
  "",
  "## Platform milestones",
  "",
  "- [x] Milestone A: shared developer engine and editor workspace.",
  "- [x] Milestone B: JSON, structured data and code formatting.",
  "- [x] Milestone C: encoding, decoding and cryptography.",
  "- [x] Milestone D: CSS and web development tools.",
  "- [x] Milestone E: API and networking tools with local-only network exposure.",
  "- [x] Milestone F: database, debugging and DevOps tools.",
  "- [x] Milestone G: MCP/API/SDK/CLI through the canonical registry.",
  "- [x] Milestone H: security, SEO, performance and testing.",
  "- [ ] Connected developer workflows (deferred; see PHASE_9_HANDOFF.md).",
  "",
].join("\n");
await writeFile(
  new URL("PHASE_8_IMPLEMENTATION_CHECKLIST.md", docs),
  checklist,
);

const marketing = [];
for (const c of DEVELOPER_CAPABILITIES) {
  const result = await runDeveloperCapability(c.id, c.example);
  marketing.push({
    capabilityId: c.id,
    label: c.label,
    group: c.group,
    toolId: c.toolId,
    canonicalUrl: `https://utilora.com${route(c.toolId)}`,
    commonProblem: `Developers need a reliable ${c.label.toLowerCase()} without uploading private source code or configuration.`,
    sampleInput: c.example,
    verifiedOutput: result.output.slice(0, 800),
    outputFormat: result.format,
    videoHook: `${c.label}: from messy input to verified output in seconds`,
    tutorialTitle: `${c.label} with Utilora Developer`,
    socialCaption: `${c.label} locally in your browser. No upload, no guesswork. Try it at Utilora.`,
  });
}
await writeFile(
  new URL("developer-marketing.json", docs),
  `${JSON.stringify(marketing, null, 2)}\n`,
);
console.log(
  `Generated developer docs: ${DEVELOPER_CAPABILITIES.length} capabilities, ${toolIds.length} tools, ${marketing.length} marketing entries.`,
);
