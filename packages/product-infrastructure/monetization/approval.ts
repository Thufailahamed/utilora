export type ApprovalStatus = "satisfied" | "manual" | "blocker";

export type ApprovalChecklistItem = {
  id: string;
  category:
    | "content"
    | "site-structure"
    | "legal-privacy"
    | "consent"
    | "technical"
    | "account";
  title: string;
  requirement: string;
  status: ApprovalStatus;
  evidence: string;
  officialReference: string;
  requiredAction: string;
};

export type ApprovalAuditFacts = {
  publishedTools: number;
  liveCategories: number;
  blogPosts: number;
  helpArticles: number;
  seoErrors: number;
  publicationNotReady: number;
  hasAboutPage: boolean;
  hasContactPage: boolean;
  hasPrivacyPage: boolean;
  hasTermsPage: boolean;
  hasCookiePage: boolean;
  hasPrivacyChoicesPage: boolean;
  hasFaqPage: boolean;
  legalDraftReviewed: boolean;
  certifiedCmpConfigured: boolean;
  consentModeConfigured: boolean;
  publisherConfigured: boolean;
  adsTxtRouteReady: boolean;
  ownershipVerificationReady: boolean;
  accountApproved: boolean;
  manualLinkCrawlComplete: boolean;
  contentRightsReviewed: boolean;
  mobileQaComplete: boolean;
  adsEnabled: boolean;
};

export const APPROVAL_REFERENCES = {
  eligibility: "https://support.google.com/adsense/answer/9724",
  programPolicies: "https://support.google.com/adsense/answer/48182",
  publisherPolicies: "https://support.google.com/adsense/answer/9335564",
  siteApproval: "https://support.google.com/adsense/answer/7584263",
  siteOwnership: "https://support.google.com/adsense/answer/91205",
  privacyMessaging: "https://support.google.com/adsense/answer/10961068",
  cmpRequirement: "https://support.google.com/adsense/answer/13554116",
  adsTxt: "https://support.google.com/adsense/answer/12171612",
  autoAds: "https://support.google.com/adsense/answer/9305577",
  betterAds: "https://betterads.org/standards/",
} as const;

/**
 * Builds a deterministic, honest readiness checklist. Repository facts can be
 * marked satisfied automatically; legal, account and policy checks stay
 * explicitly manual. This does not and cannot guarantee AdSense approval.
 */
