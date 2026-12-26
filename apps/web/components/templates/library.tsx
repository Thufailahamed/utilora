"use client";

import {
  useDeferredValue,
  useEffect,
  useState,
  type CSSProperties,
} from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  Download,
  ExternalLink,
  FolderPlus,
  Pause,
  Play,
  Search,
} from "lucide-react";
import {
  communityLinks,
  communityPreview,
  communityTemplates,
  licenseParts,
  type CommunityTemplate,
} from "@utilora/tool-registry/community-templates";
import {
  templateCatalog,
  type TemplateSummary,
} from "@utilora/tool-registry/templates-catalog";
import { Dialog } from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/primitives";
import { WeightText } from "@/components/home/weight-text";
import { SheetWall } from "./sheet-wall";
import { readJSON, useLocalValue, writeJSON } from "@/lib/local-store";

type Item = {
  id: string;
  title: string;
  category: string;
  app: string;
  author: string;
  license: string;
  preview: string;
  width: number;
  height: number;
  updated: string;
  text: string;
  community?: CommunityTemplate;
};
type Form = {
  id: string;
  number: string;
  title: string;
  category: string;
  source: string;
  pdf?: string;
  pages?: number;
  sha256?: string;
};
type Group = { name: string; ids: string[] };

const PAGE = 48;
const FORMS = "Official forms";
const SAVED = "Saved";
const DRAFTS = "Your edits";
const WIDE = new Set(["Presentations", "Websites", "Diagrams"]);
const CATEGORIES = [
  "Resumes",
  "Presentations",
  "Websites",
  "Diagrams",
  "Letters & invoices",
  "Posters & flyers",
  "Reports & notes",
  "Papers",
  "Theses",
  "Books",
  "Budgets & planners",
  "Cards & social",
  "Education",
];
const PUBLISHERS: Record<string, string> = {
  gsa: "U.S. General Services Administration",
  court: "U.S. Courts",
  irs: "Internal Revenue Service",
};
const EDITABLE_CATEGORY: Record<string, string> = {
  Career: "Resumes",
  Business: "Reports & notes",
  Finance: "Budgets & planners",
  Planners: "Budgets & planners",
  Presentations: "Presentations",
  Posters: "Posters & flyers",
  Education: "Education",
  Certificates: "Cards & social",
  Lifestyle: "Cards & social",
  Social: "Cards & social",
  Branding: "Cards & social",
};
const editableCategory = (item: TemplateSummary) =>
  /^(Invoice|Quotation|Receipt|Letterhead)$/.test(item.subcategory)
    ? "Letters & invoices"
    : (EDITABLE_CATEGORY[item.group] ?? "Reports & notes");

const items: Item[] = [
  ...communityTemplates.map((t) => ({
    id: t.id,
    title: t.title,
    category: t.category,
    app: communityLinks(t).app,
    author: t.author,
    license: t.license,
    preview: communityPreview(t.id),
    width: t.width,
    height: t.height,
    updated: t.updated ?? "",
    text: [t.title, t.description, t.author, t.category, t.license]
      .join(" ")
      .toLowerCase(),
    community: t,
  })),
  ...templateCatalog.map((t) => ({
    id: t.id,
    title: t.title,
    category: editableCategory(t),
    app: "ZappyKit",
    author: t.author ?? "ZappyKit",
    license: t.license,
    preview: t.previewPath,
    width: t.width,
    height: t.height,
    updated: "",
    text: [
      t.title,
      t.description,
      t.author ?? "",
      t.license,
      t.group,
      t.subcategory,
      ...t.tags,
    ]
      .join(" ")
      .toLowerCase(),
  })),
];
const counts = new Map<string, number>();
for (const item of items)
  counts.set(item.category, (counts.get(item.category) ?? 0) + 1);
const licenses = [
  ...new Set(
    items.flatMap((item) => licenseParts(item.license)).map((l) => l.id),
  ),
].sort();

const shape = (item: Item) =>
  item.width > item.height * 1.05
    ? "Landscape"
    : item.height > item.width * 1.05
      ? "Portrait"
      : "Square";
const itemIds = new Set(items.map((item) => item.id));
const isForm = (id: string) => /^(gsa|court|irs)-/.test(id);
/** Drops ids saved for templates that are no longer published. */
const published = (id: string) => itemIds.has(id) || isForm(id);
const formatCount = (value: number) => value.toLocaleString("en");

