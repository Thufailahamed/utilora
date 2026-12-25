export type ImageUiEntry = {
  inputTitle: string;
  inputDescription: string;
  resultTitle: string;
  runLabel: string;
  howTo: string[];
  limitations: string[];
  privacy: string;
  faqs: { q: string; a: string }[];
  hints?: Record<string, string>;
  optionLabels?: Record<string, Record<string, string>>;
  exampleLabel?: string;
};
