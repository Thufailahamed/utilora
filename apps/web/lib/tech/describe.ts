import {
  factValue,
  formatValue,
  percentile,
  releaseText,
  type Product,
  type Row,
  type TechCategory,
} from "@utilora/tech-engine";

const article = (word: string) =>
  /^(a|e|i|o|u|HP|LG|MS|NVI|X)/i.test(word) && !/^u[ns]/i.test(word)
    ? "an"
    : "a";
/** One factual paragraph made from the record. Nothing is said that the record does not hold. */
export function describe(c: TechCategory, p: Product): string {
  const say = (k: string) => {
    const def = c.specs.find((s) => s.key === k);
    return def ? formatValue(def, factValue(p.specs[k])) : null;
  };
  const what =
    p.kind === "card"
      ? `graphics card with the ${say("chip")} chip`
      : p.kind === "chip"
        ? "graphics chip"
        : c.one;
  const when = releaseText(p.released, p.year);
  const first = `The ${p.name} is ${article(what)} ${what} from ${p.parent && p.kind !== "card" ? p.brand : p.brand}${when ? `, released ${/^\d{1,2} /.test(when) ? "on" : "in"} ${when}` : ""}.`;
  const facts = c.specs
    .filter((s) => s.card || s.filter)
    .flatMap((s) => {
      const v = factValue(p.specs[s.key]);
      if (v === undefined || typeof v === "boolean" || s.key === "chip")
        return [];
      return [
        `${s.label.charAt(0).toLowerCase()}${s.label.slice(1)}: ${formatValue(s, v)}`,
      ];
    })
    .slice(0, 5);
  return facts.length
    ? `${first} Published values include ${facts.join("; ")}.`
    : first;
}
export type Standing = {
  key: string;
  label: string;
  text: string;
  share: number;
};
/** Where the numbers stand in the category. Only fields where more or less is clearly better. */
export function standing(
  c: TechCategory,
  rows: Row[],
  me: Row,
): { high: Standing[]; low: Standing[] } {
  const pool = rows.filter((r) => r.k === me.k);
  const all = c.specs.flatMap((s): Standing[] => {
    const v = me.v[s.key];
    if (!s.better || typeof v !== "number") return [];
    const values = pool
      .map((r) => r.v[s.key])
      .filter((x): x is number => typeof x === "number")
      .sort((a, b) => a - b);
    if (values.length < 25) return [];
    const at = percentile(values, v);
    return [
      {
        key: s.key,
        label: s.label,
        text: formatValue(s, v)!,
        share: Math.round(s.better === "high" ? at : 100 - at),
      },
    ];
  });
  return {
    high: all
      .filter((x) => x.share >= 72)
      .sort((a, b) => b.share - a.share)
      .slice(0, 4),
    low: all
      .filter((x) => x.share <= 28)
      .sort((a, b) => a.share - b.share)
      .slice(0, 4),
  };
}
