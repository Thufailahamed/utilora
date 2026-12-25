"use client";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { SlidersHorizontal, X } from "lucide-react";
import { SORTS, TYPES } from "@utilora/deals-engine/catalog";
import { Dialog } from "@/components/ui/dialog";

const FLAGS = [
  ["free", "Completely free", "Trials are left out"],
  ["noCard", "No card needed", "Only where the source says so"],
  ["noSubscription", "No subscription", "Only where the source says so"],
  ["permanent", "No end date", "Stated as permanent"],
  ["limited", "Limited time", "Has a stated end"],
  ["verified", "Checked offers", ""],
  ["coupon", "Has a code", ""],
  ["student", "For students", ""],
  ["startup", "For startups", ""],
  [
    "confirmed",
    "Confirmed for my country",
    "Hides offers with unknown availability",
  ],
] as const;
const RANGES = [
  ["min", "Lowest price (USD)"],
  ["max", "Highest price (USD)"],
  ["minDiscount", "Discount from (%)"],
  ["maxDiscount", "Discount to (%)"],
  ["minSaves", "Saved at least (times)"],
] as const;
const DAYS = [
  [
    "endsIn",
    "Ends within",
    [
      ["1", "1 day"],
      ["7", "7 days"],
      ["30", "30 days"],
    ],
  ],
  [
    "addedIn",
    "Added within",
    [
      ["1", "1 day"],
      ["7", "7 days"],
      ["30", "30 days"],
    ],
  ],
] as const;

