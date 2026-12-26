"use client";
import Link from "next/link";
import { Download, Trash2, X } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { compareSlug } from "@utilora/tech-engine/compare";
import { inline, techCategory } from "@utilora/tech-engine/categories";
import { JoinDialog } from "@/components/deals/join";
import { useToast } from "@/components/ui/toast";
import { money } from "@/lib/tech/money";
import {
  techApi,
  techMessage,
  useList,
  writeList,
  type Item,
  type ListName,
} from "@/lib/tech/store";
import { TechSearch } from "./search-box";

type Info = Record<
  string,
  { bought?: string; warranty?: string; note?: string }
>;
type Alert = {
  id: string;
  product: string;
  name: string;
  country: string;
  currency: string;
  target_minor: number;
  fired: number | null;
  fired_minor: number | null;
};
type Mine = {
  library: {
    kind: string;
    ref: string;
    name: string;
    note: string;
    bought: string | null;
    warranty: string | null;
  }[];
  alerts: Alert[];
  builds: { id: string; title: string; created: number }[];
  corrections: { product: string; field: string; status: string }[];
};
const INFO = "utilora.tech.owned.info";
const BUILDS = "utilora.tech.builds";
const read = <T,>(key: string, empty: T): T => {
  try {
    return (JSON.parse(localStorage.getItem(key) ?? "null") as T) ?? empty;
  } catch {
    return empty;
  }
};
const write = (key: string, v: unknown) => {
  try {
    localStorage.setItem(key, JSON.stringify(v));
  } catch {}
};
const day = (d: string) =>
  new Date(d).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });

export function Library() {
  const { notify } = useToast();
  const [saved, recent, owned, compare] = [
    useList("saved"),
    useList("recent"),
    useList("owned"),
    useList("compare"),
  ];
  const [info, setInfo] = useState<Info>({});
  const [builds, setBuilds] = useState<
    { id: string; title: string; b: string }[]
  >([]);
  const [mine, setMine] = useState<Mine | "out" | "down">();
  const [join, setJoin] = useState(false);
  useEffect(() => {
    setInfo(read<Info>(INFO, {}));
    const list = read<unknown>(BUILDS, []);
    setBuilds(
      Array.isArray(list)
        ? (list as { id: string; title: string; b: string }[]).filter(
            (x) => typeof x?.b === "string",
          )
        : [],
    );
  }, []);
  const load = useCallback(
    () =>
      techApi<Mine>("/member")
        .then(setMine)
        .catch((e) =>
          setMine((e as Error).message === "SIGNED_OUT" ? "out" : "down"),
        ),
    [],
  );
  useEffect(() => void load(), [load]);
  const on = typeof mine === "object" ? mine : null;
  const detail = (s: string, x: Info[string]) => {
    const next = { ...info, [s]: { ...info[s], ...x } };
    setInfo(next);
    write(INFO, next);
  };
  const upload = async () => {
    try {
      for (const x of saved)
        await techApi("/member/library", {
          kind: "saved",
          ref: `${x.c}~${x.s}`,
          name: x.n,
        });
      for (const x of owned)
        await techApi("/member/library", {
          kind: "device",
          ref: `${x.c}~${x.s}`,
          name: x.n,
          note: info[x.s]?.note?.slice(0, 300),
          bought: info[x.s]?.bought || undefined,
          warranty: info[x.s]?.warranty || undefined,
        });
      await load();
      notify("Copied to your profile.", "info");
    } catch (e) {
      notify(techMessage(e), "info");
    }
  };
  const download = () => {
    if (!on) return;
    const from = (kind: string): Item[] =>
      on.library
        .filter((x) => x.kind === kind && x.ref.includes("~"))
        .map((x) => ({
          c: x.ref.split("~")[0]!,
          s: x.ref.split("~")[1]!,
          n: x.name,
        }));
    const merge = (name: ListName, more: Item[]) => {
      const list = name === "saved" ? saved : owned;
      writeList(name, [
        ...list,
        ...more.filter((x) => !list.some((y) => y.s === x.s)),
      ]);
    };
    merge("saved", from("saved"));
    merge("owned", from("device"));
    const next = { ...info };
    for (const x of on.library)
      if (x.kind === "device")
        next[x.ref.split("~")[1]!] ??= {
          bought: x.bought ?? undefined,
          warranty: x.warranty ?? undefined,
          note: x.note,
        };
    setInfo(next);
    write(INFO, next);
    notify("Added to this browser.", "info");
  };
  const file = () => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(
      new Blob(
        [
          JSON.stringify(
            {
              saved,
              owned: owned.map((x) => ({ ...x, ...info[x.s] })),
              recent,
              compare,
              builds: read(BUILDS, []),
            },
            null,
            2,
          ),
        ],
        { type: "application/json" },
      ),
    );
    a.download = "zappykit-tech.json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  };
  const clear = () => {
    if (
      !confirm(
        "Delete saved products, devices, history and builds from this browser? This cannot be undone.",
      )
    )
      return;
    (["saved", "owned", "recent", "compare"] as const).forEach((n) =>
      writeList(n, []),
    );
    write(INFO, {});
    write(BUILDS, []);
    setInfo({});
    setBuilds([]);
  };
  const chips = (name: ListName, list: Item[]) => (
    <ul className="tc-chips">
      {list.map((x) => (
        <li key={x.s}>
          <span>
            <Link href={`/tech/products/${x.s}`} prefetch={false}>
              {x.n}
            </Link>
            <button
              type="button"
              className="tc-x"
              aria-label={`Remove ${x.n}`}
              onClick={() =>
                writeList(
                  name,
                  (name === "saved" ? saved : recent).filter(
                    (y) => y.s !== x.s,
                  ),
                )
              }
            >
              <X size={15} aria-hidden />
            </button>
          </span>
        </li>
      ))}
    </ul>
  );
  const kinds = [...new Set(saved.map((x) => x.c))];
  return (
    <>
      <section className="tc-section" aria-labelledby="saved">
        <div className="grad-head">
          <h2 id="saved">Saved products</h2>
        </div>
        {saved.length ? (
          kinds.map((k) => {
            const list = saved.filter((x) => x.c === k);
            return (
              <div key={k} className="tc-group">
                <h3>{techCategory(k)?.name ?? k}</h3>
                {chips("saved", list)}
                {list.length > 1 && (
                  <Link
                    className="tc-action"
                    href={`/tech/compare/${compareSlug(list.slice(0, 6).map((x) => x.s))}`}
                    prefetch={false}
                  >
                    Compare{" "}
                    {list.length > 6
                      ? "the first six"
                      : list.length === 2
                        ? "both"
                        : `all ${list.length}`}
                  </Link>
                )}
              </div>
            );
          })
        ) : (
          <p className="tc-lead">
            Nothing saved yet. Press the bookmark on any product.
          </p>
        )}
      </section>
      <section className="tc-section" aria-labelledby="devices">
        <div className="grad-head">
          <h2 id="devices">My devices</h2>
        </div>
        <div className="tc-panel tc-form">
          <TechSearch
            key={owned.length}
            label="Add a device you own"
            onPick={(h) => {
              if (!owned.some((x) => x.s === h.slug))
                writeList("owned", [
                  ...owned,
                  { s: h.slug, n: h.name, c: h.category },
                ]);
            }}
          />
          <p className="tc-small">
            Keep the date of purchase and the end of the warranty in one place.
          </p>
        </div>
        <ul className="tc-owned">
          {owned.map((x) => {
            const i = info[x.s] ?? {};
            const left = i.warranty
              ? Math.ceil((Date.parse(i.warranty) - Date.now()) / 864e5)
              : null;
            return (
              <li key={x.s} className="tc-panel tc-form">
                <div className="grad-head">
                  <h3>
                    <Link href={`/tech/products/${x.s}`} prefetch={false}>
                      {x.n}
                    </Link>
                  </h3>
                  <button
                    type="button"
                    className="tc-round"
                    aria-label={`Remove ${x.n}`}
                    onClick={() =>
                      writeList(
                        "owned",
                        owned.filter((y) => y.s !== x.s),
                      )
                    }
                  >
                    <X size={17} aria-hidden />
                  </button>
                </div>
                <div className="tc-pair">
                  <label>
                    Bought
                    <input
                      type="date"
                      value={i.bought ?? ""}
                      onChange={(e) => detail(x.s, { bought: e.target.value })}
                    />
                  </label>
                  <label>
                    Warranty ends
                    <input
                      type="date"
                      value={i.warranty ?? ""}
                      onChange={(e) =>
                        detail(x.s, { warranty: e.target.value })
                      }
                    />
                  </label>
                  <label>
                    Note
                    <input
                      value={i.note ?? ""}
                      maxLength={300}
                      onChange={(e) => detail(x.s, { note: e.target.value })}
                    />
                  </label>
                </div>
                {left !== null && (
                  <p className="tc-small">
                    {left < 0
                      ? `The warranty ended on ${day(i.warranty!)}.`
                      : left === 0
                        ? "The warranty ends today."
                        : `${left} days of warranty left.`}
                  </p>
                )}
                <div className="tc-actions">
                  {x.c === "motherboards" && (
                    <Link
                      className="tc-action"
                      href={`/tech/tools/pc-upgrade?a=${x.s}`}
                    >
                      Processors that fit
                    </Link>
                  )}
                  {x.c === "gpus" && (
                    <Link className="tc-action" href="/tech/ai-hardware">
                      AI models that fit
                    </Link>
                  )}
                  <Link
                    className="tc-action"
                    href={`/tech/${x.c}?sort=new`}
                    prefetch={false}
                  >
                    Newer {inline(techCategory(x.c)?.name ?? "")}
                  </Link>
                </div>
              </li>
            );
          })}
        </ul>
      </section>
      {builds.length > 0 && (
        <section className="tc-section" aria-labelledby="builds">
          <div className="grad-head">
            <h2 id="builds">PC builds</h2>
            <Link href="/tech/pc-builder">Open the builder</Link>
          </div>
          <ul className="tc-chips">
            {builds.map((b) => (
              <li key={b.id}>
                <Link href={`/tech/pc-builder?b=${b.b}`} prefetch={false}>
                  {b.title}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
      {recent.length > 0 && (
        <section className="tc-section" aria-labelledby="seen">
          <div className="grad-head">
            <h2 id="seen">Recently viewed</h2>
          </div>
          {chips("recent", recent)}
        </section>
      )}
      <section className="tc-section" aria-labelledby="alerts">
        <div className="grad-head">
          <h2 id="alerts">Price alerts and profile</h2>
        </div>
        {on ? (
          <div className="tc-panel tc-form">
            {on.alerts.length ? (
              <ul className="tc-checks">
                {on.alerts.map((a) => (
                  <li key={a.id}>
                    <strong>
                      <Link
                        href={`/tech/products/${a.product}`}
                        prefetch={false}
                      >
                        {a.name}
                      </Link>
                    </strong>
                    <p>
                      {money(a.target_minor, a.currency)} or less in {a.country}
                      .{" "}
                      {a.fired && a.fired_minor
                        ? `Reached: ${money(a.fired_minor, a.currency)}.`
                        : "Not reached yet."}{" "}
                      <button
                        type="button"
                        className="tc-link"
                        onClick={() =>
                          void techApi("/member/alerts/remove", {
                            id: a.id,
                          }).then(load, (e) => notify(techMessage(e), "info"))
                        }
                      >
                        Delete
                        <span className="sr-only"> the alert for {a.name}</span>
                      </button>
                    </p>
                  </li>
                ))}
              </ul>
            ) : (
              <p>No price alerts. Set one on any product page.</p>
            )}
            {on.builds.length > 0 && (
              <div>
                <h3>Shared builds</h3>
                <ul className="tc-chips">
                  {on.builds.map((b) => (
                    <li key={b.id}>
                      <span>
                        <Link
                          href={`/tech/pc-builder/${b.id}`}
                          prefetch={false}
                        >
                          {b.title}
                        </Link>
                        <button
                          type="button"
                          className="tc-x"
                          aria-label={`Delete the shared build ${b.title}`}
                          onClick={() =>
                            confirm(
                              `Delete “${b.title}”? Its link stops working.`,
                            ) &&
                            void techApi("/member/builds/remove", {
                              id: b.id,
                            }).then(load, (e) => notify(techMessage(e), "info"))
                          }
                        >
                          <X size={15} aria-hidden />
                        </button>
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {on.corrections.length > 0 && (
              <p className="tc-small">
                {on.corrections.length} corrections sent,{" "}
                {on.corrections.filter((c) => c.status === "accepted").length}{" "}
                accepted.
              </p>
            )}
            <div className="tc-actions">
              <button
                type="button"
                className="tc-action"
                disabled={!saved.length && !owned.length}
                onClick={() => void upload()}
              >
                Copy this browser to my profile
              </button>
              <button
                type="button"
                className="tc-action"
                disabled={!on.library.length}
                onClick={download}
              >
                Copy my profile to this browser
              </button>
              <a className="tc-action" href="/tech-api/member/export">
                Export profile data
              </a>
              <button
                type="button"
                className="tc-action"
                onClick={() =>
                  confirm(
                    "Delete all Tech data from your profile? Saved products, devices, alerts, shared builds and posts go. This cannot be undone.",
                  ) &&
                  void techApi("/member/erase", {}).then(load, (e) =>
                    notify(techMessage(e), "info"),
                  )
                }
              >
                Delete profile data
              </button>
            </div>
          </div>
        ) : mine === "out" ? (
          <div className="tc-panel tc-form">
            <p>
              A profile keeps price alerts and lets you use your lists on
              another device. It needs no email address.
            </p>
            <div className="tc-actions">
              <button
                type="button"
                className="grad-cta"
                onClick={() => setJoin(true)}
              >
                Create a profile or sign in
              </button>
            </div>
          </div>
        ) : (
          <p role="status">
            {mine === "down"
              ? "Your profile cannot be reached right now. Everything saved in this browser still works."
              : "Checking your profile…"}
          </p>
        )}
      </section>
      <section className="tc-section" aria-labelledby="data">
        <div className="grad-head">
          <h2 id="data">Data in this browser</h2>
        </div>
        <div className="tc-actions">
          <button type="button" className="tc-action" onClick={file}>
            <Download size={17} aria-hidden /> Download
          </button>
          <button type="button" className="tc-action" onClick={clear}>
            <Trash2 size={17} aria-hidden /> Delete
          </button>
        </div>
      </section>
      <JoinDialog open={join} onClose={() => setJoin(false)} onDone={load} />
    </>
  );
}
