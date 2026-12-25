"use client";

import { useEffect, useRef, useState } from "react";
import type { PickedFile } from "@/components/processing/file-selection";
import { openBrowserPdf, type OpenedBrowserPdf } from "@/lib/pdf-browser";

export type PageSize = { width: number; height: number };

export type PdfDoc = {
  id: string;
  name: string;
  state: "loading" | "ready" | "locked" | "damaged";
  open: OpenedBrowserPdf | null;
  pages: number;
  /** Shape of page 1, so placeholders have the right proportions. */
  first: PageSize;
};

const A4: PageSize = { width: 595, height: 842 };

export async function openPdfDoc(
  id: string,
  name: string,
  bytes: Uint8Array,
): Promise<PdfDoc> {
  try {
    const open = await openBrowserPdf(bytes);
    const { width, height } = (await open.pdf.getPage(1)).getViewport({
      scale: 1,
    });
    return {
      id,
      name,
      state: "ready",
      open,
      pages: open.pdf.numPages,
      first: { width, height },
    };
  } catch (error) {
    const locked = error instanceof Error && error.name === "PasswordException";
    return {
      id,
      name,
      state: locked ? "locked" : "damaged",
      open: null,
      pages: 0,
      first: A4,
    };
  }
}

/** Opens every PDF once and closes the ones that leave the list. */
export function usePdfDocs(files: PickedFile[]): PdfDoc[] {
  const cache = useRef(new Map<string, Promise<PdfDoc>>());
  const [ready, setReady] = useState<Record<string, PdfDoc>>({});

  useEffect(() => {
    const held = cache.current;
    const wanted = new Set(files.map((file) => file.id));
    for (const [id, doc] of held)
      if (!wanted.has(id)) {
        held.delete(id);
        void doc.then((value) => value.open?.destroy());
      }
    for (const file of files) {
      if (file.format !== "pdf" || held.has(file.id)) continue;
      const doc = openPdfDoc(file.id, file.name, file.bytes);
      held.set(file.id, doc);
      void doc.then((value) => {
        if (held.has(file.id))
          setReady((current) => ({ ...current, [file.id]: value }));
      });
    }
  }, [files]);

  useEffect(() => {
    const held = cache.current;
    return () => {
      for (const doc of held.values())
        void doc.then((value) => value.open?.destroy());
      held.clear();
    };
  }, []);

  return files.map(
    (file) =>
      ready[file.id] ?? {
        id: file.id,
        name: file.name,
        state: "loading",
        open: null,
        pages: 0,
        first: A4,
      },
  );
}