type Current = Record<string, string>;
function Fields({
  current,
  categories,
  hide,
}: {
  current: Current;
  categories: { slug: string; name: string; parent: string | null }[];
  hide: string[];
}) {
  return (
    <>
      {!hide.includes("category") && (
        <label className="field">
          <span className="field-label">Category</span>
          <select name="category" defaultValue={current.category ?? ""}>
            <option value="">All categories</option>
            {categories.map((c) => (
              <option key={c.slug} value={c.slug}>
                {c.parent ? `\u2003${c.name}` : c.name}
              </option>
            ))}
          </select>
        </label>
      )}
      <label className="field">
        <span className="field-label">Offer type</span>
        <select name="type" defaultValue={current.type ?? ""}>
          <option value="">All types</option>
          {TYPES.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name}
            </option>
          ))}
        </select>
      </label>
      <fieldset className="dl-flags">
        <legend>Conditions</legend>
        {FLAGS.filter(([name]) => !hide.includes(name)).map(
          ([name, label, note]) => (
            <label key={name}>
              <input
                type="checkbox"
                name={name}
                value="1"
                defaultChecked={current[name] === "1"}
              />
              <span>
                {label}
                {note && <small>{note}</small>}
              </span>
            </label>
          ),
        )}
      </fieldset>
      <div className="dl-pairs">
        {RANGES.map(([name, label]) => (
          <label className="field" key={name}>
            <span className="field-label">{label}</span>
            <input
              name={name}
              type="number"
              min={0}
              step="any"
              inputMode="decimal"
              defaultValue={current[name] ?? ""}
            />
          </label>
        ))}
        {DAYS.map(([name, label, options]) => (
          <label className="field" key={name}>
            <span className="field-label">{label}</span>
            <select name={name} defaultValue={current[name] ?? ""}>
              <option value="">Any time</option>
              {options.map(([value, text]) => (
                <option key={value} value={value}>
                  {text}
                </option>
              ))}
            </select>
          </label>
        ))}
      </div>
    </>
  );
}
/** One GET form, so the filters also work before scripts load. */
export function Filters({
  current,
  categories,
  hide = [],
  total,
}: {
  current: Current;
  categories: { slug: string; name: string; parent: string | null }[];
  hide?: string[];
  total: number;
}) {
  const router = useRouter();
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const [wide, setWide] = useState(true);
  const [pending, start] = useTransition();
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => {
    const query = matchMedia("(min-width: 1000px)");
    const set = () => setWide(query.matches);
    set();
    query.addEventListener("change", set);
    return () => query.removeEventListener("change", set);
  }, []);
  const keep = ["q", "country"].filter((k) => current[k]);
  const used = Object.keys(current).filter(
    (k) => !["q", "country", "sort", "page", ...hide].includes(k),
  );
  const apply = useCallback(
    (data: FormData, sort?: string) => {
      const params = new URLSearchParams();
      for (const [key, value] of data)
        if (typeof value === "string" && value) params.set(key, value);
      if (sort !== undefined)
        if (sort) params.set("sort", sort);
        else params.delete("sort");
      start(() =>
        router.push(`${path}${params.size ? `?${params}` : ""}`, {
          scroll: false,
        }),
      );
    },
    [path, router],
  );
  const close = useCallback(() => setOpen(false), []);
  const key = JSON.stringify(current);
  const body = (
    <form
      key={key}
      ref={form}
      method="get"
      action={path}
      className="dl-filters"
      aria-label="Filters"
      onSubmit={(e) => {
        e.preventDefault();
        apply(new FormData(e.currentTarget));
        setOpen(false);
      }}
      onChange={(e) => {
        if (
          wide &&
          (e.target as EventTarget as HTMLInputElement).type !== "number"
        )
          e.currentTarget.requestSubmit();
      }}
      onBlur={(e) => {
        const t = e.target as EventTarget as HTMLInputElement;
        if (wide && t.type === "number" && t.value !== t.defaultValue)
          e.currentTarget.requestSubmit();
      }}
    >
      {keep.map((k) => (
        <input key={k} type="hidden" name={k} value={current[k]} />
      ))}
      {current.sort && <input type="hidden" name="sort" value={current.sort} />}
      <Fields current={current} categories={categories} hide={hide} />
      <button
        className={
          wide ? "button button-secondary dl-apply" : "button button-primary"
        }
      >
        Show offers
      </button>
    </form>
  );
  const clear = () => {
    const params = new URLSearchParams(keep.map((k) => [k, current[k]!]));
    start(() =>
      router.push(`${path}${params.size ? `?${params}` : ""}`, {
        scroll: false,
      }),
    );
  };
  return (
    <>
      <div className="dl-tools" aria-busy={pending}>
        <p role="status">
          {pending
            ? "Updating…"
            : `${total >= 5000 ? "5,000+" : total.toLocaleString("en-US")} ${total === 1 ? "offer" : "offers"}`}
        </p>
        {used.length > 0 && (
          <button
            type="button"
            className="button button-ghost button-small"
            onClick={clear}
          >
            <X size={15} aria-hidden="true" />
            Clear {used.length === 1 ? "filter" : `${used.length} filters`}
          </button>
        )}
        <button
          type="button"
          className="button button-secondary button-small dl-open-filters"
          onClick={() => setOpen(true)}
        >
          <SlidersHorizontal size={15} aria-hidden="true" />
          Filters{used.length ? ` (${used.length})` : ""}
        </button>
        <label className="dl-sort">
          <span>Sort</span>
          <select
            value={current.sort ?? ""}
            onChange={(e) => {
              const params = new URLSearchParams(current);
              params.delete("page");
              for (const h of hide) params.delete(h);
              if (e.target.value) params.set("sort", e.target.value);
              else params.delete("sort");
              start(() =>
                router.push(`${path}${params.size ? `?${params}` : ""}`, {
                  scroll: false,
                }),
              );
            }}
          >
            <option value="">{current.q ? "Best match" : "Trending"}</option>
            {SORTS.filter((s) => current.q || s.id !== "trending").map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </label>
      </div>
      {wide ? (
        <aside className="dl-side">{body}</aside>
      ) : (
        <Dialog
          open={open}
          onClose={close}
          title="Filters"
          className="dl-sheet"
        >
          {body}
        </Dialog>
      )}
    </>
  );
}
