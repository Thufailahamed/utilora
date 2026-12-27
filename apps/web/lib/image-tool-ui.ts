import { registry, type RegisteredTool } from "@utilora/tool-registry";
import type { ToolUiConfig } from "./tool-ui";
import type { ImageUiEntry } from "./image-tool-ui-shared";
import { imageUiEntriesA } from "./image-tool-ui-data-a";
import { imageUiEntriesB } from "./image-tool-ui-data-b";

const entries: Record<string, ImageUiEntry> = {
  ...imageUiEntriesA,
  ...imageUiEntriesB,
};

const COLOR_KEY = /(color|color2|background)$/i;
const TEXTAREA_KEYS = new Set([
  "regions",
  "text",
  "title",
  "subtitle",
  "topText",
  "bottomText",
]);

function isColorField(key: string) {
  return COLOR_KEY.test(key);
}

function buildConfig(tool: RegisteredTool, entry: ImageUiEntry): ToolUiConfig {
  const fieldUi: ToolUiConfig["fieldUi"] = {};
  for (const field of tool.fields) {
    const hint = entry.hints?.[field.key];
    if (TEXTAREA_KEYS.has(field.key)) {
      fieldUi[field.key] = {
        rows: field.key === "regions" ? 3 : 2,
        hint:
          hint ??
          (field.key === "regions"
            ? "Draw rectangles on the preview, or edit this JSON array of {x,y,width,height} objects."
            : undefined),
      };
    } else if (field.key === "outputName") {
      fieldUi[field.key] = {
        singleLine: true,
        hint: hint ?? "Optional. Leave empty for the default filename.",
      };
    } else if (isColorField(field.key)) {
      fieldUi[field.key] = {
        singleLine: true,
        hint:
          hint ?? "Hex color such as #ffffff, or a named option where noted.",
      };
    } else if (field.key === "sizes") {
      fieldUi[field.key] = {
        singleLine: true,
        hint:
          hint ?? "Comma-separated square sizes in pixels, e.g. 16,32,48,64.",
      };
    } else if (hint) {
      fieldUi[field.key] = { hint };
    }
  }
  return {
    layout: "file",
    inputTitle: entry.inputTitle,
    inputDescription: entry.inputDescription,
    resultTitle: entry.resultTitle,
    runLabel: entry.runLabel,
    modeFields: [],
    fieldUi,
    optionLabels: entry.optionLabels,
    examples: [
      {
        label: entry.exampleLabel ?? "Load example image",
        inputs: {},
      },
    ],
    howTo: entry.howTo,
    limitations: entry.limitations,
    privacy: entry.privacy,
    faqs: entry.faqs,
    ...(entry.guide ? { guide: entry.guide } : {}),
    visual: "image-workspace",
  };
}

export const imageToolUi: Record<string, ToolUiConfig> = Object.fromEntries(
  registry
    .filter((tool) => tool.category === "image")
    .map((tool) => {
      const entry = entries[tool.id];
      if (!entry)
        throw new Error(
          `Missing image tool UI content for ${tool.id}. Add it to apps/web/lib/image-tool-ui-data-*.ts`,
        );
      return [tool.id, buildConfig(tool, entry)];
    }),
);
