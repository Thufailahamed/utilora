"use client";

import {
  Fragment,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Copy,
  GripVertical,
  Plus,
  Redo2,
  RotateCcw,
  RotateCw,
  Scissors,
  Trash2,
  Undo2,
  X,
} from "lucide-react";
import { motionOff } from "@/components/home/motion";
import type { CanvasKind, Values } from "@/lib/pdf-fields";
import {
  formatPages,
  parsePages,
  range,
  splitGroups,
  toggleCut,
} from "@/lib/pdf-pages";
import { PageImage } from "./page-image";
import type { PdfDoc } from "./use-pdf-docs";
import { useHistory } from "./use-history";

export type CanvasProps = {
  toolId: string;
  docs: PdfDoc[];
  values: Values;
  disabled: boolean;
  set: (patch: Values) => void;
};

/* ---------- Pieces ---------- */
export function BarButton({
  label,
  icon,
  text,
  ...rest
}: {
  label: string;
  icon?: ReactNode;
  text?: boolean;
} & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      className="pt-bar-button"
      aria-label={text ? undefined : label}
      title={text ? undefined : label}
      {...rest}
    >
      {icon}
      {text && label}
    </button>
  );
}

function SizeSlider({
  size,
  onSize,
}: {
  size: number;
  onSize: (size: number) => void;
}) {
  return (
    <input
      type="range"
      className="pt-zoom"
      aria-label="Thumbnail size"
      min={96}
      max={300}
      step={4}
      value={size}
      onChange={(event) => onSize(Number(event.target.value))}
    />
  );
}

function Grid({
  size,
  children,
  label,
  still,
  ref,
}: {
  /** Nothing inside takes focus, so the list itself must for keyboard scroll. */
  still?: boolean;
  size: number;
  children: ReactNode;
  label: string;
  ref?: React.Ref<HTMLOListElement>;
}) {
  return (
    <div
      className="pt-scroll"
      {...(still ? { tabIndex: 0, role: "region", "aria-label": label } : {})}
    >
      <ol
        ref={ref}
        className="pt-grid"
        aria-label={label}
        style={{ "--thumb": `${size}px` } as React.CSSProperties}
      >
        {children}
      </ol>
    </div>
  );
}

/* ---------- Move, turn, copy and remove ---------- */
type Item = { key: string; doc: string; page: number; turn: number };

let made = 0;
const items = (doc: PdfDoc): Item[] =>
  range(1, doc.pages).map((page) => ({
    key: `${doc.id}:${page}`,
    doc: doc.id,
    page,
    turn: 0,
  }));

