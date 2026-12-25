"use client";

import { useEffect, useState } from "react";
import { Download, FileText, LockKeyhole } from "lucide-react";
import { CopyButton } from "@/components/ui/copy-button";
import { formatBytes } from "@/lib/format";
import { PageList } from "./board";
import { Compare } from "./compare";
import { useObjectUrl } from "./images";
import { openPdfDoc, type PdfDoc } from "./use-pdf-docs";

export type OutFile = { name: string; mime: string; bytes: Uint8Array };
export type Output = {
  data: Record<string, unknown>;
  file: OutFile | null;
  ms: number;
};

export function saveFile(file: OutFile) {
  const href = URL.createObjectURL(
    new Blob([file.bytes as unknown as BlobPart], { type: file.mime }),
  );
  const anchor = document.createElement("a");
  anchor.href = href;
  anchor.download = file.name;
  anchor.rel = "noopener";
  // WebKit only starts the download for an anchor inside the document.
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(href), 1500);
}

const TYPES: Record<string, string> = {
  pdf: "application/pdf",
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  webp: "image/webp",
};
const typeOf = (name: string) =>
  TYPES[name.split(".").at(-1)!.toLowerCase()] ?? "application/octet-stream";

function PdfOutput({ file }: { file: OutFile }) {
  const [doc, setDoc] = useState<PdfDoc | null>(null);
  useEffect(() => {
    let gone = false;
    const opening = openPdfDoc("result", file.name, file.bytes);
    void opening.then((next) => !gone && setDoc(next));
    return () => {
      gone = true;
      void opening.then((next) => next.open?.destroy());
    };
  }, [file]);
  if (!doc)
    return (
      <div className="pt-plain" role="status">
        Opening the result
      </div>
    );
  if (doc.state === "locked")
    return (
      <div className="pt-plain">
        <LockKeyhole aria-hidden="true" />
        <strong>Locked</strong>
        <p>It will ask for the password every time someone opens it.</p>
      </div>
    );
  if (doc.state !== "ready")
    return (
      <div className="pt-plain">
        <FileText aria-hidden="true" />
        <p>Your browser cannot preview this file. You can still download it.</p>
      </div>
    );
  return <PageList doc={doc} />;
}

function Tile({ file }: { file: OutFile }) {
  const picture = file.mime.startsWith("image/");
  const url = useObjectUrl(picture ? file : null);
  const [doc, setDoc] = useState<PdfDoc | null>(null);
  const [first, setFirst] = useState("");
  useEffect(() => {
    if (file.mime !== "application/pdf") return;
    let gone = false;
    const opening = openPdfDoc(file.name, file.name, file.bytes);
    void opening.then(async (next) => {
      if (gone || !next.open) return;
      setDoc(next);
      const { renderPdfPageToCanvas } = await import("@/lib/pdf-browser");
      const canvas = document.createElement("canvas");
      await renderPdfPageToCanvas(next.open.pdf, 1, canvas, {
        targetWidth: 360,
      }).catch(() => null);
      if (!gone) setFirst(canvas.toDataURL("image/jpeg", 0.85));
    });
    return () => {
      gone = true;
      void opening.then((next) => next.open?.destroy());
    };
  }, [file]);
  const image = url || first;
  return (
    <li>
      <div className="pt-card">
        {image ? (
          <img src={image} alt="" className="pt-thumb" />
        ) : (
          <span className="pt-no-preview">
            <FileText aria-hidden="true" />
          </span>
        )}
      </div>
      <div className="pt-under">
        <b title={file.name}>{file.name}</b>
        <span>
          {doc
            ? `${doc.pages} ${doc.pages === 1 ? "page" : "pages"}`
            : formatBytes(file.bytes.length)}
        </span>
      </div>
      <div className="pt-quick">
        <button
          type="button"
          className="pt-bar-button"
          aria-label={`Download ${file.name}`}
          onClick={() => saveFile(file)}
        >
          <Download aria-hidden="true" />
        </button>
      </div>
    </li>
  );
}

