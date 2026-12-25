"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  Copy,
  Download,
  LoaderCircle,
  Plus,
  X,
} from "lucide-react";
import { parseCsvRows } from "@utilora/text-engine";
import { WeightText } from "@/components/home/weight-text";
import { Glyph } from "@/components/hub/glyph";
import { useToast } from "@/components/ui/toast";
import { useFileDrop } from "@/components/ui/use-file-drop";
import { copyText } from "@/lib/clipboard";
import { formatBytes } from "@/lib/format";
import { recordDownload } from "@/lib/local-store";
import {
  jobsFor,
  jobsForAll,
  planNames,
  unpack,
  zipped,
  type Job,
  type Made,
  type Renamed,
} from "./file-jobs";
import {
  listArchive,
  MAX_ALL,
  MAX_COUNT,
  MAX_FILE,
  readFile,
  sample,
  stemOf,
  textOf,
  type Kind,
  type ReadFile,
} from "./file-read";
import { Fingerprint, HexView } from "./fingerprint";

/** Kept in memory only, so Back from a tool page still finds the files. */
let session: ReadFile[] = [];

const STUDIOS: Partial<Record<Kind, [href: string, label: string]>> = {
  image: ["/image", "Edit pictures in the image studio"],
  pdf: ["/pdf", "Work on PDFs in the PDF studio"],
  audio: ["/audio", "Edit sound in the audio studio"],
  video: ["/video", "Edit clips in the video studio"],
};

const megabytes = (bytes: number) => `${bytes / 1024 / 1024} MB`;

const SAMPLES = [
  ["photo", "A photo with the wrong name"],
  ["table", "A guest list"],
  ["archive", "A ZIP"],
] as const;

type View = "inside" | "print" | "bytes";

const density = (file: ReadFile) =>
  file.density > 7.5
    ? "Tightly packed already"
    : file.density > 6
      ? "Some room to shrink"
      : "Lots of room to shrink";

