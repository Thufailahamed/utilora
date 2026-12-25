import { COUNTRIES } from "@utilora/deals-engine/catalog";
import type { DealCard } from "./types";

export const DAY = 86_400_000;
export function money(minor: number, currency: string) {
  const format = new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
    currencyDisplay: "narrowSymbol",
  });
  const digits = format.resolvedOptions().maximumFractionDigits ?? 2;
  return format.format(minor / 10 ** digits);
}
export const day = (at: number) =>
  new Date(at).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
const names = new Map(COUNTRIES.map(([code, name]) => [code, name]));
export const countryName = (code: string) => names.get(code) ?? code;

/** The one thing a card says loudest. It only repeats what is stored. */
export function headline(d: DealCard) {
  if (d.type === "free_trial") return "Free trial";
  if (d.type === "freemium") return "Free plan";
  if (d.is_free) return "Free";
  if (d.type === "free_with_purchase") return "Free with purchase";
  if (d.price_minor === 0)
    return d.student
      ? "Free for students"
      : d.startup
        ? "Free for startups"
        : "Free";
  if (d.price_minor !== null && d.currency)
    return money(d.price_minor, d.currency);
  if (d.discount_pct) return `${Math.round(d.discount_pct)}% off`;
  return d.type_name;
}
/** Conditions worth knowing before opening the page, most important first. */
export function facts(d: DealCard, now = Date.now()) {
  const out: string[] = [];
  if (d.state === "expired") out.push("Ended");
  else if (d.expires) {
    const left = Math.ceil((d.expires - now) / DAY);
    out.push(
      left <= 1
        ? "Ends today"
        : left <= 14
          ? `Ends in ${left} days`
          : `Ends ${day(d.expires)}`,
    );
  }
  if (d.coupon) out.push("Code");
  if (d.card_required) out.push("Card needed");
  else if (d.card_required === 0) out.push("No card needed");
  if (d.student) out.push("Students");
  if (d.startup) out.push("Startups");
  if (d.permanent && !d.expires) out.push("No end date");
  if (d.availability === "countries" && d.countries) {
    const list = d.countries.split(",");
    out.push(
      list.length > 2
        ? `${list.length} countries`
        : list.map(countryName).join(", "),
    );
  }
  return out.slice(0, 3);
}
export const VERIFIED: Record<
  string,
  {
    label: string;
    tone: "success" | "neutral" | "warning" | "danger";
    note: string;
  }
> = {
  merchant_confirmed: {
    label: "Stated by the merchant",
    tone: "success",
    note: "The merchant's own page states this offer, or the merchant added it from a verified account.",
  },
  source_checked: {
    label: "Checked at the source",
    tone: "success",
    note: "The offer was found on the merchant's page or in a permitted feed.",
  },
  community_confirmed: {
    label: "Confirmed by members",
    tone: "success",
    note: "Several members said it worked.",
  },
  pending: {
    label: "Not checked yet",
    tone: "neutral",
    note: "Check the terms on the merchant's page first.",
  },
  reported_invalid: {
    label: "Reported as not working",
    tone: "warning",
    note: "Members reported a problem. We are checking it.",
  },
  expired: { label: "Ended", tone: "danger", note: "This offer is over." },
};
export const dealHref = (d: { slug: string }) => `/deals/${d.slug}`;
export const plural = (n: number, one: string, many = `${one}s`) =>
  `${n.toLocaleString("en-US")} ${n === 1 ? one : many}`;
