"use client";

import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import Link from "next/link";
import { ArrowUpRight, Copy, Download, RotateCw } from "lucide-react";
import type {
  GeneratorArtifact,
  GeneratorField,
  GeneratorOutput,
} from "@utilora/text-engine/generator";
import { WeightText } from "@/components/home/weight-text";
import { Glyph } from "@/components/hub/glyph";
import { useToast } from "@/components/ui/toast";
import { copyText } from "@/lib/clipboard";
import { recordDownload } from "@/lib/local-store";
import { MAKERS, type Maker, type Value, type Values } from "./makers";

export type MakerInfo = {
  fields: readonly GeneratorField[];
  toolId: string;
  href: string;
};

/** Loaded with the first result, not with the page. */
const engine = () => import("@utilora/text-engine/generator");

function save(file: GeneratorArtifact) {
  const data = file.base64
    ? Uint8Array.from(atob(file.base64), (char) => char.charCodeAt(0))
    : (file.text ?? "");
  const url = URL.createObjectURL(new Blob([data], { type: file.mime }));
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = file.name;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

const imageOf = (svg: string) =>
  `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;

export function MakerStudio({ info }: { info: Record<string, MakerInfo> }) {
  const { notify } = useToast();
  const [current, setCurrent] = useState(MAKERS[0]!.id);
  const [edits, setEdits] = useState<Record<string, Values>>({});
  const [turn, setTurn] = useState(0);
  const [result, setResult] = useState<{
    id: string;
    turn: number;
    output: GeneratorOutput;
  } | null>(null);
  const [problem, setProblem] = useState("");
  const maker = MAKERS.find((entry) => entry.id === current)!;
  const { fields, toolId, href } = info[current]!;
  const values = useMemo(() => {
    const base: Values = {};
    for (const field of fields)
      if (field.default !== undefined) base[field.key] = field.default;
    return { ...base, ...maker.start, ...edits[current] };
  }, [fields, maker, edits, current]);

  const latest = useRef(0);
  useEffect(() => {
    const run = ++latest.current;
    const timer = setTimeout(
      async () => {
        try {
          const { runGeneratorCapability } = await engine();
          const input = Object.fromEntries(
            Object.entries(values).filter(([, value]) => value !== ""),
          );
          const output = await runGeneratorCapability(current, input);
          if (run !== latest.current) return;
          setResult({ id: current, turn, output });
          setProblem("");
        } catch (cause) {
          if (run === latest.current)
            setProblem(
              cause instanceof Error ? cause.message : "That did not work.",
            );
        }
      },
      // Typing waits a moment. Switching and rerolling do not.
      document.activeElement?.matches("input, textarea") ? 160 : 0,
    );
    return () => clearTimeout(timer);
  }, [current, values, turn]);

  const change = (next: Values) =>
    setEdits((all) => ({ ...all, [current]: { ...all[current], ...next } }));

  const output = result?.id === current ? result.output : null;
  const files = output?.artifacts ?? [];
  // The ones most people want come first.
  const order = ["png", "svg", "html", "csv", "txt", "css", "json"];
  const sorted = [...files].sort(
    (a, b) => order.indexOf(a.format) - order.indexOf(b.format),
  );
  const text = output && ["big", "list", "code"].includes(maker.show);

  async function copy(value: string, what: string) {
    notify(
      (await copyText(value)) ? `${what} copied.` : "Copying was blocked.",
    );
  }
  function take(file: GeneratorArtifact) {
    save(file);
    recordDownload({ toolId, toolName: maker.name, filename: file.name });
    notify(`Downloaded ${file.name}.`);
  }

  return (
    <section className="im-hero gn-hero" aria-labelledby="generators-title">
      <h1 id="generators-title">
        <WeightText>Need one?</WeightText> <WeightText>Make one.</WeightText>
      </h1>
      <p className="im-lead">
        Codes, colors, names, papers and puzzles, fresh every time you press the
        button.
      </p>

      <div className="gn-machine">
        <div className="gn-slots" role="group" aria-label="What to make">
          {MAKERS.map((entry) => (
            <button
              key={entry.id}
              type="button"
              aria-pressed={entry.id === current}
              onClick={(event) => {
                setCurrent(entry.id);
                setProblem("");
                event.currentTarget.scrollIntoView({
                  block: "nearest",
                  inline: "center",
                });
              }}
            >
              <Glyph mark={entry.mark} tone={entry.tone} />
              <span>{entry.name}</span>
            </button>
          ))}
        </div>

        <div className={`gn-window is-${maker.tone.toLowerCase()}`}>
          <div className="gn-tray" key={`${current}-${result?.turn}`}>
            {output ? (
              <Product
                maker={maker}
                output={output}
                onCopy={(value) => void copy(value, value)}
              />
            ) : (
              <span className="gn-wait" aria-hidden="true" />
            )}
          </div>
          {maker.again && (
            <button
              type="button"
              className="gn-again"
              onClick={() => {
                change(maker.again!());
                setTurn((value) => value + 1);
              }}
            >
              <RotateCw aria-hidden="true" style={{ rotate: `${turn}turn` }} />
              Another one
            </button>
          )}
          <p className="sr-only" role="status">
            {output ? `${maker.name} is ready.` : ""}
          </p>
        </div>

        <div className="gn-panel">
          <h2>{maker.name}</h2>
          <div className="gn-fields">
            {maker.keys.map((key) => {
              const field = fields.find((entry) => entry.key === key);
              return field ? (
                <Field
                  key={`${current}-${key}`}
                  field={field}
                  value={values[key] ?? ""}
                  onChange={(value) => change({ [key]: value })}
                />
              ) : null;
            })}
          </div>
          {problem && (
            <p className="im-problem" role="alert">
              {problem}
            </p>
          )}
          {output?.warnings[0] && !problem && (
            <p className="gn-note">{output.warnings[0]}</p>
          )}
          <div className="gn-out">
            {text && (
              <button
                type="button"
                className="gn-main"
                onClick={() => void copy(output.output, maker.name)}
              >
                <Copy aria-hidden="true" /> Copy
              </button>
            )}
            {sorted.map((file, i) => (
              <button
                key={file.name}
                type="button"
                className={!text && !i ? "gn-main" : undefined}
                aria-label={`Download ${file.format.toUpperCase()}, ${file.name}`}
                onClick={() => take(file)}
              >
                <Download aria-hidden="true" /> {!text && !i ? "Download " : ""}
                {file.format.toUpperCase()}
              </button>
            ))}
          </div>
          <Link className="gn-more" href={href}>
            All settings <ArrowUpRight aria-hidden="true" />
          </Link>
        </div>
      </div>
    </section>
  );
}

/** How much of a code may be damaged or covered. */
const LEVELS: Record<string, string> = {
  L: "Low, 7% may be lost",
  M: "Medium, 15%",
  Q: "High, 25%",
  H: "Highest, 30%",
};
const plainName = (key: string, value: string) =>
  key === "errorCorrection"
    ? (LEVELS[value] ?? value)
    : value[0]!.toUpperCase() + value.slice(1);

function Field({
  field,
  value,
  onChange,
}: {
  field: GeneratorField;
  value: Value;
  onChange: (value: Value) => void;
}) {
  const id = useId();
  if (field.kind === "boolean")
    return (
      <label className="gn-switch">
        <span>{field.label}</span>
        <input
          type="checkbox"
          role="switch"
          checked={!!value}
          onChange={(event) => onChange(event.target.checked)}
        />
      </label>
    );
  if (field.kind === "color")
    return (
      <label className="gn-color">
        <span>{field.label}</span>
        <code>{String(value)}</code>
        <input
          type="color"
          value={String(value) || "#ffffff"}
          onChange={(event) => onChange(event.target.value)}
        />
      </label>
    );
  const min = field.min ?? 0;
  const max = Math.min(field.max ?? 100, field.key === "count" ? 50 : 64);
  return (
    <div className="gn-field">
      <label htmlFor={id}>{field.label}</label>
      {field.kind === "select" ? (
        <select
          id={id}
          value={String(value)}
          onChange={(event) => onChange(event.target.value)}
        >
          {field.options?.map((option) => (
            <option key={option} value={option}>
              {plainName(field.key, option)}
            </option>
          ))}
        </select>
      ) : field.kind === "number" ? (
        <>
          <output htmlFor={id}>{value}</output>
          <input
            id={id}
            type="range"
            min={min}
            max={max}
            value={Number(value)}
            style={
              {
                "--fill": `${((Number(value) - min) / (max - min)) * 100}%`,
              } as CSSProperties
            }
            onChange={(event) => onChange(event.target.valueAsNumber)}
          />
        </>
      ) : field.kind === "textarea" ? (
        <textarea
          id={id}
          rows={4}
          value={String(value)}
          spellCheck={false}
          onChange={(event) => onChange(event.target.value)}
        />
      ) : (
        <input
          id={id}
          type="text"
          value={String(value)}
          spellCheck={false}
          autoComplete="off"
          onChange={(event) => onChange(event.target.value)}
        />
      )}
    </div>
  );
}

/** The thing itself, big. */
function Product({
  maker,
  output,
  onCopy,
}: {
  maker: Maker;
  output: GeneratorOutput;
  onCopy: (value: string) => void;
}) {
  const { preview, table } = output;
  if (maker.show === "svg" && preview)
    return (
      <img
        className={`gn-image is-${maker.id}`}
        src={imageOf(preview.value)}
        alt={`Generated ${maker.name.toLowerCase()}`}
      />
    );
  if (maker.show === "page" && preview)
    return (
      <div className={`gn-page is-${maker.id}`}>
        <iframe
          title={`Generated ${maker.name.toLowerCase()}`}
          sandbox=""
          srcDoc={preview.value}
        />
      </div>
    );
  if (maker.show === "colors" && table)
    return (
      <ul className="gn-colors">
        {table.rows.map((row, i) => {
          const hex = String(row[1]);
          const dark =
            [1, 3, 5].reduce(
              (sum, at, channel) =>
                sum +
                parseInt(hex.slice(at, at + 2), 16) *
                  [0.299, 0.587, 0.114][channel]!,
              0,
            ) < 140;
          return (
            <li key={i}>
              <button
                type="button"
                style={{ background: hex, color: dark ? "#fff" : "#171716" }}
                aria-label={`Copy ${hex}`}
                onClick={() => onCopy(hex)}
              >
                {hex}
              </button>
            </li>
          );
        })}
      </ul>
    );
  if (maker.show === "list" && table)
    return (
      <ul className="gn-teams">
        {table.rows.map((row, i) => (
          <li key={i}>
            <strong>{row[0]}</strong>
            {String(row[1])
              .split(", ")
              .map((name, j) => (
                <span key={j}>{name}</span>
              ))}
          </li>
        ))}
      </ul>
    );
  if (maker.show === "big") {
    const lines = output.output.split("\n");
    return (
      <div
        className="gn-big"
        data-one={lines.length === 1 || undefined}
        style={
          {
            "--long": Math.max(...lines.map((line) => line.length)),
          } as CSSProperties
        }
      >
        {lines.map((line, i) => (
          <span key={i}>{line}</span>
        ))}
      </div>
    );
  }
  return (
    <pre className="gn-code" tabIndex={0} aria-label="Generated data">
      {output.output}
    </pre>
  );
}
