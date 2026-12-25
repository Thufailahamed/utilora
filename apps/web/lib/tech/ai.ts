import type { AiModel, MemoryEstimate } from "@utilora/tech-engine";
export const TASKS: Record<AiModel["task"], string> = {
  text: "Text",
  "vision-text": "Text and images",
  image: "Image creation",
  video: "Video creation",
  speech: "Speech to text",
  voice: "Text to speech",
};
export const size = (n: number) =>
  n >= 1e12
    ? `${(n / 1e12).toFixed(1)} trillion`
    : n >= 1e9
      ? `${(n / 1e9).toFixed(n < 1e10 ? 1 : 0)} billion`
      : `${Math.round(n / 1e6)} million`;
export const gib = (n: number) =>
  n >= 100 ? `${Math.round(n).toLocaleString("en")} GB` : `${n.toFixed(1)} GB`;
export const CONTEXTS = [4096, 8192, 16384, 32768, 65536, 131072];
export const words = (tokens: number) =>
  tokens >= 1024 ? `${Math.round(tokens / 1024)}K` : String(tokens);
export const cacheText = (m: MemoryEstimate) =>
  m.cache === null ? "not included" : gib(m.cache);
export const isLanguage = (m: AiModel) =>
  m.task === "text" || m.task === "vision-text";