export function buildAdsenseApprovalChecklist(
  facts: ApprovalAuditFacts,
): ApprovalChecklistItem[] {
  const item = (
    id: string,
    category: ApprovalChecklistItem["category"],
    title: string,
    requirement: string,
    status: ApprovalStatus,
    evidence: string,
    officialReference: string,
    requiredAction: string,
  ): ApprovalChecklistItem => ({
    id,
    category,
    title,
    requirement,
    status,
    evidence,
    officialReference,
    requiredAction,
  });

  return [
    item(
      "original-content",
      "content",
      "Original and useful content",
      "The site has its own unique, high-quality content that attracts an audience.",
      facts.publishedTools > 0 && facts.blogPosts >= 3
        ? "satisfied"
        : "blocker",
      `${facts.publishedTools} validated tools, ${facts.liveCategories} live categories, ${facts.blogPosts} blog posts and ${facts.helpArticles} help articles are present in source.`,
      APPROVAL_REFERENCES.eligibility,
      "Continue publishing genuinely useful guides and tool explanations; avoid thin or duplicated pages.",
    ),
    item(
      "functional-tools",
      "content",
      "Functional tools and explanatory content",
      "Tool pages should work and provide real explanations, examples, FAQs and limitations.",
      facts.publishedTools > 0 && facts.publicationNotReady === 0
        ? "satisfied"
        : "blocker",
      `${facts.publishedTools} published tools; ${facts.publicationNotReady} fail publication invariants. Each tool page includes how-to steps, examples, FAQs, limitations and privacy notes.`,
      APPROVAL_REFERENCES.eligibility,
      "Run registry validation and the all-tool layout sweep before submitting for review.",
    ),
    item(
      "site-navigation",
      "site-structure",
      "Clear navigation and discoverability",
      "Visitors can find tools, categories, help content, legal pages and contact routes.",
      facts.hasAboutPage &&
        facts.hasContactPage &&
        facts.hasFaqPage &&
        facts.publishedTools > 0
        ? "satisfied"
        : "blocker",
      "Header, footer, category hubs, subcategory routes, search, help, FAQ, about and contact routes are implemented.",
      APPROVAL_REFERENCES.siteApproval,
      "Review the rendered mobile and desktop menus after any navigation change.",
    ),
    item(
      "trust-pages",
      "site-structure",
      "About, contact, privacy, terms and cookie pages",
      "Public pages explain who runs the site, how to make contact and how data is handled.",
      facts.hasAboutPage &&
        facts.hasContactPage &&
        facts.hasPrivacyPage &&
        facts.hasTermsPage &&
        facts.hasCookiePage &&
        facts.hasPrivacyChoicesPage
        ? "satisfied"
        : "blocker",
      `About ${facts.hasAboutPage ? "present" : "missing"}, contact ${facts.hasContactPage ? "present" : "missing"}, privacy ${facts.hasPrivacyPage ? "present" : "missing"}, terms ${facts.hasTermsPage ? "present" : "missing"}, cookies ${facts.hasCookiePage ? "present" : "missing"}, privacy choices ${facts.hasPrivacyChoicesPage ? "present" : "missing"}.`,
      APPROVAL_REFERENCES.siteOwnership,
      "Publish finalized legal pages and a working contact method before applying.",
    ),
    item(
      "legal-review",
      "legal-privacy",
      "Legal review and accurate policies",
      "Privacy, cookie and terms drafts must be reviewed by qualified counsel and match the final live configuration.",
      facts.legalDraftReviewed ? "satisfied" : "manual",
      "Repository legal pages are clearly labelled drafts and are not legal advice.",
      APPROVAL_REFERENCES.publisherPolicies,
      "Complete legal review, update effective dates and replace draft labels only after approval.",
    ),
    item(
      "mobile-responsiveness",
      "site-structure",
      "Mobile responsiveness and usability",
      "The site must be usable on phones and tablets without intrusive layouts.",
      facts.mobileQaComplete ? "satisfied" : "manual",
      "Responsive CSS, 44px targets, reduced-motion support and Playwright desktop/mobile coverage exist; physical device review remains manual.",
      APPROVAL_REFERENCES.betterAds,
      "Verify on real iOS/Android devices and confirm no horizontal overflow or accidental taps near ads.",
    ),
    item(
      "metadata",
      "technical",
      "Accurate metadata and canonical URLs",
      "Indexed pages have unique titles, descriptions, canonical URLs and structured data.",
      facts.seoErrors === 0 && facts.publishedTools > 0
        ? "satisfied"
        : "blocker",
      `${facts.seoErrors} SEO audit errors across registry routes in the admin audit.`,
      APPROVAL_REFERENCES.siteApproval,
      "Re-run the admin SEO audit after adding or editing public routes.",
    ),
    item(
      "no-broken-links",
      "technical",
      "No broken links or unfinished public pages",
      "Navigation, legal links and footer links resolve without dead ends or placeholder content.",
      facts.manualLinkCrawlComplete ? "satisfied" : "manual",
      "Existing Playwright tests include representative internal-link checks; a full crawl must be run against the production domain.",
      APPROVAL_REFERENCES.siteApproval,
      "Run a full link crawl against the final production URL and fix every 4xx/5xx public link.",
    ),
    item(
      "content-licensing",
      "legal-privacy",
      "Content licensing and prohibited content review",
      "All content, images and fonts are owned or properly licensed; no prohibited or misleading content is shown.",
      facts.contentRightsReviewed ? "satisfied" : "manual",
      "Fonts, engines and asset notices are documented in repository docs; a final rights audit is an operator/legal task.",
      APPROVAL_REFERENCES.programPolicies,
      "Confirm licenses for every asset/tool library and remove prohibited, deceptive or low-value content.",
    ),
    item(
      "consent-cmp",
      "consent",
      "Certified CMP for EEA/UK/Switzerland",
      "Google requires a certified CMP integrated with IAB TCF when serving ads in the EEA, UK and Switzerland.",
      facts.certifiedCmpConfigured ? "satisfied" : "manual",
      facts.certifiedCmpConfigured
        ? "An external CMP script URL is configured; verify TCF/Consent Mode signals in production."
        : "Only the built-in consent UI is configured. It is not a Google-certified CMP and is not sufficient for EEA/UK/Swiss ad serving.",
      APPROVAL_REFERENCES.cmpRequirement,
      "Configure a Google-certified CMP (Google Privacy & messaging or a TCF-certified partner) before enabling ads in those regions.",
    ),
    item(
      "consent-mode",
      "consent",
      "Google Consent Mode v2 signals",
      "Consent defaults must be denied before ad scripts load and updated from the visitor's choices.",
      facts.consentModeConfigured ? "satisfied" : "blocker",
      "The centralized loader sets consent default denied before loading AdSense and updates signals from the consent manager.",
      APPROVAL_REFERENCES.privacyMessaging,
      "Test accepted, rejected and withdrawn states with browser devtools before launch.",
    ),
    item(
      "ads-txt",
      "technical",
      "Authorized ads.txt",
      "Only an authorized publisher ID is published in /ads.txt; unconfigured builds return 404.",
      facts.publisherConfigured && facts.adsTxtRouteReady
        ? "satisfied"
        : "manual",
      facts.publisherConfigured
        ? "A valid publisher ID is configured; /ads.txt emits the Google DIRECT seller record."
        : "No publisher ID is configured yet, so /ads.txt intentionally returns 404.",
      APPROVAL_REFERENCES.adsTxt,
      "After approval, add the publisher ID provided by AdSense and confirm /ads.txt matches it exactly.",
    ),
    item(
      "ownership-verification",
      "account",
      "Website ownership verification readiness",
      "The operator must be able to verify site ownership through AdSense ad code, ads.txt or a meta tag.",
      facts.ownershipVerificationReady ? "satisfied" : "manual",
      "Root layout supports AdSense script inclusion, /ads.txt is dynamic, and metadata can add a verification tag after the account provides it.",
      APPROVAL_REFERENCES.siteOwnership,
      "Add the exact verification method provided by AdSense for the production site.",
    ),
    item(
      "account-approval",
      "account",
      "AdSense account and site approval",
      "Live ads may only run after the publisher account is approved, policies are reviewed and activation is explicitly authorized.",
      facts.accountApproved && facts.adsEnabled ? "satisfied" : "manual",
      facts.accountApproved
        ? "Operator marked the account approved."
        : "No AdSense account approval or production publisher credentials exist in this repository.",
      APPROVAL_REFERENCES.siteApproval,
      "Apply in AdSense, complete review, add credentials via server-side secrets and enable ads only after written authorization.",
    ),
    item(
      "auto-ads-formats",
      "technical",
      "Intrusive Auto ads formats disabled by default",
      "Vignette, anchor and side-rail overlays should stay off unless explicitly evaluated and enabled by the operator.",
      "satisfied",
      "Auto ads are disabled by default; vignette, anchor, side rail, multiplex and ad-intents flags default to false. Manual placements are separately controlled.",
      APPROVAL_REFERENCES.autoAds,
      "If enabling overlay formats later, re-test Core Web Vitals, mobile UX and Better Ads Standards compliance.",
    ),
  ];
}

export function approvalSummary(items: ApprovalChecklistItem[]) {
  return {
    total: items.length,
    satisfied: items.filter((item) => item.status === "satisfied").length,
    manual: items.filter((item) => item.status === "manual").length,
    blockers: items.filter((item) => item.status === "blocker").length,
    guaranteedApproval: false as const,
  };
}