function saveFile({ name, bytes, mime }: Made) {
  const url = URL.createObjectURL(
    new Blob([bytes as BlobPart], { type: mime || "application/octet-stream" }),
  );
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = name.split("/").at(-1) || "file";
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

export function FilesStudio() {
  const { notify } = useToast();
  const [files, setFiles] = useState<ReadFile[]>([]);
  const [current, setCurrent] = useState("");
  const [view, setView] = useState<View>("inside");
  const [busy, setBusy] = useState("");
  const [problem, setProblem] = useState("");
  const [status, setStatus] = useState("");
  const [made, setMade] = useState<{ title: string; files: Made[] } | null>(
    null,
  );
  const picker = useRef<HTMLInputElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const held = useRef(files);
  held.current = files;

  const show = useCallback((next: ReadFile[], id = next[0]?.id ?? "") => {
    session = next;
    setFiles(next);
    setCurrent(id);
    setMade(null);
    const file = next.find((entry) => entry.id === id);
    setView(file && ["other"].includes(file.kind) ? "print" : "inside");
  }, []);

  useEffect(() => {
    if (session.length) show(session);
  }, [show]);

  const add = useCallback(
    async (incoming: { name: string; bytes: Uint8Array }[]) => {
      const read: ReadFile[] = [];
      for (const { name, bytes } of incoming)
        read.push(await readFile(name, bytes));
      if (!read.length) return;
      const first = !held.current.length;
      show([...held.current, ...read], read[0]!.id);
      setStatus(
        read.length > 1
          ? `${read.length} files opened.`
          : `${read[0]!.name}: ${read[0]!.label}.`,
      );
      if (first)
        requestAnimationFrame(() =>
          title.current?.focus({ preventScroll: false }),
        );
    },
    [show],
  );

  const receive = useCallback(
    async (list: File[]) => {
      if (!list.length) return;
      setProblem("");
      setBusy("read");
      const taken: { name: string; bytes: Uint8Array }[] = [];
      const left: string[] = [];
      let total = held.current.reduce(
        (sum, file) => sum + file.bytes.length,
        0,
      );
      for (const file of list) {
        if (held.current.length + taken.length >= MAX_COUNT)
          left.push(`${file.name} (${MAX_COUNT} files is the most)`);
        else if (file.size > MAX_FILE)
          left.push(`${file.name} (over ${megabytes(MAX_FILE)})`);
        else if (total + file.size > MAX_ALL)
          left.push(`${file.name} (over ${megabytes(MAX_ALL)} together)`);
        else
          try {
            taken.push({
              name: file.name,
              bytes: new Uint8Array(await file.arrayBuffer()),
            });
            total += file.size;
          } catch {
            left.push(`${file.name} (could not be read, is it a folder?)`);
          }
      }
      if (left.length)
        setProblem(
          `Left out: ${left.slice(0, 3).join(", ")}${left.length > 3 ? ` and ${left.length - 3} more` : ""}.`,
        );
      await add(taken);
      setBusy("");
    },
    [add],
  );
  const dragging = useFileDrop(receive);

  async function run(job: Pick<Job, "id" | "label" | "toolId" | "run">) {
    setBusy(job.id);
    setProblem("");
    try {
      const result = await job.run();
      if (!result.length) throw new Error("There was nothing to take out.");
      setMade(null);
      if (result.length === 1) take(result[0]!, job.toolId, job.label);
      else {
        setMade({ title: job.label, files: result });
        setView("inside");
        setStatus(`${result.length} files are ready to save.`);
      }
    } catch (cause) {
      setProblem(cause instanceof Error ? cause.message : "That did not work.");
    }
    setBusy("");
  }

  function take(file: Made, toolId: string, toolName: string) {
    saveFile(file);
    recordDownload({
      toolId,
      toolName,
      filename: file.name.split("/").at(-1)!,
    });
    notify(`Downloaded ${file.name.split("/").at(-1)}.`);
  }

  function drop(id: string) {
    const at = files.findIndex((entry) => entry.id === id);
    const next = files.filter((entry) => entry.id !== id);
    show(next, (next[at] ?? next[at - 1])?.id);
    setStatus(`${files[at]?.name} closed.`);
    setProblem("");
  }

  const input = (
    <input
      ref={picker}
      type="file"
      multiple
      className="sr-only"
      tabIndex={-1}
      aria-label="Choose files"
      onChange={(event) => {
        void receive(Array.from(event.target.files ?? []));
        event.target.value = "";
      }}
    />
  );
  const live = (
    <p className="sr-only" role="status">
      {status}
    </p>
  );

  const file = files.find((entry) => entry.id === current);
  if (!file)
    return (
      <section
        className="im-hero fl-hero"
        data-dragging={dragging || undefined}
        aria-labelledby="files-title"
      >
        <h1 id="files-title">
          <WeightText>Drop a file.</WeightText>{" "}
          <WeightText>See what it is.</WeightText>
        </h1>
        <p className="im-lead">
          Names lie, bytes do not. Open anything, look inside, then unpack,
          convert or pack it.
        </p>
        <button
          type="button"
          className="fl-folder"
          onClick={() => picker.current?.click()}
          disabled={busy === "read"}
        >
          <span className="fl-back" />
          <span className="fl-sheets" aria-hidden="true">
            <i>
              <Glyph mark="ZIP" tone="VIOLET" />
            </i>
            <i>
              <Glyph mark="CSV" tone="GREEN" />
            </i>
            <i>
              <Glyph mark="?" tone="YELLOW" />
            </i>
            <i>
              <Glyph mark="PNG" tone="PINK" />
            </i>
            <i>
              <Glyph mark="{ }" tone="SKY" />
            </i>
          </span>
          <span className="fl-front">
            <strong>{dragging ? "Let go" : "Drop files here"}</strong>
            <span className="im-drop-cta">
              {busy === "read" ? "Reading…" : "Choose files"}
            </span>
            <small>
              Any type, up to {megabytes(MAX_FILE)} each. They stay on your
              device.
            </small>
          </span>
        </button>
        <div className="fl-try">
          <span>No file at hand?</span>
          {SAMPLES.map(([kind, label]) => (
            <button
              key={kind}
              type="button"
              onClick={async () => add([await sample(kind)])}
            >
              {label}
            </button>
          ))}
        </div>
        {problem && (
          <p className="im-problem" role="alert">
            {problem}
          </p>
        )}
        {input}
        {live}
      </section>
    );

  const studio = STUDIOS[file.kind];
  const twins = files.filter((entry) => entry.sha256 === file.sha256);
  const right = `${stemOf(file.name)}.${file.extension}`;
  const total = files.reduce((sum, entry) => sum + entry.bytes.length, 0);

  return (
    <section
      className="im-hero fl-hero is-open"
      data-dragging={dragging || undefined}
      aria-labelledby="files-title"
    >
      <h1 id="files-title" className="sr-only">
        Files
      </h1>
      {live}
      {input}
      <div className="fl-shelf">
        <ul aria-label="Open files">
          {files.map((entry) => (
            <li key={entry.id} data-on={entry.id === file.id || undefined}>
              <button
                type="button"
                aria-pressed={entry.id === file.id}
                onClick={() => {
                  setCurrent(entry.id);
                  setMade(null);
                  setProblem("");
                  if (entry.kind === "other" && view === "inside")
                    setView("print");
                }}
              >
                <b>{entry.mark}</b>
                <span>{entry.name}</span>
              </button>
              <button
                type="button"
                aria-label={`Close ${entry.name}`}
                onClick={() => drop(entry.id)}
              >
                <X aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
        <button
          type="button"
          className="fl-add"
          onClick={() => picker.current?.click()}
        >
          <Plus aria-hidden="true" /> Add files
        </button>
      </div>

      <div className="fl-studio">
        <div className="fl-stage">
          <div className="fl-verdict">
            <h2 ref={title} tabIndex={-1}>
              {file.label}
            </h2>
            <div role="group" aria-label="View">
              {(
                [
                  ["inside", "Inside"],
                  ["print", "Fingerprint"],
                  ["bytes", "Bytes"],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  aria-pressed={view === id}
                  onClick={() => setView(id)}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
          {file.wrongName && (
            <p className="fl-wrong">
              <span>
                <b>{file.name}</b> has the wrong ending. The bytes say{" "}
                {file.label}.
              </span>
              <button
                type="button"
                onClick={() =>
                  take(
                    { name: right, bytes: file.bytes, mime: file.mime },
                    "file_type_detector",
                    "Right name",
                  )
                }
              >
                Save as {right}
              </button>
            </p>
          )}
          <div className="fl-view" key={`${file.id}-${view}-${!!made}`}>
            {view === "print" ? (
              <>
                <Fingerprint
                  bytes={file.bytes}
                  label={`Fingerprint of ${file.name}, drawn from its bytes`}
                />
                <ul className="fl-key" aria-label="Colors">
                  <li>Readable text</li>
                  <li>Line breaks and controls</li>
                  <li>Middle values</li>
                  <li>High values</li>
                  <li>Zero</li>
                </ul>
              </>
            ) : view === "bytes" ? (
              <HexView bytes={file.bytes} />
            ) : made ? (
              <MadeList
                title={made.title}
                files={made.files}
                onTake={(entry) =>
                  take(entry, "archive_zip_extractor", made.title)
                }
                onTakeAll={async () =>
                  take(
                    await zipped(made.files, `${stemOf(file.name)}-files.zip`),
                    "archive_zip_creator",
                    made.title,
                  )
                }
              />
            ) : (
              <Inside
                file={file}
                onTake={async (name) => {
                  try {
                    const entry = (await unpack(file)).find(
                      (item) => item.name === name,
                    );
                    if (!entry)
                      throw new Error("This file cannot be taken out.");
                    take(entry, "archive_zip_extractor", "Archive");
                  } catch (cause) {
                    setProblem(
                      cause instanceof Error
                        ? cause.message
                        : "That did not work.",
                    );
                  }
                }}
              />
            )}
          </div>
        </div>

        <div className="fl-panel">
          <dl>
            <div>
              <dt>Name</dt>
              <dd>{file.name}</dd>
            </div>
            <div>
              <dt>Size</dt>
              <dd>
                {formatBytes(file.bytes.length)}
                {file.bytes.length > 1024 && <small>{density(file)}</small>}
              </dd>
            </div>
            <div>
              <dt>SHA-256</dt>
              <dd>
                <button
                  type="button"
                  aria-label={`Copy the SHA-256 checksum, ${file.sha256.slice(0, 8)}…${file.sha256.slice(-8)}`}
                  onClick={async () =>
                    notify(
                      (await copyText(file.sha256))
                        ? "Checksum copied."
                        : "Copying was blocked.",
                    )
                  }
                >
                  {file.sha256.slice(0, 8)}…{file.sha256.slice(-8)}
                  <Copy aria-hidden="true" />
                </button>
              </dd>
            </div>
            {twins.length > 1 && (
              <div className="is-twin">
                <dt>Twin</dt>
                <dd>
                  Same bytes as{" "}
                  {twins
                    .filter((entry) => entry.id !== file.id)
                    .map((entry) => entry.name)
                    .join(", ")}
                </dd>
              </div>
            )}
          </dl>
          {problem && (
            <p className="im-problem" role="alert">
              {problem}
            </p>
          )}
          {file.bytes.length > 0 && (
            <Jobs
              title="Make from this file"
              jobs={jobsFor(file)}
              busy={busy}
              onRun={run}
            />
          )}
          {studio && (
            <Link className="fl-studio-link" href={studio[0]}>
              {studio[1]} <ArrowUpRight aria-hidden="true" />
            </Link>
          )}
        </div>
      </div>

      {files.length > 1 && (
        <div className="fl-group">
          <div>
            <h2>
              {files.length} files, {formatBytes(total)}
            </h2>
            <Jobs
              title="Together"
              jobs={jobsForAll(files)}
              busy={busy}
              onRun={run}
            />
          </div>
          <Rename
            files={files}
            onSave={async (plan) => {
              try {
                take(
                  await zipped(
                    plan.map((entry, i) => ({
                      name: entry.proposed,
                      bytes: files[i]!.bytes,
                    })),
                    "renamed.zip",
                  ),
                  "bulk_file_renamer",
                  "Renamed copies",
                );
              } catch (cause) {
                setProblem(
                  cause instanceof Error ? cause.message : "That did not work.",
                );
              }
            }}
          />
        </div>
      )}
    </section>
  );
}

function Jobs({
  title,
  jobs,
  busy,
  onRun,
}: {
  title: string;
  jobs: Job[];
  busy: string;
  onRun: (job: Job) => void;
}) {
  return (
    <div className="fl-jobs" role="group" aria-label={title}>
      {jobs.map((job, i) => (
        <button
          key={job.id}
          type="button"
          className={i ? undefined : "is-first"}
          disabled={!!busy}
          onClick={() => onRun(job)}
        >
          {job.label}
          <span>
            {busy === job.id ? (
              <LoaderCircle className="im-spin" aria-label="Working" />
            ) : (
              job.gives
            )}
          </span>
        </button>
      ))}
    </div>
  );
}

function MadeList({
  title,
  files,
  onTake,
  onTakeAll,
}: {
  title: string;
  files: Made[];
  onTake: (file: Made) => void;
  onTakeAll: () => void;
}) {
  return (
    <div className="fl-made">
      <button type="button" className="fl-all" onClick={onTakeAll}>
        <Download aria-hidden="true" /> Save all {files.length} as a ZIP
      </button>
      <ul className="fl-list" aria-label={title}>
        {files.map((file) => (
          <li key={file.name}>
            <span>{file.name}</span>
            <small>{formatBytes(file.bytes.length)}</small>
            <button
              type="button"
              aria-label={`Save ${file.name}`}
              onClick={() => onTake(file)}
            >
              <Download aria-hidden="true" />
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** The content itself: a picture, a table, a list of files or the text. */
function Inside({
  file,
  onTake,
}: {
  file: ReadFile;
  onTake: (name: string) => void;
}) {
  const [url, setUrl] = useState("");
  const [broken, setBroken] = useState(false);
  const media = ["image", "audio", "video"].includes(file.kind);
  useEffect(() => {
    if (!media) return;
    const next = URL.createObjectURL(
      new Blob([file.bytes as BlobPart], { type: file.mime }),
    );
    setUrl(next);
    return () => URL.revokeObjectURL(next);
  }, [file, media]);
  const content = useMemo((): ReactNode => {
    try {
      const listed = listArchive(file);
      if (listed)
        return (
          <ul className="fl-list" aria-label="Files inside">
            {listed.slice(0, 200).map((entry) => (
              <li key={entry.name}>
                <span>{entry.name}</span>
                <small>{entry.issue ?? formatBytes(entry.size)}</small>
                {!entry.issue && (
                  <button
                    type="button"
                    aria-label={`Save ${entry.name}`}
                    onClick={() => onTake(entry.name)}
                  >
                    <Download aria-hidden="true" />
                  </button>
                )}
              </li>
            ))}
          </ul>
        );
      if (file.kind === "table") {
        const { rows } = parseCsvRows(textOf(file.bytes.subarray(0, 200_000)));
        const [head = [], ...body] = rows;
        return (
          <div
            className="fl-table"
            tabIndex={0}
            role="region"
            aria-label="Table"
          >
            <table>
              <thead>
                <tr>
                  {head.map((cell, i) => (
                    <th key={i} scope="col">
                      {cell}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {body.slice(0, 60).map((row, i) => (
                  <tr key={i}>
                    {row.map((cell, j) => (
                      <td key={j}>{cell}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
            {body.length > 60 && <p>The first 60 rows.</p>}
          </div>
        );
      }
      if (file.kind === "text" || file.kind === "json")
        return (
          <pre className="fl-text" tabIndex={0} aria-label="Text">
            {textOf(file.bytes.subarray(0, 12_000))}
          </pre>
        );
    } catch {
      return null;
    }
    return null;
  }, [file, onTake]);

  if (content) return content;
  if (media && url && !broken)
    return file.kind === "image" ? (
      <img
        className="fl-image"
        src={url}
        alt={`Preview of ${file.name}`}
        onError={() => setBroken(true)}
      />
    ) : file.kind === "audio" ? (
      <audio controls src={url} onError={() => setBroken(true)} />
    ) : (
      <video
        className="fl-image"
        controls
        src={url}
        onError={() => setBroken(true)}
      />
    );
  return (
    <p className="fl-shut">
      <span>
        {file.bytes.length
          ? "No preview for this type. Its fingerprint and bytes still show."
          : "This file is empty."}
      </span>
    </p>
  );
}

function Rename({
  files,
  onSave,
}: {
  files: ReadFile[];
  onSave: (plan: Renamed[]) => void;
}) {
  const [base, setBase] = useState("Summer");
  const [plan, setPlan] = useState<Renamed[]>([]);
  const [failed, setFailed] = useState("");
  useEffect(() => {
    let live = true;
    const timer = setTimeout(() => {
      planNames(files, base.trim() || "File").then(
        (next) => {
          if (!live) return;
          setPlan(next);
          setFailed("");
        },
        (cause: Error) => live && setFailed(cause.message),
      );
    }, 180);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [files, base]);
  const blocked = plan.some((entry) =>
    ["conflict", "invalid"].includes(entry.status),
  );
  return (
    <div className="fl-rename">
      <label>
        <span>Name them all</span>
        <input
          value={base}
          maxLength={80}
          spellCheck={false}
          autoComplete="off"
          onChange={(event) => setBase(event.target.value)}
        />
      </label>
      <ul>
        {plan.map((entry, i) => (
          <li key={i}>
            <s>{entry.original}</s>
            <b>{entry.proposed}</b>
          </li>
        ))}
      </ul>
      {(failed || blocked) && (
        <p className="im-problem" role="alert">
          {failed ||
            'These names cannot be used. Leave out / \\ : * ? " < > |.'}
        </p>
      )}
      <button
        type="button"
        className="fl-all"
        disabled={!plan.length || blocked || !!failed}
        onClick={() => onSave(plan)}
      >
        <Download aria-hidden="true" /> Save renamed copies
      </button>
      <small>Your originals keep their names.</small>
    </div>
  );
}