function readIds(key: string) {
  const ids = readJSON<unknown>(key, []);
  return Array.isArray(ids)
    ? ids.filter((id): id is string => typeof id === "string")
    : [];
}
function readGroups(): Group[] {
  const saved = readJSON<unknown>("template-collections", []);
  return Array.isArray(saved)
    ? saved
        .filter(
          (g): g is Group =>
            Boolean(g) &&
            typeof (g as Group).name === "string" &&
            Array.isArray((g as Group).ids) &&
            (g as { ids: unknown[] }).ids.every((id) => typeof id === "string"),
        )
        .slice(0, 30)
    : [];
}
function store(key: string, value: unknown) {
  const saved = writeJSON(key, value);
  if (!saved) alert("Could not save. Browser storage is unavailable.");
  return saved;
}

export function Library({ formCount }: { formCount: number }) {
  const [paused, setPaused] = useState(false);
  const [input, setInput] = useState("");
  const [view, setView] = useState("All");
  const [app, setApp] = useState("");
  const [orientation, setOrientation] = useState("");
  const [license, setLicense] = useState("");
  const [sort, setSort] = useState("");
  const [formCategory, setFormCategory] = useState("");
  const [collection, setCollection] = useState("");
  const [limit, setLimit] = useState(PAGE);
  const [open, setOpen] = useState<string | null>(null);
  const [forms, setForms] = useState<Form[] | null>(null);
  const [formError, setFormError] = useState(false);

  const saved = useLocalValue(() => readIds("template-stars"), []);
  const groups = useLocalValue(readGroups, []);
  const edited = useLocalValue(() => {
    const recent = readIds("template-recent");
    const drafts = templateCatalog
      .filter((t) =>
        [1, 2, 3].some((n) => readJSON(`template-${t.id}-${n}`, null) !== null),
      )
      .map((t) => t.id);
    return [...new Set([...recent, ...drafts])].filter((id) => itemIds.has(id));
  }, [] as string[]);

  const terms = useDeferredValue(input)
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean);
  const found = (text: string) => terms.every((term) => text.includes(term));

  // The form list is large and rarely needed, so it loads on first use.
  const needForms = view === FORMS || view === SAVED || terms.length > 0;
  useEffect(() => {
    if (!needForms || forms || formError) return;
    let active = true;
    import("@utilora/tool-registry/official-forms")
      .then((module) => {
        if (active) setForms(module.default as Form[]);
      })
      .catch(() => {
        if (active) setFormError(true);
      });
    return () => {
      active = false;
    };
  }, [needForms, forms, formError]);

  const group = groups.find((g) => g.name === collection);
  const kept = (id: string) => (group ? group.ids : saved).includes(id);

  const matches =
    view === FORMS
      ? []
      : items.filter(
          (item) =>
            (view === "All" ||
              (view === SAVED && kept(item.id)) ||
              (view === DRAFTS && edited.includes(item.id)) ||
              view === item.category) &&
            (!app || item.app === app) &&
            (!orientation || shape(item) === orientation) &&
            (!license ||
              licenseParts(item.license).some((l) => l.id === license)) &&
            found(item.text),
        );
  if (sort === "Name")
    matches.sort((a, b) => a.title.localeCompare(b.title, "en"));
  if (sort === "Newest")
    matches.sort((a, b) => b.updated.localeCompare(a.updated));
  if (view === DRAFTS && !sort)
    matches.sort((a, b) => edited.indexOf(a.id) - edited.indexOf(b.id));

  const formMatches = (forms ?? [])
    .filter(
      (form) =>
        (view !== SAVED || kept(form.id)) &&
        (view !== FORMS || !formCategory || form.category === formCategory) &&
        found(
          [
            form.title,
            form.number,
            form.category,
            PUBLISHERS[form.id.split("-")[0]!],
          ]
            .join(" ")
            .toLowerCase(),
        ),
    )
    .sort((a, b) => Number(Boolean(b.sha256)) - Number(Boolean(a.sha256)));
  const showForms = view === FORMS || view === SAVED;
  const resultCount = matches.length + (showForms ? formMatches.length : 0);
  const visible = matches.slice(0, limit);
  const visibleForms = showForms
    ? formMatches.slice(0, Math.max(0, limit - visible.length))
    : [];

  const current = items.find((item) => item.id === open)?.community;
  const siblings = matches.filter((item) => item.community);
  const at = siblings.findIndex((item) => item.id === open);

  function choose(next: string) {
    setView(next);
    setLimit(PAGE);
    if (next !== SAVED) setCollection("");
  }
  function refine(set: (value: string) => void, value: string) {
    set(value);
    setLimit(PAGE);
  }
  function reset() {
    setInput("");
    setApp("");
    setOrientation("");
    setLicense("");
    setFormCategory("");
    choose("All");
  }
  function toggleSaved(id: string) {
    store(
      "template-stars",
      saved.includes(id) ? saved.filter((x) => x !== id) : [...saved, id],
    );
  }
  function addToCollection(id: string) {
    const name = prompt("Collection name", collection)?.trim();
    if (!name) return;
    const existing = groups.find((g) => g.name === name);
    if (name.length > 48 || (!existing && groups.length >= 30)) {
      alert("Use a name under 48 characters. You can keep 30 collections.");
      return;
    }
    store("template-collections", [
      { name, ids: [...new Set([...(existing?.ids ?? []), id])] },
      ...groups.filter((g) => g.name !== name),
    ]);
  }

  const actions = (id: string, title: string) => (
    <div className="tg-actions">
      <button
        type="button"
        aria-label={`Add ${title} to a collection`}
        onClick={() => addToCollection(id)}
      >
        <FolderPlus size={17} aria-hidden="true" />
      </button>
      <button
        type="button"
        aria-label={`Save ${title}`}
        aria-pressed={saved.includes(id)}
        onClick={() => toggleSaved(id)}
      >
        <Bookmark size={17} aria-hidden="true" />
      </button>
    </div>
  );
  const select = (
    label: string,
    value: string,
    set: (value: string) => void,
    options: string[],
    empty: string,
  ) => (
    <select
      aria-label={label}
      value={value}
      onChange={(event) => refine(set, event.target.value)}
    >
      <option value="">{empty}</option>
      {options.map((option) => (
        <option key={option}>{option}</option>
      ))}
    </select>
  );
  const tab = (name: string, count?: number) => (
    <button
      key={name}
      type="button"
      aria-pressed={view === name}
      onClick={() => choose(name)}
    >
      {name}
      {count !== undefined && <span>{formatCount(count)}</span>}
    </button>
  );

  return (
    <>
      <header className="tg-hero dsn-hero">
        <SheetWall paused={paused} onOpen={setOpen} />
        <div className="tg-hero-copy">
          <h1>
            <WeightText>Start with a great template.</WeightText>
          </h1>
          <p>
            {formatCount(items.length)} free designs from authors around the
            world. Find one, open it and make it yours.
          </p>
          <div className="tg-find">
            <label className="tg-search">
              <Search size={20} aria-hidden="true" />
              <input
                type="search"
                aria-label="Search templates"
                placeholder="Try “invoice” or “pitch”"
                value={input}
                onChange={(event) => refine(setInput, event.target.value)}
              />
            </label>
            <button
              type="button"
              className="tg-rest"
              aria-label={
                paused ? "Play background motion" : "Pause background motion"
              }
              data-paused={paused || undefined}
              onClick={() => setPaused(!paused)}
            >
              {paused ? (
                <Play size={17} aria-hidden="true" />
              ) : (
                <Pause size={17} aria-hidden="true" />
              )}
            </button>
          </div>
        </div>
      </header>

      <div className="tg-dock">
        <div className="tg-tabs" role="group" aria-label="Template categories">
          {tab("All", items.length)}
          {CATEGORIES.filter((name) => counts.has(name)).map((name) =>
            tab(name, counts.get(name)),
          )}
          {tab(FORMS, formCount)}
          {tab(SAVED, saved.filter(published).length)}
          {edited.length > 0 && tab(DRAFTS, edited.length)}
        </div>

        <div className="tg-bar">
          <p role="status">
            {view === FORMS && !forms && !formError
              ? "Loading forms…"
              : `${formatCount(resultCount)} ${
                  view === FORMS ? "form" : "template"
                }${resultCount === 1 ? "" : "s"}`}
          </p>
          <div>
            {view === SAVED && groups.length > 0 && (
              <>
                {select(
                  "Collection",
                  collection,
                  setCollection,
                  groups.map((g) => g.name),
                  "All saved",
                )}
                {group && (
                  <button
                    type="button"
                    className="button button-secondary"
                    onClick={() => {
                      if (
                        confirm(`Delete the collection “${group.name}”?`) &&
                        store(
                          "template-collections",
                          groups.filter((g) => g.name !== group.name),
                        )
                      )
                        setCollection("");
                    }}
                  >
                    Delete collection
                  </button>
                )}
              </>
            )}
            {view === FORMS ? (
              select(
                "Form category",
                formCategory,
                setFormCategory,
                [...new Set((forms ?? []).map((f) => f.category))].sort(),
                "All form types",
              )
            ) : (
              <>
                {select(
                  "Opens in",
                  app,
                  setApp,
                  ["ZappyKit", "Typst", "draw.io", "HTML"],
                  "Opens in any app",
                )}
                {select(
                  "Orientation",
                  orientation,
                  setOrientation,
                  ["Portrait", "Landscape", "Square"],
                  "Any shape",
                )}
                {select(
                  "License",
                  license,
                  setLicense,
                  licenses,
                  "Any license",
                )}
                {select(
                  "Sort",
                  sort,
                  setSort,
                  ["Newest", "Name"],
                  "Recommended",
                )}
              </>
            )}
          </div>
        </div>
      </div>

      <div className="tg-results">
        {view !== FORMS &&
          view !== SAVED &&
          terms.length > 0 &&
          formMatches.length > 0 && (
            <button
              type="button"
              className="tg-form-link"
              onClick={() => choose(FORMS)}
            >
              {formatCount(formMatches.length)} official{" "}
              {formMatches.length === 1 ? "form matches" : "forms match"} your
              search <ArrowRight size={16} aria-hidden="true" />
            </button>
          )}
        {view === FORMS && (
          <p className="tg-note">
            These open on the issuing agency’s website. Check the current
            revision before use.
          </p>
        )}
        {formError && showForms && (
          <p className="tg-note" role="alert">
            The form list did not load.{" "}
            <button
              type="button"
              className="button button-secondary button-small"
              onClick={() => setFormError(false)}
            >
              Try again
            </button>
          </p>
        )}

        {resultCount > 0 ? (
          <div className="tg-grid" data-wide={WIDE.has(view) || undefined}>
            {visible.map((item) => {
              const face = (
                <>
                  <span
                    className="tg-tile"
                    style={
                      { "--art": `url("${item.preview}")` } as CSSProperties
                    }
                  >
                    <img
                      src={item.preview}
                      alt=""
                      width={item.width}
                      height={item.height}
                      loading="lazy"
                      decoding="async"
                    />
                  </span>
                  <span className="tg-title">{item.title}</span>
                </>
              );
              return (
                <article key={item.id} data-id={item.id}>
                  {item.community ? (
                    <button
                      type="button"
                      className="tg-open"
                      aria-haspopup="dialog"
                      onClick={() => setOpen(item.id)}
                    >
                      {face}
                    </button>
                  ) : (
                    <Link className="tg-open" href={"/templates/" + item.id}>
                      {face}
                    </Link>
                  )}
                  <p>
                    <span>{item.author}</span>
                    <span>
                      {item.app === "ZappyKit" ? "Edit here" : item.app}
                    </span>
                  </p>
                  {actions(item.id, item.title)}
                </article>
              );
            })}
            {visibleForms.map((form) => (
              <article key={form.id} data-id={form.id}>
                <a
                  className="tg-open"
                  href={form.pdf ?? form.source}
                  rel="noreferrer"
                >
                  <span className="tg-tile">
                    {form.sha256 ? (
                      <img
                        src={`/templates-previews/forms/${form.id}.png`}
                        alt=""
                        loading="lazy"
                        decoding="async"
                      />
                    ) : (
                      <span className="tg-number">{form.number}</span>
                    )}
                  </span>
                  <span className="tg-title">{form.title}</span>
                </a>
                <p>
                  <span>{PUBLISHERS[form.id.split("-")[0]!]}</span>
                  <span>{form.pdf ? "PDF" : "Web page"}</span>
                </p>
                {actions(form.id, form.title)}
              </article>
            ))}
          </div>
        ) : (
          (view !== FORMS || forms) && (
            <EmptyState
              title={
                view === SAVED && !input
                  ? "Nothing saved yet"
                  : "No templates match"
              }
              description={
                view === SAVED && !input
                  ? "Use the bookmark on any template to keep it here. Saved templates stay in this browser."
                  : "Try a shorter search or remove a filter."
              }
              actions={
                <button
                  type="button"
                  className="button button-primary"
                  onClick={reset}
                >
                  Show all templates
                </button>
              }
            />
          )
        )}

        {visible.length + visibleForms.length < resultCount && (
          <div className="tg-more">
            <button
              type="button"
              className="button button-primary button-large"
              onClick={() => setLimit(limit + PAGE)}
            >
              Show more
            </button>
            <p>
              {formatCount(visible.length + visibleForms.length)} of{" "}
              {formatCount(resultCount)}
            </p>
          </div>
        )}
      </div>

      {current && (
        <Preview
          template={current}
          saved={saved.includes(current.id)}
          onSave={() => toggleSaved(current.id)}
          onClose={() => setOpen(null)}
          previous={siblings[at - 1]?.id}
          next={at < 0 ? undefined : siblings[at + 1]?.id}
          onMove={setOpen}
        />
      )}
    </>
  );
}

