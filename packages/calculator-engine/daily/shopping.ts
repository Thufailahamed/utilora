/**
 * Shopping and consumer comparisons.
 * Every comparison uses prices the user enters; no retailer data is invented.
 */
import { round } from "./types.ts";
import { roundMoney, sumMoney } from "../finance/money.ts";
import type { CurrencyCode } from "../finance/types.ts";

export type PackOption = {
  name: string;
  price: number;
  quantity: number;
  unit: string;
  shipping?: number;
};

export function unitPriceComparison(options: {
  products: readonly PackOption[];
  neededQuantity: number;
  currency?: CurrencyCode;
}): {
  rows: {
    name: string;
    unitPrice: number;
    totalCost: number;
    packs: number;
    effective: number;
  }[];
  best: string;
  worst: string;
  savings: number;
  unit: string;
} {
  if (options.products.length < 2)
    throw new Error("Add at least two products to compare.");
  const currency = options.currency ?? "USD";
  const needed = Math.round(options.neededQuantity);
  if (!(needed > 0)) throw new Error("Needed quantity must be positive.");
  const units = new Set(
    options.products.map((product) => product.unit.trim().toLowerCase()),
  );
  if (units.size !== 1) throw new Error("All products must use the same unit.");
  const rows = options.products.map((product) => {
    if (!product.name.trim()) throw new Error("Every product needs a name.");
    if (!(product.price >= 0)) throw new Error("Prices must not be negative.");
    if (!(product.quantity > 0))
      throw new Error(`“${product.name}” quantity must be positive.`);
    const shipping = product.shipping ?? 0;
    if (!(shipping >= 0)) throw new Error("Shipping must not be negative.");
    const totalCost = roundMoney(product.price + shipping, currency);
    const unitPrice = round(totalCost / product.quantity, 4);
    const packs = Math.ceil(needed / product.quantity);
    return {
      name: product.name,
      unitPrice,
      totalCost,
      packs,
      effective: roundMoney((totalCost / product.quantity) * needed, currency),
    };
  });
  const sorted = [...rows].sort((a, b) => a.unitPrice - b.unitPrice);
  return {
    rows,
    best: sorted[0]!.name,
    worst: sorted[sorted.length - 1]!.name,
    savings: roundMoney(
      sorted[sorted.length - 1]!.effective - sorted[0]!.effective,
      currency,
    ),
    unit: options.products[0]!.unit.trim().toLowerCase(),
  };
}

export function productComparison(options: {
  products: readonly {
    name: string;
    price: number;
    quantity: number;
    quality: number;
    shipping?: number;
  }[];
  currency?: CurrencyCode;
}): {
  rows: { name: string; unitPrice: number; total: number; score: number }[];
  bestValue: string;
  bestQuality: string;
} {
  if (options.products.length < 2)
    throw new Error("Add at least two products.");
  const currency = options.currency ?? "USD";
  const rows = options.products.map((product) => {
    if (!product.name.trim()) throw new Error("Every product needs a name.");
    if (!(product.price >= 0)) throw new Error("Prices must not be negative.");
    if (!(product.quantity > 0))
      throw new Error(`“${product.name}” quantity must be positive.`);
    if (!(product.quality >= 1 && product.quality <= 10))
      throw new Error("Quality must be 1–10.");
    const total = roundMoney(product.price + (product.shipping ?? 0), currency);
    const unitPrice = round(total / product.quantity, 4);
    return {
      name: product.name,
      unitPrice,
      total,
      score: round(product.quality / unitPrice, 4),
    };
  });
  const bestValue = [...rows].sort((a, b) => b.score - a.score)[0]!.name;
  const bestQuality = [...options.products].sort(
    (a, b) => b.quality - a.quality,
  )[0]!.name;
  return { rows, bestValue, bestQuality };
}

