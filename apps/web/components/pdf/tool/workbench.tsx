"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  Download,
  FileImage,
  FileText,
  LoaderCircle,
  LockKeyhole,
  Plus,
  Undo2,
  X,
} from "lucide-react";
import { preloadRegistry } from "@utilora/tool-runtime";
import { transferFromFile, type TransferRecord } from "@utilora/tool-transfer";
import {
  pickedFileFromBytes,
  preparePickedFiles,
  type PickedFile,
} from "@/components/processing/file-selection";
import { CopyButton } from "@/components/ui/copy-button";
import { useToast } from "@/components/ui/toast";
import type { ClientTool } from "@/lib/client-tool";
import { formatBytes } from "@/lib/format";
import { recordDownload, recordRecent } from "@/lib/local-store";
import { pdfFacts, pdfHeadline, pdfNotes } from "@/lib/pdf-facts";
import { FILE_LIMITS, PDF_TOOLS, type Values } from "@/lib/pdf-fields";
import { parsePages, splitGroups } from "@/lib/pdf-pages";
import { getToolFilePolicy } from "@/lib/processing-policies";
import {
  createLocalTransfer,
  deleteLocalTransfer,
  readLocalTransfer,
} from "@/lib/transfer-client";
import { PdfIcon } from "../pdf-icon";
import { Board } from "./board";
import { Compare } from "./compare";
import { FieldGroups } from "./fields";
import { ImagePages, useObjectUrl } from "./images";
import { Many, MANY_TOOLS } from "./many";
import { ResultCanvas, saveFile, type Output } from "./result";
import { readable, runTool, toInputs } from "./run";
import { usePdfDocs, type PdfDoc } from "./use-pdf-docs";
import { Write } from "./write";

const waiting = () => (
  <div className="pt-plain" role="status">
    Opening
  </div>
);
const Markup = dynamic(() => import("./markup").then((m) => m.Markup), {
  ssr: false,
  loading: waiting,
});
const Live = dynamic(() => import("./live").then((m) => m.Live), {
  ssr: false,
  loading: waiting,
});
const Form = dynamic(() => import("./form").then((m) => m.Form), {
  ssr: false,
  loading: waiting,
});

export type PdfSibling = { id: string; name: string; slug: string };

/** These open files other tools must refuse. */
const TAKES_LOCKED = new Set(["pdf_unlock", "pdf_inspector"]);
const TAKES_DAMAGED = new Set(["pdf_repair"]);

const NEXT = [
  "pdf_compress",
  "pdf_merge",
  "pdf_organize",
  "pdf_sign",
  "pdf_protect",
  "pdf_add_page_numbers",
  "pdf_to_jpg",
];

