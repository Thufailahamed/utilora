import type { CSSProperties } from "react";
import Link from "next/link";
import { productPath } from "@/lib/tech/links";
import type { Result } from "@/lib/tech/data";

export const points = (v: number) =>
  v >= 1000
    ? Math.round(v).toLocaleString("en")
    : v.toLocaleString("en", { maximumFractionDigits: 1 });
/** Measured results. The bar is the median and the thin line is the middle 80% of runs. */
export function ResultBars({
  results,
  me,
  max,
  start = 1,
}: {
  results: Result[];
  me?: string;
  max?: number;
  start?: number;
}) {
  const top = max ?? Math.max(...results.map((r) => r.hi));
  const at = (v: number) => `${((v / top) * 100).toFixed(2)}%`;
  return (
    <ol className={me ? "tc-bars" : "tc-bars is-solid"} start={start}>
      {results.map((r) => (
        <li key={r.n} className={me && r.s === me ? "is-me" : undefined}>
          {r.s ? (
            <Link href={productPath(r.s)} prefetch={false}>
              {r.n}
            </Link>
          ) : (
            <span>{r.n}</span>
          )}
          <span
            className="tc-track"
            aria-hidden="true"
            style={
              {
                "--at": at(r.m),
                "--from": at(r.lo),
                "--to": at(r.hi),
              } as CSSProperties
            }
          >
            <i />
            <b />
          </span>
          <span className="is-value">{points(r.m)}</span>
          <span className="tc-tip">
            {r.c} runs{r.a ? ` with ${r.a}` : ""}. Most fall between{" "}
            {points(r.lo)} and {points(r.hi)}.
          </span>
        </li>
      ))}
    </ol>
  );
}
/** Plain labelled bars from 0 to 100. */
export function ScoreBars({
  items,
  suffix = "",
}: {
  items: { label: string; value: number }[];
  suffix?: string;
}) {
  return (
    <ul className="tc-bars is-solid">
      {items.map((x) => (
        <li key={x.label}>
          <span>{x.label}</span>
          <span
            className="tc-track"
            aria-hidden="true"
            style={{ "--at": `${x.value}%` } as CSSProperties}
          >
            <i />
          </span>
          <span className="is-value">
            {x.value}
            {suffix}
          </span>
        </li>
      ))}
    </ul>
  );
}