export function discountComparison(options: {
  price: number;
  options: readonly { label: string; percentOff: number; flatOff: number }[];
}): {
  rows: {
    label: string;
    finalPrice: number;
    saved: number;
    effectivePct: number;
  }[];
  best: string;
  worstFinal: number;
} {
  if (!(options.price > 0)) throw new Error("Original price must be positive.");
  if (options.options.length === 0)
    throw new Error("Add at least one discount option.");
  const rows = options.options.map((option) => {
    if (!(option.percentOff >= 0 && option.percentOff <= 100))
      throw new Error("Percent off must be 0–100.");
    if (!(option.flatOff >= 0))
      throw new Error("Flat discount must not be negative.");
    const afterPercent = options.price * (1 - option.percentOff / 100);
    const finalPrice = roundMoney(Math.max(0, afterPercent - option.flatOff));
    return {
      label: option.label || `${option.percentOff}% + ${option.flatOff} off`,
      finalPrice,
      saved: roundMoney(options.price - finalPrice),
      effectivePct: round(
        ((options.price - finalPrice) / options.price) * 100,
        1,
      ),
    };
  });
  const sorted = [...rows].sort((a, b) => a.finalPrice - b.finalPrice);
  return {
    rows,
    best: sorted[0]!.label,
    worstFinal: sorted[sorted.length - 1]!.finalPrice,
  };
}

export function bulkSavings(options: {
  regularPrice: number;
  regularQty: number;
  bulkPrice: number;
  bulkQty: number;
  annualUsage: number;
  currency?: CurrencyCode;
}): {
  regularUnit: number;
  bulkUnit: number;
  savingsPerUnit: number;
  annualSavings: number;
  breakEvenMonths: number;
  worthIt: boolean;
} {
  for (const [label, value] of [
    ["Regular price", options.regularPrice],
    ["Bulk price", options.bulkPrice],
  ] as const)
    if (!(value >= 0)) throw new Error(`${label} must not be negative.`);
  if (!(options.regularQty > 0) || !(options.bulkQty > 0))
    throw new Error("Quantities must be positive.");
  if (!(options.annualUsage >= 0))
    throw new Error("Annual usage must not be negative.");
  const regularUnit = round(options.regularPrice / options.regularQty, 4);
  const bulkUnit = round(options.bulkPrice / options.bulkQty, 4);
  const savingsPerUnit = round(regularUnit - bulkUnit, 4);
  const annualSavings = roundMoney(savingsPerUnit * options.annualUsage);
  const monthlyUsage = options.annualUsage / 12;
  return {
    regularUnit,
    bulkUnit,
    savingsPerUnit,
    annualSavings,
    breakEvenMonths:
      savingsPerUnit > 0 && monthlyUsage > 0
        ? round(options.bulkPrice / (savingsPerUnit * monthlyUsage), 1)
        : Number.POSITIVE_INFINITY,
    worthIt: savingsPerUnit > 0,
  };
}

export const COUPON_TYPES = ["percent", "fixed"] as const;

export function couponSavings(options: {
  purchaseTotal: number;
  coupons: readonly {
    code: string;
    type: (typeof COUPON_TYPES)[number];
    value: number;
    minSpend: number;
    stackable: boolean;
  }[];
  currency?: CurrencyCode;
}): {
  applied: { code: string; saved: number }[];
  skipped: { code: string; reason: string }[];
  totalSaved: number;
  finalTotal: number;
} {
  if (!(options.purchaseTotal >= 0))
    throw new Error("Purchase total must not be negative.");
  const currency = options.currency ?? "USD";
  let running = options.purchaseTotal;
  const applied: { code: string; saved: number }[] = [];
  const skipped: { code: string; reason: string }[] = [];
  const sorted = [...options.coupons].sort((a, b) => {
    if (a.stackable !== b.stackable) return a.stackable ? 1 : -1;
    return (
      (b.type === "percent" ? b.value : 0) -
      (a.type === "percent" ? a.value : 0)
    );
  });
  let usedNonStackable = false;
  for (const coupon of sorted) {
    if (!coupon.code.trim()) {
      skipped.push({ code: "(no code)", reason: "Missing coupon code" });
      continue;
    }
    if (running < coupon.minSpend) {
      skipped.push({
        code: coupon.code,
        reason: `Needs a minimum spend of ${coupon.minSpend}`,
      });
      continue;
    }
    if (!coupon.stackable && (usedNonStackable || applied.length > 0)) {
      skipped.push({
        code: coupon.code,
        reason: "Cannot combine with applied coupons",
      });
      continue;
    }
    if (coupon.stackable && usedNonStackable) {
      skipped.push({
        code: coupon.code,
        reason: "A non-stackable coupon is already applied",
      });
      continue;
    }
    const saved =
      coupon.type === "percent"
        ? roundMoney(
            (running * Math.min(100, Math.max(0, coupon.value))) / 100,
            currency,
          )
        : roundMoney(Math.min(running, Math.max(0, coupon.value)), currency);
    applied.push({ code: coupon.code, saved });
    running = roundMoney(running - saved, currency);
    if (!coupon.stackable) usedNonStackable = true;
  }
  return {
    applied,
    skipped,
    totalSaved: roundMoney(options.purchaseTotal - running, currency),
    finalTotal: running,
  };
}

