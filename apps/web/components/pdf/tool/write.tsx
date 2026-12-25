"use client";

import { PAPER } from "@/lib/pdf-paper";
import { pdfFont } from "@/lib/pdf-type";
import type { Values } from "@/lib/pdf-fields";

/** Text and HTML start from words instead of a file. */
export function Write({
  toolId,
  values,
  disabled,
  set,
  onOpen,
}: {
  toolId: string;
  values: Values;
  disabled: boolean;
  set: (patch: Values) => void;
  onOpen: (file: File) => void;
}) {
  const html = toolId === "pdf_html_to_pdf";
  const key = html ? "html" : "text";
  const text = String(values[key] ?? "");
  const face = pdfFont(values.font);
  const [a, b] =
    values.size === "custom"
      ? [Number(values.width) || 595, Number(values.height) || 842]
      : (PAPER[String(values.size)] ?? PAPER.a4!);
  const wide = values.orientation === "landscape";
  const width = wide ? Math.max(a, b) : Math.min(a, b);
  const height = wide ? Math.min(a, b) : Math.max(a, b);
  const cq = (points: number) => `${(points / width) * 100}cqw`;
  const words = text.trim() ? text.trim().split(/\s+/).length : 0;
  return (
    <>
      <div className="pt-bar">
        <div>
          <span aria-live="polite">
            {html
              ? `${text.length.toLocaleString("en-US")} characters`
              : `${words.toLocaleString("en-US")} ${words === 1 ? "word" : "words"}`}
          </span>
        </div>
        <div>
          <label className="pt-bar-button">
            Open a file
            <input
              type="file"
              className="sr-only"
              accept={html ? ".html,.htm,text/html" : ".txt,.md,text/plain"}
              disabled={disabled}
              onChange={(event) => {
                const file = event.target.files?.[0];
                event.target.value = "";
                if (file) onOpen(file);
              }}
            />
          </label>
        </div>
      </div>
      <div className="pt-write" data-code={html ? "" : undefined}>
        <textarea
          aria-label={html ? "HTML source" : "Text for the PDF"}
          value={text}
          disabled={disabled}
          spellCheck={!html}
          maxLength={html ? 200_000 : 250_000}
          placeholder={
            html
              ? "<h1>Paste your HTML here</h1>"
              : "Type or paste your text here"
          }
          onChange={(event) => set({ [key]: event.target.value })}
          style={
            html
              ? undefined
              : {
                  aspectRatio: `${width} / ${height}`,
                  padding: cq(Number(values.margins)),
                  fontFamily: face.family,
                  fontWeight: face.weight,
                  fontStyle: face.style,
                  fontSize: cq(Number(values.fontSize)),
                  lineHeight: Number(values.lineSpacing),
                  textAlign: values.alignment as "left",
                  color: String(values.color),
                }
          }
        />
      </div>
    </>
  );
}
