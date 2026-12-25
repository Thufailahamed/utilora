"use client";
import { useRouter } from "next/navigation";
import { ChevronDown, SlidersHorizontal, X } from "lucide-react";
import { useEffect, useRef, useState, useTransition } from "react";
import type { Facet } from "@utilora/tech-engine/search";

type Props = {
  path: string;
  query: string;
  facets: Facet[];
  picked: Record<string, string[]>;
  active: number;
  found: number;
};
/** A plain form first: it works without scripts, and applies itself with them. */
export function FilterPanel({
  path,
  query,
  facets,
  picked,
  active,
  found,
}: Props) {
  const router = useRouter();
  const form = useRef<HTMLFormElement>(null);
  const sent = useRef(query);
  const [epoch, setEpoch] = useState(0);
  const [open, setOpen] = useState(false);
  const [busy, start] = useTransition();
  useEffect(() => {
    if (query === sent.current) return;
    // The address changed somewhere else, so the fields must follow it.
    sent.current = query;
    setEpoch((n) => n + 1);
  }, [query]);
  const apply = () => {
    const values = new Map<string, string[]>();
    for (const [k, v] of new FormData(form.current!))
      if (typeof v === "string" && v.trim())
        values.set(k, [...(values.get(k) ?? []), v.trim()]);
    const next = new URLSearchParams(
      [...values].map(([k, v]) => [k, v.join("~")]),
    ).toString();
    if (next === sent.current) return;
    sent.current = next;
    start(() =>
      router.push(next ? `${path}?${next}` : path, { scroll: false }),
    );
  };
  return (
    <div>
      <button
        type="button"
        className="tc-filter-open"
        aria-expanded={open}
        aria-controls="tc-filters"
        onClick={() => setOpen(!open)}
      >
        <SlidersHorizontal size={17} aria-hidden /> Filters
        {active > 0 && ` (${active})`}
      </button>
      <form
        key={epoch}
        ref={form}
        id="tc-filters"
        className="tc-filters"
        data-open={open || undefined}
        aria-label="Filters"
        aria-busy={busy}
        action={path}
        onSubmit={(e) => {
          e.preventDefault();
          apply();
          setOpen(false);
        }}
        onChange={(e) =>
          (e.target as unknown as HTMLInputElement).type === "checkbox" &&
          apply()
        }
        onBlur={(e) =>
          (e.target as unknown as HTMLInputElement).type === "number" && apply()
        }
      >
        {["q", "kind", "sort", "view"].map(
          (k) =>
            picked[k]?.[0] && (
              <input key={k} type="hidden" name={k} value={picked[k][0]} />
            ),
        )}
        {facets.map((f, i) => {
          const on =
            f.type === "range"
              ? !!(picked[`${f.key}.min`] || picked[`${f.key}.max`])
              : !!picked[f.key]?.length;
          if (f.type === "flag")
            return (
              <div key={f.key} className="tc-options is-flag">
                <label>
                  <input
                    type="checkbox"
                    name={f.key}
                    value="yes"
                    defaultChecked={picked[f.key]?.[0] === "yes"}
                  />
                  {f.label}
                  <small>{f.count.toLocaleString("en")}</small>
                </label>
              </div>
            );
          return (
            <details key={f.key} open={on || i < 3}>
              <summary>
                {f.label}
                <ChevronDown size={17} aria-hidden />
              </summary>
              <fieldset>
                <legend className="sr-only">{f.label}</legend>
                {f.type === "options" ? (
                  <Options
                    name={f.key}
                    options={f.options}
                    picked={picked[f.key] ?? []}
                  />
                ) : (
                  <div className="tc-range">
                    {(["min", "max"] as const).map((side) => (
                      <label key={side}>
                        {side === "min" ? "From" : "To"}{" "}
                        {f.unit && `(${f.unit})`}
                        <input
                          type="number"
                          inputMode="decimal"
                          step="any"
                          name={`${f.key}.${side}`}
                          placeholder={String(f[side])}
                          defaultValue={picked[`${f.key}.${side}`]?.[0]}
                        />
                      </label>
                    ))}
                  </div>
                )}
              </fieldset>
            </details>
          );
        })}
        <div className="tc-filter-end">
          <button className="grad-cta">
            Show {found.toLocaleString("en")}
          </button>
        </div>
      </form>
    </div>
  );
}
function Options({
  name,
  options,
  picked,
}: {
  name: string;
  options: { value: string; count: number }[];
  picked: string[];
}) {
  const [all, setAll] = useState(false);
  const top = options.filter((o, i) => i < 8 || picked.includes(o.value));
  return (
    <div
      className="tc-options"
      tabIndex={all && options.length > 6 ? 0 : undefined}
      role={all ? "group" : undefined}
      aria-label={all ? "All options" : undefined}
    >
      {(all ? options : top).map((o) => (
        <label key={o.value}>
          <input
            type="checkbox"
            name={name}
            value={o.value}
            defaultChecked={picked.includes(o.value)}
          />
          <span>{o.value}</span>
          <small>{o.count.toLocaleString("en")}</small>
        </label>
      ))}
      {!all && options.length > top.length && (
        <button type="button" className="tc-link" onClick={() => setAll(true)}>
          Show all {options.length}
        </button>
      )}
    </div>
  );
}
export function AutoSelect({
  name,
  label,
  value,
  options,
  base,
}: {
  name: string;
  label: string;
  value: string;
  options: { id: string; label: string }[];
  base: string;
}) {
  const router = useRouter();
  return (
    <label>
      {label}
      <select
        value={value}
        onChange={(e) => {
          const url = new URL(base, "https://x.invalid");
          if (e.target.value) url.searchParams.set(name, e.target.value);
          else url.searchParams.delete(name);
          url.searchParams.delete("page");
          router.push(url.pathname + url.search, { scroll: false });
        }}
      >
        {options.map((o) => (
          <option key={o.id} value={o.id}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
}
export const ClearIcon = () => <X size={15} aria-hidden />;
