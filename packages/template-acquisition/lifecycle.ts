import type { LifecycleState } from "./types.ts";
export type { LifecycleState } from "./types.ts";

export const LIFECYCLE_ORDER: LifecycleState[] = [
  "discovered",
  "license_review",
  "approved_for_import",
  "downloaded",
  "converted",
  "quality_review",
  "approved_for_publication",
  "published",
];

const TERMINAL = new Set<LifecycleState>(["rejected", "takedown"]);

const ALLOWED: Record<LifecycleState, LifecycleState[]> = {
  discovered: ["license_review", "rejected", "quarantined"],
  license_review: [
    "approved_for_import",
    "rejected",
    "quarantined",
    "license_review",
  ],
  approved_for_import: ["downloaded", "rejected", "quarantined"],
  downloaded: ["converted", "rejected", "quarantined"],
  converted: ["quality_review", "rejected", "quarantined"],
  quality_review: [
    "approved_for_publication",
    "rejected",
    "quarantined",
    "quality_review",
  ],
  approved_for_publication: ["published", "rejected", "quarantined"],
  published: ["takedown", "quarantined"],
  rejected: ["license_review"],
  quarantined: ["license_review", "rejected", "takedown"],
  takedown: [],
};

export function canTransition(
  from: LifecycleState,
  to: LifecycleState,
): boolean {
  if (from === to) return true;
  return ALLOWED[from]?.includes(to) ?? false;
}

export function assertTransition(
  from: LifecycleState,
  to: LifecycleState,
): void {
  if (!canTransition(from, to)) {
    throw new Error(`Invalid template lifecycle transition: ${from} → ${to}`);
  }
}

export function isTerminal(state: LifecycleState): boolean {
  return TERMINAL.has(state);
}

export function isPublished(state: LifecycleState): boolean {
  return state === "published";
}

/** Templates in these states must never be included in the public build. */
export function isPubliclyEligible(state: LifecycleState): boolean {
  return state === "published";
}

export function nextReviewState(input: {
  sourceStatus: string;
  licenseAutoApprove: boolean;
  shareAlike: boolean;
  conflicts: string[];
  licenseEvidenceComplete: boolean;
  authorPresent: boolean;
}): { state: LifecycleState; reason: string } {
  if (input.sourceStatus !== "approved")
    return { state: "rejected", reason: "Source is not approved." };
  if (input.conflicts.length)
    return {
      state: "quarantined",
      reason: input.conflicts.join(" "),
    };
  if (!input.licenseEvidenceComplete)
    return {
      state: "quarantined",
      reason: "License evidence is incomplete.",
    };
  if (input.shareAlike)
    return {
      state: "quarantined",
      reason: "Share-alike terms require individual operator review.",
    };
  if (!input.licenseAutoApprove)
    return {
      state: "quarantined",
      reason: "License is not on the automatic approval list.",
    };
  if (!input.authorPresent)
    return {
      state: "quarantined",
      reason:
        "Original author could not be verified from source or embedded metadata.",
    };
  return {
    state: "approved_for_import",
    reason: "License and attribution verified.",
  };
}
