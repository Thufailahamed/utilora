"use client";

import Link from "next/link";
import {
  useId,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent,
} from "react";
import { ArrowRight, Delete } from "lucide-react";
import {
  STEPS,
  plot,
  work,
  type Angle,
  type Answer,
  type Engine,
  type Graph,
} from "./calc";

const KEYS = [
  ["sin(", "cos(", "tan(", "√(", "^"],
  ["7", "8", "9", "(", ")"],
  ["4", "5", "6", "×", "÷"],
  ["1", "2", "3", "+", "−"],
  ["0", ".", "π", "back", "="],
].flat();
const SPOKEN: Record<string, string> = {
  "√(": "square root",
  "^": "to the power of",
  "(": "open bracket",
  ")": "close bracket",
  "×": "times",
  "÷": "divided by",
  "+": "plus",
  "−": "minus",
  π: "pi",
  ".": "point",
  back: "delete",
  "=": "equals",
};
const kind = (key: string) =>
  /[\d.]/.test(key) ? "number" : key === "=" ? "equals" : "other";

const CURVES = ["x^2 − 4", "3sin(x)", "x^3 ÷ 20 − x", "√(25 − x^2)"];
const W = 480;
const H = 280;

/** A working calculator and a graph, both on the shared engine. */
export function CalculatorPad({
  start,
  first,
  firstGraph,
}: {
  start: string;
  /** Results for the opening sum and curve, worked out on the server. */
  first: Answer;
  firstGraph: Graph;
}) {
  const uid = useId();
  const [mode, setMode] = useState<"sum" | "graph">("sum");
  const [text, setText] = useState(start);
  const [answer, setAnswer] = useState(first);
  const [angle, setAngle] = useState<Angle>("degrees");
  const [curve, setCurve] = useState(CURVES[0]!);
  const [reach, setReach] = useState(5);
  const [graph, setGraph] = useState(firstGraph);
  const [at, setAt] = useState(140);
  const field = useRef<HTMLInputElement>(null);
  const engine = useRef<Promise<Engine> | null>(null);
  const turn = useRef(0);
  const load = () => (engine.current ??= import("@utilora/calculator-engine"));

  const change = async (next: string, unit = angle) => {
    setText(next);
    const mine = ++turn.current;
    const made = work(await load(), next, unit);
    if (mine === turn.current) setAnswer(made);
  };
  const press = (key: string) => {
    const input = field.current!;
    const from = input.selectionStart ?? text.length;
    const to = input.selectionEnd ?? from;
    if (key === "=") {
      if (answer.value) void change(answer.value.replaceAll(",", ""));
      return;
    }
    // Delete takes a whole word such as "sin(" in one go.
    const word = /(?:sin\(|cos\(|tan\(|√\(|.)$/s.exec(text.slice(0, from));
    const start = key === "back" && from === to ? (word?.index ?? 0) : from;
    const add = key === "back" ? "" : key;
    void change(text.slice(0, start) + add + text.slice(to));
    requestAnimationFrame(() => {
      const caret = start + add.length;
      input.setSelectionRange(caret, caret);
      input.scrollLeft = input.scrollWidth;
    });
  };
  const draw = async (formula: string, range = reach) => {
    setCurve(formula);
    setReach(range);
    const mine = ++turn.current;
    const made = plot(await load(), formula, range);
    if (mine === turn.current) setGraph(made);
  };

  const px = (i: number) => (i / STEPS) * W;
  const py = (v: number) =>
    H - ((v - graph.low) / (graph.high - graph.low)) * H;
  const tall = graph.high - graph.low;
  let line = "";
  let open = false;
  graph.points.forEach((v, i) => {
    const last = graph.points[i - 1];
    // A gap where there is no value, or where the curve jumps past the view.
    const jump = last != null && v !== null && Math.abs(v - last) > tall;
    if (v === null) open = false;
    else {
      const y = Math.min(3 * H, Math.max(-2 * H, py(v)));
      line += `${open && !jump ? "L" : "M"}${px(i).toFixed(1)} ${y.toFixed(1)}`;
      open = true;
    }
  });
  const x = Number(((at / STEPS) * 2 * reach - reach).toFixed(2));
  const y = graph.points[at];
  const said =
    y == null
      ? `x = ${x}, no value`
      : `x = ${x}, y = ${Number(y.toPrecision(5))}`;
  const scrub = (event: PointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const part = (event.clientX - box.left) / box.width;
    setAt(Math.round(Math.min(1, Math.max(0, part)) * STEPS));
  };

  return (
    <section
      className="fin-live calc-pad"
      aria-label="Try a calculator"
      onPointerEnter={() => void load()}
      onFocus={() => void load()}
    >
      <div className="fin-tabs" role="group" aria-label="Kind of calculator">
        <button
          type="button"
          aria-pressed={mode === "sum"}
          onClick={() => setMode("sum")}
        >
          Calculate
        </button>
        <button
          type="button"
          aria-pressed={mode === "graph"}
          onClick={() => setMode("graph")}
        >
          Draw a graph
        </button>
      </div>

      {mode === "sum" ? (
        <>
          <div className="calc-screen">
            <div>
              <button
                type="button"
                onClick={() => {
                  const unit = angle === "degrees" ? "radians" : "degrees";
                  setAngle(unit);
                  void change(text, unit);
                }}
                aria-label={`Angles in ${angle}. Change.`}
              >
                {angle === "degrees" ? "Degrees" : "Radians"}
              </button>
              <button type="button" onClick={() => void change("")}>
                Clear
              </button>
            </div>
            <input
              ref={field}
              value={text}
              onChange={(event) => void change(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") press("=");
              }}
              maxLength={120}
              inputMode="none"
              autoComplete="off"
              spellCheck={false}
              aria-label="Sum"
              placeholder="0"
            />
            <output
              aria-live="polite"
              data-error={answer.error ? "" : undefined}
            >
              {answer.error ?? answer.value ?? "0"}
            </output>
          </div>
          <div className="calc-keys">
            {KEYS.map((key) => (
              <button
                key={key}
                type="button"
                data-kind={kind(key)}
                aria-label={SPOKEN[key]}
                // Keeps the caret in the sum.
                onPointerDown={(event) => event.preventDefault()}
                onClick={() => press(key)}
              >
                {key === "back" ? (
                  <Delete size={22} aria-hidden="true" />
                ) : (
                  key.replace("(", key.length > 1 ? "" : "(")
                )}
              </button>
            ))}
          </div>
          <Link href="/calculators/scientific" className="fin-more">
            Open the scientific calculator <ArrowRight size={16} aria-hidden />
          </Link>
        </>
      ) : (
        <>
          <label className="calc-formula">
            <span>y =</span>
            <input
              value={curve}
              onChange={(event) => void draw(event.target.value)}
              maxLength={120}
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
              aria-label="Formula in x"
              aria-describedby={`${uid}e`}
              aria-invalid={graph.error ? true : undefined}
            />
          </label>
          <div className="calc-curves" role="group" aria-label="Examples">
            {CURVES.map((f) => (
              <button
                key={f}
                type="button"
                aria-pressed={curve === f}
                onClick={() => void draw(f)}
              >
                {f}
              </button>
            ))}
          </div>
          <div className="calc-graph" onPointerMove={scrub}>
            <svg
              viewBox={`0 0 ${W} ${H}`}
              preserveAspectRatio="none"
              aria-hidden="true"
            >
              {Array.from({ length: 9 }, (_, i) => (
                <path
                  key={i}
                  className="is-grid"
                  d={`M${((i + 1) * W) / 10} 0V${H}`}
                />
              ))}
              <path
                className="is-axis"
                d={`M0 ${py(0).toFixed(1)}H${W}M${W / 2} 0V${H}`}
              />
              {!graph.error && <path className="is-curve" d={line} />}
            </svg>
            {y != null && !graph.error && (
              <i
                aria-hidden="true"
                style={
                  {
                    "--x": `${(at / STEPS) * 100}%`,
                    "--y": `${Math.min(100, Math.max(0, (py(y) / H) * 100))}%`,
                  } as CSSProperties
                }
              />
            )}
          </div>
          <p className="calc-point" id={`${uid}e`} aria-live="polite">
            {graph.error ?? said}
          </p>
          <div className="fin-sliders">
            <label>
              <span>Follow the curve</span>
              <input
                type="range"
                min={0}
                max={STEPS}
                value={at}
                aria-valuetext={said}
                style={{ "--fill": `${(at / STEPS) * 100}%` } as CSSProperties}
                onChange={(event) => setAt(Number(event.target.value))}
              />
            </label>
            <label>
              <span>
                Width{" "}
                <b>
                  −{reach} to {reach}
                </b>
              </span>
              <input
                type="range"
                min={2}
                max={20}
                value={reach}
                aria-valuetext={`From minus ${reach} to ${reach}`}
                style={
                  { "--fill": `${((reach - 2) / 18) * 100}%` } as CSSProperties
                }
                onChange={(event) =>
                  void draw(curve, Number(event.target.value))
                }
              />
            </label>
          </div>
          <Link href="/calculators/function-evaluation" className="fin-more">
            Work out one point exactly <ArrowRight size={16} aria-hidden />
          </Link>
        </>
      )}
    </section>
  );
}
