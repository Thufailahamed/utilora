import { describe, expect, it } from "vitest";
import type { Row } from "@utilora/tech-engine";
import { sitemapRows } from "../apps/web/lib/tech/links";

const row = (s: string, more: Partial<Row> = {}) =>
  ({ s, n: s, b: "x", v: {}, c: 80, ...more }) as Row;

describe("Tech sitemap", () => {
  it("lists the best products and those with a photo or a benchmark", () => {
    const rows = [
      row("low", { q: 1 }),
      row("best", { q: 9 }),
      row("photo", { p: 1 }),
      row("tested", { r: 0 }),
      row("thin", { q: 99, p: 1, c: 44 }),
    ];
    expect(sitemapRows(rows, 1).map((r) => r.s)).toEqual([
      "best",
      "photo",
      "tested",
    ]);
  });

  it("picks the same products each time when the order is a tie", () => {
    const rows = [row("b"), row("a"), row("c")];
    expect(sitemapRows(rows, 1)).toEqual(sitemapRows([...rows].reverse(), 1));
    expect(sitemapRows(rows, 1)[0]!.s).toBe("a");
  });
});
