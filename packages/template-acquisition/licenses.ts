import type { LicenseId, LicenseEvidence, Attribution } from "./types.ts";

export type LicenseRule = {
  id: LicenseId;
  label: string;
  url: string;
  commercialUse: boolean;
  modification: boolean;
  redistribution: boolean;
  attribution: boolean;
  shareAlike: boolean;
  copyleft: boolean;
  notes: string;
  /** Whether the license can pass automatic license review for the public catalog. */
  autoApprove: boolean;
};

export const LICENSE_RULES: Record<LicenseId, LicenseRule> = {
  "CC0-1.0": {
    id: "CC0-1.0",
    label: "CC0 1.0 Universal",
    url: "https://creativecommons.org/publicdomain/zero/1.0/",
    commercialUse: true,
    modification: true,
    redistribution: true,
    attribution: false,
    shareAlike: false,
    copyleft: false,
    notes: "Public-domain dedication; credit is optional.",
    autoApprove: true,
  },
  "CC-BY-4.0": {
    id: "CC-BY-4.0",
    label: "Creative Commons Attribution 4.0",
    url: "https://creativecommons.org/licenses/by/4.0/",
    commercialUse: true,
    modification: true,
    redistribution: true,
    attribution: true,
    shareAlike: false,
    copyleft: false,
    notes:
      "Commercial reuse and adaptation allowed with author, source, license and change attribution.",
    autoApprove: true,
  },
  "CC-BY-3.0": {
    id: "CC-BY-3.0",
    label: "Creative Commons Attribution 3.0",
    url: "https://creativecommons.org/licenses/by/3.0/",
    commercialUse: true,
    modification: true,
    redistribution: true,
    attribution: true,
    shareAlike: false,
    copyleft: false,
    notes: "Commercial reuse and adaptation allowed with attribution.",
    autoApprove: true,
  },
  "CC-BY-SA-4.0": {
    id: "CC-BY-SA-4.0",
    label: "Creative Commons Attribution-ShareAlike 4.0",
    url: "https://creativecommons.org/licenses/by-sa/4.0/",
    commercialUse: true,
    modification: true,
    redistribution: true,
    attribution: true,
    shareAlike: true,
    copyleft: true,
    notes:
      "Adaptations must be shared under the same or compatible license; individual review required.",
    autoApprove: false,
  },
  "CC-BY-SA-3.0": {
    id: "CC-BY-SA-3.0",
    label: "Creative Commons Attribution-ShareAlike 3.0",
    url: "https://creativecommons.org/licenses/by-sa/3.0/",
    commercialUse: true,
    modification: true,
    redistribution: true,
    attribution: true,
    shareAlike: true,
    copyleft: true,
    notes:
      "Adaptations must be shared under the same license; individual review required.",
    autoApprove: false,
  },
  MIT: {
    id: "MIT",
    label: "MIT License",
    url: "https://opensource.org/license/mit",
    commercialUse: true,
    modification: true,
    redistribution: true,
    attribution: true,
    shareAlike: false,
    copyleft: false,
    notes:
      "Retain copyright and permission notice; confirm repository license covers template files.",
    autoApprove: true,
  },
  "MIT-0": {
    id: "MIT-0",
    label: "MIT No Attribution",
    url: "https://opensource.org/license/mit-0",
    commercialUse: true,
    modification: true,
    redistribution: true,
    attribution: false,
    shareAlike: false,
    copyleft: false,
    notes:
      "MIT without attribution requirement; retain license notice where supplied.",
    autoApprove: true,
  },
  "Apache-2.0": {
    id: "Apache-2.0",
    label: "Apache License 2.0",
    url: "https://www.apache.org/licenses/LICENSE-2.0",
    commercialUse: true,
    modification: true,
    redistribution: true,
    attribution: true,
    shareAlike: false,
    copyleft: false,
    notes: "Retain notices and state changes; patent grant included.",
    autoApprove: true,
  },
  "BSD-2-Clause": {
    id: "BSD-2-Clause",
    label: "BSD 2-Clause",
    url: "https://opensource.org/license/bsd-2-clause",
    commercialUse: true,
    modification: true,
    redistribution: true,
    attribution: true,
    shareAlike: false,
    copyleft: false,
    notes: "Retain copyright notice and license text.",
    autoApprove: true,
  },
  "BSD-3-Clause": {
    id: "BSD-3-Clause",
    label: "BSD 3-Clause",
    url: "https://opensource.org/license/bsd-3-clause",
    commercialUse: true,
    modification: true,
    redistribution: true,
    attribution: true,
    shareAlike: false,
    copyleft: false,
    notes: "Retain notices; do not use contributor names for endorsement.",
    autoApprove: true,
  },
  Unlicense: {
    id: "Unlicense",
    label: "The Unlicense",
    url: "https://unlicense.org/",
    commercialUse: true,
    modification: true,
    redistribution: true,
    attribution: false,
    shareAlike: false,
    copyleft: false,
    notes: "Public-domain-like dedication.",
    autoApprove: true,
  },
  ISC: {
    id: "ISC",
    label: "ISC License",
    url: "https://opensource.org/license/isc-license-txt",
    commercialUse: true,
    modification: true,
    redistribution: true,
    attribution: true,
    shareAlike: false,
    copyleft: false,
    notes: "Retain copyright and permission notice.",
    autoApprove: true,
  },
  "Utilora-Original": {
    id: "Utilora-Original",
    label: "Utilora original template",
    url: "/templates",
    commercialUse: true,
    modification: true,
    redistribution: true,
    attribution: false,
    shareAlike: false,
    copyleft: false,
    notes:
      "Authored for Utilora from original layouts, procedural shapes and system fonts.",
    autoApprove: true,
  },
  NOASSERTION: {
    id: "NOASSERTION",
    label: "Unidentified license",
    url: "",
    commercialUse: false,
    modification: false,
    redistribution: false,
    attribution: false,
    shareAlike: false,
    copyleft: false,
    notes: "No usable license grant; quarantine.",
    autoApprove: false,
  },
  PROPRIETARY: {
    id: "PROPRIETARY",
    label: "Proprietary / all rights reserved",
    url: "",
    commercialUse: false,
    modification: false,
    redistribution: false,
    attribution: false,
    shareAlike: false,
    copyleft: false,
    notes: "Not eligible for redistribution.",
    autoApprove: false,
  },
  UNKNOWN: {
    id: "UNKNOWN",
    label: "Unknown or unsupported license",
    url: "",
    commercialUse: false,
    modification: false,
    redistribution: false,
    attribution: false,
    shareAlike: false,
    copyleft: false,
    notes: "Quarantine until reviewed by an operator.",
    autoApprove: false,
  },
};

