"use client";

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  useTransition,
  type ReactNode,
} from "react";
import { flushSync } from "react-dom";
import { useRouter } from "next/navigation";
import {
  ArrowUpRight,
  FileImage,
  FileText,
  LoaderCircle,
  Plus,
  Search,
  X,
} from "lucide-react";
import { motionOff } from "@/components/home/motion";
import { preparePickedFiles } from "@/components/processing/file-selection";
import { formatBytes } from "@/lib/format";
import { filterPdfGroups, type PdfToolGroup } from "@/lib/pdf-groups";
import {
  TRAY_ACCEPT,
  TRAY_POLICY,
  handOff,
  pdfToolsFor,
  pdfTray,
} from "@/lib/pdf-tray";
import { PdfDesk } from "./pdf-desk";
import { PdfIcon } from "./pdf-icon";
import { PdfSheets } from "./pdf-sheets";
import { usePdfFacts, type PdfFacts } from "./use-pdf-facts";

type Suggestion = { id: string; why: string };

const LARGE_FILE = 2 * 1024 * 1024;

/** Reasons come from the file itself, never from usage numbers. */
function suggest(facts: PdfFacts, size: number): Suggestion[] {
  if (facts.state === "locked")
    return [
      {
        id: "pdf_unlock",
        why: "This PDF has a password. Unlock it first, then carry on.",
      },
    ];
  if (facts.state === "damaged")
    return [
      {
        id: "pdf_repair",
        why: "This PDF does not open cleanly. Try a repair.",
      },
    ];
  const list: Suggestion[] = [];
  if (!facts.hasText)
    list.push({
      id: "pdf_ocr",
      why: "No text on the first pages. Make a scan searchable.",
    });
  if (facts.formFields)
    list.push({
      id: "pdf_fill_forms",
      why: `It has ${facts.formFields} form ${facts.formFields === 1 ? "field" : "fields"} to fill in.`,
    });
  if (size > LARGE_FILE)
    list.push({
      id: "pdf_compress",
      why: `It weighs ${formatBytes(size)}. See how much can go.`,
    });
  if (facts.pages > 1)
    list.push({
      id: "pdf_organize",
      why: `Move, turn or drop any of its ${facts.pages} pages.`,
    });
  list.push(
    { id: "pdf_sign", why: "Draw, type or place your signature." },
    { id: "pdf_edit", why: "Put text, images and shapes on the page." },
    { id: "pdf_protect", why: "Add a password with AES encryption." },
  );
  return list.slice(0, 3);
}

