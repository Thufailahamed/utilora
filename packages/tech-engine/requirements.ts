import type { Bench } from "./types.ts";

export type Machine = {
  cpu?: { name: string; bench?: number; maker?: string };
  gpu?: { name: string; bench?: number; vram?: number; maker?: string };
  ram?: number;
  disk?: number;
  os?: string;
};
export type Need = {
  cpu?: { name: string; bench?: number; maker?: string };
  gpu?: { name: string; bench?: number; maker?: string };
  vram?: number;
  ram?: number;
  disk?: number;
  os?: string[];
};
export type Verdict = "meets" | "below" | "close" | "unknown";
export type NeedLine = {
  part: string;
  need: string;
  have: string;
  verdict: Verdict;
  why: string;
};
export const VERDICT_TEXT: Record<Verdict, string> = {
  meets: "Meets it",
  below: "Below it",
  close: "Too close to call",
  unknown: "Not enough information",
};

const amount = (
  part: string,
  need: number | undefined,
  have: number | undefined,
): NeedLine[] =>
  need === undefined
    ? []
    : [
        {
          part,
          need: `${need} GB`,
          have: have === undefined ? "Not entered" : `${have} GB`,
          verdict:
            have === undefined ? "unknown" : have >= need ? "meets" : "below",
          why: "",
        },
      ];
/**
 * Chips are compared by their Blender rendering medians. That is a rough guide
 * to relative strength, not a frame rate, so results within 20% are not decided.
 */
function chips(
  part: string,
  need: { name: string; bench?: number; maker?: string } | undefined,
  have: { name: string; bench?: number; maker?: string } | undefined,
): NeedLine[] {
  if (!need) return [];
  const base = { part, need: need.name, have: have?.name ?? "Not entered" };
  if (!have) return [{ ...base, verdict: "unknown", why: "" }];
  if (have.name === need.name)
    return [{ ...base, verdict: "meets", why: "The same chip." }];
  if (!have.bench || !need.bench)
    return [
      {
        ...base,
        verdict: "unknown",
        why: "One of the chips has no measured result here.",
      },
    ];
  const ratio = have.bench / need.bench;
  const cross = need.maker && have.maker && need.maker !== have.maker;
  const margin = cross ? 1.4 : 1.2;
  const why = `Measured at ${ratio >= 10 ? Math.round(ratio) : ratio.toFixed(1)} times the required chip in Blender${cross ? ". Makers differ, so a wider margin is used" : ""}.`;
  return [
    {
      ...base,
      verdict:
        ratio >= margin ? "meets" : ratio <= 1 / margin ? "below" : "close",
      why,
    },
  ];
}
export function checkNeeds(
  need: Need,
  m: Machine,
): { lines: NeedLine[]; verdict: Verdict } {
  const lines = [
    ...chips("CPU", need.cpu, m.cpu),
    ...chips("Graphics", need.gpu, m.gpu),
    ...amount("Video memory", need.vram, m.gpu?.vram),
    ...amount("Memory", need.ram, m.ram),
    ...amount("Free disk space", need.disk, m.disk),
    ...(need.os?.length
      ? [
          {
            part: "Operating system",
            need: need.os.join(" or "),
            have: m.os ?? "Not entered",
            verdict: (m.os
              ? need.os.includes(m.os)
                ? "meets"
                : "below"
              : "unknown") as Verdict,
            why: "",
          },
        ]
      : []),
  ];
  const any = (v: Verdict) => lines.some((l) => l.verdict === v);
  return {
    lines,
    verdict: !lines.length
      ? "unknown"
      : any("below")
        ? "below"
        : any("unknown")
          ? "unknown"
          : any("close")
            ? "close"
            : "meets",
  };
}
export const mainBench = (b?: Bench[]) => b?.[0]?.median;