export function normalizeLicense(raw: string | null | undefined): LicenseId {
  const text = (raw ?? "").trim().toLowerCase();
  if (!text) return "NOASSERTION";
  if (/cc0|public domain dedication|creative commons zero/.test(text))
    return "CC0-1.0";
  if (/by-sa[- ]?4|by-sa 4|attribution-sharealike 4/.test(text))
    return "CC-BY-SA-4.0";
  if (
    /by-sa[- ]?3|by-sa 3|attribution-share al[- ]?3|attribution-sharealike 3/.test(
      text,
    )
  )
    return "CC-BY-SA-3.0";
  if (
    /by[- ]?4|creative commons attribution[\s\S]{0,40}?4|cc-by\b|creative commons \(cc3\)|creative commons attribution/.test(
      text,
    )
  ) {
    if (
      /3\.0|cc3|\bcc3\b|creative commons attribution[\s\S]{0,40}?3/.test(text)
    )
      return "CC-BY-3.0";
    return "CC-BY-4.0";
  }
  if (/\bmit-0\b|mit no attribution/.test(text)) return "MIT-0";
  if (/\bmit\b/.test(text)) return "MIT";
  if (/apache[- ]?2/.test(text)) return "Apache-2.0";
  if (/bsd[- ]?3/.test(text)) return "BSD-3-Clause";
  if (/bsd[- ]?2/.test(text)) return "BSD-2-Clause";
  // A bare "BSD" label does not identify the clause variant. Treat as unknown.
  if (/\bbsd\b/.test(text)) return "UNKNOWN";
  if (/unlicense|public domain\b/.test(text)) return "Unlicense";
  if (/^isc\b/.test(text)) return "ISC";
  if (/gpl|lgpl|agpl|mpl|proprietary|all rights reserved/.test(text))
    return "PROPRIETARY";
  return "UNKNOWN";
}

export function licenseReview(license: LicenseId): {
  eligible: boolean;
  requiresManualReview: boolean;
  reason: string;
} {
  const rule = LICENSE_RULES[license];
  if (rule.autoApprove) {
    return { eligible: true, requiresManualReview: false, reason: rule.notes };
  }
  if (rule.shareAlike) {
    return {
      eligible: true,
      requiresManualReview: true,
      reason:
        "Share-alike license requires individual review and matching distribution terms.",
    };
  }
  return { eligible: false, requiresManualReview: true, reason: rule.notes };
}

