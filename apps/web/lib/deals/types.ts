/** Shapes returned by the deals API (apps/api/deals). */
export interface DealCard {
  id: string;
  slug: string;
  title: string;
  summary: string;
  type: string;
  type_name: string;
  merchant: string;
  merchant_slug: string;
  category: string;
  category_id: string;
  icon: string;
  tone: string;
  image: number;
  original_minor: number | null;
  price_minor: number | null;
  currency: string | null;
  price_usd: number | null;
  discount_pct: number | null;
  expires: number | null;
  discovered: number;
  last_verified: number | null;
  verification: string;
  state: string;
  score: number;
  saves: number;
  votes_up: number;
  votes_down: number;
  is_free: number;
  availability: string;
  countries: string | null;
  student: number;
  startup: number;
  permanent: number | null;
  card_required: number | null;
  subscription_required: number | null;
  coupon: string | null;
  featured: number;
  source: string;
  campaign?: string;
}
export interface Listing {
  items: DealCard[];
  total: number;
  page: number;
  size: number;
  corrected?: string | null;
  sponsored?: DealCard[];
}
export interface Category {
  id: string;
  slug: string;
  name: string;
  parent: string | null;
  description: string;
  icon: string;
  tone: string;
  deals: number;
}
export interface Store {
  slug: string;
  name: string;
  url: string | null;
  description: string;
  claimed: number;
  deals: number;
  top: number | null;
}
export interface Collection {
  slug: string;
  name: string;
  description: string;
  deals: number;
}
export interface Section {
  id: string;
  title: string;
  note: string;
  layout: "feature" | "grid" | "rail" | "list" | "stores" | "collections";
  href: string | null;
  items?: DealCard[];
  stores?: Store[];
  collections?: Collection[];
}
export interface Home {
  sections: Section[];
  stats: {
    deals: number;
    free: number;
    stores: number;
    checked: number | null;
  };
  categories: Category[];
  trending: string[];
  sponsored: DealCard[];
}
export interface ProductOffer {
  id: string;
  slug: string;
  merchant: string;
  merchant_slug: string;
  price_minor: number;
  original_minor: number | null;
  currency: string;
  last_seen: number;
}
export interface PricePoint {
  day: number;
  currency: string;
  kind: string;
  price_minor: number;
}
export interface DealDetail extends DealCard {
  body: string;
  image_rights: string | null;
  price_evidence: string | null;
  url: string;
  source_url: string | null;
  starts: number | null;
  updated: number;
  state_reason: string | null;
  auto_renews: number | null;
  eligibility: string | null;
  subscription_note: string | null;
  shipping: string | null;
  redemption: string | null;
  terms: string | null;
  seo_title: string | null;
  seo_description: string | null;
  discount_minor: number | null;
  merchant_url: string | null;
  source_id: string;
  source_home: string | null;
  attribution: string | null;
  brand: string | null;
  product_slug: string | null;
  product_ref: string | null;
}
export interface DealPage {
  deal: DealDetail;
  coupons: {
    code: string;
    note: string | null;
    working: number;
    broken: number;
    last_reported: number | null;
  }[];
  excluded: string[];
  tags: string[];
  checks: {
    method: string;
    outcome: string;
    evidence: string;
    url: string | null;
    created: number;
  }[];
  comments: {
    id: string;
    text: string;
    helpful: number;
    created: number;
    nickname: string;
  }[];
  offers: ProductOffer[];
  prices: PricePoint[];
  related: DealCard[];
  store: DealCard[];
  alternatives: DealCard[];
  affiliate: boolean;
  now: number;
}
export interface Rate {
  currency: string;
  per_usd: number;
  as_of: string;
  provider: string;
}
export interface Config {
  rates: Rate[];
  email: boolean;
  turnstile: string | null;
}
export interface Me {
  nickname: string;
  country: string | null;
  frequency: "instant" | "daily" | "weekly" | "off";
  maxPerDay: number;
  keepHistory: boolean;
  email: string | null;
  emailConfirmed: boolean;
  reputation: number;
  role: "administrator" | "editor" | "moderator" | null;
  suspended: boolean;
  saved: string[];
  unread: number;
  follows: { kind: string; target: string }[];
  merchant: boolean;
}
