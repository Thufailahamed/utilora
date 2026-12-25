import type { CSSProperties } from "react";
import Link from "next/link";
import { techCategory, releaseText, type Row } from "@utilora/tech-engine";
import { facts, photoPath, productPath, toneOf } from "@/lib/tech/links";
import { exampleFor } from "@/lib/tech/examples";
import { ProductArt } from "./art";
import { CompareButton, SaveButton } from "./buttons";
import { Photo } from "./look";

export function Picture({
  row,
  category,
  eager = false,
}: {
  row: Row;
  category: string;
  eager?: boolean;
}) {
  if (row.p)
    return (
      <img
        src={photoPath(row.s)}
        alt={row.n}
        width={640}
        height={440}
        /* A phone is tall, so its photo is shown whole. */
        style={category === "smartphones" ? undefined : { objectFit: "cover" }}
        loading={eager ? "eager" : "lazy"}
        decoding="async"
      />
    );
  const example = exampleFor(category, {
    slug: row.s,
    name: row.n,
    brand: row.b,
  });
  return example ? (
    <>
      <Photo photo={example.photo} eager={eager} />
      <span className="tc-example">
        {example.similar ? "Similar model" : "Example photo"}
      </span>
    </>
  ) : (
    <ProductArt
      category={category}
      v={row.v}
      kind={row.k}
      tone={toneOf(techCategory(category)!)}
    />
  );
}
export function ProductCard({
  row,
  category,
  note,
}: {
  row: Row;
  category: string;
  note?: string;
}) {
  const c = techCategory(category)!;
  const list = facts(c, (k) => row.v[k]);
  const when = releaseText(row.d, row.y);
  const item = { s: row.s, n: row.n, c: category };
  return (
    <li className="tc-card" style={{ "--tone": toneOf(c) } as CSSProperties}>
      <Link href={productPath(row.s)} prefetch={false}>
        <span className="tc-pic">
          <Picture row={row} category={category} />
        </span>
        <span className="tc-card-top">
          <span>{row.b}</span>
          {when && <span>{when}</span>}
        </span>
        <strong>{row.n}</strong>
        {note && <span className="tc-card-note">{note}</span>}
        <span className="tc-facts">
          {list.map((f) => (
            <span key={f.key}>
              <span className="sr-only">{f.label}: </span>
              {f.text}
            </span>
          ))}
        </span>
      </Link>
      {row.o !== undefined && (
        <span
          className="tc-score"
          title="Score from measured and published values, compared with this category"
        >
          <span className="sr-only">Score </span>
          {row.o}
        </span>
      )}
      <span className="tc-card-buttons">
        <CompareButton item={item} />
        <SaveButton item={item} />
      </span>
    </li>
  );
}
export const ProductGrid = ({
  rows,
  category,
  notes,
}: {
  rows: Row[];
  category: string;
  notes?: Record<string, string>;
}) => (
  <ul className="tc-grid">
    {rows.map((r) => (
      <ProductCard key={r.s} row={r} category={category} note={notes?.[r.s]} />
    ))}
  </ul>
);
