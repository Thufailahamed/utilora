"use client";
import { useEffect, useMemo, useState } from "react";
import { techTool } from "@utilora/calculator-engine/tech";
import { ShareButton } from "@/components/ui/share-button";

type Values = Record<string, string>;
/** Every tool in the Tech calculator engine. The address holds the inputs, so a result can be shared. */
export function Calculator({ slug }: { slug: string }) {
  const t = techTool(slug)!;
  const start = useMemo(
    () => Object.fromEntries(t.fields.map((f) => [f.key, String(f.default)])),
    [t],
  );
  const [v, setV] = useState<Values>(start);
  useEffect(() => {
    const p = new URLSearchParams(location.search);
    const given = t.fields.flatMap((f) => {
      const x = p.get(f.key);
      return x !== null && (f.kind !== "select" || f.options?.includes(x))
        ? [[f.key, x.slice(0, 40)] as const]
        : [];
    });
    if (given.length) setV((old) => ({ ...old, ...Object.fromEntries(given) }));
  }, [t]);
  const change = (key: string, value: string) => {
    const next = { ...v, [key]: value };
    setV(next);
    const p = new URLSearchParams(
      t.fields
        .filter((f) => next[f.key] !== start[f.key])
        .map((f) => [f.key, next[f.key]!]),
    );
    history.replaceState(
      null,
      "",
      `${location.pathname}${p.size ? `?${p}` : ""}`,
    );
  };
  const errors = Object.fromEntries(
    t.fields.flatMap((f) => {
      if (f.kind !== "number") return [];
      const x = v[f.key]!.trim();
      const n = Number(x);
      if (x === "" || !Number.isFinite(n)) return [[f.key, "Enter a number."]];
      if (f.min !== undefined && n < f.min)
        return [[f.key, `Use ${f.min} or more.`]];
      if (f.max !== undefined && n > f.max)
        return [[f.key, `Use ${f.max.toLocaleString("en")} or less.`]];
      return [];
    }),
  ) as Record<string, string>;
  let result: ReturnType<typeof t.compute> | null = null;
  let problem = Object.keys(errors).length ? "Check the marked fields." : "";
  if (!problem)
    try {
      result = t.compute(
        Object.fromEntries(
          t.fields.map((f) => [
            f.key,
            f.kind === "number"
              ? Number(v[f.key])
              : f.kind === "boolean"
                ? v[f.key] === "true"
                : v[f.key]!,
          ]),
        ),
      );
    } catch (e) {
      problem = (e as Error).message;
    }
  const show = (x: unknown) =>
    typeof x === "number"
      ? x.toLocaleString("en", { maximumFractionDigits: 4 })
      : typeof x === "boolean"
        ? x
          ? "Yes"
          : "No"
        : Array.isArray(x)
          ? x.join(", ")
          : String(x);
  return (
    <div className="tc-split tc-calc">
      <form
        className="tc-panel tc-form"
        onSubmit={(e) => e.preventDefault()}
        aria-label="Values"
      >
        <div className="tc-pair">
          {t.fields.map((f) => (
            <label key={f.key}>
              {f.label}
              {f.kind === "select" ? (
                <select
                  value={v[f.key]}
                  onChange={(e) => change(f.key, e.target.value)}
                >
                  {f.options!.map((o) => (
                    <option key={o}>{o}</option>
                  ))}
                </select>
              ) : (
                <input
                  type={f.kind === "number" ? "number" : "text"}
                  inputMode={f.kind === "number" ? "decimal" : undefined}
                  step="any"
                  min={f.min}
                  max={f.max}
                  value={v[f.key]}
                  onChange={(e) => change(f.key, e.target.value)}
                  aria-invalid={Boolean(errors[f.key])}
                  aria-describedby={
                    errors[f.key] || f.hint ? `h-${f.key}` : undefined
                  }
                />
              )}
              {(errors[f.key] || f.hint) && (
                <small
                  id={`h-${f.key}`}
                  className={errors[f.key] ? "is-error" : undefined}
                >
                  {errors[f.key] ?? f.hint}
                </small>
              )}
            </label>
          ))}
        </div>
        <div className="tc-actions">
          <button
            type="button"
            className="tc-action"
            onClick={() => {
              setV(start);
              history.replaceState(null, "", location.pathname);
            }}
          >
            Reset
          </button>
          <ShareButton title={t.name} className="tc-action" />
        </div>
      </form>
      <section
        className="tc-panel tc-result"
        aria-live="polite"
        aria-label="Result"
      >
        {result ? (
          <dl>
            {t.outputs.map((o, i) => (
              <div key={o.key} className={i ? undefined : "is-first"}>
                <dt>{o.label}</dt>
                <dd>
                  {show(result[o.key])}
                  {o.unit && <small> {o.unit}</small>}
                </dd>
              </div>
            ))}
          </dl>
        ) : (
          <p>{problem}</p>
        )}
      </section>
    </div>
  );
}