function Arrange({ toolId, docs, disabled, set }: CanvasProps) {
  const history = useHistory<Item[]>([]);
  const { now: list } = history;
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [size, setSize] = useState(156);
  const [drag, setDrag] = useState<string | null>(null);
  const grid = useRef<HTMLOListElement>(null);
  const known = useRef<string>("");
  const moved = useRef(false);
  const several = docs.length > 1;
  const ready = docs.filter((doc) => doc.state === "ready");
  const signature = ready.map((doc) => doc.id).join();

  // Files can join, leave or change places while pages are arranged.
  useEffect(() => {
    if (known.current === signature) return;
    const before = known.current.split(",").filter(Boolean);
    known.current = signature;
    const ids = ready.map((doc) => doc.id);
    const kept = history.current().filter((item) => ids.includes(item.doc));
    const added = ready
      .filter((doc) => !before.includes(doc.id))
      .flatMap(items);
    const next = [...kept, ...added];
    const stayed = before.filter((id) => ids.includes(id));
    if (stayed.join() !== ids.filter((id) => stayed.includes(id)).join())
      next.sort((a, b) => ids.indexOf(a.doc) - ids.indexOf(b.doc));
    history.reset(next);
    setPicked(new Set());
  });

  const original = useMemo(
    () =>
      ready
        .flatMap(items)
        .map((item) => `${item.doc}:${item.page}:0`)
        .join(),
    [signature],
  );
  useEffect(() => {
    const now = list.map(
      (item) => `${item.doc}:${item.page}:${item.turn % 360}`,
    );
    const plan = JSON.stringify(
      list.map((item) => ({
        source: docs.findIndex((doc) => doc.id === item.doc),
        page: item.page,
        rotation: ((item.turn % 360) + 360) % 360,
      })),
    );
    set({ plan: now.join() === original ? "" : plan, pageTotal: list.length });
  }, [list, signature]);

  // Pages glide to their new place.
  const places = useRef(new Map<string, DOMRect>());
  useLayoutEffect(() => {
    const next = new Map<string, DOMRect>();
    for (const node of grid.current?.children ?? []) {
      const key = (node as HTMLElement).dataset.id!;
      const box = node.getBoundingClientRect();
      const old = places.current.get(key);
      next.set(key, box);
      if (!old || motionOff()) continue;
      const x = old.left - box.left;
      const y = old.top - box.top;
      if (Math.abs(x) + Math.abs(y) > 2 && Math.abs(y) < 1200)
        node.animate([{ translate: `${x}px ${y}px` }, { translate: "0 0" }], {
          duration: 260,
          easing: "cubic-bezier(0.2, 0.9, 0.2, 1)",
        });
    }
    places.current = next;
  }, [list]);

  const chosen = list.filter((item) => picked.has(item.key));
  const change = (next: Item[]) => {
    if (next.length && next.length <= 500) history.commit(next);
  };
  const turn = (keys: Set<string>, by: number) =>
    change(
      list.map((item) =>
        keys.has(item.key) ? { ...item, turn: item.turn + by } : item,
      ),
    );
  const remove = (keys: Set<string>) => {
    change(list.filter((item) => !keys.has(item.key)));
    setPicked(new Set());
  };
  const copy = () =>
    change(
      list.flatMap((item) =>
        picked.has(item.key)
          ? [item, { ...item, key: `copy-${++made}` }]
          : [item],
      ),
    );
  const shift = (keys: Set<string>, by: 1 | -1) => {
    const next = [...list];
    const order =
      by < 0 ? range(1, next.length - 1) : range(0, next.length - 2).reverse();
    for (const at of order)
      if (keys.has(next[at]!.key) && !keys.has(next[at + by]!.key))
        [next[at], next[at + by]] = [next[at + by]!, next[at]!];
    change(next);
  };

  function startDrag(event: React.PointerEvent, key: string) {
    if (disabled || event.button !== 0) return;
    const grip = (event.target as Element).closest("[data-grip]");
    // A finger on the page scrolls; only the grip moves it.
    if (event.pointerType === "touch" && !grip) return;
    const from = { x: event.clientX, y: event.clientY };
    let live = false;
    moved.current = false;
    const move = (next: PointerEvent) => {
      if (!live) {
        if (Math.hypot(next.clientX - from.x, next.clientY - from.y) < 6)
          return;
        live = moved.current = true;
        history.keep();
        setDrag(key);
      }
      const over = document
        .elementFromPoint(next.clientX, next.clientY)
        ?.closest<HTMLElement>(".pt-grid > [data-id]")?.dataset.id;
      if (!over || over === key) return;
      const current = [...history.current()];
      const at = current.findIndex((item) => item.key === key);
      const to = current.findIndex((item) => item.key === over);
      if (at < 0 || to < 0) return;
      current.splice(to, 0, ...current.splice(at, 1));
      history.adjust(current);
    };
    const end = () => {
      setDrag(null);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", end);
      window.removeEventListener("pointercancel", end);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", end);
    window.addEventListener("pointercancel", end);
  }

  const none = chosen.length === 0;
  const byId = new Map(docs.map((doc) => [doc.id, doc]));
  return (
    <>
      <div className="pt-bar" role="toolbar" aria-label="Pages">
        <div>
          <BarButton
            label="Turn selected left"
            icon={<RotateCcw aria-hidden="true" />}
            disabled={none || disabled}
            onClick={() => turn(picked, -90)}
          />
          <BarButton
            label="Turn selected right"
            icon={<RotateCw aria-hidden="true" />}
            disabled={none || disabled}
            onClick={() => turn(picked, 90)}
          />
          <BarButton
            label="Copy selected"
            icon={<Copy aria-hidden="true" />}
            disabled={none || disabled}
            onClick={copy}
          />
          <BarButton
            label="Move selected earlier"
            icon={<ArrowLeft aria-hidden="true" />}
            disabled={none || disabled}
            onClick={() => shift(picked, -1)}
          />
          <BarButton
            label="Move selected later"
            icon={<ArrowRight aria-hidden="true" />}
            disabled={none || disabled}
            onClick={() => shift(picked, 1)}
          />
          <BarButton
            label="Remove selected"
            icon={<Trash2 aria-hidden="true" />}
            disabled={none || disabled || chosen.length === list.length}
            onClick={() => remove(picked)}
          />
        </div>
        <div>
          <BarButton
            label="Undo"
            icon={<Undo2 aria-hidden="true" />}
            disabled={!history.canUndo || disabled}
            onClick={history.undo}
          />
          <BarButton
            label="Redo"
            icon={<Redo2 aria-hidden="true" />}
            disabled={!history.canRedo || disabled}
            onClick={history.redo}
          />
        </div>
        <div>
          <BarButton
            text
            label={none ? "Select all" : `Clear ${chosen.length} selected`}
            disabled={disabled}
            onClick={() =>
              setPicked(
                none ? new Set(list.map((item) => item.key)) : new Set(),
              )
            }
          />
          <SizeSlider size={size} onSize={setSize} />
        </div>
      </div>
      <Grid size={size} ref={grid} label="Pages in the new PDF">
        {list.map((item, index) => {
          const doc = byId.get(item.doc);
          if (!doc) return null;
          const on = picked.has(item.key);
          const place = index + 1;
          return (
            <li
              key={item.key}
              data-id={item.key}
              data-on={on ? "" : undefined}
              data-drag={drag === item.key ? "" : undefined}
              onPointerDown={(event) => startDrag(event, item.key)}
            >
              <button
                type="button"
                className="pt-card"
                aria-pressed={on}
                aria-label={`Page ${item.page}${several ? ` of ${doc.name}` : ""}, position ${place}`}
                aria-keyshortcuts="Alt+ArrowLeft Alt+ArrowRight"
                disabled={disabled}
                onClick={() => {
                  if (moved.current) return void (moved.current = false);
                  const next = new Set(picked);
                  if (!next.delete(item.key)) next.add(item.key);
                  setPicked(next);
                }}
                onKeyDown={(event) => {
                  const by =
                    event.key === "ArrowLeft"
                      ? -1
                      : event.key === "ArrowRight"
                        ? 1
                        : 0;
                  if (!by || !event.altKey) return;
                  event.preventDefault();
                  shift(new Set([item.key]), by);
                }}
              >
                <PageImage doc={doc} page={item.page} turn={item.turn} />
                <Check className="pt-tick" aria-hidden="true" />
              </button>
              <div className="pt-under">
                <b>{place}</b>
                {several && (
                  <span
                    data-tone={docs.indexOf(doc) % 6}
                    title={`${doc.name}, page ${item.page}`}
                  >
                    {doc.name.replace(/\.pdf$/i, "")}
                  </span>
                )}
                <button
                  type="button"
                  tabIndex={-1}
                  data-grip
                  aria-hidden="true"
                >
                  <GripVertical />
                </button>
              </div>
              <div className="pt-quick">
                <BarButton
                  label={`Turn page ${place} right`}
                  icon={<RotateCw aria-hidden="true" />}
                  disabled={disabled}
                  onClick={() => turn(new Set([item.key]), 90)}
                />
                <BarButton
                  label={`Remove page ${place}`}
                  icon={<X aria-hidden="true" />}
                  disabled={disabled || list.length === 1}
                  onClick={() => remove(new Set([item.key]))}
                />
              </div>
            </li>
          );
        })}
      </Grid>
      <p className="sr-only" aria-live="polite">
        {list.length} pages in the new PDF
        {toolId === "pdf_merge" ? ` from ${docs.length} files` : ""}
      </p>
    </>
  );
}

/* ---------- Turn pages ---------- */
function Turn({ docs, disabled, set }: CanvasProps) {
  const doc = docs[0]!;
  const [turns, setTurns] = useState<Record<number, number>>({});
  const [size, setSize] = useState(156);
  const all = range(1, doc.pages);
  useEffect(() => {
    const angle = (page: number) => (((turns[page] ?? 0) % 360) + 360) % 360;
    set({
      plan: all.some(angle)
        ? JSON.stringify(
            all.map((page) => ({ source: 0, page, rotation: angle(page) })),
          )
        : "",
    });
  }, [turns, doc.pages]);
  const by = (pages: number[], angle: number) =>
    setTurns((current) => ({
      ...current,
      ...Object.fromEntries(
        pages.map((page) => [page, (current[page] ?? 0) + angle]),
      ),
    }));
  return (
    <>
      <div className="pt-bar" role="toolbar" aria-label="Turn pages">
        <div>
          <BarButton
            text
            label="All left"
            icon={<RotateCcw aria-hidden="true" />}
            disabled={disabled}
            onClick={() => by(all, -90)}
          />
          <BarButton
            text
            label="All right"
            icon={<RotateCw aria-hidden="true" />}
            disabled={disabled}
            onClick={() => by(all, 90)}
          />
          <BarButton
            text
            label="Start over"
            disabled={disabled || !Object.values(turns).some((v) => v % 360)}
            onClick={() => setTurns({})}
          />
        </div>
        <div>
          <SizeSlider size={size} onSize={setSize} />
        </div>
      </div>
      <Grid size={size} label="Pages">
        {all.map((page) => {
          const angle = (((turns[page] ?? 0) % 360) + 360) % 360;
          return (
            <li key={page} data-on={angle ? "" : undefined}>
              <button
                type="button"
                className="pt-card"
                aria-label={`Turn page ${page} right${angle ? `, now ${angle} degrees` : ""}`}
                disabled={disabled}
                onClick={() => by([page], 90)}
              >
                <PageImage doc={doc} page={page} turn={turns[page] ?? 0} />
              </button>
              <div className="pt-under">
                <b>{page}</b>
                {angle > 0 && <span>{angle}°</span>}
              </div>
              <div className="pt-quick">
                <BarButton
                  label={`Turn page ${page} left`}
                  icon={<RotateCcw aria-hidden="true" />}
                  disabled={disabled}
                  onClick={() => by([page], -90)}
                />
              </div>
            </li>
          );
        })}
      </Grid>
    </>
  );
}

/* ---------- Pick pages ---------- */
function Pick({
  toolId,
  docs,
  values,
  disabled,
  set,
  field = "pages",
}: CanvasProps & { field?: string }) {
  const doc = docs[0]!;
  const [size, setSize] = useState(156);
  const last = useRef<number | null>(null);
  const all = range(1, doc.pages);
  const picked = new Set(parsePages(String(values[field] ?? ""), doc.pages));
  const write = (pages: Iterable<number>) => {
    const next = [...new Set(pages)];
    set({
      [field]:
        next.length === doc.pages && toolId !== "pdf_delete_pages"
          ? "all"
          : formatPages(next),
    });
  };
  const removing = toolId === "pdf_delete_pages";
  const copies = toolId === "pdf_duplicate_pages" ? Number(values.copies) : 0;
  return (
    <>
      <div className="pt-bar" role="toolbar" aria-label="Choose pages">
        <div>
          <BarButton
            text
            label="All"
            disabled={disabled}
            onClick={() => write(all)}
          />
          <BarButton
            text
            label="None"
            disabled={disabled}
            onClick={() => write([])}
          />
          {doc.pages > 2 && (
            <>
              <BarButton
                text
                label="Odd"
                disabled={disabled}
                onClick={() => write(all.filter((page) => page % 2))}
              />
              <BarButton
                text
                label="Even"
                disabled={disabled}
                onClick={() => write(all.filter((page) => page % 2 === 0))}
              />
            </>
          )}
        </div>
        <div>
          <span aria-live="polite">
            {picked.size} of {doc.pages}
          </span>
          <SizeSlider size={size} onSize={setSize} />
        </div>
      </div>
      <Grid size={size} label="Pages">
        {all.map((page) => {
          const on = picked.has(page);
          return (
            <li
              key={page}
              data-on={on ? "" : undefined}
              data-gone={removing && on ? "" : undefined}
            >
              <button
                type="button"
                className="pt-card"
                aria-pressed={on}
                aria-label={`Page ${page}`}
                disabled={disabled}
                onClick={(event) => {
                  const next = new Set(picked);
                  const run =
                    event.shiftKey && last.current
                      ? range(
                          Math.min(last.current, page),
                          Math.max(last.current, page),
                        )
                      : [page];
                  for (const at of run)
                    if (on) next.delete(at);
                    else next.add(at);
                  last.current = page;
                  write(next);
                }}
              >
                <PageImage doc={doc} page={page} />
                {removing ? (
                  <Trash2 className="pt-tick" aria-hidden="true" />
                ) : (
                  <Check className="pt-tick" aria-hidden="true" />
                )}
              </button>
              <div className="pt-under">
                <b>{page}</b>
                {on && copies > 0 && <span>{copies + 1} in total</span>}
              </div>
            </li>
          );
        })}
      </Grid>
    </>
  );
}

/* ---------- Split ---------- */
function Split(props: CanvasProps) {
  const { docs, values, disabled, set } = props;
  const doc = docs[0]!;
  const [size, setSize] = useState(156);
  const mode = String(values.mode);
  const ranges = String(values.ranges ?? "");
  const choice = {
    mode,
    ranges,
    interval: Number(values.interval),
    selectedPages: String(values.selectedPages ?? ""),
  };
  const groups = splitGroups(choice, doc.pages);
  useEffect(() => {
    if (!ranges.trim()) set({ ranges: formatPages(range(1, doc.pages)) });
  }, [doc.id, doc.pages]);

  const count = groups?.length ?? 0;
  const groupOf = (page: number) =>
    groups?.findIndex((group) => group.includes(page)) ?? -1;
  const cutting = mode === "ranges";
  return (
    <>
      <div className="pt-bar">
        <div>
          <span aria-live="polite">
            {count > 1
              ? `${count} files`
              : cutting
                ? "Click a gap between pages to cut"
                : mode === "selected"
                  ? "Click the pages that go in the first file"
                  : "One file"}
          </span>
        </div>
        <div>
          <SizeSlider size={size} onSize={setSize} />
        </div>
      </div>
      <Grid size={size} label="Pages, coloured by output file">
        {range(1, doc.pages).map((page) => {
          const group = groupOf(page);
          const cut = groups?.some((pages) => pages.at(-1) === page) ?? false;
          const picking = mode === "selected";
          const picked = new Set(
            parsePages(choice.selectedPages, doc.pages) ?? [],
          );
          return (
            <li
              key={page}
              data-tone={count > 1 && group >= 0 ? group % 6 : undefined}
            >
              {picking ? (
                <button
                  type="button"
                  className="pt-card"
                  aria-pressed={picked.has(page)}
                  aria-label={`Page ${page}`}
                  disabled={disabled}
                  onClick={() => {
                    if (!picked.delete(page)) picked.add(page);
                    set({ selectedPages: formatPages(picked) });
                  }}
                >
                  <PageImage doc={doc} page={page} />
                  {picked.has(page) && (
                    <Check className="pt-tick is-on" aria-hidden="true" />
                  )}
                </button>
              ) : (
                <div className="pt-card">
                  <PageImage doc={doc} page={page} />
                </div>
              )}
              <div className="pt-under">
                <b>{page}</b>
                {count > 1 && <span>File {group + 1}</span>}
              </div>
              {cutting && page < doc.pages && (
                <button
                  type="button"
                  className="pt-gap"
                  aria-pressed={cut}
                  aria-label={`Cut after page ${page}`}
                  disabled={disabled}
                  onClick={() =>
                    set({ ranges: toggleCut(ranges, page, doc.pages) })
                  }
                >
                  <Scissors aria-hidden="true" />
                </button>
              )}
            </li>
          );
        })}
      </Grid>
    </>
  );
}

/* ---------- Insert ---------- */
function Insert({ docs, values, disabled, set }: CanvasProps) {
  const [base, extra] = docs as [PdfDoc, PdfDoc | undefined];
  const [size, setSize] = useState(156);
  const after = Math.min(base.pages, Math.max(0, Number(values.afterPage)));
  const blank = Math.min(100, Math.max(0, Number(values.blankPages) || 0));
  const coming =
    extra?.state === "ready"
      ? (parsePages(String(values.pages), extra.pages) ?? [])
      : [];
  const gap = (at: number) => (
    <button
      type="button"
      className="pt-gap"
      data-side={at === 0 ? "start" : undefined}
      aria-pressed={after === at}
      aria-label={at ? `Insert after page ${at}` : "Insert at the start"}
      disabled={disabled}
      onClick={() => set({ afterPage: at })}
    >
      <Plus aria-hidden="true" />
    </button>
  );
  const added = (
    <Fragment key="added">
      {coming.map((page) => (
        <li key={`new-${page}`} data-tone="0" className="is-new">
          <div className="pt-card">
            <PageImage doc={extra!} page={page} />
          </div>
          <div className="pt-under">
            <b>{page}</b>
            <span>{extra!.name.replace(/\.pdf$/i, "")}</span>
          </div>
        </li>
      ))}
      {range(1, blank).map((number) => (
        <li key={`blank-${number}`} data-tone="0" className="is-new">
          <div className="pt-card">
            <span
              className="pt-page"
              style={{
                aspectRatio: `${base.first.width} / ${base.first.height}`,
              }}
            />
          </div>
          <div className="pt-under">
            <span>Blank page</span>
          </div>
        </li>
      ))}
    </Fragment>
  );
  return (
    <>
      <div className="pt-bar">
        <div>
          <span aria-live="polite">
            {coming.length + blank
              ? `${coming.length + blank} new ${coming.length + blank === 1 ? "page" : "pages"} ${after ? `after page ${after}` : "at the start"}`
              : "Add a second PDF or some blank pages"}
          </span>
        </div>
        <div>
          <SizeSlider size={size} onSize={setSize} />
        </div>
      </div>
      <Grid size={size} label="Pages of the new PDF">
        {after === 0 && added}
        {range(1, base.pages).map((page) => (
          <Fragment key={page}>
            <li>
              {page === 1 && gap(0)}
              <div className="pt-card">
                <PageImage doc={base} page={page} />
              </div>
              <div className="pt-under">
                <b>{page}</b>
              </div>
              {gap(page)}
            </li>
            {after === page && added}
          </Fragment>
        ))}
      </Grid>
    </>
  );
}

/* ---------- Just look ---------- */
export function PageList({
  doc,
  reverse = false,
}: {
  doc: PdfDoc;
  reverse?: boolean;
}) {
  const [size, setSize] = useState(doc.pages === 1 ? 300 : 180);
  const all = range(1, doc.pages);
  return (
    <>
      <div className="pt-bar">
        <div>
          <span>
            {doc.pages} {doc.pages === 1 ? "page" : "pages"}
          </span>
        </div>
        <div>
          <SizeSlider size={size} onSize={setSize} />
        </div>
      </div>
      <Grid still size={size} label="Pages">
        {(reverse ? all.reverse() : all).map((page) => (
          <li key={page}>
            <div className="pt-card">
              <PageImage
                doc={doc}
                page={page}
                width={Math.min(900, size * 2)}
              />
            </div>
            <div className="pt-under">
              <b>{page}</b>
            </div>
          </li>
        ))}
      </Grid>
    </>
  );
}

export function Board({ kind, ...props }: CanvasProps & { kind: CanvasKind }) {
  switch (kind) {
    case "arrange":
      return <Arrange {...props} />;
    case "turn":
      return <Turn {...props} />;
    case "pick":
      return <Pick {...props} />;
    case "split":
      return <Split {...props} />;
    case "insert":
      return <Insert {...props} />;
    default:
      return <PageList doc={props.docs[0]!} reverse={kind === "reverse"} />;
  }
}