/** What still has to happen before the tool can run. */
function todo(
  toolId: string,
  values: Values,
  files: PickedFile[],
  docs: PdfDoc[],
): string {
  const spec = PDF_TOOLS[toolId]!;
  const doc = docs[0];
  const pages = doc?.pages ?? 0;
  const text = (key: string) => String(values[key] ?? "").trim();
  if (spec.canvas === "write")
    return text("text") || text("html") ? "" : "Add some text first.";
  const limit = FILE_LIMITS[toolId];
  if (limit && files.length < limit.min)
    return limit.min === 2 ? "Add a second PDF." : "Add a file.";
  if (docs.some((item) => item.state === "loading") && spec.canvas !== "images")
    return "Opening your file";
  if (spec.canvas === "images") return "";
  for (const item of docs) {
    if (item.state === "locked" && !TAKES_LOCKED.has(toolId))
      return `${item.name} has a password. Unlock it first.`;
    if (
      item.state === "damaged" &&
      !TAKES_DAMAGED.has(toolId) &&
      !TAKES_LOCKED.has(toolId)
    )
      return `${item.name} does not open. Repair it first.`;
  }
  if (toolId === "pdf_unlock") {
    if (doc?.state === "ready") return "This PDF has no password to remove.";
    return text("password") ? "" : "Enter the password.";
  }
  if (doc?.state !== "ready") return "";

  for (const group of spec.groups)
    for (const { key, control, show } of group.fields)
      if (
        control.type === "pages" &&
        key === "pages" &&
        (show?.(values) ?? true)
      ) {
        const of = toolId === "pdf_insert_pages" ? docs[1]?.pages : pages;
        if (!of) continue;
        const picked = parsePages(text("pages"), of);
        if (!picked) return `Pages go from 1 to ${of}. Try 1-3, 5.`;
        if (!picked.length) return "Choose at least one page.";
        if (toolId === "pdf_delete_pages" && picked.length === pages)
          return "Keep at least one page.";
      }

  switch (toolId) {
    case "pdf_organize":
    case "pdf_reorder_pages":
      return text("plan") ? "" : "Move or change a page first.";
    case "pdf_page_rotator":
      return text("plan") ? "" : "Turn at least one page.";
    case "pdf_merge":
      return Number(values.pageTotal) > 500
        ? "One PDF can hold 500 pages at most."
        : "";
    case "pdf_split": {
      const groups = splitGroups(
        {
          mode: text("mode"),
          ranges: text("ranges"),
          interval: Number(values.interval),
          selectedPages: text("selectedPages"),
        },
        pages,
      );
      if (pages < 2) return "This PDF has only one page.";
      if (!groups)
        return text("mode") === "selected"
          ? "Pick at least one page."
          : "Those page numbers do not fit this PDF.";
      return groups.length > 1 || text("mode") === "ranges"
        ? groups.length > 1
          ? ""
          : "Cut at least once."
        : "This would make only one file.";
    }
    case "pdf_insert_pages":
      if (Number(values.afterPage) > pages)
        return `This PDF ends at page ${pages}.`;
      return files.length > 1 || Number(values.blankPages) > 0
        ? ""
        : "Add a second PDF or some blank pages.";
    case "pdf_crop": {
      const [top, right, bottom, left] = ["top", "right", "bottom", "left"].map(
        (key) => Number(values[key]) || 0,
      ) as [number, number, number, number];
      if (!(top + right + bottom + left)) return "Drag an edge first.";
      return left + right >= doc.first.width - 10 ||
        top + bottom >= doc.first.height - 10
        ? "Nothing would be left of the page."
        : "";
    }
    case "pdf_edit":
      return text("elements").length > 1_950_000
        ? "The added images are too heavy. Remove one."
        : text("elements")
          ? ""
          : "Add something to the page first.";
    case "pdf_annotate":
      return text("annotations") ? "" : "Mark something first.";
    case "pdf_sign":
      return text("signature") ? "" : "Place your signature on a page.";
    case "pdf_redact":
      return !text("regions")
        ? "Cover something first."
        : values.confirmed === true
          ? ""
          : "Tick the box to confirm.";
    case "pdf_fill_forms":
      return values.fieldCount === 0
        ? "This PDF has no fields to fill in."
        : values.values === "{}" && values.flatten !== "yes"
          ? "Fill in a field first."
          : "";
    case "pdf_add_watermark":
      return values.watermarkType === "image"
        ? text("imageDataUrl")
          ? ""
          : "Choose an image."
        : text("text")
          ? ""
          : "Enter the watermark text.";
    case "pdf_add_header_footer":
      return ["Left", "Center", "Right"].some(
        (side) => text(`header${side}`) || text(`footer${side}`),
      )
        ? ""
        : "Enter some header or footer text.";
    case "pdf_flatten":
      return values.forms === "yes" || values.annotations === "yes"
        ? ""
        : "Choose what to flatten.";
    case "pdf_protect":
      if (!values.userPassword && !values.ownerPassword)
        return "Enter a password.";
      return values.userPassword === values.ownerPassword
        ? "Use two different passwords."
        : "";
    case "pdf_edit_metadata":
      return values.removeAll === "yes" || values.changed === true
        ? ""
        : "Change a detail first.";
    case "pdf_compare":
      return values.compareText === "yes" || values.compareVisual === "yes"
        ? ""
        : "Choose what to look for.";
    default:
      return "";
  }
}

function FileThumb({ file }: { file: PickedFile }) {
  const shows = ["png", "jpeg", "webp", "svg"].includes(file.format);
  const url = useObjectUrl(shows ? file : null);
  return url ? (
    <img src={url} alt="" />
  ) : file.format === "pdf" ? (
    <FileText aria-hidden="true" />
  ) : (
    <FileImage aria-hidden="true" />
  );
}

