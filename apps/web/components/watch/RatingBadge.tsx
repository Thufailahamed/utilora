import { Star } from "lucide-react";

export function RatingBadge({
  score,
  source,
  size = "sm",
}: {
  score: number;
  source?: string;
  size?: "sm" | "md";
}) {
  if (!score || score <= 0) {
    return (
      <span className="inline-flex items-center gap-1 rounded bg-white/10 px-1.5 py-0.5 text-xs font-medium text-zinc-300">
        NR
      </span>
    );
  }
  const color =
    score >= 8.5
      ? "text-[#c2fb55] border-[#c2fb55]/30 bg-[#c2fb55]/10"
      : score >= 7.0
        ? "text-emerald-400 border-emerald-400/30 bg-emerald-400/10"
        : "text-zinc-200 border-white/15 bg-white/10";

  return (
    <span
      className={`inline-flex items-center gap-1 rounded border font-semibold tabular-nums ${color} ${
        size === "md" ? "px-2.5 py-1 text-sm" : "px-1.5 py-0.5 text-xs"
      }`}
    >
      <Star
        className={
          size === "md" ? "h-3.5 w-3.5 fill-current" : "h-3 w-3 fill-current"
        }
      />
      <span>{score.toFixed(1)}</span>
      {source ? (
        <span className="text-[11px] font-normal opacity-80">· {source}</span>
      ) : null}
    </span>
  );
}
