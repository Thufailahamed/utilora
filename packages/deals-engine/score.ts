import type { Verification } from "./types.ts";

export interface ScoreWeights {
  verification: number;
  source: number;
  freshness: number;
  value: number;
  community: number;
  engagement: number;
  availability: number;
  urgency: number;
  invalidReport: number;
  suspiciousMerchant: number;
  misleadingPrice: number;
  staleVerification: number;
  duplicates: number;
  unclearEligibility: number;
}
/** Positive weights sum to 100; the rest are the most a penalty can take off. */
export const DEFAULT_WEIGHTS: ScoreWeights = {
  verification: 25,
  source: 15,
  freshness: 12,
  value: 20,
  community: 10,
  engagement: 8,
  availability: 5,
  urgency: 5,
  invalidReport: 30,
  suspiciousMerchant: 25,
  misleadingPrice: 25,
  staleVerification: 12,
  duplicates: 8,
  unclearEligibility: 4,
};
export interface ScoreInput {
  verification: Verification;
  sourceTrust: number;
  merchantTrust: number;
  discovered: number;
  lastVerified: number | null;
  expires: number | null;
  discountPct: number | null;
  isFree: boolean;
  up: number;
  down: number;
  saves: number;
  clicks: number;
  openReports: number;
  misleading: boolean;
  duplicates: number;
  availability: "global" | "countries" | "unknown";
  popularity: number;
}
const VERIFIED: Record<Verification, number> = {
  merchant_confirmed: 1,
  community_confirmed: 0.85,
  source_checked: 0.8,
  pending: 0.25,
  reported_invalid: 0,
  expired: 0,
  rejected: 0,
};
const DAY = 86_400_000;
const unit = (n: number) => Math.min(1, Math.max(0, n));

/** 0–100. Paid placement is not an input, so it can never move this number. */
export function dealScore(
  i: ScoreInput,
  now: number,
  w: ScoreWeights = DEFAULT_WEIGHTS,
) {
  const age = Math.max(0, now - i.discovered) / DAY;
  const checked = i.lastVerified
    ? Math.max(0, now - i.lastVerified) / DAY
    : null;
  const votes = i.up + i.down;
  // Shrinks towards neutral until enough people have voted.
  const community = (i.up + 5) / (votes + 10);
  const left = i.expires ? (i.expires - now) / DAY : null;
  const plus =
    w.verification * VERIFIED[i.verification] +
    w.source * unit(i.sourceTrust / 100) +
    w.freshness * Math.exp(-age / 21) +
    w.value * (i.isFree ? 0.9 : unit((i.discountPct ?? 0) / 90)) +
    w.community * community +
    w.engagement *
      unit(i.popularity * 0.6 + Math.log10(1 + i.saves * 3 + i.clicks) / 4) +
    w.availability *
      (i.availability === "global"
        ? 1
        : i.availability === "countries"
          ? 0.8
          : 0.3) +
    w.urgency * (left !== null && left > 0 && left < 7 ? 1 - left / 7 : 0);
  const minus =
    w.invalidReport * unit(i.openReports / 3) +
    w.suspiciousMerchant * unit((40 - i.merchantTrust) / 40) +
    (i.misleading ? w.misleadingPrice : 0) +
    w.staleVerification * (checked === null ? 1 : unit((checked - 7) / 30)) +
    w.duplicates * unit(i.duplicates / 5) +
    (i.availability === "unknown" ? w.unclearEligibility : 0);
  return Math.round(Math.min(100, Math.max(0, plus - minus)) * 10) / 10;
}
/**
 * Score lifted by recent real activity, so trending is not only "newest".
 * `ahead` counts better offers of the same merchant: each one costs a little,
 * so one large catalogue cannot fill the first pages.
 */
export function trendScore(
  score: number,
  recent: { clicks: number; saves: number; votes: number },
  discovered: number,
  now: number,
  ahead = 0,
) {
  const heat = Math.log2(
    1 + recent.clicks + recent.saves * 4 + Math.max(0, recent.votes) * 3,
  );
  const age = Math.max(0, now - discovered) / DAY;
  return (
    Math.round(
      (score + heat * 6 + 8 * Math.exp(-age / 4) - 3 * Math.log2(1 + ahead)) *
        100,
    ) / 100
  );
}
