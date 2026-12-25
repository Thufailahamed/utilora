import { DEAL_TYPE_IDS, type DealType } from "./types.ts";

export const TYPE_NAMES: Record<DealType, string> = {
  percentage: "Percentage off",
  fixed: "Money off",
  coupon: "Coupon code",
  free_product: "Free",
  free_trial: "Free trial",
  freemium: "Free plan",
  free_with_purchase: "Free with purchase",
  cashback: "Cashback",
  lifetime: "Lifetime deal",
  subscription_discount: "Subscription offer",
  student: "Student offer",
  startup: "Startup offer",
  free_course: "Free course",
  free_game: "Free game",
  giveaway: "Giveaway",
  bundle: "Bundle",
  limited_promotion: "Limited promotion",
};
export const TYPES = DEAL_TYPE_IDS.map((id) => ({ id, name: TYPE_NAMES[id] }));

export interface CategorySeed {
  id: string;
  name: string;
  icon: string;
  tone: string;
  description: string;
  parent?: string;
}
const c = (
  id: string,
  name: string,
  icon: string,
  tone: string,
  description: string,
  parent?: string,
): CategorySeed => ({ id, name, icon, tone, description, parent });
/** Tones are the category tones already used by the tool catalogue. */
export const CATEGORIES: CategorySeed[] = [
  c(
    "gaming",
    "Gaming",
    "gamepad",
    "#8656f5",
    "Free games, game sales and add-ons for PC, console and mobile.",
  ),
  c(
    "pc-games",
    "PC game sales",
    "monitor",
    "#8656f5",
    "Discounted PC games from stores tracked by CheapShark.",
    "gaming",
  ),
  c(
    "indie-games",
    "Indie games",
    "sparkles",
    "#8656f5",
    "Sales and free games from independent makers on itch.io.",
    "gaming",
  ),
  c(
    "game-add-ons",
    "Game add-ons",
    "gift",
    "#8656f5",
    "Free DLC, in-game items and early access keys.",
    "gaming",
  ),
  c(
    "courses",
    "Free online courses",
    "graduation",
    "#06a8dc",
    "Courses and learning paths that cost nothing to follow.",
  ),
  c(
    "ai-courses",
    "AI and data courses",
    "brain",
    "#06a8dc",
    "Free training in artificial intelligence, machine learning and data.",
    "courses",
  ),
  c(
    "cloud-courses",
    "Cloud and IT courses",
    "cloud",
    "#06a8dc",
    "Free training in cloud platforms, networking and system administration.",
    "courses",
  ),
  c(
    "security-courses",
    "Security courses",
    "shield",
    "#06a8dc",
    "Free training in security, identity and compliance.",
    "courses",
  ),
  c(
    "business-courses",
    "Business app courses",
    "briefcase",
    "#06a8dc",
    "Free training in business apps, automation and productivity.",
    "courses",
  ),
  c(
    "coding-courses",
    "Programming courses",
    "code",
    "#06a8dc",
    "Free training in programming and app development.",
    "courses",
  ),
  c(
    "books",
    "Books",
    "book",
    "#ff6937",
    "Open textbooks, public-domain ebooks and audiobooks.",
  ),
  c(
    "textbooks",
    "Open textbooks",
    "library",
    "#ff6937",
    "Textbooks that may be read, downloaded and shared under an open licence.",
    "books",
  ),
  c(
    "classics",
    "Classic ebooks",
    "book",
    "#ff6937",
    "Ebooks in the public domain in the United States.",
    "books",
  ),
  c(
    "ai",
    "AI tools",
    "brain",
    "#8656f5",
    "Free plans, credits and discounts for AI products.",
  ),
  c(
    "developer",
    "Developer tools",
    "code",
    "#425bff",
    "Editors, databases, monitoring and hosting tools for developers.",
  ),
  c(
    "cloud",
    "Cloud services",
    "cloud",
    "#425bff",
    "Credits, trials and always-free cloud services.",
  ),
  c(
    "hosting",
    "Hosting and domains",
    "server",
    "#425bff",
    "Web hosting, certificates, domains and site builders.",
  ),
  c(
    "software",
    "Software and SaaS",
    "app",
    "#0eac81",
    "Desktop and online software offers.",
  ),
  c(
    "productivity",
    "Productivity",
    "check",
    "#0eac81",
    "Notes, tasks, email and team tools.",
  ),
  c(
    "business",
    "Business",
    "briefcase",
    "#0eac81",
    "Tools and offers for running a business.",
  ),
  c(
    "design",
    "Design and creative",
    "palette",
    "#ec4799",
    "Design apps, photos, icons and illustration.",
  ),
  c(
    "students",
    "Student discounts",
    "student",
    "#ff6937",
    "Offers for people in education. Proof is usually needed.",
  ),
  c(
    "startups",
    "Startup programmes",
    "rocket",
    "#ff6937",
    "Credits and discounts for young companies.",
  ),
  c(
    "education",
    "Education and certification",
    "graduation",
    "#06a8dc",
    "Study tools and certification offers.",
  ),
  c(
    "entertainment",
    "Entertainment",
    "music",
    "#ec4799",
    "Music, video and streaming offers.",
  ),
  c(
    "freebies",
    "Freebies",
    "gift",
    "#0eac81",
    "Everything here costs nothing. Trials are kept out.",
  ),
  c(
    "giveaways",
    "Giveaways",
    "ticket",
    "#ec4799",
    "Keys and prizes with limited numbers.",
  ),
  c(
    "electronics",
    "Electronics",
    "laptop",
    "#425bff",
    "Laptops, phones and accessories.",
  ),
  c(
    "mobile-apps",
    "Mobile apps",
    "phone",
    "#425bff",
    "Apps and games for phones and tablets.",
  ),
  c(
    "travel",
    "Travel",
    "plane",
    "#06a8dc",
    "Trains, trips and places to visit.",
  ),
  c(
    "food",
    "Food and restaurants",
    "food",
    "#ff6937",
    "Restaurant rewards and food offers.",
  ),
  c(
    "fashion",
    "Fashion",
    "shirt",
    "#ec4799",
    "Clothing, shoes and accessories.",
  ),
  c(
    "home-garden",
    "Home and garden",
    "home",
    "#0eac81",
    "Furniture, kitchen and garden offers.",
  ),
  c(
    "health",
    "Health and fitness",
    "heart",
    "#da4b7d",
    "Fitness, wellbeing and health offers.",
  ),
  c(
    "beauty",
    "Beauty",
    "sparkles",
    "#ec4799",
    "Beauty and personal care offers.",
  ),
  c("other", "Other", "tag", "#565866", "Offers that fit nowhere else."),
];

