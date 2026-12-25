"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, ClipboardPaste, Copy, X } from "lucide-react";
import type { DeveloperOutput } from "@utilora/text-engine/developer";
import { WeightText } from "@/components/home/weight-text";
import { useToast } from "@/components/ui/toast";
import { useFileDrop } from "@/components/ui/use-file-drop";
import { copyText } from "@/lib/clipboard";
import { detect, SAMPLES } from "./detect";

const LIMIT = 200_000;

/** “lastHost” reads as “Last host”. */
const words = (key: string) => {
  const text = key.replace(/([a-z])([A-Z])/g, "$1 $2").toLowerCase();
  return text[0]!.toUpperCase() + text.slice(1);
};

type Result = { key: string; output?: DeveloperOutput; problem?: string };

export function Decoder({ links }: { links: Record<string, string> }) {
  const { notify } = useToast();
  const [text, setText] = useState(SAMPLES[0]![1]);
  const [picked, setPicked] = useState(0);
  const [result, setResult] = useState<Result | null>(null);
  const [problem, setProblem] = useState("");
  const area = useRef<HTMLTextAreaElement>(null);

  const found = useMemo(() => detect(text), [text]);
  const move = found?.moves[picked] ?? found?.moves[0];
  const key = move
    ? `${move.id} ${move.label} ${JSON.stringify(move.input)}`
    : "";

  useEffect(() => {
    if (!move) {
      setResult(null);
      return;
    }
    let live = true;
    const timer = setTimeout(async () => {
      try {
        const { runDeveloperCapability } =
          await import("@utilora/text-engine/developer");
        const output = await runDeveloperCapability(move.id, move.input);
        if (live) setResult({ key, output });
      } catch (cause) {
        if (live)
          setResult({
            key,
            problem:
              cause instanceof Error ? cause.message : "That did not work.",
          });
      }
    }, 90);
    return () => {
      live = false;
      clearTimeout(timer);
    };
    // The key holds everything the move is made of.
  }, [key]);

  function put(next: string) {
    setProblem("");
    if (next.length > LIMIT) {
      setProblem("That is over 200,000 characters. Paste a smaller part.");
      return;
    }
    setText(next);
    setPicked(0);
  }

  const dragging = useFileDrop((files) => {
    const file = files[0];
    if (!file) return;
    if (file.size > LIMIT * 2) {
      setProblem("This file is too long. Paste a smaller part of it.");
      return;
    }
    void file.text().then((value) => {
      if (value.includes("\0"))
        setProblem("This is not a text file. The files page can open it.");
      else put(value);
    });
  });

  async function paste() {
    try {
      const value = await navigator.clipboard.readText();
      if (value) {
        put(value);
        return;
      }
    } catch {
      // The browser said no; an empty field with the cursor in it will do.
    }
    put("");
    area.current?.focus();
  }

  const output = result?.output;
  const facts = Object.entries(output?.details ?? {})
    // The error is in the warning already, the mode is the pressed button.
    .filter(
      ([name, value]) =>
        !["error", "mode", "component"].includes(name) &&
        ["string", "number", "boolean"].includes(typeof value),
    )
    .slice(0, 6);

  return (
    <section
      className="im-hero dv-hero"
      data-dragging={dragging || undefined}
      aria-labelledby="developer-title"
    >
      <h1 id="developer-title">
        <WeightText>Paste the mess.</WeightText>{" "}
        <WeightText>Get the meaning.</WeightText>
      </h1>
      <p className="im-lead">
        A token, a log, a schedule, a color. No need to say what it is.
      </p>

      <div className="dv-samples" role="group" aria-label="Examples">
        {SAMPLES.map(([name, sample]) => (
          <button
            key={name}
            type="button"
            aria-pressed={sample === text}
            onClick={() => put(sample)}
          >
            {name}
          </button>
        ))}
      </div>

      <div className="dv-box">
        <div className="dv-in">
          <div className="dv-bar">
            <label htmlFor="dv-text">Your snippet</label>
            <button type="button" onClick={() => void paste()}>
              <ClipboardPaste aria-hidden="true" /> Paste
            </button>
            <button
              type="button"
              aria-label="Clear"
              disabled={!text}
              onClick={() => {
                put("");
                area.current?.focus();
              }}
            >
              <X aria-hidden="true" />
            </button>
          </div>
          <textarea
            id="dv-text"
            ref={area}
            value={text}
            spellCheck={false}
            autoComplete="off"
            autoCapitalize="off"
            placeholder="Paste anything, or drop a text file."
            onChange={(event) => put(event.target.value)}
          />
          {problem && (
            <p className="im-problem" role="alert">
              {problem}
            </p>
          )}
        </div>

        <div className="dv-out">
          <p className="dv-name" role="status">
            <span>{found ? "This is" : "Waiting for"}</span>
            <strong key={found?.name}>
              {found?.name ?? "your snippet"}
              {found?.color && (
                <i style={{ background: found.color }} aria-hidden="true" />
              )}
            </strong>
          </p>
          {found?.note && <p className="dv-note">{found.note}</p>}
          {found && found.moves.length > 1 && (
            <div className="dv-moves" role="group" aria-label="What to do">
              {found.moves.map((entry, i) => (
                <button
                  key={entry.label}
                  type="button"
                  aria-pressed={entry === move}
                  onClick={() => setPicked(i)}
                >
                  {entry.label}
                </button>
              ))}
            </div>
          )}
          {result?.problem && move && (
            <p className="im-problem" role="alert">
              {result.problem}
            </p>
          )}
          {output && move && (
            <>
              {output.warnings.length > 0 && (
                <ul className="dv-warn">
                  {output.warnings.map((warning) => (
                    <li key={warning}>{warning}</li>
                  ))}
                </ul>
              )}
              <pre tabIndex={0} aria-label="Result">
                {output.output}
              </pre>
              {facts.length > 0 && (
                <dl>
                  {facts.map(([name, value]) => (
                    <div key={name}>
                      <dt>{words(name)}</dt>
                      <dd>
                        {value === true
                          ? "Yes"
                          : value === false
                            ? "No"
                            : String(value)}
                      </dd>
                    </div>
                  ))}
                </dl>
              )}
              <div className="dv-foot">
                <button
                  type="button"
                  onClick={async () =>
                    notify(
                      (await copyText(output.output))
                        ? "Result copied."
                        : "Copying was blocked. Select the text instead.",
                    )
                  }
                >
                  <Copy aria-hidden="true" /> Copy result
                </button>
                {links[move.id] && (
                  <Link href={links[move.id]!}>
                    Full tool <ArrowUpRight aria-hidden="true" />
                  </Link>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </section>
  );
}
