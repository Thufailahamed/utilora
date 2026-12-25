"use client";

import { useEffect, useState } from "react";
import {
  isReactEffect,
  readCollectedPage,
  withOrigin,
  type EffectBrief,
} from "@utilora/tool-registry/effects";
import {
  collectedPage,
  effectSourceFiles,
  installLine,
} from "@/lib/effect-browser";
import { CopyButton } from "@/components/ui/copy-button";

const PARTS =
  /(\/\*[\s\S]*?\*\/|<!--[\s\S]*?-->|(?<![:"'])\/\/[^\n]*)|("(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*')|\b(const|let|return|if|else|for|of|in|async|await|new|function|while|break|continue|typeof|uniform|varying|precision|void|float|vec2|vec3|vec4|mat2|int|bool)\b|(?<![\w#-])(-?\d*\.?\d+(?:vmin|vmax|vw|vh|px|em|fr|deg|ms|s|%)?)(?![\w-])/g;

/** Colours comments, strings, words and numbers. Nothing is ever parsed as HTML. */
function Tinted({ text }: { text: string }) {
  // Colouring a very long file would slow the page down.
  if (text.length > 60_000) return text;
  const out: React.ReactNode[] = [];
  let at = 0;
  for (const m of text.matchAll(PARTS)) {
    if (m.index > at) out.push(text.slice(at, m.index));
    const kind = m[1] ? "c" : m[2] ? "s" : m[3] ? "k" : "n";
    out.push(
      <span key={m.index} className={`is-${kind}`}>
        {m[0]}
      </span>,
    );
    at = m.index + m[0].length;
  }
  out.push(text.slice(at));
  return out;
}

type Part = { name: string; text: string };

export function EffectCodeView({
  parts,
  label = "Language",
}: {
  parts: Part[];
  label?: string;
}) {
  const [open, setOpen] = useState(parts[0]!.name);
  const part = parts.find((p) => p.name === open) ?? parts[0]!;
  return (
    <div className="fx-code">
      <div className="fx-code-bar">
        {parts.length > 5 ? (
          <label>
            <span className="sr-only">File</span>
            <select value={part.name} onChange={(e) => setOpen(e.target.value)}>
              {parts.map((p) => (
                <option key={p.name}>{p.name}</option>
              ))}
            </select>
          </label>
        ) : (
          <div role="group" aria-label={label}>
            {parts.map((p) => (
              <button
                key={p.name}
                aria-pressed={p === part}
                onClick={() => setOpen(p.name)}
              >
                {p.name}
              </button>
            ))}
          </div>
        )}
        <CopyButton text={part.text} label={`Copy ${part.name}`} />
      </div>
      <pre tabIndex={0} aria-label={`${part.name} code`}>
        <code>
          <Tinted text={part.text} />
        </code>
      </pre>
    </div>
  );
}

/** Shortest endings of the paths that still tell the files apart. */
function shortNames(paths: string[]) {
  return paths.map((path) => {
    const words = path.split("/");
    for (let n = 1; n < words.length; n++) {
      const end = words.slice(-n).join("/");
      if (paths.filter((p) => p === end || p.endsWith(`/${end}`)).length === 1)
        return end;
    }
    return path;
  });
}

/** Code of a page from another project, loaded from its files. */
export function CollectedCodeView({ effect }: { effect: EffectBrief }) {
  const [parts, setParts] = useState<Part[]>();
  const [install, setInstall] = useState("");
  const [failed, setFailed] = useState(false);
  const react = isReactEffect(effect);
  useEffect(() => {
    let live = true;
    const load = async () => {
      if (!react) {
        const { html, css, js } = readCollectedPage(
          await collectedPage(effect.id),
        );
        const { origin } = window.location;
        return [
          { name: "HTML", text: withOrigin(html, origin) },
          { name: "CSS", text: css },
          ...(js ? [{ name: "JavaScript", text: js }] : []),
        ];
      }
      const source = await effectSourceFiles(effect.id);
      if (live) setInstall(installLine(source));
      const paths = Object.keys(source.files).sort(
        (a, b) => +(b === source.demo) - +(a === source.demo),
      );
      const names = shortNames(paths);
      return paths.map((p, i) => ({
        name: names[i]!,
        text: withOrigin(source.files[p]!, window.location.origin),
      }));
    };
    load().then(
      (p) => live && setParts(p),
      () => live && setFailed(true),
    );
    return () => {
      live = false;
    };
  }, [effect, react]);
  if (failed)
    return <p role="alert">The code did not load. Check your connection.</p>;
  return (
    <>
      {react && (
        <div className="fx-install">
          <code tabIndex={0}>{install || "Loading"}</code>
          <CopyButton text={install} label="Copy command" disabled={!install} />
        </div>
      )}
      {parts ? (
        <EffectCodeView parts={parts} label={react ? "File" : "Language"} />
      ) : (
        <div className="fx-code is-waiting" role="status">
          Loading the code
        </div>
      )}
    </>
  );
}