export const COUNTRIES: [code: string, name: string, currency: string][] =
  "US|United States|USD;GB|United Kingdom|GBP;CA|Canada|CAD;AU|Australia|AUD;IN|India|INR;LK|Sri Lanka|LKR;DE|Germany|EUR;FR|France|EUR;ES|Spain|EUR;IT|Italy|EUR;NL|Netherlands|EUR;IE|Ireland|EUR;PT|Portugal|EUR;BE|Belgium|EUR;AT|Austria|EUR;FI|Finland|EUR;GR|Greece|EUR;SE|Sweden|SEK;NO|Norway|NOK;DK|Denmark|DKK;CH|Switzerland|CHF;PL|Poland|PLN;CZ|Czechia|CZK;RO|Romania|RON;HU|Hungary|HUF;TR|Türkiye|TRY;NZ|New Zealand|NZD;SG|Singapore|SGD;MY|Malaysia|MYR;ID|Indonesia|IDR;PH|Philippines|PHP;TH|Thailand|THB;VN|Vietnam|VND;JP|Japan|JPY;KR|South Korea|KRW;HK|Hong Kong|HKD;TW|Taiwan|TWD;AE|United Arab Emirates|AED;SA|Saudi Arabia|SAR;QA|Qatar|QAR;KW|Kuwait|KWD;IL|Israel|ILS;EG|Egypt|EGP;ZA|South Africa|ZAR;NG|Nigeria|NGN;KE|Kenya|KES;PK|Pakistan|PKR;BD|Bangladesh|BDT;NP|Nepal|NPR;BR|Brazil|BRL;MX|Mexico|MXN;AR|Argentina|ARS;CL|Chile|CLP;CO|Colombia|COP;UA|Ukraine|UAH"
    .split(";")
    .map((row) => row.split("|") as [string, string, string]);

