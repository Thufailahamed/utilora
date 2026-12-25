"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import Link from "next/link";
import { ArrowUpRight, MoveHorizontal } from "lucide-react";
import { BENCH_START } from "./bench-start";
import { WeightText } from "./weight-text";

export type Counts = { words: number; characters: number; paragraphs: number };

/** Runs a published tool in this browser. The newest call wins. */
function useTool<T>(id: string, input: object, initial: T) {
  const [output, setOutput] = useState<T | null>(initial);
  const first = useRef(true);
  const key = JSON.stringify(input);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    const abort = new AbortController();
    const timer = window.setTimeout(async () => {
      const { execute } = await import("@utilora/tool-runtime");
      if (abort.signal.aborted) return;
      const result = await execute(id, JSON.parse(key), {
        environment: "browser",
        randomUUID: () => crypto.randomUUID(),
        signal: abort.signal,
      });
      if (!abort.signal.aborted)
        setOutput(result.state === "completed" ? (result.output as T) : null);
    }, 90);
    return () => {
      abort.abort();
      window.clearTimeout(timer);
    };
  }, [id, key]);
  return output;
}

function More({ href, children }: { href: string; children: string }) {
  return (
    <Link className="bn-more" href={href}>
      {children}
      <ArrowUpRight aria-hidden="true" />
    </Link>
  );
}

function ConvertCard({ initial }: { initial: string }) {
  const [query, setQuery] = useState(BENCH_START.query);
  const output = useTool<{ display: string }>(
    "convert_units",
    { query, precision: 4, notation: "auto", locale: "en-US" },
    { display: initial },
  );
  return (
    <div className="bn-card is-convert">
      <h3>Convert a unit</h3>
      <input
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        aria-label="Conversion, for example 26.2 miles to km"
        autoComplete="off"
        spellCheck={false}
      />
      <output key={output?.display ?? "none"} aria-live="polite">
        {output?.display ?? "Try “5 kg to lb”"}
      </output>
      <More href="/converters">Converters</More>
    </div>
  );
}

function CountCard({ initial }: { initial: Counts }) {
  const [text, setText] = useState(BENCH_START.text);
  const output = useTool<Counts>("word_counter", { text }, initial);
  const shown = output ?? { words: 0, characters: 0, paragraphs: 0 };
  return (
    <div className="bn-card is-count">
      <h3>Count your words</h3>
      <textarea
        value={text}
        maxLength={2000}
        onChange={(event) => setText(event.target.value)}
        aria-label="Text to count"
        spellCheck={false}
      />
      <dl aria-live="polite">
        {(["words", "characters", "paragraphs"] as const).map((name) => (
          <div key={name}>
            <dt>{shown[name] === 1 ? name.slice(0, -1) : name}</dt>
            <dd key={shown[name]}>{shown[name].toLocaleString("en-US")}</dd>
          </div>
        ))}
      </dl>
      <More href="/text">Text tools</More>
    </div>
  );
}

function PercentCard({ initial }: { initial: number }) {
  const [a, setA] = useState(BENCH_START.percent);
  const [b, setB] = useState(BENCH_START.of);
  const output = useTool<{ value: number }>(
    "percentage_calculator",
    { mode: "of", a, b },
    { value: initial },
  );
  return (
    <div className="bn-card is-percent">
      <h3>Take a percentage</h3>
      <output aria-live="polite">
        {(output?.value ?? 0).toLocaleString("en-US", {
          maximumFractionDigits: 2,
        })}
      </output>
      <label>
        <span>
          <b>{a}%</b>
        </span>
        <input
          type="range"
          min={0}
          max={100}
          value={a}
          aria-label="Percent"
          style={{ "--fill": `${a}%` } as CSSProperties}
          onChange={(event) => setA(event.currentTarget.valueAsNumber)}
        />
      </label>
      <label>
        <span>
          of <b>{b}</b>
        </span>
        <input
          type="range"
          min={0}
          max={500}
          step={5}
          value={b}
          aria-label="Of this number"
          style={{ "--fill": `${b / 5}%` } as CSSProperties}
          onChange={(event) => setB(event.currentTarget.valueAsNumber)}
        />
      </label>
      <More href="/calculators/percentage">Percentage calculator</More>
    </div>
  );
}

function PhotoCard() {
  const [split, setSplit] = useState(58);
  return (
    <div
      className="bn-card is-photo"
      style={{ "--split": `${split}%` } as CSSProperties}
    >
      <img
        src="/home/image-b2.webp"
        alt="Violet camera, colour on the left and grayscale on the right"
        loading="lazy"
      />
      <img
        className="is-gray"
        src="/home/image-b2.webp"
        alt=""
        loading="lazy"
      />
      <span className="bn-split" aria-hidden="true">
        <MoveHorizontal />
      </span>
      <input
        type="range"
        min={0}
        max={100}
        value={split}
        data-cur="Slide"
        aria-label="Share of the photo in colour"
        onChange={(event) => setSplit(event.currentTarget.valueAsNumber)}
      />
      <More href="/image">Image tools</More>
    </div>
  );
}

function AgentCard({ initial }: { initial: Counts }) {
  return (
    <div className="bn-card is-agent">
      <h3>Hand it to your agent</h3>
      <pre>
        <span>tool</span> word_counter{"\n"}
        <span>text</span> {`"${BENCH_START.text.split(".")[0]}…"`}
        {"\n\n"}
        <span>words</span> <b>{initial.words}</b>
      </pre>
      <p>One definition behind the site, API, MCP, SDKs and CLI.</p>
      <More href="/agents">Agent Hub</More>
    </div>
  );
}

export function Bench({
  counts,
  converted,
  percent,
}: {
  counts: Counts;
  converted: string;
  percent: number;
}) {
  return (
    <section className="bn" aria-labelledby="bench-title">
      <header className="ut-head">
        <h2 id="bench-title">
          <WeightText>These ones are switched on.</WeightText>
        </h2>
        <p>
          Type, drag, change a number. Each card runs the real tool, right here
          in your browser.
        </p>
      </header>
      <div className="bn-grid">
        <CountCard initial={counts} />
        <PhotoCard />
        <PercentCard initial={percent} />
        <ConvertCard initial={converted} />
        <AgentCard initial={counts} />
      </div>
    </section>
  );
}
