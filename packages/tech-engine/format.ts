import type { Fact, SpecDef, SpecValue } from "./types.ts";

export type Units = "metric" | "imperial";
const nice = (v: number, digits = 2) =>
  v.toLocaleString("en-US", {
    maximumFractionDigits: Math.abs(v) >= 100 ? (digits > 2 ? 1 : 0) : digits,
  });

/** Text for one value. Returns `null` when the value is not known. */
export function formatValue(
  def: SpecDef,
  value: SpecValue | undefined,
  units: Units = "metric",
): string | null {
  if (value === undefined || value === null || value === "") return null;
  if (Array.isArray(value)) return value.length ? value.join(", ") : null;
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (typeof value === "string") return value;
  if (!Number.isFinite(value)) return null;
  const u = def.unit;
  if (units === "imperial") {
    if (u === "mm" && ["height", "width", "depth", "length"].includes(def.key))
      return `${nice(value / 25.4)} in`;
    if (u === "g")
      return value >= 453.6
        ? `${nice(value / 453.592)} lb`
        : `${nice(value / 28.3495, 1)} oz`;
    if (u === "kg") return `${nice(value * 2.20462, 1)} lb`;
  }
  if (u === "GB" && value >= 1000 && def.key === "capacity")
    return `${nice(value / 1000, 2)} TB`;
  if (u === "GB" && value >= 1024) return `${nice(value / 1024, 1)} TB`;
  if (u === "GB" && value < 1) return `${nice(value * 1024, 0)} MB`;
  if (u === "g" && value >= 1000) return `${nice(value / 1000)} kg`;
  if (u === "slots") return `${nice(value)} ${value === 1 ? "slot" : "slots"}`;
  if (u === "years") return `${nice(value)} ${value === 1 ? "year" : "years"}`;
  if (u === "CL") return `CL${value}`;
  if (u === ":1") return `${nice(value, 0)}:1`;
  if (u === "×") return `${nice(value)}×`;
  if (def.key === "fast") return `f/${value}`;
  if (u === "in") return `${nice(value, 1)}″`;
  if (u === "%") return `${nice(value, 1)}%`;
  return u ? `${nice(value)} ${u}` : nice(value);
}
export const factValue = (f: Fact | undefined) => f?.[0];

const STEPS = ["", "K", "M", "B", "T"];
/** 7,300,000,000 becomes 7.3B. */
export function short(value: number) {
  let i = 0;
  let v = value;
  while (v >= 1000 && i < STEPS.length - 1) {
    v /= 1000;
    i++;
  }
  return `${v >= 100 ? Math.round(v) : Math.round(v * 10) / 10}${STEPS[i]}`;
}
export function releaseText(date?: string, year?: number) {
  if (!date) return year ? String(year) : null;
  const [y, m, d] = date.split("-");
  if (!m) return y!;
  return new Date(Date.UTC(+y!, +m - 1, +(d ?? 1))).toLocaleDateString(
    "en-GB",
    {
      timeZone: "UTC",
      year: "numeric",
      month: "long",
      ...(d && { day: "numeric" }),
    },
  );
}