export function PdfWorkbench({
  tool,
  runLabel,
  siblings,
  children,
}: {
  tool: ClientTool;
  runLabel: string;
  siblings: PdfSibling[];
  /** The page heading, rendered on the server. */
  children: ReactNode;
}) {
  const spec = PDF_TOOLS[tool.id]!;
  const policy = getToolFilePolicy(tool.id);
  const manyField = tool.fields.some((field) => field.key === "files");
  const limits = FILE_LIMITS[tool.id] ?? { min: 1, max: 1 };
  const writes = spec.canvas === "write";
  const fromImages = spec.canvas === "images";
  const batches = MANY_TOOLS.has(tool.id);

  const router = useRouter();
  const { notify } = useToast();
  const [files, setFiles] = useState<PickedFile[]>([]);
  const [values, setValues] = useState<Values>(spec.start);
  const [output, setOutput] = useState<Output | null>(null);
  const [running, setRunning] = useState(false);
  const [progress, setProgress] = useState<number | null>(null);
  const [problems, setProblems] = useState<string[]>([]);
  const [error, setError] = useState("");
  const [offer, setOffer] = useState<TransferRecord | null>(null);
  const [over, setOver] = useState(false);
  /** Several files dropped on a tool that opens one. */
  const [several, setSeveral] = useState<File[] | null>(null);
  const [side, setSide] = useState<HTMLElement | null>(null);
  /** New document, fresh canvas. */
  const [session, setSession] = useState(0);
  const details = useRef<Values>({});
  const input = useRef<HTMLInputElement>(null);
  const abort = useRef<AbortController | null>(null);
  const panel = useRef<HTMLElement>(null);
  const docs = usePdfDocs(files);
  const working = writes || files.length > 0;

  const set = useCallback((patch: Values) => {
    setValues((current) =>
      Object.entries(patch).every(([key, value]) => current[key] === value)
        ? current
        : { ...current, ...patch },
    );
    setError("");
  }, []);

  /* ---------- Files ---------- */
  const load = (next: PickedFile[], start: Values = {}) => {
    const good = next.filter((file) => file.valid);
    setProblems(
      next
        .filter((file) => !file.valid)
        .map((file) =>
          policy.allowedFormats?.some((format) => format === file.format)
            ? (file.issues.find((issue) => issue.severity === "error")
                ?.message ?? `“${file.name}” cannot be used here.`)
            : `“${file.name}” is not ${fromImages ? "an image this tool can read" : "a PDF"}.`,
        ),
    );
    if (!good.length) return;
    const fresh = good[0]!.id !== files[0]?.id && spec.canvas !== "arrange";
    setFiles(good);
    setOutput(null);
    setError("");
    if (fresh || !files.length) {
      // Pages, marks and answers belong to one document only.
      setSession((value) => value + 1);
      setValues((current) => ({
        ...(files.length || !Object.keys(start).length
          ? keepOptions(current, spec.start)
          : spec.start),
        ...start,
      }));
    }
  };
  const addFiles = useRef<(incoming: File[]) => void>(() => {});
  addFiles.current = async (incoming) => {
    if (!incoming.length || running) return;
    if (writes) return void openText(incoming[0]!);
    if (batches && incoming.length > 1) return setSeveral(incoming);
    const next = await preparePickedFiles(
      incoming,
      files[0]?.source === "example" ? [] : files,
      policy,
      { multiple: manyField, maxFiles: limits.max },
    );
    load(next.files);
    if (next.messages.length)
      setProblems((current) => [...current, ...next.messages]);
  };
  const openText = async (file: File) => {
    if (file.size > 1_000_000)
      return setProblems([`“${file.name}” is too long. Use up to 1 MB.`]);
    const text = await file.text();
    if (text.includes("\0"))
      return setProblems([`“${file.name}” is not a text file.`]);
    set({ [tool.id === "pdf_html_to_pdf" ? "html" : "text"]: text });
    setOutput(null);
  };
  const reorder = (index: number, by: number) => {
    const next = [...files];
    [next[index], next[index + by]] = [next[index + by]!, next[index]!];
    setFiles(next);
    setOutput(null);
    if (spec.canvas !== "arrange") setSession((value) => value + 1);
  };
  const drop = (id: string) => {
    const next = files.filter((file) => file.id !== id);
    if (!next.length) return restart();
    if (id === files[0]!.id && spec.canvas !== "arrange") {
      setSession((value) => value + 1);
      setValues((current) => keepOptions(current, spec.start));
    }
    setFiles(next);
    setOutput(null);
  };
  const restart = () => {
    abort.current?.abort();
    setFiles([]);
    setValues(spec.start);
    setOutput(null);
    setProblems([]);
    setError("");
    setSession((value) => value + 1);
  };

  const sample = () => {
    const example = tool.example;
    if (writes) return set({ ...pick(example, ["text", "html"]) });
    const raw = manyField
      ? (example.files as { name: string; bytes: number[] }[])
      : [{ name: sampleName(tool.id), bytes: example.bytes as number[] }];
    load(
      raw.map((item) =>
        pickedFileFromBytes(
          Uint8Array.from(Object.values(item.bytes)),
          item.name,
          policy,
          { source: "example" },
        ),
      ),
      pick(example, ["password"]),
    );
  };

  /* ---------- Files from elsewhere ---------- */
  const take = (record: TransferRecord) => {
    const { payload } = record;
    deleteLocalTransfer(record.id);
    setOffer(null);
    if (payload.kind === "text" && writes)
      return set({
        [tool.id === "pdf_html_to_pdf" ? "html" : "text"]: payload.text,
      });
    const sent =
      payload.kind === "file"
        ? [payload.file]
        : payload.kind === "files"
          ? payload.files
          : [];
    load(
      sent.slice(0, limits.max).map((file) =>
        pickedFileFromBytes(file.bytes, file.name, policy, {
          mime: file.mime,
          source: "transfer",
        }),
      ),
    );
  };
  useEffect(() => {
    recordRecent(tool.id);
    const url = new URL(location.href);
    const id = url.searchParams.get("transfer");
    const record = id ? readLocalTransfer(id) : null;
    if (!record) return;
    url.searchParams.delete("transfer");
    history.replaceState({}, "", url);
    // Without a source tool, the person already chose this file and this job.
    if (record.sourceToolId === null) take(record);
    else setOffer(record);
  }, [tool.id]);

  useEffect(() => {
    let leave: ReturnType<typeof setTimeout>;
    const carries = (event: DragEvent) =>
      event.dataTransfer?.types.includes("Files");
    const drag = (event: DragEvent) => {
      if (!carries(event)) return;
      event.preventDefault();
      clearTimeout(leave);
      leave = setTimeout(() => setOver(false), 180);
      setOver(true);
    };
    const land = (event: DragEvent) => {
      if (!carries(event)) return;
      event.preventDefault();
      clearTimeout(leave);
      setOver(false);
      addFiles.current(Array.from(event.dataTransfer!.files));
    };
    const paste = (event: ClipboardEvent) => {
      const pasted = Array.from(event.clipboardData?.files ?? []);
      if (!pasted.length) return;
      event.preventDefault();
      addFiles.current(pasted);
    };
    window.addEventListener("dragover", drag);
    window.addEventListener("drop", land);
    window.addEventListener("paste", paste);
    return () => {
      clearTimeout(leave);
      window.removeEventListener("dragover", drag);
      window.removeEventListener("drop", land);
      window.removeEventListener("paste", paste);
    };
  }, []);

  // Lets a visited tool keep working without a connection.
  useEffect(() => {
    let gone = false;
    const timer = setTimeout(() => {
      Promise.all([
        preloadRegistry(),
        spec.canvas === "markup" && import("./markup"),
        spec.canvas === "live" && import("./live"),
        spec.canvas === "form" && import("./form"),
      ])
        .then(() => {
          if (!gone) document.documentElement.dataset.toolWarmed = "true";
        })
        .catch(() => {});
    }, 0);
    return () => {
      gone = true;
      clearTimeout(timer);
      abort.current?.abort();
    };
  }, [spec.canvas]);

  // Details already in the file appear in their fields.
  const first = docs[0];
  useEffect(() => {
    if (tool.id !== "pdf_edit_metadata" || !first?.open) return;
    let gone = false;
    void first.open.pdf.getMetadata().then(({ info }) => {
      if (gone) return;
      const found = info as Record<string, unknown>;
      const held: Values = {
        title: found.Title ?? "",
        author: found.Author ?? "",
        subject: found.Subject ?? "",
        keywords: found.Keywords ?? "",
        creator: found.Creator ?? "",
        producer: found.Producer ?? "",
        creationDate: localTime(found.CreationDate),
        modificationDate: localTime(found.ModDate),
      };
      details.current = held;
      set(held);
    });
    return () => {
      gone = true;
    };
  }, [first?.open, tool.id, set]);
  const changedDetails = Object.keys(details.current).filter(
    (key) => String(values[key] ?? "") !== String(details.current[key]),
  );
  const check =
    tool.id === "pdf_edit_metadata"
      ? { ...values, changed: changedDetails.length > 0 }
      : values;
  const missing = working ? todo(tool.id, check, files, docs) : "";
  const blocked = docs.find(
    (doc) =>
      (doc.state === "locked" && !TAKES_LOCKED.has(tool.id)) ||
      (doc.state === "damaged" &&
        !TAKES_DAMAGED.has(tool.id) &&
        !TAKES_LOCKED.has(tool.id)),
  );

  /* ---------- Run ---------- */
  async function run() {
    if (missing || running) return;
    const controller = new AbortController();
    abort.current = controller;
    setRunning(true);
    setProgress(null);
    setError("");
    const activity = (active: boolean) =>
      window.dispatchEvent(
        new CustomEvent("utilora:ad-activity", { detail: { active } }),
      );
    activity(true);
    const inputs = toInputs(
      tool,
      values,
      (key) =>
        tool.id === "pdf_edit_metadata" &&
        key !== "removeAll" &&
        (values.removeAll === "yes" || !changedDetails.includes(key)),
    );
    if (manyField)
      inputs.files = files.map(({ name, bytes }) => ({ name, bytes }));
    else if (files[0]) inputs.bytes = files[0].bytes;
    try {
      const result = await runTool(
        tool,
        inputs,
        manyField ? null : (files[0] ?? null),
        { signal: controller.signal, onProgress: setProgress },
      );
      if (result) {
        setOutput(result);
        window.dispatchEvent(
          new CustomEvent("utilora:tool-complete", {
            detail: { toolId: tool.id, categoryId: tool.category },
          }),
        );
        requestAnimationFrame(() => {
          panel.current
            ?.querySelector<HTMLElement>(".pt-done")
            ?.focus({ preventScroll: true });
          const top = panel.current?.getBoundingClientRect().top ?? 0;
          if (top < 0 || top > innerHeight * 0.7)
            panel.current?.scrollIntoView({ block: "start" });
        });
      }
    } catch (cause) {
      if (!controller.signal.aborted)
        setError(
          readable(
            tool.id,
            cause instanceof Error ? cause.message : "",
            String((cause as { code?: unknown } | null)?.code ?? ""),
          ),
        );
    } finally {
      setRunning(false);
      abort.current = null;
      activity(false);
    }
  }

  function download() {
    if (!output?.file) return;
    saveFile(output.file);
    recordDownload({
      toolId: tool.id,
      toolName: tool.name,
      filename: output.file.name,
    });
    notify(`Downloaded ${output.file.name}.`);
  }

  /** The click names both the file and the job, so the next page just starts. */
  function carry(toolId: string, file: Output["file"]) {
    const next = siblings.find((item) => item.id === toolId);
    if (!next || !file) return;
    try {
      const record = createLocalTransfer(
        transferFromFile({
          name: file.name,
          mime: file.mime,
          bytes: file.bytes,
        }),
        null,
      );
      router.push(
        `/pdf/${next.slug}?transfer=${encodeURIComponent(record.id)}`,
      );
    } catch {
      setError("This file is too large to pass on. Download it instead.");
    }
  }

  const canvasProps = {
    toolId: tool.id,
    docs,
    values,
    disabled: running,
    set,
  };
  const canvas = () => {
    if (writes)
      return (
        <Write
          toolId={tool.id}
          values={values}
          disabled={running}
          set={set}
          onOpen={openText}
        />
      );
    if (fromImages) return <ImagePages files={files} values={values} />;
    const doc = docs[0]!;
    if (blocked) {
      const locked = blocked.state === "locked";
      const fix = locked ? "pdf_unlock" : "pdf_repair";
      const source = files.find((file) => file.id === blocked.id)!;
      return (
        <div className="pt-plain">
          <PdfIcon id={fix} />
          <strong>
            {locked ? "This PDF has a password" : "This PDF does not open"}
          </strong>
          <p>
            {locked
              ? "Unlock it with the password first, then come back here."
              : "The file is damaged. A repair may bring it back."}
          </p>
          <button
            type="button"
            className="pt-second"
            onClick={() => carry(fix, source)}
          >
            {locked ? "Unlock it" : "Try a repair"}
            <ArrowRight aria-hidden="true" />
          </button>
        </div>
      );
    }
    if (spec.canvas === "compare") return <Compare docs={docs} />;
    if (doc.state === "loading")
      return (
        <div className="pt-plain" role="status">
          <LoaderCircle className="spin" aria-hidden="true" />
          Opening {doc.name}
        </div>
      );
    if (doc.state !== "ready")
      return (
        <div className="pt-plain">
          {doc.state === "locked" ? (
            <LockKeyhole aria-hidden="true" />
          ) : (
            <PdfIcon id="pdf_repair" />
          )}
          <strong>
            {doc.state === "locked" ? "Locked" : "This file is damaged"}
          </strong>
          <p>
            {tool.id === "pdf_unlock"
              ? "Enter the password to see the pages again."
              : tool.id === "pdf_repair"
                ? "The repair looks for every page it can still read."
                : "Only basic facts can be read."}
          </p>
        </div>
      );
    const key = session;
    if (spec.canvas === "markup")
      return <Markup key={key} {...canvasProps} side={side} />;
    if (spec.canvas === "live") return <Live key={key} {...canvasProps} />;
    if (spec.canvas === "form")
      return <Form key={key} {...canvasProps} file={files[0]!} side={side} />;
    return <Board key={key} kind={spec.canvas} {...canvasProps} />;
  };

  const headline = output ? pdfHeadline(tool.id, output.data) : null;
  const facts = output ? pdfFacts(tool.id, output.data) : [];
  const notes = output ? pdfNotes(output.data) : [];
  const nextTools =
    output?.file?.mime === "application/pdf"
      ? NEXT.filter((id) => id !== tool.id).slice(0, 5)
      : output?.file?.mime.startsWith("image/")
        ? ["pdf_images_to_pdf"]
        : [];
  const others =
    output?.file && !nextTools.length
      ? []
      : siblings.filter((item) => nextTools.includes(item.id));
  const canAdd = !writes && (files.length < limits.max || limits.max === 1);
  const accept = (policy.allowedFormats ?? ["pdf"])
    .map((format) => (format === "jpeg" ? ".jpg,.jpeg" : `.${format}`))
    .concat(policy.allowedFormats?.includes("tiff") ? [".tif"] : [])
    .join(",");
  const kind = fromImages ? "image" : "PDF";
  const size = files.reduce((sum, file) => sum + file.size, 0);

  return (
    <section
      className="pt"
      data-working={working ? "" : undefined}
      data-over={over ? "" : undefined}
      aria-label={tool.name}
    >
      <input
        ref={input}
        type="file"
        hidden
        multiple={manyField}
        accept={accept}
        aria-label={`Choose ${manyField ? "files" : `a ${kind}`}`}
        onChange={(event) => {
          addFiles.current(Array.from(event.target.files ?? []));
          event.target.value = "";
        }}
      />
      <div
        className="pt-top"
        onClick={(event) => {
          if (
            !working &&
            !(event.target as Element).closest("a, button, h1, p")
          )
            input.current?.click();
        }}
      >
        {children}
        {!working && (
          <div className="pt-start">
            <button
              type="button"
              className="pt-choose"
              onClick={() => input.current?.click()}
            >
              <Plus aria-hidden="true" />
              {limits.max > 1 ? `Choose ${kind}s` : `Choose a ${kind}`}
            </button>
            <button type="button" className="pt-sample" onClick={sample}>
              Try a sample
            </button>
            <p>
              Or drop {limits.max > 1 ? "them" : "it"} anywhere on this page. Up
              to {Math.round(policy.maxBytes / 1024 / 1024)} MB
              {limits.max > 1 ? ` each, ${limits.max} at most` : ""}.
            </p>
          </div>
        )}
        {!working && (
          <div className="pt-art" aria-hidden="true">
            <PdfIcon id={tool.id} />
          </div>
        )}
      </div>

      {offer && (
        <div className="pt-offer" role="status">
          <p>
            <strong>
              {offer.payload.label ??
                (offer.payload.kind === "file"
                  ? offer.payload.file.name
                  : "A result from another tool")}
            </strong>{" "}
            is ready to use here.
          </p>
          <button type="button" onClick={() => take(offer)}>
            Use it
          </button>
          <button
            type="button"
            onClick={() => {
              deleteLocalTransfer(offer.id);
              setOffer(null);
            }}
          >
            No thanks
          </button>
        </div>
      )}

      {problems.length > 0 && (
        <div className="pt-problems" role="alert">
          <ul>
            {problems.map((problem) => (
              <li key={problem}>{problem}</li>
            ))}
          </ul>
          <button
            type="button"
            onClick={() => setProblems([])}
            aria-label="Dismiss"
          >
            <X aria-hidden="true" />
          </button>
        </div>
      )}

      {working && (
        <div className="pt-work">
          <div className="pt-canvas" aria-busy={running}>
            {/* Stays mounted under the result, so going back loses nothing. */}
            <div className="pt-draft" hidden={Boolean(output)}>
              {canvas()}
            </div>
            {output && (
              <ResultCanvas toolId={tool.id} output={output} docs={docs} />
            )}
            {running && (
              <div className="pt-running" role="status">
                <span>
                  {progress && progress < 1
                    ? `${Math.round(progress * 100)}%`
                    : "Working"}
                </span>
                <i style={{ "--done": progress ?? 0 } as React.CSSProperties} />
              </div>
            )}
          </div>

          <aside className="pt-side" ref={panel} aria-label="Options">
            <div className="pt-side-body">
              {output && headline ? (
                <>
                  <div className="pt-done" tabIndex={-1}>
                    <h2>{headline.title}</h2>
                    {headline.note && <p>{headline.note}</p>}
                  </div>
                  {output.file && tool.id !== "pdf_page_previewer" && (
                    <div className="pt-out">
                      <FileText aria-hidden="true" />
                      <span>
                        <b>{output.file.name}</b>
                        {formatBytes(output.file.bytes.length)}
                      </span>
                    </div>
                  )}
                  {tool.id === "pdf_ocr" &&
                    typeof output.data.text === "string" && (
                      <CopyButton
                        text={output.data.text}
                        label="Copy the text"
                        className="pt-second"
                      />
                    )}
                  {facts.length > 0 && (
                    <dl className="pt-facts">
                      {facts.map(([label, value]) => (
                        <div key={label + value}>
                          <dt>{label}</dt>
                          <dd>{value}</dd>
                        </div>
                      ))}
                    </dl>
                  )}
                  {notes.length > 0 && (
                    <details className="pt-group" open={notes.length < 3}>
                      <summary>Good to know</summary>
                      <ul className="pt-notes">
                        {notes.map((note) => (
                          <li key={note}>{note}</li>
                        ))}
                      </ul>
                    </details>
                  )}
                  {others.length > 0 && (
                    <section className="pt-group">
                      <h2>Next</h2>
                      <ul className="pt-next">
                        {others.map((item) => (
                          <li key={item.id}>
                            <button
                              type="button"
                              onClick={() => carry(item.id, output.file)}
                            >
                              <PdfIcon id={item.id} />
                              {item.name}
                              <ArrowRight aria-hidden="true" />
                            </button>
                          </li>
                        ))}
                      </ul>
                    </section>
                  )}
                </>
              ) : (
                <>
                  {!writes && (
                    <section className="pt-files" aria-label="Files">
                      <ul>
                        {files.map((file, index) => {
                          const doc = docs[index]!;
                          return (
                            <li key={file.id}>
                              <FileThumb file={file} />
                              <span>
                                <b title={file.name}>{file.name}</b>
                                {formatBytes(file.size)}
                                {doc.pages > 0 &&
                                  `, ${doc.pages} ${doc.pages === 1 ? "page" : "pages"}`}
                              </span>
                              {files.length > 1 && (
                                <>
                                  <button
                                    type="button"
                                    aria-label={`Move ${file.name} up`}
                                    disabled={index === 0 || running}
                                    onClick={() => reorder(index, -1)}
                                  >
                                    <ArrowUp aria-hidden="true" />
                                  </button>
                                  <button
                                    type="button"
                                    aria-label={`Move ${file.name} down`}
                                    disabled={
                                      index === files.length - 1 || running
                                    }
                                    onClick={() => reorder(index, 1)}
                                  >
                                    <ArrowDown aria-hidden="true" />
                                  </button>
                                </>
                              )}
                              <button
                                type="button"
                                aria-label={`Remove ${file.name}`}
                                disabled={running}
                                onClick={() => drop(file.id)}
                              >
                                <X aria-hidden="true" />
                              </button>
                            </li>
                          );
                        })}
                      </ul>
                      {canAdd && (
                        <button
                          type="button"
                          className="pt-add"
                          disabled={running}
                          onClick={() => input.current?.click()}
                        >
                          {limits.max > 1 ? (
                            <>
                              <Plus aria-hidden="true" /> Add{" "}
                              {files.length < limits.min
                                ? `a second ${kind}`
                                : `another ${kind}`}
                            </>
                          ) : (
                            `Use another ${kind}`
                          )}
                        </button>
                      )}
                      {files.length > 2 && (
                        <p className="pt-help">
                          {files.length} files, {formatBytes(size)}
                        </p>
                      )}
                    </section>
                  )}
                  {spec.tip && !blocked && first?.state !== "loading" && (
                    <p className="pt-tip">{spec.tip}</p>
                  )}
                  <div className="pt-slot" ref={setSide} />
                  <FieldGroups
                    groups={spec.groups}
                    values={values}
                    errors={{}}
                    disabled={running}
                    onChange={(key, value) => set({ [key]: value })}
                  />
                </>
              )}
            </div>

            <div className="pt-side-foot">
              {error && (
                <p className="pt-error" role="alert">
                  {error}
                </p>
              )}
              {output ? (
                <>
                  {tool.id === "pdf_inspector" ? (
                    <CopyButton
                      text={JSON.stringify(output.data, null, 2)}
                      label="Copy report"
                      className="pt-run"
                    />
                  ) : tool.id !== "pdf_page_previewer" && output.file ? (
                    <button type="button" className="pt-run" onClick={download}>
                      <Download aria-hidden="true" /> Download
                    </button>
                  ) : null}
                  <div className="pt-row">
                    <button type="button" onClick={() => setOutput(null)}>
                      <Undo2 aria-hidden="true" /> Change something
                    </button>
                    <button type="button" onClick={restart}>
                      Start over
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <p className="pt-todo" id="pt-todo" aria-live="polite">
                    {missing}
                  </p>
                  {writes && missing && (
                    <button
                      type="button"
                      className="pt-second"
                      onClick={sample}
                    >
                      Try a sample
                    </button>
                  )}
                  {running ? (
                    <button
                      type="button"
                      className="pt-run"
                      onClick={() => abort.current?.abort()}
                    >
                      <LoaderCircle className="spin" aria-hidden="true" />
                      Cancel
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="pt-run"
                      disabled={Boolean(missing)}
                      aria-describedby="pt-todo"
                      onClick={run}
                    >
                      {runLabel}
                    </button>
                  )}
                </>
              )}
            </div>
          </aside>
        </div>
      )}
      {batches && (
        <Many
          tool={tool}
          groups={spec.groups}
          values={values}
          set={set}
          showOptions={!working || Boolean(output)}
          disabled={running}
          incoming={several}
        />
      )}
      <p className="pt-over" aria-hidden="true">
        Let go
      </p>
    </section>
  );
}

