import type { ToolUiConfig } from "./tool-ui";

export type ImageUiEntry = {
  inputTitle: string;
  inputDescription: string;
  resultTitle: string;
  runLabel: string;
  howTo: string[];
  limitations: string[];
  privacy: string;
  faqs: { q: string; a: string }[];
  guide?: ToolUiConfig["guide"];
  hints?: Record<string, string>;
  optionLabels?: Record<string, Record<string, string>>;
  exampleLabel?: string;
};
