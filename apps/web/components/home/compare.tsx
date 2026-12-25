"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  HOME_LICENSES,
  homeHref,
  type HomeResource,
} from "@utilora/tool-registry/home";
import {
  homeKey,
  loadHomeResource,
  readCompare,
  toggleCompare,
} from "@/lib/home-browser";
import { HomeArt } from "./art";

const cm = (m: number) => Math.round(m * 100);
export function HomeCompare() {
  const [items, setItems] = useState<HomeResource[]>();
  useEffect(() => {
    Promise.all(
      readCompare().map((k) => loadHomeResource(k).catch(() => undefined)),
    ).then((found) => setItems(found.filter((r) => r !== undefined)));
  }, []);
  if (!items) return <p role="status">Loading…</p>;
  if (!items.length)
    return (
      <p className="grad-empty">
        Nothing to compare yet. Tick Compare on any entry.{" "}
        <Link href="/home">Browse the library</Link>
      </p>
    );
  const rows: [string, (r: HomeResource) => React.ReactNode][] = [
    ["Type", (r) => r.kind],
    ["Style", (r) => r.styles.join(", ")],
    ["Country", (r) => r.country],
    ["Bedrooms", (r) => r.bedrooms],
    ["Storeys", (r) => r.floors],
    ["Floor area", (r) => r.areaM2 && `${r.areaM2} m²`],
    [
      "Width × depth × height",
      (r) => r.size && `${r.size.map(cm).join(" × ")} cm`,
    ],
    ["3D model", (r) => r.model && "Yes"],
    ["Creator", (r) => r.author],
    ["Licence", (r) => r.license && HOME_LICENSES[r.license].label],
    [
      "Palette",
      (r) => (
        <span className="hom-dots">
          {r.colors.map((c) => (
            <span
              key={c}
              className="dsn-dot"
              style={{ background: c }}
              title={c}
            />
          ))}
        </span>
      ),
    ],
  ];
  const labels = [
    ...new Set(items.flatMap((r) => r.facts.map((f) => f.label))),
  ].filter((l) => !rows.some(([k]) => k.toLowerCase() === l.toLowerCase()));
  const all = [
    ...rows,
    ...labels.map((l): (typeof rows)[number] => [
      l,
      (r) => r.facts.find((f) => f.label === l)?.value,
    ]),
  ].filter(([, get]) => items.some((r) => get(r)));
  return (
    <div
      className="hom-table"
      tabIndex={0}
      role="region"
      aria-label="Comparison table"
    >
      <table>
        <thead>
          <tr>
            <td />
            {items.map((r) => (
              <th key={r.id} scope="col">
                <HomeArt item={r} alt="" />
                <Link href={homeHref(r)}>{r.name}</Link>
                <button
                  aria-label={`Remove ${r.name}`}
                  onClick={() => {
                    toggleCompare(homeKey(r));
                    setItems(items.filter((x) => x !== r));
                  }}
                >
                  Remove
                </button>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {all.map(([label, get]) => (
            <tr key={label}>
              <th scope="row">{label}</th>
              {items.map((r) => (
                <td key={r.id}>
                  {get(r) || <span className="hom-none">Not stated</span>}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
