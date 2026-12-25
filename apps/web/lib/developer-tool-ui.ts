import {
  DEVELOPER_GROUPS,
  developerCapabilitiesForTool,
  type DeveloperCapabilityUi,
} from "@utilora/text-engine/developer";
import type { ToolUiConfig } from "./tool-ui";

function capabilityUi(
  capability: ReturnType<typeof developerCapabilitiesForTool>[number],
): DeveloperCapabilityUi {
  return {
    id: capability.id,
    label: capability.label,
    description: capability.description,
    fields: [...capability.fields],
    example: { ...capability.example },
    formula: capability.formula,
    assumptions: [...capability.assumptions],
  };
}

function groupConfig(group: (typeof DEVELOPER_GROUPS)[number]): ToolUiConfig {
  const capabilities = developerCapabilitiesForTool(group.toolId).map(
    capabilityUi,
  );
  return {
    layout: "code",
    inputTitle: `${group.name} workspace`,
    inputDescription: group.description,
    resultTitle: "Output",
    runLabel: "Run",
    modeFields: ["capability"],
    fieldUi: {},
    examples: capabilities.slice(0, 3).map((capability) => ({
      label: capability.label,
      inputs: { capability: capability.id, ...capability.example },
    })),
    howTo: [
      "Choose a capability and enter the input fields.",
      "Run it, or press Ctrl/Cmd + Enter. Local developer tools also run automatically after a short pause.",
      "Inspect the output, table, tree or sandboxed preview, then copy or download it.",
    ],
    limitations: [
      "Inputs may contain confidential source code or secrets. They are processed locally when the tool is local.",
      "Network capabilities run only in the browser, local MCP or CLI; they are not exposed on the remote API Worker.",
      "Cryptographic tools use WebCrypto or Noble; hashes are not encryption and JWT decoding is not signature verification.",
    ],
    privacy:
      "Developer inputs run in your browser for local tools. Nothing is attached to analytics or persisted automatically. Network tools contact only the destination you enter, with local/private destinations blocked.",
    faqs: [
      {
        q: "Are my source code and secrets uploaded?",
        a: "No. Local developer tools execute in your browser. The API/MCP surfaces are a separate, explicit action. Sensitive fields are not saved to history.",
      },
      {
        q: "Is MD5 or SHA-1 secure?",
        a: "No. They are checksums only. Use SHA-256 or stronger for security-sensitive integrity, and use AES-GCM or RSA-OAEP for encryption.",
      },
      {
        q: "Can I run this through MCP or the API?",
        a: "Yes for registry-compatible tools, through the existing authenticated API, MCP servers, SDKs and CLI. Network tools are deliberately local-only.",
      },
    ],
    developer: {
      group: group.id,
      groupName: group.name,
      capabilities,
    },
  };
}

export const developerToolUi: Record<string, ToolUiConfig> = Object.fromEntries(
  DEVELOPER_GROUPS.map((group) => [group.toolId, groupConfig(group)]),
);