function ZipOutput({ file }: { file: OutFile }) {
  const [files, setFiles] = useState<OutFile[] | null>(null);
  useEffect(() => {
    let gone = false;
    void import("@utilora/archive-engine")
      .then(({ extractZip }) => {
        const { files: found } = extractZip(file.bytes, {
          maxInputBytes: 256 * 1024 * 1024,
        });
        if (!gone)
          setFiles(
            found.map((item) => ({
              name: item.name,
              bytes: item.bytes,
              mime: typeOf(item.name),
            })),
          );
      })
      .catch(() => !gone && setFiles([]));
    return () => {
      gone = true;
    };
  }, [file]);
  if (!files)
    return (
      <div className="pt-plain" role="status">
        Opening the result
      </div>
    );
  return (
    <>
      <div className="pt-bar">
        <div>
          <span>
            {files.length} {files.length === 1 ? "file" : "files"}
          </span>
        </div>
      </div>
      <div className="pt-scroll">
        <ol
          className="pt-grid"
          aria-label="Files in the result"
          style={{ "--thumb": "190px" } as React.CSSProperties}
        >
          {files.map((item) => (
            <Tile key={item.name} file={item} />
          ))}
        </ol>
      </div>
    </>
  );
}

function ImageOutput({ file }: { file: OutFile }) {
  const url = useObjectUrl(file);
  return (
    <div className="pt-picture">
      {url && <img src={url} alt={`Preview of ${file.name}`} />}
    </div>
  );
}

function Report({ data }: { data: Record<string, unknown> }) {
  const show = (value: unknown) =>
    value === null || value === undefined || value === ""
      ? "Not set"
      : Array.isArray(value)
        ? value.length
          ? value.join(", ")
          : "Not set"
        : String(value);
  const when = (value: unknown) => {
    const date = new Date(String(value ?? ""));
    return Number.isNaN(date.getTime())
      ? show(value)
      : date.toLocaleString(undefined, {
          dateStyle: "medium",
          timeStyle: "short",
        });
  };
  const fonts = (data.embeddedFonts ?? []) as {
    name: string;
    embedded: boolean;
  }[];
  const pages = (data.pages ?? []) as {
    page: number;
    width: number;
    height: number;
    rotation: number;
    orientation: string;
  }[];
  const files = (data.attachments ?? []) as { name: string; size: number }[];
  const images = (data.embeddedImages ?? []) as unknown[];
  const groups: [string, [string, string][]][] = [
    [
      "Document",
      [
        ["Title", show(data.title)],
        ["Author", show(data.author)],
        ["Subject", show(data.subject)],
        ["Keywords", show(data.keywords)],
        ["Created", when(data.creationDate)],
        ["Changed", when(data.modificationDate)],
        ["Made with", show(data.creator)],
        ["PDF software", show(data.producer)],
      ],
    ],
    [
      "File",
      [
        ["PDF version", show(data.version)],
        ["Size", formatBytes(Number(data.size))],
        ["Pages", show(data.pageCount)],
        [
          "Password",
          data.encrypted ? "Yes, details stay hidden until unlocked" : "No",
        ],
        ["Form fields", show(data.formFieldCount)],
        ["Comments and links", show(data.annotationCount)],
        ["Signature fields", show(data.signatureFieldCount)],
        ["Images", String(images.length)],
        ["Scripts", data.hasJavaScript ? "Found, never run here" : "None"],
      ],
    ],
  ];
  return (
    <div className="pt-scroll" tabIndex={0} role="region" aria-label="Report">
      <div className="pt-report">
        {groups.map(([title, rows]) => (
          <section key={title}>
            <h2>{title}</h2>
            <dl>
              {rows.map(([label, value]) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd data-empty={value === "Not set" ? "" : undefined}>
                    {value}
                  </dd>
                </div>
              ))}
            </dl>
          </section>
        ))}
        {pages.length > 0 && (
          <section>
            <h2>Page sizes</h2>
            <dl>
              {pages.slice(0, 60).map((page) => (
                <div key={page.page}>
                  <dt>Page {page.page}</dt>
                  <dd>
                    {Math.round(page.width)} × {Math.round(page.height)} pt,{" "}
                    {page.orientation}
                    {page.rotation ? `, turned ${page.rotation}°` : ""}
                  </dd>
                </div>
              ))}
            </dl>
            {pages.length > 60 && (
              <p className="pt-help">
                And {pages.length - 60} more. Copy the report to see them all.
              </p>
            )}
          </section>
        )}
        <section>
          <h2>Fonts and attachments</h2>
          <dl>
            {fonts.map((font) => (
              <div key={font.name}>
                <dt>{font.name}</dt>
                <dd>{font.embedded ? "Embedded" : "Not embedded"}</dd>
              </div>
            ))}
            {files.map((file) => (
              <div key={file.name}>
                <dt>{file.name}</dt>
                <dd>Attachment, {formatBytes(file.size)}</dd>
              </div>
            ))}
            {!fonts.length && !files.length && (
              <div>
                <dt>None found</dt>
                <dd />
              </div>
            )}
          </dl>
        </section>
      </div>
    </div>
  );
}

