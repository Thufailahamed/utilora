"use client";
import Link from "next/link";
import {
  Copy,
  Download,
  Plus,
  Printer,
  Save,
  Share2,
  Trash2,
  X,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { checkBuild, SLOTS, type SlotId } from "@utilora/tech-engine/compat";
import { useToast } from "@/components/ui/toast";
import {
  expand,
  writePicks,
  type Chosen,
  type ChosenBuild,
} from "@/lib/tech/build-code";
import { count, techApi } from "@/lib/tech/store";
import { Checks, PowerPanel, Verdict } from "./build-report";

type Saved = {
  id: string;
  title: string;
  b: string;
  prices: Record<string, number>;
  currency: string;
  at: number;
};
const KEY = "utilora.tech.builds";
const read = (): Saved[] => {
  try {
    const x: unknown = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(x)
      ? (x as Saved[])
          .filter(
            (s) =>
              typeof s?.id === "string" &&
              typeof s.b === "string" &&
              typeof s.title === "string",
          )
          .slice(0, 30)
      : [];
  } catch {
    return [];
  }
};
const store = (list: Saved[]) => {
  try {
    localStorage.setItem(KEY, JSON.stringify(list.slice(0, 30)));
    return true;
  } catch {
    return false;
  }
};
const CURRENCIES = [
  "USD",
  "EUR",
  "GBP",
  "INR",
  "LKR",
  "AUD",
  "CAD",
  "JPY",
  "SGD",
  "AED",
  "CHF",
  "SEK",
  "PLN",
  "BRL",
  "MXN",
  "ZAR",
];

export function PcBuilder({
  initial,
  photos,
  title: first = "",
}: {
  initial: ChosenBuild;
  /** One example photo for each category, by address. */
  photos: Record<string, string>;
  title?: string;
}) {
  const { notify } = useToast();
  const [parts, setParts] = useState<ChosenBuild>(initial);
  const [title, setTitle] = useState(first);
  const [currency, setCurrency] = useState("USD");
  const [budget, setBudget] = useState("");
  const [picking, setPicking] = useState<SlotId | null>(null);
  const [saved, setSaved] = useState<Saved[]>([]);
  useEffect(() => setSaved(read()), []);
  const code = writePicks(parts);
  useEffect(() => {
    const url = new URL(location.href);
    if ((url.searchParams.get("b") ?? "") === code) return;
    url.search = code ? `?b=${code}` : "";
    history.replaceState(history.state, "", url);
  }, [code]);
  const build = useMemo(() => expand(parts), [parts]);
  const checks = useMemo(() => checkBuild(build), [build]);
  const all = SLOTS.flatMap((s) =>
    (parts[s.id] ?? []).map((p) => ({ slot: s, p })),
  );
  const priced = all.filter((x) => x.p.price);
  const total = priced.reduce((n, x) => n + x.p.price! * x.p.count, 0);
  const show = (n: number) =>
    new Intl.NumberFormat("en", {
      style: "currency",
      currency,
      maximumFractionDigits: currency === "JPY" ? 0 : 2,
    }).format(n);
  const change = (slot: SlotId, f: (list: Chosen[]) => Chosen[]) =>
    setParts((b) => {
      const list = f(b[slot] ?? []);
      const next = { ...b, [slot]: list };
      if (!list.length) delete next[slot];
      return next;
    });
  const edit = (slot: SlotId, s: string, x: Partial<Chosen>) =>
    change(slot, (l) => l.map((p) => (p.s === s ? { ...p, ...x } : p)));
  const add = (slot: SlotId, p: Omit<Chosen, "count">) => {
    const many = SLOTS.find((s) => s.id === slot)!.many;
    change(slot, (l) =>
      many
        ? l.some((x) => x.s === p.s)
          ? l
          : [...l, { ...p, count: 1 }].slice(0, 6)
        : [{ ...p, count: 1 }],
    );
    setPicking(null);
  };
  const keep = (copy = false) => {
    const prices = Object.fromEntries(priced.map((x) => [x.p.s, x.p.price!]));
    const name = title.trim() || "My PC";
    const old = saved.find((s) => s.title === name && !copy);
    const next = [
      {
        id: old?.id ?? crypto.randomUUID(),
        title: copy ? `${name} copy` : name,
        b: code,
        prices,
        currency,
        at: Date.now(),
      },
      ...saved.filter((s) => s.id !== old?.id),
    ];
    if (!store(next))
      return notify("This browser did not allow saving.", "info");
    setSaved(next.slice(0, 30));
    setTitle(copy ? `${name} copy` : name);
    count("build", "saved");
    notify(
      copy ? "Copied. You are now editing the copy." : "Saved in this browser.",
      "info",
    );
  };
  const open = async (s: Saved) => {
    const r = await fetch(`/tech/parts/list?b=${encodeURIComponent(s.b)}`)
      .then((x) =>
        x.ok ? (x.json() as Promise<{ parts: ChosenBuild }>) : null,
      )
      .catch(() => null);
    if (!r) return notify("That build could not be opened. Try again.", "info");
    for (const list of Object.values(r.parts))
      for (const p of list) if (s.prices[p.s]) p.price = s.prices[p.s];
    setParts(r.parts);
    setTitle(s.title);
    setCurrency(s.currency);
  };
  const share = async () => {
    let url = `${location.origin}/tech/pc-builder?b=${code}`;
    const short = await techApi<{ id: string }>("/builds", {
      title: title.trim() || "PC build",
      parts: Object.fromEntries(
        Object.entries(parts).map(([k, l]) => [
          k,
          l.map((p) => ({ slug: p.s, ...(p.count > 1 && { count: p.count }) })),
        ]),
      ),
    }).catch(() => null);
    if (short) url = `${location.origin}/tech/pc-builder/${short.id}`;
    if (navigator.share && matchMedia("(pointer: coarse)").matches)
      return navigator
        .share({ title: title || "PC build", url })
        .catch(() => {});
    await navigator.clipboard.writeText(url).then(
      () => notify("Link copied. Prices are not part of it.", "info"),
      () => notify(url, "info"),
    );
  };
  const exportCsv = () => {
    const cell = (x: string | number) =>
      `"${String(x)
        .replace(/^([=+\-@\t\r])/, "'$1")
        .replaceAll('"', '""')}"`;
    const rows = [
      ["Part", "Product", "Quantity", `Price (${currency})`, "Page"],
      ...all.map(({ slot, p }) => [
        slot.name,
        p.n,
        p.count,
        p.price ?? "",
        `${location.origin}/tech/products/${p.s}`,
      ]),
    ];
    const a = document.createElement("a");
    a.href = URL.createObjectURL(
      new Blob([rows.map((r) => r.map(cell).join(",")).join("\r\n")], {
        type: "text/csv",
      }),
    );
    a.download = "pc-build.csv";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  };
  const over = budget && Number(budget) > 0 ? total - Number(budget) : null;
  return (
    <>
      <div className="tc-builder">
        <div>
          <ul className="tc-slots">
            {SLOTS.map((s) => {
              const list = parts[s.id] ?? [];
              const bad = checks.some(
                (x) => x.status === "no" && x.parts.includes(s.id),
              );
              const art = (
                <span className="tc-pic" aria-hidden="true">
                  <img src={photos[s.category]} alt="" loading="lazy" />
                </span>
              );
              return list.length === 0 ? (
                <li key={s.id} className="is-empty">
                  {art}
                  <div>
                    <strong>{s.name}</strong>
                    {!s.core && <small>Optional</small>}
                  </div>
                  <div className="tc-slot-end">
                    <button type="button" onClick={() => setPicking(s.id)}>
                      <Plus size={17} aria-hidden /> Choose
                      <span className="sr-only"> {s.name}</span>
                    </button>
                  </div>
                </li>
              ) : (
                list.map((p, i) => (
                  <li key={p.s} className={bad ? "is-no" : undefined}>
                    {art}
                    <div>
                      <small>
                        {s.name}
                        {p.count > 1 ? ` × ${p.count}` : ""}
                      </small>
                      <Link href={`/tech/products/${p.s}`} prefetch={false}>
                        {p.n}
                      </Link>
                      {p.facts && <small>{p.facts.join(", ")}</small>}
                    </div>
                    <div className="tc-slot-end">
                      {s.many && (
                        <select
                          aria-label={`Quantity of ${p.n}`}
                          value={p.count}
                          onChange={(e) =>
                            edit(s.id, p.s, { count: Number(e.target.value) })
                          }
                        >
                          {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
                            <option key={n}>{n}</option>
                          ))}
                        </select>
                      )}
                      <input
                        type="number"
                        inputMode="decimal"
                        min={0}
                        step="any"
                        placeholder="Price"
                        aria-label={`Your price for ${p.n} in ${currency}`}
                        value={p.price ?? ""}
                        onChange={(e) =>
                          edit(s.id, p.s, {
                            price:
                              Number(e.target.value) > 0
                                ? Math.min(1e9, Number(e.target.value))
                                : undefined,
                          })
                        }
                      />
                      <button type="button" onClick={() => setPicking(s.id)}>
                        {s.many ? "Add" : "Change"}
                        <span className="sr-only"> {s.name}</span>
                      </button>
                      <button
                        type="button"
                        className="tc-round"
                        aria-label={`Remove ${p.n}`}
                        onClick={() =>
                          change(s.id, (l) => l.filter((_, j) => j !== i))
                        }
                      >
                        <X size={17} aria-hidden />
                      </button>
                    </div>
                  </li>
                ))
              );
            })}
          </ul>
          <p className="tc-note">
            The photos show an example of each kind of part, not the chosen
            model.
          </p>
        </div>
        <aside className="tc-panel tc-build-side" aria-label="Your build">
          <div className="tc-form">
            <label>
              <span className="sr-only">Name of the build</span>
              <input
                value={title}
                maxLength={80}
                placeholder="Name this build"
                onChange={(e) => setTitle(e.target.value)}
              />
            </label>
          </div>
          <div aria-live="polite">
            <Verdict checks={checks} />
          </div>
          <PowerPanel build={build} />
          <div className="tc-cost">
            <div>
              <small>
                Your prices, {priced.length} of {all.length} entered
              </small>
              <strong>{show(total)}</strong>
              {over !== null && (
                <span
                  className={over > 0 ? "tc-status is-no" : "tc-status is-ok"}
                >
                  {over > 0
                    ? `${show(over)} over budget`
                    : `${show(-over)} left`}
                </span>
              )}
            </div>
            <div className="tc-form tc-pair">
              <label>
                Budget
                <input
                  type="number"
                  min={0}
                  value={budget}
                  onChange={(e) => setBudget(e.target.value)}
                />
              </label>
              <label>
                Currency
                <select
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value)}
                >
                  {CURRENCIES.map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </select>
              </label>
            </div>
            <p className="tc-small">
              No shop has allowed us to show its prices yet, so the total uses
              only what you type.
            </p>
          </div>
          <div className="tc-actions">
            <button
              type="button"
              className="grad-cta"
              disabled={!all.length}
              onClick={() => keep()}
            >
              <Save size={17} aria-hidden /> Save
            </button>
            <button type="button" disabled={!all.length} onClick={share}>
              <Share2 size={17} aria-hidden /> Share
            </button>
            <button
              type="button"
              disabled={!all.length}
              onClick={() => keep(true)}
            >
              <Copy size={17} aria-hidden /> Duplicate
            </button>
            <button type="button" disabled={!all.length} onClick={exportCsv}>
              <Download size={17} aria-hidden /> CSV
            </button>
            <button
              type="button"
              disabled={!all.length}
              onClick={() => print()}
            >
              <Printer size={17} aria-hidden /> Print
            </button>
            <button
              type="button"
              disabled={!all.length}
              onClick={() =>
                confirm("Remove every part from this build?") && setParts({})
              }
            >
              <Trash2 size={17} aria-hidden /> Clear
            </button>
          </div>
          <h2>Checks</h2>
          <Checks checks={checks} />
        </aside>
      </div>
      {saved.length > 0 && (
        <section className="tc-section" aria-labelledby="mine">
          <div className="grad-head">
            <h2 id="mine">Your saved builds</h2>
          </div>
          <ul className="tc-chips">
            {saved.map((s) => (
              <li key={s.id}>
                <span>
                  <button
                    type="button"
                    className="tc-plain"
                    onClick={() => void open(s)}
                  >
                    {s.title}
                  </button>
                  <button
                    type="button"
                    className="tc-x"
                    aria-label={`Delete ${s.title}`}
                    onClick={() => {
                      if (!confirm(`Delete “${s.title}”?`)) return;
                      const next = saved.filter((x) => x.id !== s.id);
                      store(next);
                      setSaved(next);
                    }}
                  >
                    <X size={15} aria-hidden />
                  </button>
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
      {picking && (
        <Picker
          key={picking}
          slot={picking}
          code={code}
          onClose={() => setPicking(null)}
          onPick={(p) => add(picking, p)}
        />
      )}
    </>
  );
}

function Picker({
  slot,
  code,
  onClose,
  onPick,
}: {
  slot: SlotId;
  code: string;
  onClose: () => void;
  onPick: (p: Omit<Chosen, "count">) => void;
}) {
  const s = SLOTS.find((x) => x.id === slot)!;
  const box = useRef<HTMLDialogElement>(null);
  const [q, setQ] = useState("");
  const [fits, setFits] = useState(true);
  const [list, setList] = useState<Omit<Chosen, "count">[] | null>(null);
  const [next, setNext] = useState<number | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const d = box.current!;
    d.showModal();
    return () => d.close();
  }, []);
  const load = useCallback(
    (from: number, signal?: AbortSignal) =>
      fetch(
        `/tech/parts?${new URLSearchParams({ slot, q: q.trim(), from: String(from), ...(fits && { fits: "1", b: code }) })}`,
        { signal: signal ?? null },
      )
        .then((r) =>
          r.ok
            ? (r.json() as Promise<{
                parts: Omit<Chosen, "count">[];
                next: number | null;
              }>)
            : Promise.reject(new Error()),
        )
        .then((r) => {
          setList((l) => (from ? [...(l ?? []), ...r.parts] : r.parts));
          setNext(r.next);
          setFailed(false);
        })
        .catch(() => !signal?.aborted && setFailed(true)),
    [slot, q, fits, code],
  );
  useEffect(() => {
    const stop = new AbortController();
    const t = setTimeout(() => void load(0, stop.signal), 160);
    return () => {
      clearTimeout(t);
      stop.abort();
    };
  }, [load]);
  return (
    <dialog
      ref={box}
      className="tc-picker"
      aria-labelledby="picker"
      onClose={onClose}
      onClick={(e) => e.target === box.current && onClose()}
    >
      <header>
        <h2 id="picker">Choose: {s.name}</h2>
        <button
          type="button"
          className="tc-round"
          aria-label="Close"
          onClick={onClose}
        >
          <X size={18} aria-hidden />
        </button>
        <input
          type="search"
          aria-label={`Search ${s.name}`}
          placeholder="Search by name"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
        <label className="tc-check">
          <input
            type="checkbox"
            checked={fits}
            onChange={(e) => setFits(e.target.checked)}
          />{" "}
          Hide parts that conflict
        </label>
      </header>
      <ul aria-busy={!list}>
        {failed && (
          <li className="tc-empty">
            <p>The list did not load.</p>
            <button type="button" onClick={() => void load(0)}>
              Try again
            </button>
          </li>
        )}
        {!list &&
          !failed &&
          Array.from({ length: 6 }, (_, i) => (
            <li
              key={i}
              className="tc-ghost"
              style={{ height: 62, marginBottom: 6 }}
            />
          ))}
        {list?.map((p) => (
          <li key={p.s}>
            <button type="button" onClick={() => onPick(p)}>
              <strong>{p.n}</strong>
              <span>{p.facts?.join(", ")}</span>
            </button>
          </li>
        ))}
        {list?.length === 0 && !failed && (
          <li className="tc-empty">
            <p>
              {fits
                ? "Nothing fits with these words. Show conflicting parts too, or change another part."
                : "Nothing found."}
            </p>
          </li>
        )}
        {next !== null && list && list.length > 0 && (
          <li>
            <button
              type="button"
              className="is-more"
              onClick={() => void load(next)}
            >
              Show more
            </button>
          </li>
        )}
      </ul>
    </dialog>
  );
}
