"use client";
import Link from "next/link";
import { useEffect } from "react";
import {
  count,
  readList,
  useList,
  writeList,
  type Item,
} from "@/lib/tech/store";

/** Remembers the page in this browser and adds one to an anonymous daily total. */
export function Seen({ item }: { item: Item }) {
  useEffect(() => {
    writeList("recent", [
      item,
      ...readList("recent").filter((x) => x.s !== item.s),
    ]);
    count("view", item.s);
  }, [item.s]);
  return null;
}
export function Counted({ kind, target }: { kind: string; target: string }) {
  useEffect(() => count(kind, target), [kind, target]);
  return null;
}
export function RecentProducts() {
  const list = useList("recent");
  if (!list.length) return null;
  return (
    <section className="tc-section" aria-labelledby="recent">
      <div className="grad-head">
        <h2 id="recent">Recently viewed</h2>
        <Link href="/tech/saved">Saved products</Link>
      </div>
      <ul className="tc-chips">
        {list.map((x) => (
          <li key={x.s}>
            <Link href={`/tech/products/${x.s}`} prefetch={false}>
              {x.n}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