function Preview({
  template,
  saved,
  onSave,
  onClose,
  previous,
  next,
  onMove,
}: {
  template: CommunityTemplate;
  saved: boolean;
  onSave: () => void;
  onClose: () => void;
  previous?: string;
  next?: string;
  onMove: (id: string) => void;
}) {
  const links = communityLinks(template);
  return (
    <Dialog
      open
      onClose={onClose}
      title={template.title}
      description={`By ${template.author}`}
      size="large"
      className="tg-dialog"
    >
      <div className="tg-preview">
        <div className="tg-stage">
          <img
            key={template.id}
            src={communityPreview(template.id)}
            width={template.width}
            height={template.height}
            alt={`Preview of ${template.title}`}
          />
        </div>
        <div className="tg-info">
          <p>{template.description}</p>
          <a
            className="button button-primary button-large"
            href={links.open}
            target="_blank"
            rel="noopener noreferrer"
          >
            {links.openLabel} <ExternalLink size={17} aria-hidden="true" />
          </a>
          <div className="tg-info-row">
            <a
              className="button button-secondary"
              href={links.download}
              target="_blank"
              rel="noopener noreferrer"
            >
              <Download size={17} aria-hidden="true" /> Download
            </a>
            <button
              type="button"
              className="button button-secondary"
              aria-pressed={saved}
              onClick={onSave}
            >
              <Bookmark
                size={17}
                aria-hidden="true"
                fill={saved ? "currentColor" : "none"}
              />
              {saved ? "Saved" : "Save"}
            </button>
          </div>
          {template.source === "typst" && (
            <p className="tg-hint">
              Typst is a free web editor for documents. It asks you to sign in.
            </p>
          )}
          <dl>
            <dt>Category</dt>
            <dd>{template.category}</dd>
            <dt>File type</dt>
            <dd>{links.format}</dd>
            <dt>License</dt>
            <dd>
              {licenseParts(template.license).map((part, index) => (
                <span key={part.id}>
                  {index > 0 && ", "}
                  <a href={part.url} target="_blank" rel="noopener noreferrer">
                    {part.id}
                  </a>
                </span>
              ))}
            </dd>
            <dt>Source</dt>
            <dd>
              <a href={links.page} target="_blank" rel="noopener noreferrer">
                {links.sourceName}
              </a>
            </dd>
            {template.updated && (
              <>
                <dt>Updated</dt>
                <dd>{template.updated}</dd>
              </>
            )}
          </dl>
          <p className="tg-hint">
            Preview resized from the original. The author’s license applies.
          </p>
          <div className="tg-info-row tg-move">
            <button
              type="button"
              className="button button-secondary"
              disabled={!previous}
              onClick={() => previous && onMove(previous)}
            >
              <ArrowLeft size={17} aria-hidden="true" /> Previous
            </button>
            <button
              type="button"
              className="button button-secondary"
              disabled={!next}
              onClick={() => next && onMove(next)}
            >
              Next <ArrowRight size={17} aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
    </Dialog>
  );
}
