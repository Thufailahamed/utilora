"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { motionOff } from "./motion";
import { WeightText } from "./weight-text";
import type { LabGradient } from "./worlds-data";

/** A wall of real gradients: pick one, set a word on it, take its colours. */
export function DesignLab({
  gradients,
  total,
}: {
  gradients: LabGradient[];
  total: number;
}) {
  const [index, setIndex] = useState(0);
  const [word, setWord] = useState("Aa Bb");
  const [weight, setWeight] = useState(640);
  const [copied, setCopied] = useState("");
  const wall = useRef<HTMLDivElement>(null);
  const now = gradients[index]!;

  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(""), 1600);
    return () => window.clearTimeout(timer);
  }, [copied]);

  const copy = (color: string) =>
    navigator.clipboard
      .writeText(color)
      .then(() => setCopied(color))
      .catch(() => setCopied(""));

  return (
    <section className="wd dg" aria-labelledby="design-title">
      <header className="ut-head">
        <h2 id="design-title">
          <WeightText>Find the colour first.</WeightText>
        </h2>
        <p>
          {total.toLocaleString("en")} icons, fonts, gradients, effects and
          wallpapers, each with its licence. Try a few gradients here.
        </p>
      </header>
      <div
        ref={wall}
        className="dg-wall"
        onPointerMove={(event) => {
          if (event.pointerType !== "mouse" || motionOff()) return;
          const box = event.currentTarget.getBoundingClientRect();
          event.currentTarget.style.setProperty(
            "--mx",
            ((event.clientX - box.left) / box.width - 0.5).toFixed(3),
          );
          event.currentTarget.style.setProperty(
            "--my",
            ((event.clientY - box.top) / box.height - 0.5).toFixed(3),
          );
        }}
      >
        <div className="dg-art" aria-hidden="true">
          <img key={now.id} src={now.preview} alt="" loading="lazy" />
        </div>
        <p
          className="dg-word"
          style={{ fontWeight: weight }}
          aria-hidden="true"
        >
          {word || " "}
        </p>
        <div className="dg-panel">
          <div className="dg-name">
            <h3>{now.name}</h3>
            <Link href={`/gradients/${now.id}`} prefetch={false}>
              Open <ArrowUpRight size={16} aria-hidden="true" />
              <span className="sr-only"> {now.name}</span>
            </Link>
          </div>
          <div className="dg-colors" role="group" aria-label="Copy a colour">
            {now.colors.map((color) => (
              <button
                key={color}
                type="button"
                data-cur="Copy"
                aria-label={`Copy ${color}`}
                style={{ "--color": color } as CSSProperties}
                onClick={() => copy(color)}
              >
                <i />
                <span>{copied === color ? "Copied" : color}</span>
              </button>
            ))}
          </div>
          <label className="dg-field">
            <span>Your word</span>
            <input
              value={word}
              maxLength={14}
              onChange={(event) => setWord(event.target.value)}
            />
          </label>
          <label className="dg-field">
            <span>Weight</span>
            <input
              type="range"
              min={100}
              max={900}
              value={weight}
              style={{ "--fill": `${(weight - 100) / 8}%` } as CSSProperties}
              onChange={(event) => setWeight(event.currentTarget.valueAsNumber)}
            />
          </label>
          <Link className="ut-btn is-solid" href="/design">
            Browse design <ArrowUpRight size={18} aria-hidden="true" />
          </Link>
          <span className="sr-only" role="status">
            {copied && `${copied} copied`}
          </span>
        </div>
      </div>
      <div className="dg-strip" role="group" aria-label="Gradients">
        {gradients.map((entry, i) => (
          <button
            key={entry.id}
            type="button"
            aria-pressed={i === index}
            aria-label={entry.name}
            data-cur={entry.name}
            onClick={() => setIndex(i)}
          >
            <img src={entry.preview} alt="" loading="lazy" />
          </button>
        ))}
      </div>
    </section>
  );
}
