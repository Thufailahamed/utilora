"use client";

import { Fragment, useDeferredValue, useMemo, useState } from "react";
import { Copy } from "lucide-react";
import { diffText } from "@utilora/text-engine";
import { useToast } from "@/components/ui/toast";
import { copyText } from "@/lib/clipboard";
import { VOICES } from "./text-moves";

/** One line in eight spellings, set large. Press one to copy it. */
export function TypeBoard() {
  const { notify } = useToast();
  const [line, setLine] = useState("the quick brown fox");
  return (
    <div className="tx-board">
      <input
        value={line}
        maxLength={60}
        spellCheck={false}
        autoComplete="off"
        aria-label="A few words"
        onChange={(event) => setLine(event.target.value)}
      />
      <ul>
        {VOICES.map(({ label, run }) => {
          const value = line.trim() ? run(line) : "";
          return (
            <li key={label}>
              <button
                type="button"
                disabled={!value}
                onClick={async () =>
                  notify(
                    (await copyText(value))
                      ? `${value} copied.`
                      : "Copying was blocked.",
                  )
                }
              >
                <small>{label}</small>
                <span>{value || "…"}</span>
                <Copy aria-hidden="true" />
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

const BEFORE =
  "The show opens in March. Tickets cost 20 euros and include one drink. Doors open at seven.";
const AFTER =
  "The show opens in April. Tickets cost 25 euros and include one drink. Doors open at half past seven.";

/** Two versions in, one marked-up text out. */
export function ChangeBoard() {
  const [before, setBefore] = useState(BEFORE);
  const [after, setAfter] = useState(AFTER);
  const a = useDeferredValue(before);
  const b = useDeferredValue(after);
  const { parts, added, removed } = useMemo(() => {
    const result = diffText(a, b, { mode: "words" });
    const words = (kind: string) =>
      result.parts
        .filter((part) => part.kind === kind)
        .reduce((sum, part) => sum + (part.text.match(/\S+/g)?.length ?? 0), 0);
    return { ...result, added: words("added"), removed: words("removed") };
  }, [a, b]);
  return (
    <div className="tx-change">
      <label>
        <span>Before</span>
        <textarea
          value={before}
          maxLength={8_000}
          spellCheck={false}
          onChange={(event) => setBefore(event.target.value)}
        />
      </label>
      <label>
        <span>After</span>
        <textarea
          value={after}
          maxLength={8_000}
          spellCheck={false}
          onChange={(event) => setAfter(event.target.value)}
        />
      </label>
      <div className="tx-diff" role="group" aria-label="What changed">
        <p>
          {parts.map((part, i) =>
            part.kind === "added" ? (
              <Fragment key={i}>
                {part.text.match(/^\s+/)?.[0]}
                <ins>{part.text.trim()}</ins>
                {part.text.trim() && part.text.match(/\s+$/)?.[0]}
              </Fragment>
            ) : part.kind === "removed" ? (
              <del key={i}>{part.text}</del>
            ) : (
              <span key={i}>{part.text}</span>
            ),
          )}
        </p>
        <small role="status">
          {added || removed
            ? `${removed} word${removed === 1 ? "" : "s"} out, ${added} in`
            : "No difference"}
        </small>
      </div>
    </div>
  );
}