/* ---------- Helpers ---------- */
/** Options a person set stay; anything tied to the old document goes. */
const TIED = new Set([
  "pages",
  "plan",
  "pageTotal",
  "basePlan",
  "ranges",
  "selectedPages",
  "afterPage",
  "elements",
  "annotations",
  "signature",
  "regions",
  "markCount",
  "confirmed",
  "values",
  "fieldCount",
  "password",
  "title",
  "author",
  "subject",
  "keywords",
  "creator",
  "producer",
  "creationDate",
  "modificationDate",
  "top",
  "right",
  "bottom",
  "left",
]);
function keepOptions(current: Values, start: Values): Values {
  const next: Values = { ...start };
  for (const [key, value] of Object.entries(current))
    if (!TIED.has(key)) next[key] = value;
  return next;
}

function pick(from: Values, keys: string[]): Values {
  return Object.fromEntries(
    keys
      .filter((key) => from[key] !== undefined)
      .map((key) => [key, from[key]]),
  );
}

const SAMPLE_TYPES: Record<string, string> = {
  pdf_jpg_to_pdf: "jpg",
  pdf_png_to_pdf: "png",
  pdf_webp_to_pdf: "webp",
  pdf_tiff_to_pdf: "tiff",
  pdf_svg_to_pdf: "svg",
};
const sampleName = (toolId: string) =>
  `sample.${SAMPLE_TYPES[toolId] ?? "pdf"}`;

/** "D:20260102030405+01'00'" as a value for a date field. */
function localTime(value: unknown) {
  const match =
    /^D:(\d{4})(\d\d)?(\d\d)?(\d\d)?(\d\d)?(\d\d)?(?:(Z)|([+-])(\d\d)'?(\d\d)?)?/.exec(
      String(value ?? ""),
    );
  if (!match) return "";
  const [
    ,
    y,
    mo = "01",
    d = "01",
    h = "00",
    mi = "00",
    s = "00",
    ,
    sign,
    zh,
    zm = "00",
  ] = match;
  const zone = sign ? `${sign}${zh}:${zm}` : "Z";
  const date = new Date(`${y}-${mo}-${d}T${h}:${mi}:${s}${zone}`);
  if (Number.isNaN(date.getTime())) return "";
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000)
    .toISOString()
    .slice(0, 16);
}