/** Drop files first, choose the job second. */
export function PdfStudio({
  groups,
  children,
}: {
  groups: PdfToolGroup[];
  children: ReactNode;
}) {
  const tray = useSyncExternalStore(
    pdfTray.subscribe,
    pdfTray.get,
    pdfTray.getServer,
  );
  const { files, activeId } = tray;
  const active = files.find((file) => file.id === activeId) ?? null;
  const facts = usePdfFacts(active);
  const loaded = active !== null;

  const router = useRouter();
  const [leaving, startLeaving] = useTransition();
  const [chosen, setChosen] = useState("");
  const [query, setQuery] = useState("");
  const [over, setOver] = useState(false);
  const [reading, setReading] = useState(false);
  const [problems, setProblems] = useState<string[]>([]);
  const input = useRef<HTMLInputElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const add = useRef<(incoming: File[]) => void>(() => {});

  const toolById = useMemo(
    () =>
      new Map(
        groups.flatMap((group) => group.tools.map((tool) => [tool.id, tool])),
      ),
    [groups],
  );

  add.current = async (incoming) => {
    if (!incoming.length) return;
    setReading(true);
    const before = pdfTray.get().files;
    const next = await preparePickedFiles(incoming, before, TRAY_POLICY, {
      multiple: true,
    });
    setReading(false);
    const good = next.files.filter((file) => file.valid);
    setProblems([
      ...next.messages,
      ...next.files
        .filter((file) => !file.valid)
        .map(
          (file) =>
            file.issues.find((issue) => issue.severity === "error")?.message ??
            `“${file.name}” cannot be used here.`,
        ),
    ]);
    const added = good.find((file) => !before.includes(file));
    if (!added) return;
    const show = () => pdfTray.setFiles(good, added.id);
    if (before.length) return show();
    if (document.startViewTransition && !motionOff())
      await document
        .startViewTransition(() => flushSync(show))
        .updateCallbackDone.catch(() => {});
    else flushSync(show);
    title.current?.focus({ preventScroll: true });
  };

  // The whole page takes a drop or a paste, not only the panel.
  useEffect(() => {
    let leave: ReturnType<typeof setTimeout>;
    const hasFiles = (event: DragEvent) =>
      event.dataTransfer?.types.includes("Files");
    const drag = (event: DragEvent) => {
      if (!hasFiles(event)) return;
      event.preventDefault();
      // dragover keeps firing while a file hovers; silence means it left.
      clearTimeout(leave);
      leave = setTimeout(() => setOver(false), 180);
      setOver(true);
    };
    const drop = (event: DragEvent) => {
      if (!hasFiles(event)) return;
      event.preventDefault();
      clearTimeout(leave);
      setOver(false);
      add.current(Array.from(event.dataTransfer!.files));
    };
    const paste = (event: ClipboardEvent) => {
      const pasted = Array.from(event.clipboardData?.files ?? []);
      if (!pasted.length) return;
      event.preventDefault();
      add.current(pasted);
    };
    window.addEventListener("dragover", drag);
    window.addEventListener("drop", drop);
    window.addEventListener("paste", paste);
    return () => {
      clearTimeout(leave);
      window.removeEventListener("dragover", drag);
      window.removeEventListener("drop", drop);
      window.removeEventListener("paste", paste);
    };
  }, []);

  const isPdf = active?.format === "pdf";
  const blocked = facts !== null && facts.state !== "ready";
  const usable = useMemo(() => pdfToolsFor(tray), [tray]);
  const suggestions: Suggestion[] = !active
    ? []
    : !isPdf
      ? [{ id: "pdf_images_to_pdf", why: "Choose page size, margins, layout." }]
      : facts
        ? suggest(facts, active.size)
        : [];

  const pdfCount = files.filter((file) => file.format === "pdf").length;
  const imageCount = files.length - pdfCount;
  const together: Suggestion[] = [];
  if (pdfCount > 1) {
    together.push({
      id: "pdf_merge",
      why: `Join ${pdfCount === 2 ? "both" : `all ${pdfCount}`} PDFs into one, in the order you want.`,
    });
    if (pdfCount === 2)
      together.push(
        { id: "pdf_compare", why: "Find what changed between the two." },
        { id: "pdf_insert_pages", why: "Put pages of one inside the other." },
      );
  }
  if (imageCount > 1)
    together.push({
      id: "pdf_images_to_pdf",
      why: `Turn ${imageCount === 2 ? "both" : `all ${imageCount}`} images into one PDF.`,
    });

  const available = blocked
    ? []
    : groups.flatMap((group) => {
        const tools = group.tools.filter((tool) => usable.has(tool.id));
        return tools.length ? [{ ...group, tools }] : [];
      });
  const shown = filterPdfGroups(available, query);
  const total = available.reduce((sum, group) => sum + group.tools.length, 0);

  function open(toolId: string) {
    const tool = toolById.get(toolId);
    if (!tool || leaving) return;
    try {
      const href = handOff(tool.id, tool.slug);
      setChosen(toolId);
      startLeaving(() => router.push(href));
    } catch (error) {
      setProblems([
        error instanceof Error
          ? error.message
          : "These files could not be handed over. Remove one and try again.",
      ]);
    }
  }

  const choose = () => input.current?.click();
  const big = (list: Suggestion[]) => (
    <ul className="pd-big">
      {list.map(({ id, why }) => {
        const tool = toolById.get(id);
        if (!tool) return null;
        return (
          <li key={id}>
            <button
              type="button"
              onClick={() => open(id)}
              aria-busy={leaving && chosen === id}
            >
              {leaving && chosen === id ? (
                <LoaderCircle className="spin" aria-hidden="true" />
              ) : (
                <PdfIcon id={id} />
              )}
              <strong>{tool.name}</strong>
              <span>{why}</span>
              <ArrowUpRight className="pd-go" aria-hidden="true" />
            </button>
          </li>
        );
      })}
    </ul>
  );

  return (
    <section
      id="studio"
      className="pd-studio"
      data-loaded={loaded ? "" : undefined}
      data-over={over ? "" : undefined}
      aria-label="PDF workspace"
    >
      <input
        ref={input}
        type="file"
        multiple
        hidden
        accept={TRAY_ACCEPT}
        aria-label="Choose PDF files or images"
        onChange={(event) => {
          add.current(Array.from(event.target.files ?? []));
          event.target.value = "";
        }}
      />
      <div
        className="pd-stage"
        onClick={(event) => {
          if (!loaded && !(event.target as Element).closest("a, button, h1, p"))
            choose();
        }}
      >
        <div className="pd-copy">
          {children}
          {!loaded && (
            <>
              <button type="button" className="pd-pick" onClick={choose}>
                {reading ? (
                  <LoaderCircle className="spin" aria-hidden="true" />
                ) : (
                  <Plus aria-hidden="true" />
                )}
                {reading ? "Reading" : "Choose a PDF"}
              </button>
              <p className="pd-fine">
                Or drop it anywhere on this page. JPG, PNG, WebP, TIFF and SVG
                work too, up to 16 MB each.
              </p>
            </>
          )}
        </div>
        {active ? (
          <PdfSheets
            file={active}
            open={facts?.open ?? null}
            pages={facts?.pages ?? 0}
            landscape={facts?.landscape ?? false}
          />
        ) : (
          <PdfDesk />
        )}
        {loaded && (
          <div className="pd-tray">
            <ul>
              {files.map((file) => {
                const on = file.id === activeId;
                return (
                  <li key={file.id} data-on={on ? "" : undefined}>
                    <button
                      type="button"
                      aria-pressed={on}
                      onClick={() => pdfTray.activate(file.id)}
                    >
                      {file.format === "pdf" ? (
                        <FileText aria-hidden="true" />
                      ) : (
                        <FileImage aria-hidden="true" />
                      )}
                      <b title={file.name}>{file.name}</b>
                      <small>
                        {on && facts?.pages
                          ? `${facts.pages} ${facts.pages === 1 ? "page" : "pages"}, `
                          : ""}
                        {formatBytes(file.size)}
                      </small>
                    </button>
                    <button
                      type="button"
                      className="pd-x"
                      aria-label={`Remove ${file.name}`}
                      onClick={() => {
                        setProblems([]);
                        pdfTray.remove(file.id);
                      }}
                    >
                      <X aria-hidden="true" />
                    </button>
                  </li>
                );
              })}
            </ul>
            <button type="button" className="pd-add" onClick={choose}>
              <Plus aria-hidden="true" /> Add another file
            </button>
          </div>
        )}
        <span className="pd-drop" aria-hidden="true">
          {loaded ? "Drop to add" : "Let go"}
        </span>
      </div>

      {problems.length > 0 && (
        <div className="pd-problems" role="alert">
          <ul>
            {problems.map((problem) => (
              <li key={problem}>{problem}</li>
            ))}
          </ul>
          <button
            type="button"
            aria-label="Dismiss message"
            onClick={() => setProblems([])}
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>
      )}

      {active && (
        <div className="pd-board">
          <header>
            <h2 ref={title} tabIndex={-1}>
              {blocked ? "One thing first." : "What happens to it?"}
            </h2>
            {!blocked && (
              <label className="pd-search">
                <Search aria-hidden="true" />
                <span className="sr-only">Find a job for this file</span>
                <input
                  type="search"
                  value={query}
                  placeholder="Find a job"
                  autoComplete="off"
                  onChange={(event) => setQuery(event.target.value)}
                />
              </label>
            )}
          </header>
          <p className="sr-only" role="status">
            {isPdf && !facts
              ? `Reading ${active.name}`
              : query
                ? `${shown.reduce((sum, group) => sum + group.tools.length, 0)} jobs match`
                : `${active.name} is ready. ${total || 1} jobs available.`}
          </p>

          {!query && together.length > 0 && (
            <div className="pd-block">
              <h3>With these files together</h3>
              {big(together)}
            </div>
          )}
          {!query && (suggestions.length > 0 || (isPdf && !facts)) && (
            <div className="pd-block">
              <h3>{blocked ? active.name : "A good start"}</h3>
              {suggestions.length > 0 ? (
                big(suggestions)
              ) : (
                <div className="pd-wait" aria-hidden="true">
                  <i />
                  <i />
                  <i />
                </div>
              )}
            </div>
          )}
          {shown.map((group) => (
            <div className="pd-block" key={group.id}>
              <h3>{group.title}</h3>
              <ul className="pd-jobs">
                {group.tools.map((tool) => {
                  const busy = leaving && chosen === tool.id;
                  return (
                    <li key={tool.id}>
                      <button
                        type="button"
                        aria-busy={busy}
                        onClick={() => open(tool.id)}
                      >
                        {busy ? (
                          <LoaderCircle className="spin" aria-hidden="true" />
                        ) : (
                          <PdfIcon id={tool.id} />
                        )}
                        {tool.name}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
          {query && shown.length === 0 && (
            <p className="pd-none">
              Nothing here matches “{query}”. Try merge, sign, Word or smaller.
            </p>
          )}
        </div>
      )}
    </section>
  );
}
