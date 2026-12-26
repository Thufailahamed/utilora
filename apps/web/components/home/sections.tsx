"use client";

import { useState, type CSSProperties } from "react";
import Link from "next/link";
import { ArrowUpRight, Asterisk } from "lucide-react";
import { SECTION_ICONS } from "./section-icons";
import type { Section } from "./sections-data";
import { WeightText } from "./weight-text";
import "./sections.css";

/** Every section of the site as one long index. The stage beside it shows
    what is behind the row under the pointer or the keyboard focus. */
export function Sections({ sections }: { sections: Section[] }) {
  const [active, setActive] = useState(0);
  return (
    <section id="everything" className="hs" aria-labelledby="sections-title">
      <header className="ut-head">
        <h2 id="sections-title">
          <WeightText>More than tools.</WeightText>
        </h2>
        <p>Every part of ZappyKit is open to guests. Pick where to start.</p>
      </header>
      <div className="hs-body">
        <ul className="hs-list">
          {sections.map((section, i) => {
            const Icon = SECTION_ICONS[section.id] ?? Asterisk;
            return (
              <li key={section.id} data-section={section.id}>
                <Link
                  href={section.href}
                  prefetch={false}
                  data-now={i === active || undefined}
                  data-cur="Open"
                  onPointerEnter={() => setActive(i)}
                  onFocus={() => setActive(i)}
                >
                  <span className="hs-icon" aria-hidden="true">
                    {section.art[0] ? (
                      <img src={section.art[0]} alt="" loading="lazy" />
                    ) : (
                      <Icon />
                    )}
                  </span>
                  <h3>{section.name}</h3>
                  <span className="hs-line">{section.line}</span>
                  <ArrowUpRight className="hs-go" aria-hidden="true" />
                </Link>
              </li>
            );
          })}
        </ul>
        <div className="hs-stage" aria-hidden="true">
          {sections.map((section, i) => {
            const Icon = SECTION_ICONS[section.id] ?? Asterisk;
            return (
              <div
                key={section.id}
                className="hs-scene"
                data-section={section.id}
                data-now={i === active || undefined}
              >
                {section.art.length ? (
                  section.art.map((src, n) => (
                    <img
                      key={src}
                      src={src}
                      alt=""
                      loading="lazy"
                      decoding="async"
                      style={{ "--i": n } as CSSProperties}
                    />
                  ))
                ) : (
                  <Icon className="hs-big" strokeWidth={1.4} />
                )}
                <p>
                  <strong>{section.title}</strong>
                  {section.count && <span>{section.count}</span>}
                </p>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
