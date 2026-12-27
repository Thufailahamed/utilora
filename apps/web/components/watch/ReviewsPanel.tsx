"use client";

import { useState } from "react";
import Link from "next/link";
import { MessageSquare, Eye, EyeOff, ThumbsUp, Flag } from "lucide-react";
import { RatingBadge } from "./RatingBadge";

interface ReviewItem {
  id: string;
  rating: number;
  headline: string | null;
  body: string;
  contains_spoilers: number;
  likes_count: number;
  created_at: string;
  username: string;
  display_name: string;
}

export function ReviewsPanel({
  titleId,
  initialReviews,
}: {
  titleId: string;
  initialReviews: ReviewItem[];
}) {
  const [reviews, setReviews] = useState<ReviewItem[]>(initialReviews);
  const [rating, setRating] = useState(8);
  const [headline, setHeadline] = useState("");
  const [body, setBody] = useState("");
  const [containsSpoilers, setContainsSpoilers] = useState(false);
  const [revealedIds, setRevealedIds] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function submitReview(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/watch/reviews", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          titleId,
          rating,
          headline,
          body,
          containsSpoilers,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Could not post review.");
        return;
      }
      setReviews((prev) => [data.review, ...prev]);
      setHeadline("");
      setBody("");
      setContainsSpoilers(false);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="space-y-5 rounded-xl border border-white/10 bg-zinc-900/40 p-6">
      <div>
        <h2 className="flex items-center gap-2 text-lg font-semibold text-white">
          <MessageSquare className="h-4 w-4 text-amber-400" /> Community Reviews
        </h2>
        <p className="mt-0.5 text-xs text-zinc-400">
          Community reviews are always separated from external critic scores.
        </p>
      </div>

      <form
        onSubmit={submitReview}
        className="space-y-3 rounded-lg border border-white/10 bg-black/30 p-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs text-zinc-300">
            <label htmlFor="rev-rating">Rating (1–10):</label>
            <input
              id="rev-rating"
              type="number"
              min={1}
              max={10}
              step={0.5}
              value={rating}
              onChange={(e) => setRating(Number(e.target.value))}
              className="w-16 rounded border border-white/10 bg-zinc-950 px-2 py-1 text-white"
            />
          </div>
          <label className="flex items-center gap-1.5 text-xs text-zinc-300">
            <input
              type="checkbox"
              checked={containsSpoilers}
              onChange={(e) => setContainsSpoilers(e.target.checked)}
              className="accent-amber-400"
            />
            Contains spoilers
          </label>
        </div>

        <input
          type="text"
          value={headline}
          onChange={(e) => setHeadline(e.target.value)}
          placeholder="Review headline (optional)"
          className="w-full rounded-lg border border-white/10 bg-zinc-950 px-3 py-2 text-xs text-white"
        />
        <textarea
          required
          rows={3}
          value={body}
          onChange={(e) => setBody(e.target.value)}
          placeholder="Share your thoughts on the direction, pacing, or performances..."
          className="w-full rounded-lg border border-white/10 bg-zinc-950 px-3 py-2 text-xs text-white"
        />
        {error ? <p className="text-xs text-rose-400">{error}</p> : null}
        <button
          type="submit"
          disabled={submitting}
          className="rounded-lg bg-amber-400 px-4 py-2 text-xs font-semibold text-zinc-950 hover:bg-amber-300 disabled:opacity-50"
        >
          {submitting ? "Posting..." : "Post Review"}
        </button>
      </form>

      {reviews.length === 0 ? (
        <p className="text-xs text-zinc-400">
          No community reviews yet. Be the first to review.
        </p>
      ) : (
        <div className="space-y-4">
          {reviews.map((rev) => {
            const isSpoilerHidden =
              rev.contains_spoilers === 1 && !revealedIds.includes(rev.id);
            return (
              <article key={rev.id} className="border-t border-white/10 pt-3">
                <div className="flex items-center justify-between text-xs text-zinc-400">
                  <Link
                    href={`/watch/u/${rev.username}`}
                    className="font-semibold text-white hover:text-[#c2fb55]"
                  >
                    {rev.display_name}
                  </Link>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={async () => {
                        const r = await fetch(
                          `/api/watch/reviews/${rev.id}/like`,
                          { method: "POST" },
                        );
                        if (r.ok) {
                          const d = (await r.json()) as { liked: boolean };
                          setReviews((prev) =>
                            prev.map((x) =>
                              x.id === rev.id
                                ? {
                                    ...x,
                                    likes_count: Math.max(
                                      0,
                                      x.likes_count + (d.liked ? 1 : -1),
                                    ),
                                  }
                                : x,
                            ),
                          );
                        }
                      }}
                      className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-zinc-400 hover:text-[#c2fb55]"
                    >
                      <ThumbsUp className="h-3 w-3" /> {rev.likes_count}
                    </button>
                    <button
                      type="button"
                      title="Report review"
                      onClick={async () => {
                        await fetch("/api/watch/reports", {
                          method: "POST",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({
                            targetType: "review",
                            targetId: rev.id,
                            reason: "User flagged review for moderation",
                          }),
                        });
                      }}
                      className="rounded p-1 text-zinc-500 hover:text-rose-400"
                    >
                      <Flag className="h-3 w-3" />
                    </button>
                    <RatingBadge score={rev.rating} />
                  </div>
                </div>
                {rev.headline ? (
                  <h3 className="mt-1 text-sm font-semibold text-zinc-200">
                    {rev.headline}
                  </h3>
                ) : null}
                {isSpoilerHidden ? (
                  <button
                    type="button"
                    onClick={() => setRevealedIds((p) => [...p, rev.id])}
                    className="mt-2 inline-flex items-center gap-1.5 rounded bg-white/5 px-3 py-1.5 text-xs text-amber-300 hover:bg-white/10"
                  >
                    <Eye className="h-3.5 w-3.5" /> Spoiler warning — click to
                    reveal
                  </button>
                ) : (
                  <div className="mt-1 space-y-1">
                    <p className="text-sm text-zinc-300">{rev.body}</p>
                    {rev.contains_spoilers === 1 ? (
                      <button
                        type="button"
                        onClick={() =>
                          setRevealedIds((p) => p.filter((x) => x !== rev.id))
                        }
                        className="inline-flex items-center gap-1 text-[11px] text-zinc-500 hover:text-zinc-300"
                      >
                        <EyeOff className="h-3 w-3" /> Hide spoilers
                      </button>
                    ) : null}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