const LICENSE_PATTERNS: {
  pattern: RegExp;
  license: LicenseId;
  label: string;
}[] = [
  {
    pattern:
      /cc[\s-]?by[\s-]*sa|creative commons attribution[- ]share ?alike|by[\s-]*sa\b/i,
    license: "CC-BY-SA-4.0",
    label: "CC BY-SA notice",
  },
  {
    pattern: /cc[\s-]?by(?![\s-]?sa)|creative commons attribution/i,
    license: "CC-BY-4.0",
    label: "CC BY notice",
  },
  {
    pattern: /cc0|creative commons zero|public domain dedication/i,
    license: "CC0-1.0",
    label: "CC0 notice",
  },
  {
    pattern: /non[- ]?commercial|cc[\s-]?by[\s-]?nc|\bNC\b/i,
    license: "PROPRIETARY",
    label: "Non-commercial restriction",
  },
  {
    pattern:
      /all rights reserved|proprietary|no redistribution|do not redistribute/i,
    license: "PROPRIETARY",
    label: "Reserved-rights notice",
  },
  {
    pattern: /\bGPL\b|\bLGPL\b|\bAGPL\b/i,
    license: "PROPRIETARY",
    label: "Copyleft notice",
  },
];

export function extractEmbeddedLicenseNotices(
  forms: { where: string; text: string }[],
): { notices: string[]; detected: LicenseId[] } {
  const notices: string[] = [];
  const detected: LicenseId[] = [];
  for (const form of forms) {
    const clean = form.text.replace(/\s+/g, " ").trim();
    if (!clean || clean.length > 500) continue;
    for (const candidate of LICENSE_PATTERNS) {
      if (candidate.pattern.test(clean)) {
        notices.push(
          `${form.where}: ${candidate.label} — "${clean.slice(0, 180)}"`,
        );
        if (!detected.includes(candidate.license))
          detected.push(candidate.license);
        break;
      }
    }
  }
  return { notices, detected };
}

export function detectLicenseConflicts(
  declared: LicenseId,
  embeddedNotices: { where: string; text: string }[],
): string[] {
  const { notices, detected } = extractEmbeddedLicenseNotices(embeddedNotices);
  if (!notices.length) return [];
  const declaredRule = LICENSE_RULES[declared];
  const conflicts: string[] = [];
  for (const found of detected) {
    if (found === declared) continue;
    // CC BY-SA is a superset restriction relative to CC BY: an embedded BY-SA
    // notice conflicts with a source-page CC BY declaration.
    if (
      (declared === "CC-BY-4.0" || declared === "CC-BY-3.0") &&
      (found === "CC-BY-SA-4.0" || found === "CC-BY-SA-3.0")
    ) {
      conflicts.push(
        `Source metadata declares ${LICENSE_RULES[declared].label}, but the file contains ${notices.find((n) => n.includes("Share")) ?? found}.`,
      );
    } else if (
      declaredRule.autoApprove &&
      found !== "CC0-1.0" &&
      found !== "CC-BY-4.0" &&
      found !== "CC-BY-3.0"
    ) {
      // CC0 files may legitimately reference CC BY artwork; flag for review.
      conflicts.push(
        `Source metadata declares ${LICENSE_RULES[declared].label}, but the file contains a conflicting ${found} notice.`,
      );
    } else if (found !== declared) {
      conflicts.push(
        `Source metadata declares ${LICENSE_RULES[declared].label}, but the file references ${notices.find((n) => !n.includes("Share")) ?? found}.`,
      );
    }
  }
  return [...new Set(conflicts)];
}

export function buildAttribution(input: {
  author: string;
  authorEvidence: string;
  sourceTitle: string;
  sourceUrl: string;
  license: LicenseId;
  licenseUrl?: string;
  modified: boolean;
}): Attribution {
  const rule = LICENSE_RULES[input.license];
  const url = input.licenseUrl ?? rule.url;
  const requirement = rule.shareAlike
    ? "credit-and-share-alike"
    : rule.attribution
      ? "credit"
      : "none";
  const parts = [
    `"${input.sourceTitle}" by ${input.author || "unknown author"} (${input.sourceUrl})`,
    `licensed under ${rule.label} (${url})`,
  ];
  if (input.modified)
    parts.push("converted and adapted for the Utilora template editor");
  return {
    author: input.author,
    authorEvidence: input.authorEvidence,
    sourceTitle: input.sourceTitle,
    sourceUrl: input.sourceUrl,
    license: input.license,
    licenseUrl: url,
    requirement,
    text: parts.join("; ") + ".",
  };
}

export function licenseEvidenceComplete(
  evidence: LicenseEvidence,
  license: LicenseId,
): boolean {
  return Boolean(
    evidence.sourceUrl &&
    evidence.sourceField &&
    evidence.sourceValue &&
    evidence.verifiedAt &&
    LICENSE_RULES[license] !== undefined &&
    !evidence.conflicts.length,
  );
}
