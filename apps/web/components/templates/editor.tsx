"use client";
import {
  useCallback,
  useState,
  useRef,
  useEffect,
  type PointerEvent,
} from "react";
import { project, type Design } from "@utilora/tool-registry/templates";
import {
  fonts,
  fitProject,
  dataLayers,
  personalize,
  lime,
  issue,
  parseProject,
  shape,
  type as makeText,
  type Layer,
  type Project,
  type Sheet,
} from "@utilora/text-engine/templates";
import { recordWorkspaceDownload } from "@/lib/workspace-db";
import {
  readJSON,
  writeJSON,
  removeStored,
  readSettings,
} from "@/lib/local-store";
import { Dialog } from "@/components/ui/dialog";
import { Art } from "./art";
import { DesignAsset } from "./design-asset";
import { GradientBackground } from "./gradient-background";
import { download, picture } from "./export";

function move<T>(items: T[], from: number, to: number) {
  const next = items.slice();
  next.splice(to, 0, ...next.splice(from, 1));
  return next;
}
export default function Editor({
  design,
  close,
}: {
  design: Design;
  close: () => void;
}) {
  const [doc, set] = useState(() => project(design)),
    [slot, choose] = useState(1),
    [index, go] = useState(0),
    [selected, select] = useState(-1),
    [zoom, magnify] = useState(100),
    [status, say] = useState(""),
    [auto, save] = useState(false),
    [busy, wait] = useState(false),
    [scale, resolution] = useState(1),
    [drag, track] = useState(false);
  const past = useRef<Project[]>([]),
    future = useRef<Project[]>([]),
    proof = useRef<HTMLDivElement>(null),
    stage = useRef<HTMLDivElement>(null);
  const key = "template-" + design.id + "-" + slot;
  const page = doc.pages[index]!,
    l = page.layers[selected];
  const error = issue(doc);
  const hasImages = doc.pages.some((p) =>
    p.layers.some((a) => a.kind === "image"),
  );
  const [accent, tint] = useState(lime),
    [face, font] = useState<Layer["font"]>("Arial");
  const [consent, allow] = useState(false);
  const canSave = !hasImages || consent;
  const dirty = useRef(false);
  const dismiss = useCallback(() => {
    if (!dirty.current || confirm("Discard unsaved changes?")) close();
  }, [close]);
  const [clipped, warn] = useState(false);
  useEffect(() => {
    const svg = stage.current?.querySelector("svg");
    if (!svg) return;
    const bounds = svg.getBoundingClientRect();
    warn(
      Array.from(svg.querySelectorAll("text")).some((el) => {
        const rect = el.getBoundingClientRect();
        return (
          rect.width > 0 &&
          (rect.left < bounds.left - 1 ||
            rect.right > bounds.right + 1 ||
            rect.top < bounds.top - 1 ||
            rect.bottom > bounds.bottom + 1)
        );
      }),
    );
  }, [page, zoom]);

  useEffect(() => {
    if (!auto || !canSave) return;
    if (writeJSON(key, doc)) dirty.current = false;
    else {
      save(false);
      say("Storage full or unavailable. Export JSON to keep your work.");
    }
  }, [doc, key, auto, canSave]);
  function commit(next: Project) {
    try {
      parseProject(JSON.stringify(next), design.id);
    } catch {
      say(
        "Limit reached. Use up to 20 pages, 80 layers per page, 40 lines per field and 4 MB per project.",
      );
      return false;
    }
    past.current = [...past.current.slice(-24), doc];
    future.current = [];
    dirty.current = true;
    set(next);
    say("");
    const recent = readJSON<unknown>("template-recent", []);
    if (readSettings().saveRecentTools)
      writeJSON("template-recent", [
        doc.id,
        ...(Array.isArray(recent)
          ? recent
              .filter((id) => typeof id === "string" && id !== doc.id)
              .slice(0, 19)
          : []),
      ]);
    return true;
  }
  function history(back = true) {
    const next = (back ? past : future).current.pop();
    if (next) {
      (back ? future : past).current.push(doc);
      dirty.current = true;
      set(next);
      go(Math.min(next.pages.length - 1, index));
      select(-1);
      say("");
    }
  }
  function edit(p: Partial<Sheet>) {
    return commit({
      ...doc,
      pages: doc.pages.map((item, i) =>
        i === index ? { ...item, ...p } : item,
      ),
    });
  }
  function update(i: number, changes: Partial<Layer>) {
    edit({
      layers: page.layers.map((a, j) => (i === j ? { ...a, ...changes } : a)),
    });
  }
  function add(a: Layer) {
    if (edit({ layers: [...page.layers, a] })) select(page.layers.length);
  }
  function jump(i: number) {
    go(i);
    select(-1);
  }
  function pages(next: Sheet[], i: number) {
    if (commit({ ...doc, pages: next })) jump(i);
  }
  function press(i: number, e: PointerEvent<SVGGElement>) {
    if (e.button !== 0 || !e.isPrimary) return;
    select(i);
    track(true);
    const target = e.currentTarget,
      ratio = doc.width / target.ownerSVGElement!.getBoundingClientRect().width;
    target.setPointerCapture(e.pointerId);
    const a = page.layers[i]!;
    const snap = (v: number, max: number) =>
      Math.min(
        max,
        Math.max(0, Math.abs(v - max / 2) < 5 ? max / 2 : Math.round(v)),
      );
    let x = a.x,
      y = a.y;
    target.onpointermove = (ev) => {
      x = snap(a.x + (ev.clientX - e.clientX) * ratio, doc.width);
      y = snap(a.y + (ev.clientY - e.clientY) * ratio, doc.height);
      target.setAttribute(
        "transform",
        `translate(${x} ${y}) rotate(${a.angle})`,
      );
    };
    target.onlostpointercapture = () => {
      track(false);
      target.onpointermove = null;
      target.onlostpointercapture = null;
      if (x !== a.x || y !== a.y) update(i, { x, y });
    };
  }
  async function output(format: string) {
    wait(true);
    try {
      if (format !== "json" && error) throw Error();
      await download(doc, proof.current!.querySelector("svg")!, format, scale);
      recordWorkspaceDownload({
        toolId: "templates",
        toolName: design.title,
        filename: doc.id + "." + format,
      });
      say("Download requested.");
    } catch {
      say(
        "Export failed. Check size and input. PDF uses standard Latin fonts. Try SVG for other scripts.",
      );
    } finally {
      wait(false);
    }
  }
  function startSaving() {
    if (
      readJSON(key, null) !== null &&
      !confirm("Replace this saved draft with the current document?")
    )
      return;
    save(true);
    say("");
  }
  function restore() {
    try {
      const draft = parseProject(JSON.stringify(readJSON(key, null)), doc.id);
      if (confirm("Replace the current canvas with this local draft?")) {
        save(false);
        commit(draft);
        jump(0);
        say("Draft restored. Enable autosave to continue saving.");
      }
    } catch {
      say("No valid draft in this slot.");
    }
  }
  const text = l?.kind === "text" || l?.kind === "bill";
  return (
    <Dialog
      open
      title={design.title}
      size="large"
      className="tpl tpl-editor"
      onClose={dismiss}
    >
      <div
        onKeyDown={(e) => {
          if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
            e.preventDefault();
            history(!e.shiftKey);
          }
        }}
      >
        <div className="tpl-row">
          <button disabled={!past.current.length} onClick={() => history()}>
            Undo
          </button>
          <button
            disabled={!future.current.length}
            onClick={() => history(false)}
          >
            Redo
          </button>
          <select
            aria-label="Page"
            value={index}
            onChange={(e) => jump(+e.target.value)}
          >
            {doc.pages.map((_, i) => (
              <option key={i} value={i}>
                Page {i + 1}
              </option>
            ))}
          </select>
          <button onClick={() => pages([...doc.pages, page], doc.pages.length)}>
            Copy page
          </button>
          <button
            disabled={!index}
            onClick={() => pages(move(doc.pages, index, index - 1), index - 1)}
          >
            Move earlier
          </button>
          <button
            disabled={doc.pages.length === 1}
            onClick={() => {
              if (confirm("Delete page?"))
                pages(
                  doc.pages.filter((_, i) => i !== index),
                  0,
                );
            }}
          >
            Delete page
          </button>
          <label>
            Zoom{" "}
            <input
              type="range"
              min={40}
              max={220}
              value={zoom}
              onChange={(e) => magnify(+e.target.value)}
            />
          </label>
          <button
            onClick={() =>
              !stage.current?.requestFullscreen
                ? say("Fullscreen unavailable")
                : stage.current
                    .requestFullscreen()
                    .catch(() => say("Fullscreen unavailable"))
            }
          >
            Present
          </button>
        </div>
        <div role="status">
          {clipped &&
            "Text extends off this page. Reduce the size or insert line breaks. "}{" "}
          {error || status}{" "}
          {auto &&
            (canSave
              ? "Autosave on this device"
              : "Autosave paused for images")}
        </div>
        <div className="tpl-desk">
          <div
            className="tpl-stage"
            ref={stage}
            tabIndex={0}
            role="region"
            aria-label="Canvas"
            onKeyDown={(e) => {
              if (e.key === "ArrowRight" && index + 1 < doc.pages.length)
                jump(index + 1);
              if (e.key === "ArrowLeft" && index) jump(index - 1);
            }}
          >
            <div className="tpl-sheet" style={{ width: zoom + "%" }}>
              <Art
                doc={doc}
                index={index}
                selected={selected}
                press={press}
                guide={drag}
              />
            </div>
            <div className="tpl-show">
              <Art doc={doc} index={index} />
              <div className="tpl-row">
                <button disabled={!index} onClick={() => jump(index - 1)}>
                  Previous
                </button>
                <button
                  disabled={index === doc.pages.length - 1}
                  onClick={() => jump(index + 1)}
                >
                  Next
                </button>
                <button onClick={() => document.exitFullscreen()}>Exit</button>
              </div>
            </div>
          </div>
          <div className="tpl-controls">
            <details open={selected < 0}>
              <summary>Quick edit</summary>
              {page.layers.map((a, i) =>
                a.kind === "bill" || a.kind === "text" ? (
                  <label key={i}>
                    {a.label}
                    <textarea
                      rows={Math.min(8, a.value.split("\n").length)}
                      maxLength={1500}
                      value={a.value}
                      onChange={(e) => update(i, { value: e.target.value })}
                    />
                  </label>
                ) : null,
              )}
            </details>
            <h3>Layers</h3>
            <select
              aria-label="Selected layer"
              value={selected}
              onChange={(e) => select(+e.target.value)}
            >
              <option value={-1}>Choose or drag a layer</option>
              {page.layers.map((a, i) => (
                <option key={i} value={i}>
                  {i + 1} · {a.label}
                </option>
              ))}
            </select>
            {l && (
              <>
                {text && (
                  <label>
                    {l.label}
                    <textarea
                      rows={4}
                      value={l.value}
                      onChange={(e) =>
                        update(selected, { value: e.target.value })
                      }
                    />
                  </label>
                )}
                <div className="tpl-row">
                  {(text
                    ? (["x", "y", "angle", "size"] as const)
                    : (["x", "y", "angle", "w", "h"] as const)
                  ).map((k) => (
                    <label key={k}>
                      {k}
                      <input
                        type="number"
                        value={l[k]}
                        onChange={(e) =>
                          update(selected, { [k]: +e.target.value })
                        }
                      />
                    </label>
                  ))}
                  {l.kind !== "image" && (
                    <label>
                      Color
                      <input
                        type="color"
                        value={l.color}
                        onChange={(e) =>
                          update(selected, { color: e.target.value })
                        }
                      />
                    </label>
                  )}
                  {l.kind === "text" && (
                    <>
                      <select
                        aria-label="Font"
                        value={l.font}
                        onChange={(e) =>
                          update(selected, {
                            font: e.target.value as Layer["font"],
                          })
                        }
                      >
                        {fonts.map((f) => (
                          <option key={f}>{f}</option>
                        ))}
                      </select>
                      <button
                        aria-pressed={l.bold}
                        onClick={() => update(selected, { bold: !l.bold })}
                      >
                        Bold
                      </button>
                    </>
                  )}
                  <button
                    disabled={!selected}
                    onClick={() => {
                      edit({
                        layers: move(page.layers, selected, selected - 1),
                      });
                      select(selected - 1);
                    }}
                  >
                    Backward
                  </button>
                  <button
                    disabled={selected === page.layers.length - 1}
                    onClick={() => {
                      edit({
                        layers: move(page.layers, selected, selected + 1),
                      });
                      select(selected + 1);
                    }}
                  >
                    Forward
                  </button>
                  <button
                    onClick={() =>
                      add({
                        ...l,
                        x: Math.min(doc.width, l.x + 10),
                        y: Math.min(doc.height, l.y + 10),
                      })
                    }
                  >
                    Duplicate
                  </button>
                  <button
                    onClick={() => {
                      if (confirm("Delete layer?")) {
                        edit({
                          layers: page.layers.filter((_, i) => i !== selected),
                        });
                        select(-1);
                      }
                    }}
                  >
                    Delete layer
                  </button>
                </div>
              </>
            )}
            <div className="tpl-row">
              <button onClick={() => add(makeText("Text", "New text", 20, 20))}>
                + Text
              </button>
              <button onClick={() => add(shape(20, 20, 80, 60))}>+ Box</button>
              <button
                onClick={() => add(shape(20, 20, 60, 60, undefined, true))}
              >
                + Oval
              </button>
            </div>
            <label>
              {l?.kind === "image" ? "Replace" : "Add"} image
              <input
                type="file"
                accept="image/png,image/jpeg"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  e.target.value = "";
                  try {
                    const value = await picture(file);
                    if (l?.kind === "image") update(selected, { value });
                    else
                      add({
                        ...shape(20, 20, 100, 100),
                        label: "Image",
                        kind: "image",
                        value,
                      });
                  } catch {
                    say("Use a valid PNG or JPEG up to 4 MB and 16 MP.");
                  }
                }}
              />
            </label>
            <div className="tpl-row">
              <label>
                Background
                <input
                  type="color"
                  value={
                    page.background === "transparent"
                      ? "#ffffff"
                      : page.background
                  }
                  onChange={(e) => edit({ background: e.target.value })}
                />
              </label>
              <button onClick={() => edit({ background: "transparent" })}>
                Transparent
              </button>
            </div>
          </div>
        </div>
        <GradientBackground
          width={doc.width}
          height={doc.height}
          apply={(value, label) => {
            const rest = page.layers.filter(
              (a) => !a.label.startsWith("Gradient:"),
            );
            select(-1);
            return edit({
              layers: [
                {
                  ...shape(0, 0, doc.width, doc.height),
                  kind: "image",
                  label,
                  value,
                },
                ...rest,
              ],
            });
          }}
        />
        <DesignAsset
          width={doc.width}
          height={doc.height}
          insert={({ png, label, width, height, fill }) => {
            const layer: Layer = {
              ...shape(
                fill ? 0 : (doc.width - width) / 2,
                fill ? 0 : (doc.height - height) / 2,
                width,
                height,
              ),
              kind: "image",
              label,
              value: png,
            };
            const rest = page.layers.filter(
              (a) => !fill || !a.label.startsWith("Backdrop:"),
            );
            select(-1);
            return edit({ layers: fill ? [layer, ...rest] : [...rest, layer] });
          }}
        />
        <details>
          <summary>Insert table or bar chart</summary>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const form = new FormData(e.currentTarget);
              try {
                const layers = dataLayers(
                  String(form.get("data")),
                  form.get("kind") === "bars",
                  doc.width,
                  doc.height,
                );
                if (edit({ layers: [...page.layers, ...layers] }))
                  select(page.layers.length);
              } catch (e) {
                say(e instanceof Error ? e.message : "Invalid data.");
              }
            }}
          >
            <p>
              Enter one row per line. Separate cells with |. Charts use
              label|value rows. Text and bars become independent layers.
              Reinsert the chart to recalculate bars.
            </p>
            <label>
              Rows
              <textarea name="data" maxLength={800} required rows={3} />
            </label>
            <div className="tpl-row">
              <select aria-label="Data display" name="kind">
                <option value="table">Table with header</option>
                <option value="bars">Bar chart</option>
              </select>
              <button>Insert layers</button>
            </div>
          </form>
        </details>
        <details>
          <summary>Page size and brand</summary>
          <form
            className="tpl-row"
            key={doc.width + "-" + doc.height}
            onSubmit={(e) => {
              e.preventDefault();
              const data = new FormData(e.currentTarget);
              commit(
                fitProject(
                  doc,
                  Number(data.get("width")),
                  Number(data.get("height")),
                ),
              );
            }}
          >
            {(["width", "height"] as const).map((dim) => (
              <label key={dim}>
                {dim}{" "}
                <input
                  name={dim}
                  type="number"
                  required
                  min={100}
                  max={4096}
                  defaultValue={doc[dim]}
                />
              </label>
            ))}
            <button>Fit all pages</button>
            <button
              type="button"
              onClick={() => commit(fitProject(doc, 595, 842))}
            >
              A4
            </button>
            <button
              type="button"
              onClick={() => commit(fitProject(doc, 612, 792))}
            >
              US Letter
            </button>
          </form>
          <p>
            One design unit equals one PDF point or one pixel at 1×. Review
            resized text before printing.
          </p>
          <div className="tpl-row">
            <label>
              Accent
              <input
                type="color"
                value={accent}
                onChange={(e) => tint(e.target.value)}
              />
            </label>
            <select
              aria-label="Brand font"
              value={face}
              onChange={(e) => font(e.target.value as Layer["font"])}
            >
              {fonts.map((f) => (
                <option key={f}>{f}</option>
              ))}
            </select>
            <button
              onClick={() =>
                say(
                  writeJSON("template-brand", { accent, face })
                    ? "Brand saved locally."
                    : "Storage unavailable.",
                )
              }
            >
              Save brand
            </button>
            <button
              onClick={() => {
                const b = readJSON("template-brand", { accent: "", face: "" });
                if (
                  b &&
                  typeof b.accent === "string" &&
                  /^#[a-f0-9]{6}$/i.test(b.accent) &&
                  fonts.includes(b.face as Layer["font"])
                ) {
                  tint(b.accent);
                  font(b.face as Layer["font"]);
                } else say("No saved brand.");
              }}
            >
              Load brand
            </button>
            <button
              onClick={() =>
                commit({
                  ...doc,
                  pages: doc.pages.map((p) => ({
                    ...p,
                    background: p.background === lime ? accent : p.background,
                    layers: p.layers.map((a) => ({
                      ...a,
                      font: a.kind === "text" ? face : a.font,
                      color: a.color === lime ? accent : a.color,
                    })),
                  })),
                })
              }
            >
              Apply font and replace lime
            </button>
          </div>
        </details>
        {design.id === "honours-award" && (
          <details>
            <summary>Bulk certificates</summary>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                try {
                  const next = personalize(
                    page,
                    String(new FormData(e.currentTarget).get("names")),
                  );
                  if (
                    confirm("Replace all pages with personalized certificates?")
                  )
                    pages(next, 0);
                } catch {
                  say("Use a page with a recipient and 1–20 short names.");
                }
              }}
            >
              <label>
                One recipient per line
                <textarea name="names" required maxLength={1800} />
              </label>
              <button>Create certificate pages</button>
            </form>
          </details>
        )}
        <details open>
          <summary>Local drafts</summary>
          <div className="tpl-row">
            <select
              aria-label="Draft slot"
              value={slot}
              onChange={(e) => {
                save(false);
                choose(+e.target.value);
              }}
            >
              {[1, 2, 3].map((n) => (
                <option key={n} value={n}>
                  Draft {n}
                </option>
              ))}
            </select>
            {hasImages && (
              <label>
                <input
                  type="checkbox"
                  checked={consent}
                  onChange={(e) => allow(e.target.checked)}
                />{" "}
                Store images in local drafts
              </label>
            )}
            <button onClick={restore}>Recover draft</button>
            <button
              disabled={!auto && !canSave}
              onClick={() => (auto ? save(false) : startSaving())}
            >
              {auto ? "Stop autosave" : "Enable autosave"}
            </button>
            <button
              onClick={() => {
                if (confirm("Remove this saved draft?")) {
                  save(false);
                  removeStored(key);
                }
              }}
            >
              Clear draft
            </button>
          </div>
          <label>
            Import this design’s JSON project
            <input
              type="file"
              accept=".json"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                e.target.value = "";
                try {
                  if (file.size > 4000000) throw Error();
                  const next = parseProject(await file.text(), doc.id);
                  if (confirm("Replace the current canvas?")) {
                    save(false);
                    commit(next);
                    jump(0);
                  }
                } catch {
                  say("Invalid project or wrong design.");
                }
              }}
            />
          </label>
        </details>
        <h3>Download</h3>
        <p>
          PDF and JSON include all pages. PDF uses substitute Latin fonts. Print
          the PDF at actual size. Image formats export the current page. JPEG
          fills transparency with white.
        </p>
        <div className="tpl-row">
          <select
            aria-label="Raster resolution"
            value={scale}
            onChange={(e) => resolution(+e.target.value)}
          >
            {[1, 2, 3].map((n) => (
              <option key={n} value={n}>
                {n}×
              </option>
            ))}
          </select>
          {design.formats.map((f) => (
            <button
              key={f}
              disabled={busy || (!!error && f !== "JSON")}
              onClick={() => output(f.toLowerCase())}
            >
              {f}
            </button>
          ))}
        </div>
        <div hidden ref={proof}>
          <Art doc={doc} index={index} />
        </div>
      </div>
    </Dialog>
  );
}
