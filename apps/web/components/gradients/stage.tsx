"use client";

import Link from "next/link";
import { useState, type CSSProperties } from "react";
import { ArrowDown, Pause, Play } from "lucide-react";
import type { Gradient } from "@utilora/tool-registry/gradients";
import { WeightText } from "@/components/home/weight-text";
import { GradientArt } from "./art";
import { LiveGradient } from "./live";

type Layer = { key: number; at: number; x: number; y: number };

/**
 * Hero: a live studio design from edge to edge. A mouse bends it, and picking
 * another one opens it in a circle that grows from the click.
 */
export function Stage({
  scenes,
  originals,
  total,
}: {
  scenes: Gradient[];
  originals: number;
  total: number;
}) {
  const [layers, setLayers] = useState<Layer[]>([
    { key: 0, at: 0, x: 0, y: 0 },
  ]);
  const [playing, setPlaying] = useState(true);
  const top = layers.at(-1)!;
  const scene = scenes[top.at]!;

  const show = (at: number, button: HTMLElement) => {
    if (at === top.at) return;
    const box = button.getBoundingClientRect();
    const stage = button.closest(".grad-stage")!.getBoundingClientRect();
    setLayers([
      top,
      {
        key: top.key + 1,
        at,
        x: box.left + box.width / 2 - stage.left,
        y: box.top + box.height / 2 - stage.top,
      },
    ]);
  };

  return (
    <div className="grad-screen">
      {/* Light from the artwork falls on the page below it. */}
      <div className="grad-spill" aria-hidden="true">
        <GradientArt
          key={scene.id}
          gradient={scene}
          alt=""
          width={400}
          height={250}
          eager
        />
      </div>
      <section className="grad-stage" aria-labelledby="grad-title">
        {layers.map((layer) => {
          const design = scenes[layer.at]!;
          return (
            <div
              key={layer.key}
              className={layer.key ? "grad-scene is-new" : "grad-scene"}
              style={
                {
                  "--x": `${layer.x}px`,
                  "--y": `${layer.y}px`,
                } as CSSProperties
              }
              onAnimationEnd={() =>
                setLayers((all) => all.filter((l) => l.key >= layer.key))
              }
            >
              <GradientArt
                gradient={design}
                alt=""
                width={1600}
                height={1000}
                full
                eager
              />
              <LiveGradient id={design.id} paused={!playing} bend />
            </div>
          );
        })}
        <div className="grad-stage-copy">
          <h1 id="grad-title">
            <WeightText>Gradients worth staring at.</WeightText>
          </h1>
          <p>
            {originals} moving originals from our own studio, plus{" "}
            {(total - originals).toLocaleString("en")} openly licensed designs.
            All free.
          </p>
          <a className="grad-cta" href="#library">
            Browse the library
            <ArrowDown size={18} aria-hidden="true" />
          </a>
        </div>
        <div className="grad-stage-bar">
          <div role="group" aria-label="Hero artwork">
            {scenes.map((g, i) => (
              <button
                key={g.id}
                aria-pressed={i === top.at}
                aria-label={`Show ${g.name}`}
                onClick={(event) => show(i, event.currentTarget)}
              >
                <GradientArt gradient={g} alt="" width={160} height={100} />
              </button>
            ))}
          </div>
          <Link href={`/gradients/${scene.id}`}>{scene.name}</Link>
          <button
            className="grad-round"
            aria-label={playing ? "Pause motion" : "Play motion"}
            onClick={() => setPlaying(!playing)}
          >
            {playing ? (
              <Pause size={16} aria-hidden="true" />
            ) : (
              <Play size={16} aria-hidden="true" />
            )}
          </button>
        </div>
      </section>
    </div>
  );
}
