"use client";

import { useState, type CSSProperties } from "react";
import Link from "next/link";
import { ArrowRight, ArrowUpDown } from "lucide-react";
import { WeightText } from "./weight-text";
import type { Phone, PhoneMetric } from "./worlds-data";

const ROWS: { key: PhoneMetric; name: string; unit: string; less?: true }[] = [
  { key: "screen", name: "Screen", unit: "in" },
  { key: "ppi", name: "Sharpness", unit: "ppi" },
  { key: "battery", name: "Battery", unit: "mAh" },
  { key: "ram", name: "Memory", unit: "GB" },
  { key: "weight", name: "Weight", unit: "g", less: true },
];

function Side({
  phone,
  phones,
  other,
  label,
  onPick,
}: {
  phone: Phone;
  phones: Phone[];
  other: string;
  label: string;
  onPick: (slug: string) => void;
}) {
  return (
    <div className="du-side">
      <div className="du-photo">
        <img
          key={phone.slug}
          src={phone.photo.file}
          alt={phone.name}
          loading="lazy"
        />
      </div>
      <label>
        <span className="sr-only">{label}</span>
        <select
          value={phone.slug}
          onChange={(event) => onPick(event.target.value)}
        >
          {phones.map((entry) => (
            <option
              key={entry.slug}
              value={entry.slug}
              disabled={entry.slug === other}
            >
              {entry.name}
              {entry.year ? `, ${entry.year}` : ""}
            </option>
          ))}
        </select>
        <ArrowUpDown size={16} aria-hidden="true" />
      </label>
      <small>
        Photo:{" "}
        <a href={phone.photo.url} rel="noopener noreferrer" target="_blank">
          {phone.photo.author}
        </a>
        , {phone.photo.license}
      </small>
    </div>
  );
}

/** Two phones pull on the same bars. Every value comes from the catalogue. */
export function TechDuel({
  phones,
  total,
}: {
  phones: Phone[];
  total: number;
}) {
  const [left, setLeft] = useState(phones[0]!.slug);
  const [right, setRight] = useState(phones[1]!.slug);
  const a = phones.find((phone) => phone.slug === left)!;
  const b = phones.find((phone) => phone.slug === right)!;
  // Same order as compareSlug in the tech engine.
  const compare = `/tech/compare/${[left, right].sort().join("-vs-")}`;

  return (
    <section className="wd du" aria-labelledby="tech-title">
      <div className="wd-panel">
        <header className="ut-head">
          <h2 id="tech-title">
            <WeightText>Settle it with numbers.</WeightText>
          </h2>
          <p>
            {total.toLocaleString("en")} phones, laptops, cameras and PC parts,
            compared by specification. Swap either phone.
          </p>
        </header>
        <div className="du-ring">
          <Side
            phone={a}
            phones={phones}
            other={right}
            label="First phone"
            onPick={setLeft}
          />
          <div className="du-rows">
            <dl>
              {ROWS.map(({ key, name, unit, less }) => {
                const x = a.values[key];
                const y = b.values[key];
                const wins = x === y ? "" : x > y !== Boolean(less) ? "a" : "b";
                return (
                  <div
                    key={key}
                    data-wins={wins}
                    style={
                      { "--share": `${(x / (x + y)) * 100}%` } as CSSProperties
                    }
                  >
                    <dt>
                      {name}
                      {less && <small> (less is better)</small>}
                    </dt>
                    <dd>
                      <span className="sr-only">{a.name}: </span>
                      {x.toLocaleString("en")} {unit}
                      {wins === "a" && (
                        <span className="sr-only">, better</span>
                      )}
                    </dd>
                    <dd>
                      <span className="sr-only">{b.name}: </span>
                      {y.toLocaleString("en")} {unit}
                      {wins === "b" && (
                        <span className="sr-only">, better</span>
                      )}
                    </dd>
                    <i aria-hidden="true" />
                  </div>
                );
              })}
            </dl>
            <div className="du-actions">
              <Link className="ut-btn is-solid" href={compare} prefetch={false}>
                Full comparison <ArrowRight size={18} aria-hidden="true" />
              </Link>
              <Link className="ut-btn" href="/tech">
                All tech
              </Link>
            </div>
          </div>
          <Side
            phone={b}
            phones={phones}
            other={left}
            label="Second phone"
            onPick={setRight}
          />
        </div>
      </div>
    </section>
  );
}
