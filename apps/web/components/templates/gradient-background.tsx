"use client";

import { useState } from "react";
import {
  searchGradients,
  type Gradient,
} from "@utilora/tool-registry/gradients";
import { drawGradient, loadGradients, readList } from "@/lib/gradient-browser";
import { readJSON, removeStored } from "@/lib/local-store";
import { GradientArt } from "@/components/gradients/art";

export function GradientBackground({
  width,
  height,
  apply,
}: {
  width: number;
  height: number;
  apply: (png: string, label: string) => boolean;
}) {
  const [all, setAll] = useState<Gradient[]>([]);
  const [q, setQ] = useState("");
  const [status, say] = useState("");

  const open = () =>
    loadGradients().then(setAll, () => say("Gradient library unavailable."));

  const first = [
    readJSON<unknown>("gradient-selected", ""),
    ...readList("favorites"),
  ];
  const results = q
    ? searchGradients(all, { q })
    : [
        ...first.flatMap((id) => all.filter((g) => g.id === id)),
        ...all.filter((g) => g.rich && !first.includes(g.id)),
      ];

  async function use(g: Gradient) {
    say("Rendering…");
    try {
      // Bounded to keep the saved project under its 4 MB limit.
      const scale = Math.min(1, 900 / Math.max(width, height));
      const canvas = await drawGradient(
        g,
        Math.round(width * scale),
        Math.round(height * scale),
      );
      const label = `Gradient: ${g.name} by ${g.creator} (${g.license})`;
      if (apply(canvas.toDataURL("image/png"), label.slice(0, 80))) {
        removeStored("gradient-selected");
        say(`Applied ${g.name}.`);
      }
    } catch {
      say("This browser cannot render that gradient. Try another.");
    }
  }

  return (
    <details onToggle={(e) => e.currentTarget.open && open()}>
      <summary>Gradient background</summary>
      <label>
        Search gradients
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} />
      </label>
      <ul className="tpl-gradients">
        {results.slice(0, 12).map((g) => (
          <li key={g.id}>
            <button onClick={() => use(g)} aria-label={`Apply ${g.name}`}>
              <GradientArt gradient={g} alt="" width={120} height={80} />
            </button>
          </li>
        ))}
      </ul>
      <p role="status">{status}</p>
    </details>
  );
}
