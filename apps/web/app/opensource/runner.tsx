"use client";
import { useState, type CSSProperties } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { CopyButton } from "@/components/ui/copy-button";
import type { RepoImages } from "@utilora/tool-registry/opensource/images";
import { RepoCover, RepoLogo } from "./art";

export type Pick = {
  id: number;
  name: string;
  href: string;
  language: string;
  art: RepoImages;
  summary: string;
  steps: [string, string][];
  expect: string;
  facts: string[];
};

/** A list of guides beside a terminal that shows the chosen one. */
export function Runner({ picks }: { picks: Pick[] }) {
  const [at, set] = useState(0);
  const pick = picks[at]!;
  return (
    <div className="os-runner">
      <ul>
        {picks.map((p, i) => (
          <li key={p.id} data-on={i === at || undefined}>
            <button
              aria-expanded={i === at}
              aria-controls={"os-pick-" + p.id}
              onClick={() => set(i)}
            >
              <RepoLogo id={p.id} name={p.name} art={p.art} size={44} />
              {p.name.split("/")[1]}
            </button>
            <div id={"os-pick-" + p.id} hidden={i !== at}>
              <p>{p.summary}</p>
              <Link className="os-link" href={p.href} prefetch={false}>
                Open the guide <ArrowRight size={16} aria-hidden="true" />
              </Link>
            </div>
          </li>
        ))}
      </ul>
      <div
        className="os-stage"
        style={{ "--tint": pick.art.color || "#4a4a45" } as CSSProperties}
        role="group"
        aria-label={"Commands for " + pick.name}
      >
        <div className="os-stage-shot" key={pick.id}>
          <RepoCover id={pick.id} name={pick.name} art={pick.art} />
        </div>
        <div className="os-term" key={"t" + pick.id}>
          <div className="os-term-bar">
            <span>{pick.name}</span>
            <span>{pick.facts.join(" · ")}</span>
          </div>
          <ol>
            {pick.steps.map(([text, command]) => (
              <li key={command}>
                <p>{text}</p>
                <div>
                  <code>{command}</code>
                  <CopyButton
                    text={command}
                    iconOnly
                    className="os-copy"
                    ariaLabel={"Copy " + command}
                  />
                </div>
              </li>
            ))}
          </ol>
          <p className="os-term-out">{pick.expect}</p>
        </div>
      </div>
    </div>
  );
}