export type SortId =
  "trending" | "latest" | "discount" | "price" | "ending" | "saved" | "score";
export const SORTS: { id: SortId; name: string }[] = [
  { id: "trending", name: "Trending" },
  { id: "latest", name: "Latest" },
  { id: "discount", name: "Highest discount" },
  { id: "price", name: "Lowest price" },
  { id: "ending", name: "Ending soon" },
  { id: "saved", name: "Most saved" },
  { id: "score", name: "Highest score" },
];

/** Filters shared by listings, sections and collections. */
export interface DealFilter {
  category?: string;
  merchant?: string;
  type?: string;
  country?: string;
  /** Leaves out offers whose availability is not known. */
  confirmed?: boolean;
  free?: boolean;
  student?: boolean;
  startup?: boolean;
  noCard?: boolean;
  noSubscription?: boolean;
  permanent?: boolean;
  limited?: boolean;
  verified?: boolean;
  coupon?: boolean;
  tag?: string;
  min?: number;
  max?: number;
  minDiscount?: number;
  maxDiscount?: number;
  /** Days until the end date, at most. */
  endsIn?: number;
  /** Days since it was found, at most. */
  addedIn?: number;
  minSaves?: number;
  sort?: SortId;
}
export interface SectionSeed {
  id: string;
  title: string;
  note: string;
  layout: "feature" | "grid" | "rail" | "list" | "stores" | "collections";
  query: DealFilter;
  href?: string;
  size: number;
}
const s = (
  id: string,
  title: string,
  note: string,
  layout: SectionSeed["layout"],
  query: DealFilter,
  href: string | undefined,
  size: number,
): SectionSeed => ({ id, title, note, layout, query, href, size });
export const SECTIONS: SectionSeed[] = [
  s(
    "featured",
    "Featured",
    "The strongest checked offers right now. Never paid.",
    "feature",
    { sort: "score" },
    undefined,
    6,
  ),
  s(
    "free-games",
    "Free games this week",
    "Yours to keep once claimed, unless the page says otherwise.",
    "rail",
    { type: "free_game", limited: true, sort: "ending" },
    "/deals/browse?type=free_game",
    8,
  ),
  s(
    "trending",
    "Trending now",
    "Ranked by score and recent activity.",
    "grid",
    { sort: "trending" },
    "/deals/browse?sort=trending",
    8,
  ),
  s(
    "ending",
    "Ending soon",
    "Real end dates from the source.",
    "list",
    { endsIn: 7, sort: "ending" },
    "/deals/browse?sort=ending&endsIn=7",
    6,
  ),
  s(
    "free",
    "Completely free",
    "No trials and no purchase needed.",
    "grid",
    { free: true, sort: "trending" },
    "/deals/free",
    8,
  ),
  s(
    "coupons",
    "Coupon codes",
    "Codes with reports from people who tried them.",
    "list",
    { coupon: true, sort: "latest" },
    "/deals/browse?coupon=1",
    6,
  ),
  s(
    "ai",
    "AI tools",
    "Free plans, credits and discounts.",
    "rail",
    { category: "ai", sort: "score" },
    "/deals/category/ai",
    8,
  ),
  s(
    "developer",
    "For developers",
    "Free tiers and credits that say what they include.",
    "grid",
    { category: "developer", sort: "score" },
    "/deals/category/developer",
    8,
  ),
  s(
    "students",
    "Student offers",
    "Proof of enrolment is usually needed.",
    "rail",
    { student: true, sort: "score" },
    "/deals/category/students",
    8,
  ),
  s(
    "startups",
    "Startup programmes",
    "Apply before you pay for cloud services.",
    "grid",
    { startup: true, sort: "score" },
    "/deals/category/startups",
    4,
  ),
  s(
    "courses",
    "Free courses",
    "Learn without a fee or a card.",
    "rail",
    { category: "courses", sort: "score" },
    "/deals/category/courses",
    8,
  ),
  s(
    "latest",
    "Just added",
    "The newest offers, whatever their score.",
    "list",
    { sort: "latest" },
    "/deals/browse?sort=latest",
    8,
  ),
  s("stores", "Popular stores", "", "stores", {}, "/deals/stores", 12),
  s(
    "collections",
    "Collections",
    "",
    "collections",
    {},
    "/deals/collections",
    6,
  ),
];