function CompareOutput({
  docs,
  data,
}: {
  docs: PdfDoc[];
  data: Record<string, unknown>;
}) {
  const pages = (data.pages ?? []) as {
    page: number;
    inA: boolean;
    inB: boolean;
    textEqual: boolean | null;
    visualDifference: number | null;
    addedLines: string[];
    removedLines: string[];
  }[];
  const changed = new Set((data.changedPages ?? []) as number[]);
  const labels = new Map<number, string>();
  for (const page of pages) {
    if (!page.inA) labels.set(page.page, "Only in the new version");
    else if (!page.inB) labels.set(page.page, "Only in the original");
    else if (changed.has(page.page))
      labels.set(
        page.page,
        page.textEqual === false ? "Words changed" : "Looks different",
      );
  }
  const lines = pages.filter(
    (page) => page.addedLines?.length || page.removedLines?.length,
  );
  return (
    <>
      <Compare docs={docs} changes={labels} />
      {lines.length > 0 && (
        <details className="pt-lines">
          <summary>Changed lines</summary>
          <div tabIndex={0} role="region" aria-label="Changed lines">
            {lines.map((page) => (
              <section key={page.page}>
                <h3>Page {page.page}</h3>
                {page.removedLines.map((line, index) => (
                  <del key={`d${index}`}>
                    <span className="sr-only">Removed: </span>
                    {line}
                  </del>
                ))}
                {page.addedLines.map((line, index) => (
                  <ins key={`i${index}`}>
                    <span className="sr-only">Added: </span>
                    {line}
                  </ins>
                ))}
              </section>
            ))}
          </div>
        </details>
      )}
    </>
  );
}

/** The finished file itself, not a description of it. */
export function ResultCanvas({
  toolId,
  output,
  docs,
}: {
  toolId: string;
  output: Output;
  docs: PdfDoc[];
}) {
  const { data, file } = output;
  if (toolId === "pdf_inspector") return <Report data={data} />;
  if (toolId === "pdf_compare")
    return <CompareOutput docs={docs} data={data} />;
  const text = typeof data.text === "string" ? data.text : null;
  if (text !== null && file?.mime !== "application/pdf")
    return (
      <>
        <div className="pt-bar">
          <div>
            <span>{text.length.toLocaleString("en-US")} characters</span>
          </div>
          <div>
            <CopyButton
              text={text}
              label="Copy text"
              className="pt-bar-button"
            />
          </div>
        </div>
        <pre className="pt-text" tabIndex={0} aria-label="Extracted text">
          {text || "No text on these pages."}
        </pre>
      </>
    );
  if (!file) return null;
  if (file.mime === "application/pdf") return <PdfOutput file={file} />;
  if (file.mime.startsWith("image/")) return <ImageOutput file={file} />;
  if (/zip$/.test(file.mime) && file.name.endsWith(".zip"))
    return <ZipOutput file={file} />;
  return (
    <div className="pt-plain">
      <FileText aria-hidden="true" />
      <strong>{file.name}</strong>
      <p>Browsers cannot preview this kind of file. Download it to open it.</p>
    </div>
  );
}
