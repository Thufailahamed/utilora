"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, LoaderCircle, Search } from "lucide-react";
import { execute } from "@utilora/tool-runtime";

const EXAMPLES = [
  "100 cm to inches",
  "5 feet 10 inches to cm",
  "25 Celsius to Fahrenheit",
  "1 acre to perches",
  "250 MB to GB",
  "3 cups of flour to grams",
];

type Output = {
  display: string;
  formula: string;
  steps: string[];
  warnings: string[];
};

export function UniversalConversionSearch() {
  const [query, setQuery] = useState("");
  const [result, setResult] = useState<Output | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function convert(nextQuery = query) {
    const trimmed = nextQuery.trim();
    if (!trimmed) return;
    setQuery(trimmed);
    setBusy(true);
    setError("");
    setResult(null);
    const outcome = await execute(
      "convert_units",
      { query: trimmed, precision: 6, notation: "auto", locale: "en-US" },
      {
        environment: "browser",
        randomUUID: () => crypto.randomUUID(),
        signal: new AbortController().signal,
      },
    );
    setBusy(false);
    if (outcome.state === "completed") {
      setResult(outcome.output as Output);
    } else {
      setError(
        outcome.state === "failed"
          ? outcome.error.message
          : "The conversion did not complete.",
      );
    }
  }

  return (
    <div className="converter-search">
      <form
        className="converter-search-form"
        onSubmit={(event) => {
          event.preventDefault();
          void convert();
        }}
      >
        <label htmlFor="universal-conversion" className="sr-only">
          Universal conversion search
        </label>
        <Search size={19} aria-hidden="true" />
        <input
          id="universal-conversion"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Try 100 cm to inches, 3 cups of flour to grams or 255 decimal to hex"
          autoComplete="off"
        />
        <button
          type="submit"
          className="button button-primary button-small"
          disabled={busy}
        >
          {busy ? (
            <LoaderCircle size={16} className="spin" aria-hidden="true" />
          ) : null}
          {busy ? "Converting…" : "Convert"}
        </button>
      </form>
      <div className="row" style={{ flexWrap: "wrap", gap: 8, marginTop: 10 }}>
        {EXAMPLES.map((example) => (
          <button
            key={example}
            type="button"
            className="chip"
            onClick={() => void convert(example)}
          >
            {example}
          </button>
        ))}
      </div>
      {error && (
        <p className="converter-search-error" role="alert">
          {error}
        </p>
      )}
      {result && (
        <div className="converter-search-result" aria-live="polite">
          <strong>{result.display}</strong>
          <span>{result.formula}</span>
          {result.steps.slice(0, 2).map((step) => (
            <small key={step}>{step}</small>
          ))}
          {result.warnings.map((warning) => (
            <small key={warning} className="converter-search-warning">
              {warning}
            </small>
          ))}
          <Link
            href="/converters/convert"
            className="button button-ghost button-small"
          >
            Open the full converter
            <ArrowRight size={14} aria-hidden="true" />
          </Link>
        </div>
      )}
    </div>
  );
}