export interface CollectionSeed {
  slug: string;
  name: string;
  description: string;
  intro: string;
  rules: DealFilter;
}
export const COLLECTIONS: CollectionSeed[] = [
  {
    slug: "free-forever-tools",
    name: "Free forever tools",
    description:
      "Software and services whose own pages say the free plan has no end date.",
    intro:
      "Every offer here states on the maker's own page that it is free without a time limit. Plans still have usage limits, so read what is included before you move your work.",
    rules: { permanent: true, sort: "score" },
  },
  {
    slug: "no-card-needed",
    name: "Free without a credit card",
    description: "Free offers that say no payment card is needed to start.",
    intro:
      "The provider's page says no card is needed. If a sign-up form asks for one, report the offer and we will check it again.",
    rules: { noCard: true, sort: "score" },
  },
  {
    slug: "student-starter-kit",
    name: "Student starter kit",
    description:
      "Design, coding, note-taking and music offers for people in education.",
    intro:
      "Start with the GitHub Student Developer Pack, because it opens offers from many partners with one verification. Most other offers check a school email address or use a service such as SheerID or Student Beans.",
    rules: { student: true, sort: "score" },
  },
  {
    slug: "startup-credits",
    name: "Startup credits",
    description: "Cloud, AI and software programmes for young companies.",
    intro:
      "Apply before you start paying: several programmes are only open to new customers. Read the funding and age limits on each page.",
    rules: { startup: true, sort: "score" },
  },
  {
    slug: "under-five-dollars",
    name: "PC games under $5",
    description: "Discounted PC games that cost less than five US dollars.",
    intro:
      "Prices are in US dollars and come from CheapShark. The store may show another price in your region.",
    rules: { category: "pc-games", max: 5, sort: "discount" },
  },
  {
    slug: "ending-this-week",
    name: "Ending this week",
    description: "Offers with a stated end date in the next seven days.",
    intro:
      "The dates come from the merchant or the source. We show no countdown when the end date is not known.",
    rules: { endsIn: 7, sort: "ending" },
  },
  {
    slug: "open-textbooks",
    name: "Open textbooks for college",
    description:
      "Free textbooks with an open licence, from the Open Textbook Library.",
    intro:
      "These books may be read online or downloaded at no cost. The licence is shown on every page.",
    rules: { category: "textbooks", sort: "score" },
  },
  {
    slug: "learn-ai-free",
    name: "Learn AI for free",
    description:
      "Courses about machine learning, language models and data that cost nothing.",
    intro:
      "Begin with a short introduction such as Elements of AI, then move to a hands-on course.",
    rules: { category: "ai-courses", sort: "score" },
  },
  {
    slug: "open-source-apps",
    name: "Open-source apps worth installing",
    description: "Free desktop software with public source code.",
    intro:
      "Download only from the project's own site, which is where every link here goes.",
    rules: { tag: "open source", sort: "score" },
  },
];

export const DISCLOSURE =
  "Utilora may earn a commission from some links. A labelled link costs you the same, and commission never changes the order of offers.";
