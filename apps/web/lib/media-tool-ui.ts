import { registry, type RegisteredTool } from "@utilora/tool-registry";
import type { ToolUiConfig } from "./tool-ui";

/**
 * Website presentation for media tools. Derived from the canonical registry
 * definitions so labels, fields and examples cannot drift.
 */
function buildConfig(tool: RegisteredTool): ToolUiConfig {
  const fileField = tool.fields.find((field) => field.kind === "file");
  const configFields = tool.fields.filter((field) => field.kind !== "file");
  return {
    layout: "file",
    inputTitle: `${tool.name} settings`,
    inputDescription: tool.description,
    resultTitle: "Result",
    runLabel: tool.name,
    modeFields: [],
    fieldUi: Object.fromEntries(
      tool.fields.map((field) => [
        field.key,
        field.kind === "file"
          ? { hint: "Choose a media file or drop it below." }
          : {},
      ]),
    ),
    examples: [
      {
        label: "Load example",
        inputs: { ...(tool.example as Record<string, unknown>) },
      },
    ],
    howTo: [
      fileField
        ? "Choose or drop your media file, or paste a file reference."
        : "Set the options for this media utility.",
      ...(configFields.length
        ? [
            `Adjust ${configFields.map((field) => field.label.toLowerCase()).join(", ")} as needed.`,
          ]
        : []),
      `Run ${tool.name} to see the result and download the output.`,
    ],
    limitations: [
      "Media processing runs on the file you select; nothing is uploaded from the browser workspace.",
      "Large or malformed files are rejected with a readable error instead of partial output.",
      tool.category === "video"
        ? "Video re-encoding depends on your browser's codecs; the workspace says what it supports before you start."
        : "WAV processing runs everywhere; browsers decode more formats with Web Audio.",
    ],
    privacy:
      "Your media stays in your browser. Files are processed locally and are not uploaded to ZappyKit.",
    faqs: [
      {
        q: "What file formats are supported?",
        a:
          tool.category === "video"
            ? "MP4/MOV/M4A, WebM, WAV, MP3, OGG and FLAC are inspected; GIF and subtitle tools accept GIF, SRT and WebVTT. Editing works with what your browser can decode."
            : "WAV is supported everywhere. In browsers, Web Audio can decode MP3, M4A, AAC, OGG, FLAC and OPUS before processing.",
      },
      {
        q: "Are my files uploaded?",
        a: "No. The browser workspace processes files locally. If you explicitly call the REST API or MCP with a file, the existing authentication, quotas and payload-free logging apply.",
      },
      {
        q: "Can I use this through the API?",
        a: tool.platforms.includes("api")
          ? "Yes. The same typed contract is available through the REST API, MCP, SDK and CLI."
          : "This tool is local-first and is exposed on the website, local MCP, CLI and SDK where the media engine runs.",
      },
      {
        q: "Is the output guaranteed?",
        a: "Estimates (bitrates, sizes, costs) are labelled as estimates. Target file sizes report when the target is unreachable instead of pretending.",
      },
    ],
    ...(tool.category === "audio"
      ? {
          calculator: {
            outputs: [],
            formula: "Media operations use the shared media engine.",
          },
        }
      : {}),
    media: {
      toolId: tool.id,
      category: tool.category as "video" | "audio",
      fields: tool.fields.map((field) => ({
        key: field.key,
        label: field.label,
        kind: field.kind,
        ...(field.options ? { options: field.options } : {}),
      })),
      example: tool.example as Record<string, unknown>,
    },
  };
}

export const mediaToolUi: Record<string, ToolUiConfig> = Object.fromEntries(
  registry
    .filter((tool) => tool.category === "video" || tool.category === "audio")
    .map((tool) => [tool.id, buildConfig(tool)]),
);
