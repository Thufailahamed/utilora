/** Platform-neutral contracts of Utilora Deals. `null` always means "not known". */
export const DEAL_TYPE_IDS = [
  "percentage",
  "fixed",
  "coupon",
  "free_product",
  "free_trial",
  "freemium",
  "free_with_purchase",
  "cashback",
  "lifetime",
  "subscription_discount",
  "student",
  "startup",
  "free_course",
  "free_game",
  "giveaway",
  "bundle",
  "limited_promotion",
] as const;
export type DealType = (typeof DEAL_TYPE_IDS)[number];

export const VERIFICATIONS = [
  "merchant_confirmed",
  "source_checked",
  "community_confirmed",
  "pending",
  "reported_invalid",
  "expired",
  "rejected",
] as const;
export type Verification = (typeof VERIFICATIONS)[number];
export type DealState =
  "review" | "published" | "expired" | "rejected" | "disabled";
export type Availability = "global" | "countries" | "unknown";

/** What an adapter hands to the pipeline: facts only, nothing guessed. */
export interface RawOffer {
  externalId: string;
  title: string;
  merchant: { name: string; url?: string | null };
  brand?: string | null;
  url: string;
  sourceUrl?: string | null;
  summary?: string | null;
  body?: string | null;
  type?: DealType | null;
  category?: string | null;
  categories?: string[];
  tags?: string[];
  image?: string | null;
  imageRights?: string | null;
  /** Decimal strings or numbers in major units. */
  price?: string | number | null;
  originalPrice?: string | number | null;
  currency?: string | null;
  discountPct?: number | null;
  priceEvidence?: string | null;
  coupon?: string | null;
  couponNote?: string | null;
  countries?: string[];
  excludedCountries?: string[];
  availability?: Availability;
  starts?: number | null;
  expires?: number | null;
  permanent?: boolean | null;
  cardRequired?: boolean | null;
  subscriptionRequired?: boolean | null;
  autoRenews?: boolean | null;
  student?: boolean;
  startup?: boolean;
  eligibility?: string | null;
  subscriptionNote?: string | null;
  shipping?: string | null;
  redemption?: string | null;
  terms?: string | null;
  /** Groups the same product sold by several merchants. */
  product?: { ref: string; name: string; reportedLow?: number | null } | null;
  /** 0–1, as reported by the source; only used to order otherwise equal offers. */
  popularity?: number | null;
  /** What was actually checked, in words, with the page it was checked on. */
  evidence: { method: string; text: string; url?: string | null };
  verification?: "merchant_confirmed" | "source_checked" | "pending";
  /** Untrusted input always waits for a person. */
  needsReview?: boolean;
}

export interface SourceRow {
  id: string;
  name: string;
  adapter: string;
  trust: number;
  affiliate_allowed: number;
  ttl_hours: number | null;
  max_pages: number;
  pause_ms: number;
  config: string;
}

export interface AdapterContext {
  fetch: (url: string, init?: SafeFetchInit) => Promise<SafeResponse>;
  config: Record<string, unknown>;
  secrets: Record<string, string | undefined>;
  cursor: string | null;
  now: number;
}
export interface SafeFetchInit {
  headers?: Record<string, string>;
  maxBytes?: number;
  timeoutMs?: number;
  method?: "GET" | "HEAD";
}
export interface SafeResponse {
  status: number;
  url: string;
  headers: Headers;
  redirects: string[];
  text: string;
}
export interface AdapterPage {
  offers: RawOffer[];
  /** `null` when the source is finished. */
  cursor: string | null;
  /** `review` sends an already listed offer back to a person. */
  skipped?: { externalId: string; reason: string; review?: boolean }[];
}
export type Adapter = (ctx: AdapterContext) => Promise<AdapterPage>;
