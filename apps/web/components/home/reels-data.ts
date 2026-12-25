import { catalogTools } from "@utilora/tool-registry/catalog";
import { toolHref } from "@/lib/format";

export type Reel = {
  id: string;
  title: string;
  tool: string;
  href: string;
  video: string;
  poster: string;
};

/** Rendered by scripts/reels. Each clip shows one published tool. */
const REELS: [clip: string, toolId: string, title: string, tool: string][] = [
  ["merge", "pdf_merge", "Three files, one PDF", "Merge PDF"],
  ["pomodoro", "pomodoro_timer", "Focus, then break", "Pomodoro timer"],
  ["qr", "qr_generator", "Point, scan, done", "QR code generator"],
  [
    "shrink",
    "image_compressor",
    "Same picture, smaller file",
    "Image compressor",
  ],
  ["words", "word_counter", "Seven words or fewer", "Word counter"],
  ["json", "json_formatter", "Messy in, tidy out", "JSON formatter"],
  ["track", "convert_units", "A marathon in kilometres", "Unit converter"],
  [
    "compound",
    "compound_interest",
    "Thirty years of saving",
    "Compound interest",
  ],
  ["audio", "audio_trimmer", "Keep the good bit", "Audio trimmer"],
];

export function homeReels(): Reel[] {
  return REELS.flatMap(([id, toolId, title, tool]) => {
    const entry = catalogTools.find((item) => item.id === toolId);
    // A clip leaves the row when its tool is no longer published.
    if (!entry) return [];
    return {
      id,
      title,
      tool,
      href: toolHref(entry),
      video: `/home/reels/${id}.mp4`,
      poster: `/home/reels/${id}.webp`,
    };
  });
}