/** Total cost of ownership for a purchase over several years. */
export function purchaseTco(options: {
  price: number;
  years: number;
  annualCost: number;
  resaleValue: number;
  currency?: CurrencyCode;
}): {
  totalCost: number;
  perYear: number;
  perMonth: number;
  netAfterResale: number;
} {
  const years = Math.round(options.years);
  if (years < 1 || years > 30) throw new Error("Ownership years must be 1–30.");
  if (!(options.price >= 0)) throw new Error("Price must not be negative.");
  if (!(options.annualCost >= 0))
    throw new Error("Annual cost must not be negative.");
  if (!(options.resaleValue >= 0))
    throw new Error("Resale value must not be negative.");
  const currency = options.currency ?? "USD";
  const totalCost = roundMoney(
    options.price + options.annualCost * years,
    currency,
  );
  return {
    totalCost,
    perYear: roundMoney(totalCost / years, currency),
    perMonth: roundMoney(totalCost / years / 12, currency),
    netAfterResale: roundMoney(
      totalCost - Math.min(options.resaleValue, options.price),
      currency,
    ),
  };
}

/** Shopping list totals, grouped by category. */
export function shoppingTotals(options: {
  items: readonly {
    name: string;
    quantity: number;
    price: number;
    category: string;
    done?: boolean;
  }[];
  budget?: number;
  currency?: CurrencyCode;
}): {
  total: number;
  remaining: number | null;
  itemCount: number;
  doneCount: number;
  groups: { category: string; items: string[]; total: number }[];
  mostExpensive: string;
} {
  if (options.items.length === 0) throw new Error("Add at least one item.");
  const currency = options.currency ?? "USD";
  const groups = new Map<string, { items: string[]; total: number }>();
  const lineTotals: { name: string; total: number }[] = [];
  for (const item of options.items) {
    if (!item.name.trim()) throw new Error("Every item needs a name.");
    if (!(item.quantity > 0))
      throw new Error(`“${item.name}” quantity must be positive.`);
    if (!(item.price >= 0))
      throw new Error(`“${item.name}” price must not be negative.`);
    const category = item.category.trim() || "Other";
    const lineTotal = roundMoney(item.quantity * item.price, currency);
    const group = groups.get(category) ?? { items: [], total: 0 };
    group.items.push(`${item.quantity} × ${item.name}`);
    group.total = roundMoney(group.total + lineTotal, currency);
    groups.set(category, group);
    lineTotals.push({ name: item.name, total: lineTotal });
  }
  const total = sumMoney(lineTotals.map((line) => line.total));
  return {
    total,
    remaining:
      options.budget === undefined
        ? null
        : roundMoney(options.budget - total, currency),
    itemCount: options.items.length,
    doneCount: options.items.filter((item) => item.done).length,
    groups: [...groups.entries()].map(([category, group]) => ({
      category,
      ...group,
    })),
    mostExpensive: [...lineTotals].sort((a, b) => b.total - a.total)[0]!.name,
  };
}
