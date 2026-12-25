/**
 * Speech preparation.
 *
 * The engine only builds a speech plan (SSML + chunks + settings). Actual
 * speaking uses the browser SpeechSynthesis API in the web adapter; no audio
 * is generated or downloadable here, and no voice cloning is supported.
 */
import { assertTextSize, speakingTime } from "./analysis.ts";
import { segmentSentences, segmentWords } from "./unicode.ts";

export type SpeechSettings = {
  lang?: string;
  rate?: number;
  pitch?: number;
  volume?: number;
  voiceHint?: string;
  chunkLength?: number;
};

export type SpeechPlan = {
  ssml: string;
  plainText: string;
  chunks: string[];
  settings: {
    lang: string;
    rate: number;
    pitch: number;
    volume: number;
    voiceHint: string;
  };
  estimatedSeconds: number;
  notes: string[];
};

function escapeXml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function clamp(value: number, min: number, max: number, fallback: number) {
  if (!Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, value));
}

export function chunkForSpeech(text: string, maxLength = 200): string[] {
  const limit = Math.min(500, Math.max(40, Math.trunc(maxLength)));
  const chunks: string[] = [];
  let current = "";
  const flush = () => {
    if (current.trim()) chunks.push(current.trim());
    current = "";
  };
  for (const sentence of segmentSentences(text)) {
    if (sentence.length > limit) {
      flush();
      for (const word of sentence.split(/(\s+)/)) {
        if ((current + word).length > limit) flush();
        current += word;
      }
      flush();
      continue;
    }
    if ((current + " " + sentence).trim().length > limit) flush();
    current = current ? `${current} ${sentence}` : sentence;
  }
  flush();
  return chunks.slice(0, 500);
}

export function textToSsml(
  text: string,
  settings: SpeechSettings = {},
): string {
  const lang = settings.lang ?? "en-US";
  const rate = clamp(settings.rate ?? 1, 0.25, 4, 1);
  const pitch = clamp(settings.pitch ?? 1, 0, 2, 1);
  const volume = clamp(settings.volume ?? 1, 0, 1, 1);
  const sentences = segmentSentences(text);
  const body = sentences
    .map((sentence) => `<s>${escapeXml(sentence)}</s>`)
    .join("\n");
  return [
    `<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xml:lang="${escapeXml(lang)}">`,
    `  <prosody rate="${Math.round(rate * 100)}%" pitch="${pitch >= 1 ? "+" : ""}${Math.round((pitch - 1) * 50)}%" volume="${volume >= 1 ? "+" : ""}${Math.round((volume - 1) * 100)}%">`,
    body
      .split("\n")
      .map((line) => `    ${line}`)
      .join("\n"),
    "  </prosody>",
    "</speak>",
  ].join("\n");
}

export function buildSpeechPlan(
  text: string,
  settings: SpeechSettings = {},
): SpeechPlan {
  assertTextSize(text);
  const lang = settings.lang ?? "en-US";
  const rate = clamp(settings.rate ?? 1, 0.25, 4, 1);
  const pitch = clamp(settings.pitch ?? 1, 0, 2, 1);
  const volume = clamp(settings.volume ?? 1, 0, 1, 1);
  const words = segmentWords(text).length;
  const estimate = speakingTime(words, 130 * rate);
  return {
    ssml: textToSsml(text, settings),
    plainText: text,
    chunks: chunkForSpeech(text, settings.chunkLength ?? 200),
    settings: {
      lang,
      rate,
      pitch,
      volume,
      voiceHint: settings.voiceHint ?? "",
    },
    estimatedSeconds: estimate.seconds,
    notes: [
      "Available voices differ by browser and operating system.",
      "This plan contains no audio; playback uses the browser SpeechSynthesis API.",
      "No voice cloning or impersonation is supported.",
    ],
  };
}
