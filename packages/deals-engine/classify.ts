import type { DealType, RawOffer } from "./types.ts";

const RULES: [RegExp, string][] = [
  [
    /\b(gpt|llm|chatbot|generative ai|machine learning|artificial intelligence|copilot|ai (tool|credits|agents?|assistant|model))\b/i,
    "ai",
  ],
  [/\b(web hosting|domain name|dns|vps|wordpress hosting)\b/i, "hosting"],
  [
    /\b(aws|azure|google cloud|cloud credits|serverless|kubernetes)\b/i,
    "cloud",
  ],
  [
    /\b(api|sdk|developer|devops|github|gitlab|ide|programming|database|ci\/cd|open source)\b/i,
    "developer",
  ],
  [/\b(font|icon|mockup|figma|illustration|vector|ui kit|design)\b/i, "design"],
  [
    /\b(course|certificat|lesson|tutorial|bootcamp|learning path|training)\b/i,
    "courses",
  ],
  [/\b(ebook|textbook|novel|audiobook|book)\b/i, "books"],
  [/\b(game|dlc|steam|xbox|playstation|nintendo|loot)\b/i, "gaming"],
  [
    /\b(laptop|headphones|phone|tablet|monitor|camera|tv|ssd)\b/i,
    "electronics",
  ],
  [/\b(android app|ios app|mobile app)\b/i, "mobile-apps"],
  [/\b(shoes|clothing|fashion|dress|jacket|sneakers)\b/i, "fashion"],
  [/\b(hotel|flight|travel|airline|train ticket)\b/i, "travel"],
  [/\b(restaurant|coffee|pizza|meal|grocer|food)\b/i, "food"],
  [/\b(furniture|garden|kitchen|mattress|home decor)\b/i, "home-garden"],
  [/\b(gym|fitness|workout|vitamin|yoga)\b/i, "health"],
  [/\b(makeup|skincare|beauty|perfume)\b/i, "beauty"],
  [/\b(music|movie|streaming|podcast|video on demand)\b/i, "entertainment"],
  [/\b(crm|invoice|accounting|payroll|marketing)\b/i, "business"],
  [
    /\b(notes|calendar|to-?do|password manager|productivity)\b/i,
    "productivity",
  ],
  [/\b(software|app|saas|licen[cs]e|plugin)\b/i, "software"],
];
export function classifyCategory(o: RawOffer) {
  if (o.category) return o.category;
  const text = `${o.title} ${o.summary ?? ""} ${(o.tags ?? []).join(" ")}`;
  return RULES.find(([pattern]) => pattern.test(text))?.[1] ?? "other";
}
/** The declared type wins. A trial is never upgraded to "free". */
export function classifyType(o: RawOffer): DealType {
  if (o.type) return o.type;
  const text = `${o.title} ${o.summary ?? ""}`;
  if (/\b(free trial|trial period|days? free|months? free)\b/i.test(text))
    return "free_trial";
  if (/\bcash ?back\b/i.test(text)) return "cashback";
  if (/\blifetime (deal|access|licen[cs]e)\b/i.test(text)) return "lifetime";
  if (o.coupon) return "coupon";
  if (/\b(giveaway|sweepstake|prize draw)\b/i.test(text)) return "giveaway";
  if (/\bbundle\b/i.test(text)) return "bundle";
  if (o.price !== null && o.price !== undefined && Number(o.price) === 0) {
    if (o.category === "gaming") return "free_game";
    if (o.category === "courses") return "free_course";
    return "free_product";
  }
  if (o.student) return "student";
  if (o.startup) return "startup";
  if (o.discountPct) return "percentage";
  if (o.originalPrice && o.price) return "fixed";
  return "limited_promotion";
}
export const FREE_TYPES: DealType[] = [
  "free_product",
  "free_course",
  "free_game",
  "giveaway",
];
/** Genuinely free: costs nothing, and is neither a trial nor tied to a purchase. */
export function isGenuinelyFree(type: DealType, priceMinor: number | null) {
  return FREE_TYPES.includes(type) && (priceMinor === 0 || priceMinor === null);
}
