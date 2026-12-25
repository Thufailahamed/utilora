"use client";

import { useEffect, useState } from "react";
import type { PickedFile } from "@/components/processing/file-selection";
import { openBrowserPdf, type OpenedBrowserPdf } from "@/lib/pdf-browser";

export type PdfFacts = {
  fileId: string;
  state: "ready" | "locked" | "damaged";
  open: OpenedBrowserPdf | null;
  pages: number;
  landscape: boolean;
  /** False when none of the first three pages carries text. */
  hasText: boolean;
  formFields: number;
};

async function readFacts(fileId: string, open: OpenedBrowserPdf) {
  const { pdf } = open;
  const first = (await pdf.getPage(1)).getViewport({ scale: 1 });
  let hasText = false;
  for (let page = 1; page <= Math.min(3, pdf.numPages) && !hasText; page++) {
    const { items } = await (await pdf.getPage(page)).getTextContent();
    hasText = items.some((item) => "str" in item && item.str.trim() !== "");
  }
  const fields = await pdf.getFieldObjects().catch(() => null);
  return {
    fileId,
    state: "ready",
    open,
    pages: pdf.numPages,
    landscape: first.width > first.height,
    hasText,
    // Newer pdf.js answers with a Map, older with a plain object.
    formFields:
      fields instanceof Map ? fields.size : Object.keys(fields ?? {}).length,
  } satisfies PdfFacts;
}

/** Opens the active PDF once, for its preview and for honest suggestions. */
export function usePdfFacts(file: PickedFile | null): PdfFacts | null {
  const [facts, setFacts] = useState<PdfFacts | null>(null);
  useEffect(() => {
    if (!file || file.format !== "pdf") return;
    let gone = false;
    let opened: OpenedBrowserPdf | null = null;
    openBrowserPdf(file.bytes)
      .then(async (open) => {
        opened = open;
        // Unmounted while opening: the cleanup below ran too early to see it.
        if (gone) return void open.destroy();
        const next = await readFacts(file.id, open);
        if (!gone) setFacts(next);
      })
      .catch((error: unknown) => {
        if (gone) return;
        const locked =
          error instanceof Error && error.name === "PasswordException";
        setFacts({
          fileId: file.id,
          state: locked ? "locked" : "damaged",
          open: null,
          pages: 0,
          landscape: false,
          hasText: false,
          formFields: 0,
        });
      });
    return () => {
      gone = true;
      setFacts(null);
      void opened?.destroy();
    };
  }, [file]);
  return facts && facts.fileId === file?.id ? facts : null;
}
